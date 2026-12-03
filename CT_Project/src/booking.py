"""Booking record, status constants, and status operations for Member 1."""

from dataclasses import dataclass
from datetime import datetime
from typing import Optional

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
