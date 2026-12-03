## 3. Decomposition

### 3.1. Overview

Decomposition is a computational thinking technique that
breaks a complex problem into smaller and more manageable
sub-problems.

The group study room booking system is divided into six
sub-problems:

| Step | Sub-problem | Purpose |
| --- | --- | --- |
| 1 | Receive request | Collect booking information and validate operating conditions. |
| 2 | Record status | Maintain booking information and status. |
| 3 | Compute occupied time | Determine the actual period during which the room is unavailable. |
| 4 | Check conflicts | Detect overlapping occupied intervals. |
| 5 | Handle pending moves | Process requests to change existing bookings. |
| 6 | Reply and update board | Display booking status and room availability. |

Member 2 is responsible for computing occupied time
and detecting booking conflicts.

These operations provide the foundation for determining
room availability and evaluating booking requests.

### 3.2. Operating Constraints

The system applies the following operating constraints:

| Constraint | Description |
| --- | --- |
| Opening time | 07:00 |
| Closing time | 17:00 |
| Operating days | Monday to Saturday |
| Closed day | Sunday |
| Default buffer | 0 minutes |
| Additional buffer | Specified individually for each booking |
| Minimum booking gap | No mandatory gap |
| Room scope | One room per operating date |

The entire occupied interval, including any additional
buffer, must fall within the operating hours.

A booking may end exactly at 17:00 if its buffer does
not extend beyond the closing time.

These constraints also apply to rescheduling requests.

### 3.3. Compute Occupied Time

#### Problem description

The scheduled study time does not always represent the
entire period during which the room is unavailable.

Some groups may require additional time to clean the
room or put away equipment after their booking.

According to Rule R2, the actual occupied interval is:

    Occupied interval = [start, end + buffer)

The buffer is specific to each booking and defaults to
zero minutes.

There is no mandatory 10-minute separation between
consecutive bookings.

#### Input

- Booking start time.
- Booking end time.
- Booking-specific buffer in minutes.

The system represents time as integer minutes from
midnight to simplify calculations and comparisons.

#### Processing

1. Obtain the booking start time.
2. Obtain the booking end time.
3. Add the specified buffer to the end time.
4. Return the occupied interval.

#### Output

A tuple containing the start time and adjusted end time.

The interval is half-open: the starting point is included,
while the ending point is excluded.

Another booking may begin exactly when the previous
occupied interval ends.

#### Example 1: Booking with a buffer

Group A books the room from 09:00 to 10:00 and requires
10 additional minutes to put away the projector.

    Start = 9 * 60 = 540
    End = 10 * 60 = 600
    Buffer = 10

    Occupied = [540, 610)

The room is unavailable from 09:00 to 10:10.

#### Example 2: Booking without a buffer

Group B requests the room from 10:00 to 10:30.

    Start = 600
    End = 630
    Buffer = 0

    Occupied = [600, 630)

No additional time is added because Group B does not
specify a cleanup buffer.

#### Pseudocode

    FUNCTION ComputeOccupiedTime(booking)
        start = booking.start
        end = booking.end + booking.buffer
        RETURN (start, end)
    END FUNCTION

#### Python implementation

```python
@property
def occupied(self):
    return (self.start, self.end + self.buffer)
```

The occupied property calculates the adjusted interval
without modifying the original booking information.

This approach supports different cleanup requirements
without imposing unnecessary waiting periods.

### 3.4. Validate Operating Conditions

Before accepting a booking or rescheduling request,
the system validates the requested occupied interval.

According to Rule R6, the room operates from 07:00
to 17:00.

According to Rule R7, the room operates from Monday
to Saturday and remains closed on Sunday.

#### Input

- Operating date.
- Requested start time.
- Requested end time.
- Additional buffer.

#### Processing

1. Check whether the operating date is Sunday.
2. Reject negative buffer values.
3. Ensure the start time is not earlier than 07:00.
4. Ensure the end time is later than the start time.
5. Ensure the end time plus buffer does not exceed 17:00.

