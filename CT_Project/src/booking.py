"""Booking records, status operations, availability and staff-facing replies.

BookingLog manages the datetime-based records of member 1. Member 4 functions
consume effective bookings and pending moves supplied by the decision layer.
The minute-based Room engine in CT_Project/booking.py remains a separate API.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Optional, Protocol, Sequence, Tuple


PENDING = "PENDING"
CONFIRMED = "CONFIRMED"
ACTIVE = "ACTIVE"
COMPLETED = "COMPLETED"
CANCELLED = "CANCELLED"
REJECTED = "REJECTED"

STATUSES = frozenset(
    {PENDING, CONFIRMED, ACTIVE, COMPLETED, CANCELLED, REJECTED}
)
FINAL_STATES = frozenset({COMPLETED, CANCELLED, REJECTED})

ALLOWED_TRANSITIONS = {
    PENDING: frozenset({CONFIRMED, REJECTED, CANCELLED}),
    CONFIRMED: frozenset({ACTIVE, CANCELLED}),
    ACTIVE: frozenset({COMPLETED, CANCELLED}),
    COMPLETED: frozenset(),
    CANCELLED: frozenset(),
    REJECTED: frozenset(),
}


@dataclass
class Booking:
    booking_id: str
    group_name: str
    start: datetime
    end: datetime
    buffer_minutes: int = 0
    status: str = PENDING
    note: str = ""
    replaces_id: Optional[str] = None
    created_at: Optional[datetime] = None

    def __post_init__(self) -> None:
        if not self.booking_id:
            raise ValueError("booking_id is required")
        if not self.group_name:
            raise ValueError("group_name is required")
        if self.end <= self.start:
            raise ValueError("end must be after start")
        if self.buffer_minutes < 0:
            raise ValueError("buffer_minutes cannot be negative")
        if self.status not in STATUSES:
            raise ValueError(f"unknown booking status: {self.status}")


    @property
    def group(self) -> str:
        """Expose the group name through the member 4 display interface."""
        return self.group_name

    @property
    def occupied(self) -> Tuple[datetime, datetime]:
        """Return the half-open interval including post-booking cleanup."""
        return self.start, self.end + timedelta(minutes=self.buffer_minutes)

    @property
    def requested_start(self) -> datetime:
        """Expose the proposed start when this record represents a move."""
        return self.start


class BookingLog:
    def __init__(self) -> None:
        self.bookings: dict[str, Booking] = {}
        self._next_number = 1

    def request(
        self,
        group_name: str,
        start: datetime,
        end: datetime,
        buffer_minutes: int = 0,
        note: str = "",
        replaces_id: Optional[str] = None,
    ) -> Booking:
        if replaces_id is not None and replaces_id not in self.bookings:
            raise ValueError(f"unknown booking to replace: {replaces_id}")

        booking_id = f"B{self._next_number:03d}"
        self._next_number += 1

        booking = Booking(
            booking_id=booking_id,
            group_name=group_name,
            start=start,
            end=end,
            buffer_minutes=buffer_minutes,
            status=PENDING,
            note=note,
            replaces_id=replaces_id,
            created_at=datetime.now(),
        )
        self.bookings[booking_id] = booking
        return booking

    def add_confirmed(self, booking_id: str) -> Booking:
        booking = self.bookings.get(booking_id)
        if booking is None:
            raise KeyError(f"unknown booking: {booking_id}")
        if CONFIRMED not in ALLOWED_TRANSITIONS[booking.status]:
            raise ValueError("only a PENDING booking can be confirmed")

        booking.status = CONFIRMED
        return booking


class BookingView(Protocol):
    """Read-only interface supplied by the booking model of members 1–2."""

    @property
    def group(self) -> str: ...

    @property
    def start(self) -> datetime: ...

    @property
    def end(self) -> datetime: ...

    @property
    def occupied(self) -> Tuple[datetime, datetime]:
        """Half-open interval [start, end + cleanup)."""
        ...


class PendingMoveView(Protocol):
    """Read-only move interface to agree with member 3 before integration."""

    @property
    def group(self) -> str: ...

    @property
    def requested_start(self) -> datetime: ...


def ready_time(booking: BookingView) -> datetime:
    """Return the occupied end, including cleanup."""
    return booking.occupied[1]


def free_until(
    effective_bookings: Sequence[BookingView],
    at: datetime,
) -> Optional[datetime]:
    """Return at if occupied; next occupied start if free; None if no next booking.

    Only effective bookings should be passed. A pending move must not replace
    its original booking until confirmed. Exact occupied ends are available.
    """
    intervals = [booking.occupied for booking in effective_bookings]
    if any(start <= at < end for start, end in intervals):
        return at
    return min((start for start, _ in intervals if start > at), default=None)


def next_free(
    effective_bookings: Sequence[BookingView],
    earliest: datetime,
    duration: timedelta,
    cleanup: timedelta = timedelta(0),
) -> datetime:
    """Find the earliest continuous slot for duration + cleanup.

    Supports unsorted and overlapping occupied intervals. Opening/closing
    hours are not imposed because the scenario does not specify them.
    """
    if duration <= timedelta(0):
        raise ValueError("duration must be positive")
    if cleanup < timedelta(0):
        raise ValueError("cleanup must be non-negative")

    candidate = earliest
    required = duration + cleanup
    intervals = sorted(booking.occupied for booking in effective_bookings)
    for start, end in intervals:
        if end <= candidate:
            continue
        if candidate + required <= start:
            return candidate
        candidate = end
    return candidate


def _offer(
    requested_start: datetime,
    duration: timedelta,
    suggested_start: datetime,
) -> str:
    """Describe availability or an alternative without confirming a booking."""
    if duration <= timedelta(0):
        raise ValueError("duration must be positive")
    if suggested_start < requested_start:
        raise ValueError("suggested_start must not precede requested_start")

    def interval(start: datetime) -> str:
        end = start + duration
        return f"{start:%d/%m/%Y %H:%M} – {end:%d/%m/%Y %H:%M}"

    if suggested_start == requested_start:
        return (
            f"The room is available for {interval(requested_start)}. "
            "Confirmation is required to complete the booking."
        )
    return (
        f"The room is unavailable for the full requested interval {interval(requested_start)}. "
        f"Suggested interval: {interval(suggested_start)}. "
        "Confirmation is required to complete the booking."
    )


def board(
    effective_bookings: Sequence[BookingView],
    pending_moves: Sequence[PendingMoveView] = (),
) -> str:
    """Render effective bookings and pending moves without modifying inputs.

    Callers supply effective bookings and pending moves separately. Datetimes
    in one schedule must use the same timezone convention.
    """
    lines = ["EFFECTIVE BOOKINGS"]
    ordered = sorted(effective_bookings, key=lambda booking: booking.start)
    if not ordered:
        lines.append("No effective bookings.")
    for booking in ordered:
        lines.append(
            f"- {booking.group}: {booking.start:%d/%m/%Y %H:%M} – "
            f"{booking.end:%d/%m/%Y %H:%M}; "
            f"room ready: {ready_time(booking):%d/%m/%Y %H:%M}."
        )

    lines.extend(["", "PENDING MOVE REQUESTS"])
    if not pending_moves:
        lines.append("No pending move requests.")
    for move in sorted(pending_moves, key=lambda move: move.requested_start):
        lines.append(
            f"- {move.group}: requested move to "
            f"{move.requested_start:%d/%m/%Y %H:%M}; not yet effective."
        )
    if pending_moves:
        lines.append("Original bookings remain effective until their moves are confirmed.")
    return "\n".join(lines)
