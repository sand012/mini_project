import unittest
from datetime import date
from booking import (Room, overlap, t, f, CONFIRMED, PENDING, CONFLICT,
                     REJECTED, REPLACED, setup)


class TestBooking(unittest.TestCase):
    def test_ready_time_includes_buffer(self):
        r, a, mv = setup()
        self.assertEqual(f(r.ready_time(t("09:30"))), "10:10")

    def test_pending_move_does_not_change_or_block(self):
        r, a, mv = setup()
        self.assertEqual(mv.status, PENDING)
        self.assertEqual(a.status, CONFIRMED)
        self.assertEqual(r.blockers((t("10:30"), t("11:30"))), [])

    def test_b_conflicts_before_move(self):
        r, a, mv = setup()
        b = r.get(3)
        self.assertEqual(b.status, CONFLICT)
        self.assertIn("10:10", b.note)

    def test_b_after_buffer_is_confirmed(self):
        r = Room(date(2026, 9, 15))
        r.request("A", "09:00", "10:00", buffer=10)
        b = r.request("B", "10:10", "10:30")
        self.assertEqual(b.status, CONFIRMED)

    def test_boundary_touching_is_not_overlap(self):
        self.assertFalse(overlap((t("10:00"), t("10:30")),
                                 (t("10:30"), t("11:00"))))

    def test_approve_move(self):
        r, a, mv = setup()
        r.decide_move(mv.id, True)
        self.assertEqual(a.status, REPLACED)
        self.assertEqual(mv.status, CONFIRMED)
        self.assertEqual(f(r.ready_time(t("10:30"))), "11:40")
        self.assertEqual(f(r.ready_time(t("09:30"))), "09:30")

    def test_reject_move(self):
        r, a, mv = setup()
        r.decide_move(mv.id, False)
        self.assertEqual(mv.status, REJECTED)
        self.assertEqual(a.status, CONFIRMED)
        self.assertEqual(f(r.ready_time(t("09:30"))), "10:10")

    def test_approve_move_confirms_conflicting_b(self):
        r, a, mv = setup()
        r.decide_move(mv.id, True)
        self.assertEqual(r.get(3).status, CONFIRMED)

    def test_reject_move_keeps_b_conflict(self):
        r, a, mv = setup()
        r.decide_move(mv.id, False)
        self.assertEqual(r.get(3).status, CONFLICT)
        self.assertEqual(r.get(3).note, "room busy until 10:10")

    def test_duplicate_pending_move_is_rejected(self):
        r, a, mv = setup()
        with self.assertRaises(ValueError):
            r.request_move(a.id, "12:00")
        self.assertEqual(len(r.bookings), 3)

    def test_move_cannot_replace_an_obsolete_original(self):
        r, a, mv = setup()
        a.status = REPLACED
        with self.assertRaises(ValueError):
            r.decide_move(mv.id, True)
        self.assertEqual(mv.status, PENDING)

    def test_chained_bookings_with_buffer(self):
        r = Room(date(2026, 9, 15))
        r.request("A", "09:00", "10:00", buffer=10)
        r.request("C", "10:10", "11:00", buffer=15)
        self.assertEqual(f(r.ready_time(t("09:30"))), "11:15")



class TestOperatingRules(unittest.TestCase):

    def setUp(self):
        self.r = Room(date(2026, 9, 15))

    def test_default_buffer_is_zero(self):
        a = self.r.request("A", "09:00", "10:00")
        self.assertEqual(a.buffer, 0)

    def test_no_mandatory_gap(self):
        self.r.request("A", "09:00", "10:00")
        b = self.r.request("B", "10:00", "10:30")
        self.assertEqual(b.status, CONFIRMED)

    def test_custom_buffer(self):
        self.r.request("A", "09:00", "10:00", buffer=5)
        b = self.r.request("B", "10:05", "10:30")
        self.assertEqual(b.status, CONFIRMED)

    def test_opening_boundary(self):
        b = self.r.request("A", "07:00", "08:00")
        self.assertEqual(b.status, CONFIRMED)

    def test_before_opening(self):
        with self.assertRaises(ValueError):
            self.r.request("A", "06:50", "08:00")

    def test_closing_boundary(self):
        b = self.r.request("A", "16:00", "17:00")
        self.assertEqual(b.status, CONFIRMED)

    def test_after_closing(self):
        with self.assertRaises(ValueError):
            self.r.request("A", "16:00", "17:30")

    def test_buffer_ends_at_closing(self):
        b = self.r.request("A", "16:00", "16:50", buffer=10)
        self.assertEqual(b.status, CONFIRMED)

    def test_buffer_exceeds_closing(self):
        with self.assertRaises(ValueError):
            self.r.request("A", "16:00", "17:00", buffer=10)

    def test_negative_buffer(self):
        with self.assertRaises(ValueError):
            self.r.request("A", "09:00", "10:00", buffer=-5)

    def test_invalid_interval(self):
        with self.assertRaises(ValueError):
            self.r.request("A", "10:00", "09:00")

    def test_saturday_booking(self):
        r = Room(date(2026, 9, 19))
        b = r.request("A", "09:00", "10:00")
        self.assertEqual(b.status, CONFIRMED)

    def test_sunday_booking(self):
        r = Room(date(2026, 9, 20))
        with self.assertRaises(ValueError):
            r.request("A", "09:00", "10:00")

    def test_move_outside_operating_hours(self):
        a = self.r.request("A", "09:00", "10:00", buffer=10)
        with self.assertRaises(ValueError):
            self.r.request_move(a.id, "16:00")

    def test_ready_before_opening(self):
        self.assertEqual(self.r.ready_time(t("06:00")), t("07:00"))

    def test_ready_at_closing(self):
        self.assertIsNone(self.r.ready_time(t("17:00")))

    def test_ready_after_closing(self):
        self.assertIsNone(self.r.ready_time(t("18:00")))

    def test_ready_sunday(self):
        r = Room(date(2026, 9, 20))
        self.assertIsNone(r.ready_time(t("09:00")))

    def test_occupied_until_closing(self):
        self.r.request("A", "16:00", "17:00")
        self.assertIsNone(self.r.ready_time(t("16:30")))


if __name__ == "__main__":
    unittest.main()
