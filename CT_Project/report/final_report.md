# Booking a Group Study Room — Final Report

Report assembled so far: member 4's sections 7, 8, and Appendix are included. Sections 1–6 await content from members 1–3; the source comments below indicate where that content belongs.

Current implementation note: the repository now also includes an English staff web app with browser storage and check-in/checkout/cleanup management. The datetime `BookingLog` model has been integrated with member 4's helpers and has three integration tests. The minute-based `Room` engine remains a separate API. The technical discussion below covers the datetime availability component; sections 1–6 and the flowcharts still need authoring before this is a complete submission. Former `report/sections/` source files are absent from the current working tree.

## 1. Team Members and Task Allocation

<!-- Source: sections/member1_problem_abstraction.md -->

## 2. Problem Definition

<!-- Source: sections/member1_problem_abstraction.md -->

## 3. Decomposition

<!-- Source: sections/member2_decomposition_patterns.md -->

## 4. Pattern Recognition

<!-- Source: sections/member2_decomposition_patterns.md; timeline: figures/ -->

## 5. Abstraction and Processing Rules

### 5.1. Data Model

<!-- Source: sections/member1_problem_abstraction.md -->

### 5.2. Booking Statuses

<!-- Source: sections/member1_problem_abstraction.md -->

### 5.3. Rules R1–R6

<!-- Source: sections/member3_rules_flowcharts.md -->

## 6. Flowcharts

### 6.1. Algorithm Flowchart

<!-- Source: sections/member3_rules_flowcharts.md; diagrams: flowcharts/ -->

### 6.2. User Flowchart

<!-- Source: sections/member3_rules_flowcharts.md; diagrams: flowcharts/ -->

## 7. Application

### 7.1. Objective

The Reply and update board component lets library staff view effective bookings, room readiness, and pending move requests in one place. When a requested interval is unavailable, it finds a sufficiently long continuous slot and prepares a suggested alternative.

### 7.2. Input Data and Integration Boundaries

Members 1–3 are responsible for managing bookings, calculating occupied intervals, and deciding move requests. Member 4 receives two separate lists:

- `effective_bookings`: bookings currently in effect.
- `pending_moves`: move requests awaiting confirmation, supplied for display.

In `src/booking.py`, `BookingView` and `PendingMoveView` describe the minimum required data through read-only Python Protocol interfaces. They do not replace the booking models maintained by the other members.

| Interface | Attribute | Meaning |
| --- | --- | --- |
| `BookingView` | `group: str` | Group name |
| `BookingView` | `start: datetime` | Start of room use |
| `BookingView` | `end: datetime` | End of room use, excluding cleanup |
| `BookingView` | `occupied: tuple[datetime, datetime]` | Occupied interval, including cleanup |
| `PendingMoveView` | `group: str` | Group requesting a move |
| `PendingMoveView` | `requested_start: datetime` | Proposed new start time |

Occupied intervals follow the half-open convention `[start, ready_time)`: the room is occupied at the start and available at the end. All timestamps in a schedule must follow the same timezone convention. The model layer is expected to validate `start < end <= ready_time`.

The datetime `Booking` model supplies these attributes, including `requested_start` for pending move display. `BookingLog` records and confirms requests, but callers remain responsible for selecting effective bookings and resolving move decisions. An unconfirmed proposed booking must not be included alongside its original booking in the effective list.

### 7.3. Implemented Functions

| Function | Processing | Result |
| --- | --- | --- |
| `ready_time(booking)` | Read the end of `occupied` | Room readiness after cleanup |
| `free_until(bookings, at)` | Check occupancy and find the next occupied start | `at` if occupied; the next booking start if free; `None` if no subsequent booking exists |
| `next_free(bookings, earliest, duration, cleanup)` | Sort occupied intervals and scan for a gap covering both use and cleanup | Earliest valid start at or after `earliest` |
| `_offer(requested_start, duration, suggested_start)` | Compare requested and suggested times | Availability or alternative-slot message requiring confirmation |
| `board(bookings, pending_moves)` | Display effective bookings chronologically and pending moves separately | A schedule string without modifying input data |

`next_free()` raises `ValueError` for a non-positive duration or negative cleanup. `_offer()` also rejects non-positive durations and suggested starts before the requested start. Availability calculations and replies do not confirm bookings automatically.

For n bookings, `ready_time()` takes O(1), `free_until()` takes O(n), and `next_free()` takes O(n log n). For m pending moves, `board()` takes O(n log n + m log m), excluding the length of the output text.

