"""Run the member 4 demo: python -m CT_Project.src.main.

Fixture records demonstrate the availability helpers independently of the models.
The scenario specifies 15 September but no year; 2026 is sample data.
"""

from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Tuple

from .booking import _offer, board, free_until, next_free, ready_time


@dataclass(frozen=True)
class DemoBooking:
    group: str
    start: datetime
    end: datetime
    cleanup: timedelta = timedelta(0)

    @property
    def occupied(self) -> Tuple[datetime, datetime]:
        return self.start, self.end + self.cleanup


@dataclass(frozen=True)
class DemoPendingMove:
    group: str
    requested_start: datetime


def main() -> None:
    group_a = DemoBooking(
        "Group A",
        datetime(2026, 9, 15, 9),
        datetime(2026, 9, 15, 10),
        timedelta(minutes=10),
    )
    pending = DemoPendingMove("Group A", datetime(2026, 9, 15, 10, 30))
    bookings = [group_a]
    requested_start = datetime(2026, 9, 15, 10)
    duration = timedelta(minutes=30)

    print(board(bookings, [pending]))
    print()
    print(f"Group A: room ready at {ready_time(group_a):%H:%M}.")
    print(f"Room free from 10:10 until: {free_until(bookings, ready_time(group_a))}")
    print("None means there is no subsequent booking in the current data.")
    print("Reply to Group B:")
    print(_offer(requested_start, duration, next_free(bookings, requested_start, duration)))


if __name__ == "__main__":
    main()