#### Pseudocode

    FUNCTION ValidateBooking(date, start, end, buffer)

        IF date is Sunday
            RAISE invalid booking error
        END IF

        IF buffer < 0
            RAISE invalid buffer error
        END IF

        IF start < 420 OR start >= end
            RAISE invalid time error
        END IF

        IF end + buffer > 1020
            RAISE closing time error
        END IF

    END FUNCTION

#### Python implementation

```python
OPEN_TIME = 7 * 60
CLOSE_TIME = 17 * 60
```

```python
def is_open_day(self):
    return self.date.weekday() != 6

def validate_booking(self, start, end, buffer=0):
    if not self.is_open_day():
        raise ValueError("Room is closed on Sunday")

    if buffer < 0:
        raise ValueError("Buffer cannot be negative")

    if not OPEN_TIME <= start < end:
        raise ValueError("Invalid booking time")

    if end + buffer > CLOSE_TIME:
        raise ValueError("Booking must finish by 17:00")
```

The weekday method returns zero for Monday and six
for Sunday.

The validation method raises ValueError when an
operating constraint is violated.

Invalid requests are rejected before being added
to the booking list.

### 3.5. Check Conflicts

#### Problem description

After validating the operating conditions and computing
the occupied interval, the system checks whether the
requested interval overlaps with existing bookings.

According to Rule R1, only CONFIRMED bookings block
the room.

Pending, conflicting, rejected and replaced bookings
do not independently reserve the room.

#### Interval comparison

Let A and B represent two occupied intervals:

    A = [startA, endA)
    B = [startB, endB)

The intervals overlap when both conditions are true:

    startA < endB
    startB < endA

The ending values already include the corresponding
booking buffers.

#### Python implementation

```python
def overlap(a, b) -> bool:
    return a[0] < b[1] and b[0] < a[1]
```

Strict inequalities are used because adjacent occupied
intervals are valid.

Using less-than-or-equal comparisons would incorrectly
reject bookings that only touch at their boundaries.

#### Checking existing bookings

The blockers method applies the overlap condition
to the booking list maintained by the Room class.

#### Input

- Requested occupied interval, represented by span.
- Existing booking list.
- Optional booking ID, represented by ignore.

The ignore parameter allows the original booking to
be excluded when evaluating its proposed replacement.

#### Processing

1. Examine every existing booking.
2. Consider only bookings with CONFIRMED status.
3. Skip the booking whose ID matches ignore.
4. Compare its occupied interval with the requested span.
5. Collect all overlapping confirmed bookings.

#### Output

A list containing all conflicting confirmed bookings.

An empty list indicates that no confirmed booking
conflicts with the requested interval.

#### Pseudocode

    FUNCTION Blockers(span, ignore)

        conflicts = empty list

        FOR each booking IN bookings

            IF booking.status != CONFIRMED
                CONTINUE
            END IF

            IF booking.id == ignore
                CONTINUE
            END IF

            IF Overlap(span, booking.occupied)
                ADD booking TO conflicts
            END IF

        END FOR

        RETURN conflicts

    END FUNCTION

#### Python implementation

```python
def blockers(self, span, ignore=None) -> List[Booking]:
    return [b for b in self.bookings
            if b.status == CONFIRMED and b.id != ignore
            and overlap(span, b.occupied)]
```

The list comprehension returns bookings that satisfy
all three conflict detection conditions.

The blockers method implements the responsibility
originally assigned to _conflicts().

### 3.6. Relationship Between Sub-problems

Operating validation, occupied time calculation and
conflict detection are closely related.

Operating validation ensures that a request complies
with the opening hours and operating days.

Occupied time calculation determines the actual period
during which the room would be unavailable.

Conflict detection compares this period with existing
confirmed bookings.

