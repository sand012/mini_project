from booking import Booking, BookingSystem, overlap, to_time


system = BookingSystem()

a = Booking("A01", "Group A", "15/09",
            "09:00", "10:00")

system.bookings.append(a)

print("===== TEST BOOKING.OCCUPIED =====")

start, end = a.occupied

print("Group:", a.group)
print("Booking time:", to_time(a.start), "-", to_time(a.end))
print("Occupied time:", to_time(start), "-", to_time(end))

assert a.occupied == (540, 610)

print("Result: PASS")


print("\n===== TEST OVERLAP =====")

assert overlap((540, 610), (600, 640)) == True
assert overlap((540, 610), (610, 650)) == False
assert overlap((540, 610), (550, 580)) == True
assert overlap((540, 610), (500, 540)) == False
assert overlap((540, 610), (500, 650)) == True
assert overlap((540, 610), (540, 610)) == True

print("All 6 overlap tests: PASS")


print("\n===== TEST CONFLICTS =====")

test_cases = [
    ("10:00", "10:30", "15/09", True),
    ("10:10", "10:40", "15/09", False),
    ("10:09", "10:39", "15/09", True),
    ("10:11", "10:41", "15/09", False),
    ("08:30", "09:00", "15/09", True),
    ("08:20", "08:50", "15/09", False),
    ("08:20", "08:51", "15/09", True),
    ("09:15", "09:45", "15/09", True),
    ("09:00", "10:00", "16/09", False)
]

passed = 0

for i, (start, end, date, expected) in enumerate(test_cases, 1):
    request = Booking("B01", "Group B", date,
                      start, end, "pending")

    conflicts = system._conflicts(request)
    result = bool(conflicts)

    if result == expected:
        status = "PASS"
        passed += 1
    else:
        status = "FAIL"

    if result:
        message = "Conflict"
    else:
        message = "No conflict"

    print(f"TC{i:02d}: {date} | {start}-{end} | {message} | {status}")


print("\n===== TEST PENDING BOOKING =====")

a.status = "pending"

request = Booking("B01", "Group B", "15/09",
                  "09:00", "10:00", "pending")

assert system._conflicts(request) == []

print("Pending booking ignored: PASS")


print("\n===== TEST RESCHEDULE =====")

a.status = "confirmed"

request = Booking("A01", "Group A", "15/09",
                  "09:30", "10:30", "pending")

assert system._conflicts(request, exclude_id="A01") == []

print("Original booking excluded: PASS")


print("\n===== TEST SUMMARY =====")
print(f"Occupied time: 1/1")
print(f"Overlap: 6/6")
print(f"Conflicts: {passed}/9")
print("Pending booking: 1/1")
print("Reschedule: 1/1")
print(f"Total: {passed + 9}/18 tests passed")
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

    def test_chained_bookings_with_buffer(self):
        r = Room()
        r.request("A", "09:00", "10:00", buffer=10)
        r.request("C", "10:10", "11:00", buffer=15)
        self.assertEqual(f(r.ready_time(t("09:30"))), "11:15")


if __name__ == "__main__":
    unittest.main()
