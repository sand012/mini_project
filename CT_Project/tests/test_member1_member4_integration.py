"""Check the merged datetime booking model against member 4 functions."""

import unittest
from datetime import datetime, timedelta

from CT_Project.src.booking import (
    BookingLog, CONFIRMED, PENDING, board, free_until, next_free, ready_time,
)


class ModelAndBoardIntegrationTests(unittest.TestCase):
    def setUp(self):
        self.log = BookingLog()
        self.start = datetime(2026, 9, 15, 9)
        self.a = self.log.request(
            "Group A", self.start, self.start + timedelta(hours=1), 10
        )
        self.log.add_confirmed(self.a.booking_id)

    def test_real_model_cleanup_and_alternative(self):
        requested = self.start + timedelta(hours=1)
        expected = requested + timedelta(minutes=10)
        self.assertEqual(ready_time(self.a), expected)
        self.assertEqual(free_until([self.a], requested), requested)
        self.assertEqual(next_free([self.a], requested, timedelta(minutes=30)), expected)

    def test_pending_move_is_displayed_without_replacing_original(self):
        proposed = self.start + timedelta(hours=1, minutes=30)
        move = self.log.request(
            "Group A", proposed, proposed + timedelta(hours=1), 10,
            replaces_id=self.a.booking_id,
        )
        effective = [b for b in self.log.bookings.values() if b.status == CONFIRMED]
        pending = [b for b in self.log.bookings.values()
                   if b.status == PENDING and b.replaces_id is not None]
        result = board(effective, pending)
        self.assertIn("Group A: 15/09/2026 09:00", result)
        self.assertIn("room ready: 15/09/2026 10:10", result)
        self.assertIn("15/09/2026 10:30; not yet effective", result)
        self.assertEqual(self.a.status, CONFIRMED)
        self.assertEqual(move.status, PENDING)
        self.assertEqual(move.replaces_id, self.a.booking_id)

    def test_existing_confirmation_guards_are_preserved(self):
        with self.assertRaises(ValueError):
            self.log.add_confirmed(self.a.booking_id)
        with self.assertRaises(KeyError):
            self.log.add_confirmed("missing")
        self.assertEqual(self.a.status, CONFIRMED)