```mermaid
flowchart TD
    A[Receive booking request] --> B{Operating day?}
    B -->|No| C[Reject request]
    B -->|Yes| D{Valid time and buffer?}
    D -->|No| C
    D -->|Yes| E[Compute occupied interval]
    E --> F[Initialize conflict list]
    F --> G{More bookings?}
    G -->|Yes| H{Confirmed and not ignored?}
    H -->|No| G
    H -->|Yes| I{Intervals overlap?}
    I -->|Yes| J[Add booking to conflict list]
    J --> G
    I -->|No| G
    G -->|No| K[Return conflict list]
    K --> L{Conflict list empty?}
    L -->|Yes| M[Confirm new booking]
    L -->|No| N[Record CONFLICT status]
```

The diagram illustrates the new booking workflow.
Pending move requests are processed separately.

Separating these operations improves readability,
reusability, testing and maintenance.

### 3.7. Algorithm Complexity

| Component | Time Complexity | Space Complexity |
| --- | --- | --- |
| is_open_day() | O(1) | O(1) |
| validate_booking() | O(1) | O(1) |
| Booking.occupied | O(1) | O(1) |
| overlap() | O(1) | O(1) |
| blockers() | O(n) | O(k) |

Where:

- n is the number of existing bookings.
- k is the number of conflicting bookings.

Operating validation requires a fixed number of checks.

Occupied time calculation requires one addition.

Interval comparison requires two comparisons.

The blockers method examines each booking once and
stores only conflicting confirmed bookings.

No sorting or nested loops are required for this method.

## 4. Pattern Recognition

### 4.1. Overview

Pattern recognition identifies similarities and recurring
relationships between different instances of a problem.

Although bookings may have different starting times,
ending times, buffers and statuses, the same interval
comparison algorithm can be applied.

The recurring patterns are:

- Every booking has a start time and an end time.
- Additional cleanup time is booking-specific.
- The default buffer is zero.
- Only CONFIRMED bookings block the room.
- Overlapping occupied intervals cause conflicts.
- Adjacent occupied intervals do not cause conflicts.
- Pending moves do not automatically replace confirmed bookings.
- Every request must comply with operating constraints.

### 4.2. Common Interval Patterns

Let A and B represent occupied intervals, including
their respective buffers.

| Pattern | Interval A | Interval B | Conflict |
| --- | --- | --- | --- |
| B occurs before A | 09:00-10:10 | 08:00-08:40 | No |
| B occurs after A | 09:00-10:10 | 10:20-11:00 | No |
| Adjacent intervals | 09:00-10:10 | 10:10-10:30 | No |
| Partial overlap | 09:00-10:10 | 10:00-10:30 | Yes |
| B contained in A | 09:00-10:10 | 09:15-09:45 | Yes |
| A contained in B | 09:00-10:10 | 08:30-11:00 | Yes |
| Identical intervals | 09:00-10:10 | 09:00-10:10 | Yes |

All these patterns can be handled using one condition:

    Conflict = (startA < endB) AND (startB < endA)

A single reusable condition is more efficient and
consistent than implementing a separate algorithm
for every possible interval relationship.

### 4.3. Booking Timeline

#### Case 1: Original confirmed booking

Group A has a confirmed booking from 09:00 to 10:00
with a 10-minute projector cleanup buffer.

    Group A:
    09:00                  10:00  10:10
      |======================|++++|
             Study time       Buffer

    Room ready: 10:10

The occupied interval is [09:00, 10:10).

#### Case 2: Group B requests 10:00-10:30

Group B has no additional buffer.

    Group A:
    09:00                  10:00  10:10
      |======================|++++|

    Group B:
                           10:00        10:30
                             |============|

    Conflict: 10:00-10:10

The occupied intervals are:

    A = [540, 610)
    B = [600, 630)

Applying the overlap condition:

    540 < 630 AND 600 < 610
    True AND True

    Result: Conflict

Group B overlaps with the cleanup period of Group A
and receives the CONFLICT status.

#### Case 3: Group B starts at 10:10

    Group A:
    09:00                  10:00  10:10
      |======================|++++|

    Group B:
                                  10:10        10:30
                                    |============|

    Result: No conflict

