# Booking a Group Study Room

## Problem

Apply computational thinking to design a workflow that meets the needs described in your chosen scenario.

### Scenario 1: Booking a Group Study Room

The library has one group study room. When a booking request arrives, staff check the booking log and its notes, then reply to the requester.

On 15 September, Group A has booked the room from **09:00 to 10:00** and needs another **10 minutes** to put away the projector. Group A has asked to move its booking to **10:30**, and the request is awaiting confirmation. Meanwhile, Group B wants to book the room from **10:00 to 10:30**.

Staff want to see which booking is in effect and when the room will be ready for the next group without having to compare the log with their messages each time.

## Task Allocation for Four Members

| Member | Coding sub-problems | Components in `booking.py` | Report sections |
| --- | --- | --- | --- |
| 1 | 1. Receive request<br>2. Record status | `Booking`, status constants, `request()`, `add_confirmed()` | Section 1: Team members<br>Section 2: Problem Definition<br>Sections 5.1–5.2: Data model, statuses |
| 2 | 3. Compute occupied time<br>4. Check conflicts | `Booking.occupied`, `overlap()`, `_conflicts()` | Section 3: Decomposition<br>Section 4: Pattern Recognition, timeline |
| 3 | 5. Handle pending moves | `request_move()`, `_what_if_pool()`, `_evaluate()`, `decide_move()` | Section 5.3: Rules R1–R6<br>Section 6: Algorithm flowchart and user flowchart |
| 4 | 6. Reply and update board | `ready_time()`, `free_until()`, `next_free()`, `_offer()`, `board()` | Section 7: Application<br>Section 8: Conclusion<br>Appendix<br>Final report assembly |