### 7.4. Applying the 15 September Scenario

The demo uses 2026 as a sample year because the problem statement does not specify one.

| Input | Value |
| --- | --- |
| Group A's original booking | 09:00–10:00 |
| Group A's projector cleanup | 10 minutes |
| Group A's occupied interval | [09:00, 10:10) |
| Group A's move request | Start at 10:30, awaiting confirmation |
| Group B's request | 10:00–10:30, lasting 30 minutes |

A's original booking remains effective while its move request is pending. Cleanup occupies the room until 10:10, so B cannot start at 10:00. Given only A's effective booking and assuming B needs no additional cleanup, `next_free()` returns 10:10. The reply suggests 10:10–10:40 for B.

`board()` displays the original 09:00–10:00 booking, readiness at 10:10, and the proposed 10:30 move marked as not yet effective. Staff can inspect this information without comparing the booking log against separate messages.

If the move is approved or another booking is added, members 1–3 must update the effective list before the functions calculate a new schedule. The 10:10–10:40 suggestion is valid only for the effective data supplied at calculation time.

### 7.5. Testing

The independent test suite in `tests/test_member4.py` uses fixture records so it does not depend on the implementations of members 1–3.

The 14 tests cover readiness including cleanup; occupied start/end boundaries; empty and unsorted schedules; the 10:10 suggestion for B; exact-fit gaps; cleanup for new requests; overlapping and adjacent bookings; past bookings; overnight intervals; invalid durations; available and alternative replies; dates across midnight; and preservation of original bookings while moves remain pending. Individual tests may contain several related cases.

Execution result: **14/14 tests passed** using Python 3.13. These results validate the member 4 component, not the integrated system.

## 8. Conclusion

Member 4 implements room readiness, gap searching, alternative-slot replies, and a schedule showing effective bookings alongside pending moves. In the problem scenario, accounting for the ten-minute projector cleanup prevents suggesting a start time that is too early for B.

Computational thinking is demonstrated by decomposing availability, slot searching, replies, and display into separate functions; abstracting bookings as occupied intervals; and applying one interval-scanning algorithm across different schedules.

The datetime component runs with sample data and is integrated with `BookingLog` for model/display compatibility. It does not enforce opening hours, persist data, or decide moves. Separately, the minute-based Python engine enforces operating rules, and the root web app provides a graphical interface, browser storage, and staff lifecycle actions. The Python APIs remain separate, and no shared staff database is implemented. Suggested slots must be checked against the current schedule before confirmation.

## Appendix

### A. Member 4 Files

- `src/booking.py`: the datetime booking model, booking log, two data interfaces, and five availability/display functions.
- `src/main.py`: the A/B scenario demo using `DemoBooking` and `DemoPendingMove`.
- `tests/test_member4.py`: independent tests using the standard-library `unittest` module.
- `tests/test_member1_member4_integration.py`: compatibility checks between the datetime model and availability/display functions.
- `report/final_report.md`: the assembled report so far; sections awaiting source content from members 1–3 remain pending.

### B. Running from the Repository Root

Requires Python 3.9 or later with no external dependencies. On Windows:

```powershell
py -3 -X utf8 -m CT_Project.src.main
py -3 -m unittest discover -s CT_Project/tests -v
```

On systems using the `python` command, replace `py -3` with `python`. The `-X utf8` option ensures consistent display of Unicode punctuation.

### C. Expected Key Results

- Effective booking: Group A, 15/09/2026 09:00–10:00.
- Room ready: 15/09/2026 10:10.
- Pending move: Group A, 15/09/2026 10:30; not yet effective.
- Group B: requested interval 10:00–10:30 unavailable; suggested interval 10:10–10:40.
- `free_until(bookings, 10:10)` returns `None` for the demo because there is no subsequent booking; this does not mean the room is unavailable.

### D. Final Report Assembly

Complete sections 1–6, including subsections 5.1–5.3, directly in this report. The source comments identify the former division of work; those section files are no longer present. Sections 7, 8, and the Appendix describe the availability component. Add the current web workflows, team details, flowcharts, and illustrations, and rerun the documented test suites before submission.

### E. Integration Notes

Member 4 does not decide booking statuses: callers must supply bookings whose effective statuses have already been resolved. These functions do not read messages, persist data, or approve moves. Approved moves must be reflected in the inputs before the next calculation. The team must agree on the attribute names and data types in the two Protocol interfaces when integrating code.