The occupied intervals are:

    A = [540, 610)
    B = [610, 630)

Applying the overlap condition:

    540 < 630 AND 610 < 610
    True AND False

    Result: No conflict

Group B can begin exactly when the previous occupied
interval ends, provided no other confirmed booking
blocks the requested interval.

#### Case 4: Consecutive bookings without buffers

Consider two bookings without additional cleanup time.

    Group A:
    09:00                  10:00
      |======================|

    Group B:
                           10:00        10:30
                             |============|

The occupied intervals are:

    A = [540, 600)
    B = [600, 630)

Applying the overlap condition:

    540 < 630 AND 600 < 600
    True AND False

    Result: No conflict

This demonstrates that consecutive bookings do not
require a mandatory 10-minute separation.

### 4.4. Rescheduling Patterns

#### Scenario 1: Pending move

Group A requests to move its booking to 10:30.

The proposed booking preserves its original duration
of 60 minutes and its original buffer of 10 minutes.

| Booking | Study Time | Buffer | Status |
| --- | --- | --- | --- |
| Original A | 09:00-10:00 | 10 | CONFIRMED |
| Proposed A | 10:30-11:30 | 10 | PENDING |
| Group B | 10:00-10:30 | 0 | CONFLICT |

Only the original confirmed booking blocks the room.

The proposed move does not reserve the new interval
while it remains pending.

At 09:30, the room becomes available at 10:10.

#### Scenario 2: Staff approves the move

The original booking becomes REPLACED.

The proposed booking becomes CONFIRMED.

The system rechecks conflicting booking requests.

    Group B:
    10:00        10:30
      |============|

    Group A:
                 10:30                  11:30  11:40
                   |======================|++++|

The occupied intervals are:

    B = [600, 630)
    A = [630, 700)

Applying the overlap condition:

    600 < 700 AND 630 < 630
    True AND False

    Result: No conflict

Group B becomes CONFIRMED because its occupied interval
ends exactly when Group A's new booking begins.

At 09:30, the room is immediately available.

The consecutive confirmed bookings occupy the room
from 10:00 until 11:40.

#### Scenario 3: Staff rejects the move

The original Group A booking remains CONFIRMED.

The proposed booking becomes REJECTED.

Group B remains in CONFLICT because its requested
interval still overlaps with the original booking.

At 09:30, the room becomes available at 10:10.

### 4.5. Operating Time Patterns

The room operates within the interval:

    [07:00, 17:00)

In minutes from midnight:

    [420, 1020)

The occupied interval of every accepted booking must
remain within these boundaries.

#### Case 1: Opening boundary

    Booking = 07:00-08:00
    Buffer = 0
    Occupied = [420, 480)

    Result: Valid

#### Case 2: Before opening

    Booking = 06:50-08:00
    Buffer = 0

    Start = 410
    410 < 420

    Result: Invalid

#### Case 3: Buffer ends at closing time

    Booking = 16:00-16:50
    Buffer = 10

    Occupied end = 1010 + 10 = 1020

    Result: Valid

#### Case 4: Buffer exceeds closing time

    Booking = 16:00-17:00
    Buffer = 10

    Occupied end = 1020 + 10 = 1030

    Result: Invalid

Although the scheduled study time ends at 17:00,
the cleanup period exceeds the operating hours.

#### Case 5: Sunday

    Operating date = 2026-09-20
    Weekday = 6
    Booking = 09:00-10:00

    Result: Invalid

The request is rejected regardless of whether the
requested interval falls within the normal operating
hours.

### 4.6. Boundary Test Cases

#### Booking conflict cases

