## 3. Decomposition

### 3.1. Overview

Decomposition is a computational thinking technique that
breaks a complex problem into smaller, manageable sub-problems.

The group study room booking problem is divided into six
sub-problems:

| Step | Sub-problem | Purpose |
| --- | --- | --- |
| 1 | Receive request | Collect booking information. |
| 2 | Record status | Identify the current booking status. |
| 3 | Compute occupied time | Calculate the actual period during which the room is unavailable. |
| 4 | Check conflicts | Detect overlapping occupied periods. |
| 5 | Handle pending moves | Process requests to change existing bookings. |
| 6 | Reply and update board | Communicate results and display room availability. |

Member 2 is responsible for Steps 3 and 4.

### 3.2. Compute Occupied Time

The actual occupied time of a booking includes both the
scheduled study time and the mandatory cleanup period.

The system applies a fixed 10-minute buffer after every
booking. Therefore, consecutive bookings must be separated
by at least 10 minutes.

#### Input

- Booking start time.
- Booking end time.
- Buffer time: 10 minutes.

#### Processing

1. Convert the start and end times into minutes from midnight.
2. Add the buffer time to the booking end time.
3. Return the start time and the adjusted end time.

#### Output

An occupied interval represented by:

    Occupied interval = [Start, End + 10)

The interval includes its starting point but excludes its
ending point. The room becomes available at the adjusted
ending time.

#### Example

Group A has a confirmed booking from 09:00 to 10:00.

    Start = 9 * 60 = 540
    End = 10 * 60 = 600
    Buffer = 10
    Occupied interval = [540, 610)

Therefore, the room is occupied from 09:00 to 10:10.

#### Pseudocode

    FUNCTION ComputeOccupiedTime(booking)
        start = booking.start
        end = booking.end + BUFFER_TIME
        RETURN (start, end)
    END FUNCTION

#### Python implementation

```python
BUFFER_TIME = 10

@property
def occupied(self):
    return self.start, self.end + BUFFER_TIME
```

The occupied property calculates the adjusted interval
without modifying the original booking start and end times.

### 3.3. Check Conflicts

After calculating the occupied interval, the system checks
whether a new booking request conflicts with any existing
confirmed booking.

Two occupied intervals overlap when both conditions are true:

    Start_A < End_B
    Start_B < End_A

Here, End_A and End_B are the adjusted ending times,
including the mandatory 10-minute buffer.

#### Input

- A new booking request.
- A list of existing bookings.
- An optional booking ID to exclude during rescheduling.

#### Processing

1. Calculate the occupied interval of the new request.
2. Examine each existing booking.
3. Ignore bookings on different dates.
4. Ignore bookings that are not confirmed.
5. Exclude the original booking when checking a reschedule.
6. Compare the occupied intervals.
7. Collect all conflicting bookings.

#### Output

A list containing all conflicting confirmed bookings.

An empty list indicates that no conflict has been detected.

#### Pseudocode

    FUNCTION Overlap(intervalA, intervalB)
        RETURN intervalA.start < intervalB.end
           AND intervalB.start < intervalA.end
    END FUNCTION

    FUNCTION CheckConflicts(request, bookings, exclude_id)
        conflicts = empty list

        FOR each booking IN bookings
            IF booking.date != request.date
                CONTINUE
            END IF

            IF booking.status != "confirmed"
                CONTINUE
            END IF

            IF booking.id == exclude_id
                CONTINUE
            END IF

            IF Overlap(booking.occupied, request.occupied)
                ADD booking TO conflicts
            END IF
        END FOR

        RETURN conflicts
    END FUNCTION

#### Python implementation

```python
def overlap(a, b):
    start_a, end_a = a
    start_b, end_b = b

    return start_a < end_b and start_b < end_a
```

```python
def _conflicts(self, request, exclude_id=None):
    conflicts = []

    for booking in self.bookings:
        if booking.date != request.date:
            continue

        if booking.status != "confirmed":
            continue

        if booking.booking_id == exclude_id:
            continue

        if overlap(booking.occupied, request.occupied):
            conflicts.append(booking)

    return conflicts
```

The overlap function compares two occupied intervals,
while the _conflicts method applies this comparison to
the list of existing bookings.

### 3.4. Relationship Between the Sub-problems

Steps 3 and 4 are connected because conflict detection
depends on the actual occupied time rather than only
the scheduled study time.

```mermaid
flowchart TD
    A[Booking information] --> B[Compute occupied time]
    B --> C[Include 10-minute buffer]
    C --> D[Check existing confirmed bookings]
    D --> E[Compare occupied intervals]
    E --> F{Overlap detected?}
    F -->|Yes| G[Record conflicting booking]
    F -->|No| H[No conflict with this booking]
    G --> I[Return conflict list after all comparisons]
    H --> I
```

This separation makes the system easier to implement,
test, maintain and extend.

### 3.5. Algorithm Complexity

| Component | Time Complexity | Space Complexity |
| --- | --- | --- |
| Booking.occupied | O(1) | O(1) |
| overlap() | O(1) | O(1) |
| _conflicts() | O(n) | O(k) |

Where:

- n is the number of existing bookings.
- k is the number of conflicting bookings.

The conflict detection algorithm examines each existing
booking once. It does not require sorting or nested loops.

## 4. Pattern Recognition

### 4.1. Overview

Pattern recognition identifies similarities and recurring
relationships between different cases.

Although booking requests may have different starting
times, ending times and statuses, the same interval
comparison rule can be applied to detect conflicts.

The system recognizes the following recurring patterns:

