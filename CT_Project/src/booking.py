"""Room availability and staff-facing replies (member 4).

Members 1–3 supply effective bookings after resolving booking/move statuses.
This module does not confirm, cancel, or move bookings.
"""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import Optional, Protocol, Sequence, Tuple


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