| Test | Booking A | Buffer A | Booking B | Buffer B | Expected |
| --- | --- | --- | --- | --- | --- |
| TC01 | 09:00-10:00 | 10 | 10:00-10:30 | 0 | Conflict |
| TC02 | 09:00-10:00 | 10 | 10:10-10:30 | 0 | No conflict |
| TC03 | 09:00-10:00 | 10 | 10:09-10:30 | 0 | Conflict |
| TC04 | 09:00-10:00 | 0 | 10:00-10:30 | 0 | No conflict |
| TC05 | 09:00-10:00 | 0 | 08:30-09:00 | 0 | No conflict |
| TC06 | 09:00-10:00 | 0 | 08:30-09:00 | 5 | Conflict |
| TC07 | 09:00-10:00 | 5 | 10:05-10:30 | 0 | No conflict |
| TC08 | 09:00-10:00 | 15 | 10:10-10:30 | 0 | Conflict |
| TC09 | 09:00-10:00 | 10 | 09:15-09:45 | 0 | Conflict |

#### Operating constraint cases

| Test | Day | Booking | Buffer | Expected |
| --- | --- | --- | --- | --- |
| TC10 | Monday | 07:00-08:00 | 0 | Valid |
| TC11 | Monday | 06:50-08:00 | 0 | Invalid |
| TC12 | Tuesday | 16:00-17:00 | 0 | Valid |
| TC13 | Tuesday | 16:00-17:00 | 10 | Invalid |
| TC14 | Wednesday | 16:00-16:50 | 10 | Valid |
| TC15 | Thursday | 16:00-17:30 | 0 | Invalid |
| TC16 | Friday | 17:00-18:00 | 0 | Invalid |
| TC17 | Saturday | 09:00-10:00 | 0 | Valid |
| TC18 | Sunday | 09:00-10:00 | 0 | Invalid |
| TC19 | Monday | 09:00-10:00 | -5 | Invalid |
| TC20 | Monday | 10:00-09:00 | 0 | Invalid |

These cases describe expected outcomes for the
identified booking patterns and operating constraints.

### 4.7. Testing and Verification

The system uses the Python unittest framework to
verify its booking logic.

The automated test suite is organized into two groups:

| Test group | Number of tests |
| --- | --- |
| Original booking and rescheduling tests | 10 |
| Additional operating rule tests | 19 |
| Total | 29 |

The test suite covers:

- Booking-specific buffers.
- Consecutive bookings without mandatory gaps.
- Overlapping occupied intervals.
- Pending booking requests.
- Approved and rejected rescheduling requests.
- Opening and closing time boundaries.
- Cleanup periods extending beyond closing time.
- Saturday and Sunday operating conditions.
- Negative buffers and reversed intervals.
- Rescheduling outside operating hours.
- Room availability before opening and after closing.

The automated tests can be executed using:

    python3 -m unittest -v test_booking

#### Application verification

The demonstration program can be executed using:

    python3 booking.py

The observed demonstration results are:

| Scenario | Group A | Group B | Ready time at 09:30 |
| --- | --- | --- | --- |
| Pending move | Original booking confirmed | CONFLICT | 10:10 |
| Approved move | New booking confirmed | CONFIRMED | 09:30 |
| Rejected move | Original booking confirmed | CONFLICT | 10:10 |

All three observed demonstration scenarios match
their expected behavior.

### 4.8. Benefits and Limitations

The decomposition and pattern recognition approaches
allow the system to reuse a small number of operations
across different booking scenarios.

The main benefits are:

- Reduced repetition in conflict detection.
- Support for booking-specific cleanup requirements.
- No unnecessary mandatory waiting period.
- Consistent validation of operating constraints.
- Clear distinction between confirmed and pending bookings.
- Support for conflict re-evaluation after rescheduling.
- Improved readability, testing and maintainability.

The current implementation models one room for one
operating date.

It does not provide a centralized multi-room or
multi-date booking calendar.

The time conversion function assumes correctly
formatted time inputs.

The operating date is supplied when constructing
a Room object and defaults to the current date.

Invalid operating conditions are handled through
ValueError exceptions.

When no further room availability exists within the
operating day, ready_time returns None.

These limitations define the scope of the current
implementation and provide opportunities for future
development.
