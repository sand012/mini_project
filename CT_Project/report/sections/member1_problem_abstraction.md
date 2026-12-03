
# Member 1 — Problem Abstraction, Booking Record, and Status Model

This section covers the first two steps of the group study room workflow:
**receive a booking request** and **record its status**. It defines the
`Booking` entity, the status model, and the responsibilities of the operations
`request()` and `add_confirmed()`. The corresponding source code is implemented
in `src/booking.py`.

## 1. Team Members and Responsibilities

| Member   | Main responsibility                                                                                                                                           | Workflow steps / report parts                                                         |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Member 1 | Receive requests, define the booking record, maintain booking status, and implement `Booking`, the status constants, `request()`, and `add_confirmed()` | Steps 1–2; Section 2 (Problem Definition); Sections 5.1–5.2 (data model and states) |
| Member 2 | Compute occupied time and check conflicts; implement `Booking.occupied`, `overlap()`, and `_conflicts()`                                                | Section 3 (Decomposition); Section 4 (Pattern Recognition and timeline)               |
| Member 3 | Handle pending moves; implement `request_move()`, `_what_if_pool()`, `_evaluate()`, and `decide_move()`                                               | Section 5.3 (Rules R1–R6); Section 6 (Flowcharts)                                    |
| Member 4 | Reply and update the board; implement `ready_time()`, `free_until()`, `next_free()`, `_offer()`, and `board()`                                      | Sections 7–8 (Application and Conclusion); Appendix; final report assembly           |

## 2. Problem Definition

### 2.1 Context

The library owns **one group study room**. Booking requests arrive through
messages or at the counter. Staff currently read the booking log together with
separate notes and messages, decide whether a request can be accepted, and then
reply to the requester. The room also needs a short clean-up period between
groups; for example, Group A needs 10 extra minutes to put away a projector.

### 2.2 Current process and pain points

The current process is manual:

1. Staff receive a request containing a group name and a requested time range.
2. Staff check the booking log for existing bookings and check notes for
   special conditions such as clean-up time or a pending change.
3. Staff reply to the requester and update the log.

This process is error-prone because the booking log and the message thread are
not kept in one consistent place. In the 15 September case:

- Group A has a confirmed booking from **09:00 to 10:00** and needs **10 extra
  minutes** to put away the projector, so the room is effectively occupied until
  **10:10**.
- Group A has requested to move its booking to **10:30**, and that request is
  still awaiting confirmation.
- Group B wants to book the room from **10:00 to 10:30**.

Staff must determine which booking is currently in effect, whether Group B can
be accepted, and when the room will actually be ready. They want to answer these
questions without comparing the log with messages each time.

### 2.3 Goal

Design a booking record and status model that:

- records every request in a single booking log;
- distinguishes a request that is still pending from a booking that is in effect;
- represents a move request without losing the original booking;
- computes the room-ready time including clean-up time;
- allows staff to confirm a request and update its status consistently; and
- supports later availability checks so that confirmed bookings cannot silently
  overlap.

### 2.4 Inputs and outputs

| Type   | Description                                                                                                                             |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| Input  | Group name, requested start time, requested end time, optional clean-up time, notes, and an optional reference to a booking being moved |
| Input  | Staff decision to confirm or reject a pending request                                                                                   |
| Output | A booking record with a unique identifier and a status                                                                                  |
| Output | The booking currently in effect at a given time                                                                                         |
| Output | The room-ready time, calculated from the booking end time plus its clean-up time                                                        |
| Output | A conflict or rejection message when a request cannot be confirmed                                                                      |

### 2.5 Scope and assumptions

**In scope:** receiving a request, storing it, confirming it, recording its
status, and exposing the effective booking and room-ready time for one room.

**Out of scope:** payment, user authentication, multiple rooms, automatic
notification delivery, and optimisation of the overall schedule.

**Assumptions:**

- All bookings in the example belong to the same day.
- The clean-up buffer is added after the requested end time, not before the
  start time.
- A move request is stored as a new pending booking linked to the original
  booking; if the move is confirmed, the original booking is cancelled.
- A move keeps the original duration unless the requester explicitly supplies a
  different end time.
- Only pending requests can be confirmed. Confirmed or cancelled bookings cannot
  be confirmed again.

### 2.6 Success criteria

The design is successful if staff can, from the booking log alone:

1. see that Group A's original 09:00–10:00 booking is confirmed;
2. see that Group A's 10:30 move is still pending and does not yet reserve the
   room;
3. see that the room is ready at 10:10 for the original booking, not at 10:00;
4. detect that Group B's 10:00–10:30 request conflicts with the original
   booking's clean-up period; and
5. confirm or reject each request without creating an inconsistent status.

## 5.1 Data Model

The model has two entities: a `Booking`, which represents one request, and a
`BookingLog`, which stores all bookings and provides the operations that record
requests and change their status.

### 5.1.1 Booking entity

