import unittest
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
        r = Room()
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

    def test_chained_bookings_with_buffer(self):
        r = Room()
        r.request("A", "09:00", "10:00", buffer=10)
        r.request("C", "10:10", "11:00", buffer=15)
        self.assertEqual(f(r.ready_time(t("09:30"))), "11:15")


if __name__ == "__main__":
    unittest.main()
