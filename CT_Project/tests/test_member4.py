"""Behavior checks for member 4, independent of members 1–3."""

import unittest
from dataclasses import dataclass
from datetime import datetime, timedelta

from CT_Project.src.booking import _offer, board, free_until, next_free, ready_time


def at(hour, minute=0, day=15):
    return datetime(2026, 9, day, hour, minute)


@dataclass(frozen=True)
class BookingFixture:
    group: str
    start: datetime
    end: datetime
    cleanup: timedelta = timedelta(0)

    @property
    def occupied(self):
        return self.start, self.end + self.cleanup


@dataclass(frozen=True)
class MoveFixture:
    group: str
    requested_start: datetime


class Member4Tests(unittest.TestCase):
    def setUp(self):
        self.a = BookingFixture("Group A", at(9), at(10), timedelta(minutes=10))

    def test_ready_time_includes_cleanup(self):
        self.assertEqual(ready_time(self.a), at(10, 10))

    def test_free_until_busy_start_cleanup_and_end(self):
        for point in (at(9), at(9, 30), at(10), at(10, 9)):
            with self.subTest(point=point):
                self.assertEqual(free_until([self.a], point), point)
        self.assertIsNone(free_until([self.a], at(10, 10)))

    def test_free_until_unsorted_and_empty_schedule(self):
        b = BookingFixture("B", at(11), at(12))
        self.assertEqual(free_until([b, self.a], at(8)), at(9))
        self.assertEqual(free_until([b, self.a], at(10, 10)), at(11))
        self.assertIsNone(free_until([], at(8)))

    def test_scenario_group_b_moves_to_1010(self):
        self.assertEqual(next_free([self.a], at(10), timedelta(minutes=30)), at(10, 10))

    def test_next_free_exact_gap_and_cleanup_of_new_request(self):
        b = BookingFixture("B", at(10, 40), at(11))
        self.assertEqual(next_free([b, self.a], at(10), timedelta(minutes=30)), at(10, 10))
        self.assertEqual(
            next_free([b, self.a], at(10), timedelta(minutes=30), timedelta(minutes=1)),
            at(11),
        )

    def test_next_free_overlapping_and_adjacent_bookings(self):
        b = BookingFixture("B", at(10), at(11))
        c = BookingFixture("C", at(11), at(12))
        self.assertEqual(next_free([c, b, self.a], at(9, 30), timedelta(minutes=30)), at(12))

    def test_next_free_empty_and_past_schedule(self):
        for bookings in ([], [self.a]):
            self.assertEqual(next_free(bookings, at(12), timedelta(minutes=30)), at(12))

    def test_next_free_overnight(self):
        booking = BookingFixture("Night", at(23), at(0, day=16), timedelta(minutes=10))
        self.assertEqual(
            next_free([booking], at(23, 30), timedelta(minutes=30)), at(0, 10, day=16)
        )

    def test_next_free_invalid_durations(self):
        for duration, cleanup in (
            (timedelta(0), timedelta(0)),
            (timedelta(minutes=-1), timedelta(0)),
            (timedelta(minutes=30), timedelta(minutes=-1)),
        ):
            with self.subTest(duration=duration, cleanup=cleanup):
                with self.assertRaises(ValueError):
                    next_free([], at(10), duration, cleanup)

    def test_offer_available_and_alternative(self):
        available = _offer(at(10), timedelta(minutes=30), at(10))
        alternative = _offer(at(10), timedelta(minutes=30), at(10, 10))
        self.assertIn("is available", available)
        self.assertIn("10:30", available)
        self.assertIn("Suggested interval:", alternative)
        self.assertIn("10:10", alternative)
        self.assertIn("10:40", alternative)
        self.assertIn("Confirmation is required", alternative)

    def test_offer_rejects_invalid_inputs(self):
        with self.assertRaises(ValueError):
            _offer(at(10), timedelta(0), at(10))
        with self.assertRaises(ValueError):
            _offer(at(10), timedelta(minutes=30), at(9))

    def test_offer_dates_across_midnight(self):
        result = _offer(at(23, 50), timedelta(minutes=30), at(23, 50))
        self.assertIn("15/09/2026 23:50", result)
        self.assertIn("16/09/2026 00:20", result)

    def test_board_pending_does_not_replace_original(self):
        bookings = [BookingFixture("B", at(12), at(13)), self.a]
        original = list(bookings)
        moves = [MoveFixture("Group A", at(10, 30))]
        result = board(bookings, moves)
        self.assertLess(result.index("- Group A:"), result.index("- B:"))
        self.assertIn("15/09/2026 09:00", result)
        self.assertIn("15/09/2026 10:10", result)
        self.assertIn("15/09/2026 10:30; not yet effective", result)
        self.assertEqual(bookings, original)
        self.assertEqual(moves[0].requested_start, at(10, 30))

    def test_board_empty(self):
        result = board([])
        self.assertIn("No effective bookings", result)
        self.assertIn("No pending move requests", result)


if __name__ == "__main__":
    unittest.main()