| Field              | Type           | Meaning                                                     |
| ------------------ | -------------- | ----------------------------------------------------------- |
| `booking_id`     | string         | Unique identifier, for example `B001`                     |
| `group_name`     | string         | Name of the group making the request                        |
| `start`          | datetime       | Requested start time                                        |
| `end`            | datetime       | Requested end time                                          |
| `buffer_minutes` | integer        | Clean-up time after `end`; `0` when not needed          |
| `status`         | string         | One of the status constants in Section 5.2                  |
| `note`           | string         | Free-text note, such as "projector clean-up"                |
| `replaces_id`    | string or null | Identifier of the booking that this request intends to move |
| `created_at`     | datetime       | Time at which the request was recorded                      |

The **effective end** of a booking is `end + buffer_minutes`. This value, not
`end`, determines when the room becomes ready for the next group. Computing this
value and using it for conflict checks belongs to the availability step handled
by Member 2.

### 5.1.2 Booking log and operations

`BookingLog` keeps all booking records in one place. Member 1 defines the two
operations that record and change status:

| Operation                     | Responsibility            | Effect                                                                                           |
| ----------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------ |
| `request(...)`              | Receive a request         | Creates a new booking with a unique identifier and status `PENDING`; does not reserve the room |
| `add_confirmed(booking_id)` | Record staff confirmation | Changes a `PENDING` booking to `CONFIRMED`; rejects any other starting status                |

The operations deliberately keep two concerns separate:

- `request()` records the request exactly as received.
- `add_confirmed()` changes the status only after staff have accepted the
  request. Availability and conflict checking are performed as a separate step
  before confirmation.

### 5.1.3 Applying the model to 15 September

Assuming the moved booking keeps the same one-hour duration, the booking log
contains the following records:

| Booking  | Group   | Requested time | Effective end | Status        | In effect?                           |
| -------- | ------- | -------------- | ------------- | ------------- | ------------------------------------ |
| `B001` | Group A | 09:00–10:00   | 10:10         | `CONFIRMED` | Yes                                  |
| `B002` | Group A | 10:30–11:30   | 11:40         | `PENDING`   | No, awaiting confirmation            |
| `B003` | Group B | 10:00–10:30   | 10:30         | `PENDING`   | No, conflicts with `B001` clean-up |

With this model, staff can see from one place that Group A's original booking is
in effect until 10:10, that the move is not yet in effect, and that Group B
cannot be confirmed at 10:00 because it overlaps the 10:00–10:10 clean-up
period.

## 5.2 Booking Status Model

### 5.2.1 Status constants

| Constant      | Meaning                                                              |
| ------------- | -------------------------------------------------------------------- |
| `PENDING`   | Request has been received and recorded but does not reserve the room |
| `CONFIRMED` | Staff have accepted the request; it is in effect for its time range  |
| `ACTIVE`    | The group is currently using the room                                |
| `COMPLETED` | Use has finished, including the clean-up buffer                      |
| `CANCELLED` | Booking was withdrawn or superseded by a confirmed move              |
| `REJECTED`  | Staff refuse a pending request                                       |

`COMPLETED`, `CANCELLED`, and `REJECTED` are final states.

### 5.2.2 Status definitions and transitions

| Status        | Enters this status when                                                  | May move to                                |
| ------------- | ------------------------------------------------------------------------ | ------------------------------------------ |
| `PENDING`   | `request()` is called                                                  | `CONFIRMED`, `REJECTED`, `CANCELLED` |
| `CONFIRMED` | `add_confirmed()` is called on a pending booking                       | `ACTIVE`, `CANCELLED`                  |
| `ACTIVE`    | The confirmed start time is reached or staff check the group in          | `COMPLETED`, `CANCELLED`               |
| `COMPLETED` | The effective end time has passed                                        | Final                                      |
| `CANCELLED` | The requester or staff cancels it, or a replacement booking is confirmed | Final                                      |
| `REJECTED`  | Staff reject a request, for example because of a conflict                | Final                                      |

```mermaid
stateDiagram-v2
    [*] --> PENDING: request()
    PENDING --> CONFIRMED: add_confirmed()
    PENDING --> REJECTED: reject
    PENDING --> CANCELLED: cancel
    CONFIRMED --> ACTIVE: start / check in
    CONFIRMED --> CANCELLED: cancel or replaced
    ACTIVE --> COMPLETED: effective end reached
    ACTIVE --> CANCELLED: cancel
    COMPLETED --> [*]
    CANCELLED --> [*]
    REJECTED --> [*]
```

### 5.2.3 Status invariants

The following invariants keep the log consistent:

1. A new request always starts as `PENDING`.
2. Only a `PENDING` booking can become `CONFIRMED`.
3. Only `CONFIRMED` and `ACTIVE` bookings reserve the room or block another
   confirmation.
4. A move request is a new `PENDING` booking with `replaces_id` pointing to the
   original booking. Until it is confirmed, the original booking remains in
   effect.
5. When a move is confirmed, the original booking becomes `CANCELLED`.
6. Final states (`COMPLETED`, `CANCELLED`, `REJECTED`) cannot transition again.
7. The room-ready time is always `end + buffer_minutes`, never just `end`.