- Every booking requires a 10-minute buffer.
- Only confirmed bookings occupy the room.
- Bookings on different dates do not conflict.
- Overlapping occupied intervals cause conflicts.
- Adjacent occupied intervals do not cause conflicts.
- A pending reschedule does not automatically replace
  the original confirmed booking.

### 4.2. Common Interval Patterns

Let A and B represent two occupied intervals, including
their respective buffer times.

| Pattern | Interval A | Interval B | Conflict |
| --- | --- | --- | --- |
| B occurs before A | 09:00-10:10 | 08:00-08:40 | No |
| B occurs after A | 09:00-10:10 | 10:20-11:00 | No |
| Adjacent intervals | 09:00-10:10 | 10:10-10:50 | No |
| Partial overlap | 09:00-10:10 | 10:00-10:40 | Yes |
| B is contained in A | 09:00-10:10 | 09:15-09:55 | Yes |
| A is contained in B | 09:00-10:10 | 08:30-11:10 | Yes |
| Identical intervals | 09:00-10:10 | 09:00-10:10 | Yes |

All these patterns can be handled using a single condition:

    Conflict = (Start_A < End_B) AND (Start_B < End_A)

Strict inequalities are used because a booking may begin
exactly when the previous occupied interval ends.

Using less-than-or-equal comparisons would incorrectly
reject valid adjacent intervals.

### 4.3. Booking Timeline

#### Case 1: Original Confirmed Booking

Group A has a confirmed booking from 09:00 to 10:00.
The room requires another 10 minutes for cleanup.

    Group A:
    09:00                  10:00  10:10
      |======================|++++|
             Study time       Buffer

    Room ready: 10:10

The room remains unavailable until 10:10.

#### Case 2: Group B Requests 10:00-10:30

    Group A:
    09:00                  10:00  10:10
      |======================|++++|

    Group B:
                           10:00        10:30  10:40
                             |============|++++|

    Conflict: 10:00-10:10

The requested study time of Group B overlaps with
the cleanup period of Group A.

The occupied intervals are:

    A = [540, 610)
    B = [600, 640)

Applying the overlap condition:

    540 < 640 AND 600 < 610
    True AND True
    Result: Conflict

#### Case 3: Group B Starts at 10:10

    Group A:
    09:00                  10:00  10:10
      |======================|++++|

    Group B:
                                  10:10        10:40  10:50
                                    |============|++++|

    Result: No conflict

The occupied intervals are:

    A = [540, 610)
    B = [610, 650)

Applying the overlap condition:

    540 < 650 AND 610 < 610
    True AND False
    Result: No conflict

Group B can start at 10:10 if no other confirmed booking
conflicts with its requested occupied interval.

#### Case 4: Pending Reschedule

Group A requests to move its booking to 10:30.

While the request is awaiting confirmation, the original
booking remains effective.

| Booking | Scheduled Time | Status | Occupies Room |
| --- | --- | --- | --- |
| Original Group A | 09:00-10:00 | Confirmed | Yes |
| Proposed Group A | Starts at 10:30 | Pending | No |
| Group B | 10:00-10:30 | Requested | No |

Therefore, the original occupied interval of Group A
remains 09:00-10:10.

Group B's requested time still conflicts with the
original confirmed booking.

If Group A's move is approved and its original 60-minute
duration is preserved, the proposed occupied interval
becomes 10:30-11:40.

Group B's requested occupied interval is 10:00-10:40.
These intervals also overlap, from 10:30 to 10:40.

This demonstrates why the system must recalculate
conflicts whenever a reschedule is approved.

### 4.4. Boundary Cases

The mandatory buffer creates important boundary cases.

Assume Group A has a confirmed booking from 09:00 to 10:00.

| Test | Group B Booking | Expected Result |
| --- | --- | --- |
| TC01 | 10:00-10:30 | Conflict |
| TC02 | 10:10-10:40 | No conflict |
| TC03 | 10:09-10:39 | Conflict |
| TC04 | 10:11-10:41 | No conflict |
| TC05 | 08:30-09:00 | Conflict |
| TC06 | 08:20-08:50 | No conflict |
| TC07 | 08:20-08:51 | Conflict |
| TC08 | 09:15-09:45 | Conflict |
| TC09 | 09:00-10:00 on another date | No conflict |

These cases demonstrate that the buffer rule applies
regardless of whether the requested booking occurs
before or after an existing booking.

A gap of nine minutes is insufficient, while a gap of
exactly ten minutes is valid.

### 4.5. Testing and Verification

The implemented functions were tested using test_booking.py.

| Test Category | Passed | Total |
| --- | --- | --- |
| Occupied time | 1 | 1 |
| Interval overlap | 6 | 6 |
| Conflict detection | 9 | 9 |
| Pending booking | 1 | 1 |
| Reschedule exclusion | 1 | 1 |
| Total | 18 | 18 |

Test result: 18/18 passed (100%).

The results confirm that the implemented functions handle
the tested interval patterns, boundary conditions,
booking statuses and reschedule exclusions correctly.

### 4.6. Benefits and Limitations

Recognizing common booking patterns allows the system
to use one reusable conflict detection rule instead of
implementing separate conditions for every possible case.

The approach:

- Reduces repeated logic.
- Improves consistency.
- Simplifies testing and maintenance.
- Enforces the mandatory cleanup period.
- Supports multiple existing bookings.

The current implementation assumes valid input times
and bookings that do not cross midnight. Input validation
and complete rescheduling workflows are outside the
scope of these three functions.

