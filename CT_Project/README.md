# Booking a Group Study Room

## Problem

Apply computational thinking to design a workflow that meets the needs described in your chosen scenario.

### Scenario 1: Booking a Group Study Room

The library has one group study room. When a booking request arrives, staff check the booking log and its notes, then reply to the requester.

On 15 September, Group A has booked the room from **09:00 to 10:00** and needs another **10 minutes** to put away the projector. Group A has asked to move its booking to **10:30**, and the request is awaiting confirmation. Meanwhile, Group B wants to book the room from **10:00 to 10:30**.

Staff want to see which booking is in effect and when the room will be ready for the next group without having to compare the log with their messages each time.

## Planned Task Allocation for Four Members

The table records the original division of work. The current repository contains a web app at the repository root and two separate Python APIs; see the [root README](../README.md) for setup and current implementation boundaries.

| Member | Coding sub-problems | Current components | Report sections |
| --- | --- | --- | --- |
| 1 | 1. Receive request<br>2. Record status | `src/booking.py`: `Booking`, status constants, `BookingLog.request()`, `BookingLog.add_confirmed()` | Section 1: Team members<br>Section 2: Problem Definition<br>Sections 5.1–5.2: Data model, statuses |
| 2 | 3. Compute occupied time<br>4. Check conflicts | `booking.py`: `Booking.occupied`, `overlap()`, `Room.blockers()` | Section 3: Decomposition<br>Section 4: Pattern Recognition, timeline |
| 3 | 5. Handle pending moves | `booking.py`: `Room.request_move()`, `Room.decide_move()`, `Room.recheck_conflicts()` | Section 5.3: Processing rules<br>Section 6: Algorithm flowchart and user flowchart |
| 4 | 6. Reply and update board | `src/booking.py`: `ready_time()`, `free_until()`, `next_free()`, `_offer()`, `board()` | Section 7: Application<br>Section 8: Conclusion<br>Appendix<br>Final report assembly |
