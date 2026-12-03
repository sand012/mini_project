# Mini Project — Booking a Group Study Room

Apply computational thinking to design a group study room booking workflow for a library.

Full problem statement and task allocation for four members: [CT_Project/README.md](CT_Project/README.md).

## Directory Structure

```text
mini_project/
├── .gitignore
├── README.md
└── CT_Project/
    ├── README.md                         # Problem statement and task allocation
    ├── src/
    │   ├── __init__.py
    │   ├── booking.py                    # Booking data interfaces and workflow
    │   └── main.py                       # Entry point and scenario demo
    ├── data/
    │   └── .gitkeep                      # Sample booking data
    ├── tests/
    │   ├── .gitkeep
    │   └── test_member4.py               # Availability, reply, and board tests
    └── report/
        ├── final_report.md               # Member 4 included; awaiting members 1–3
        ├── sections/
        │   ├── member1_problem_abstraction.md
        │   ├── member2_decomposition_patterns.md
        │   ├── member3_rules_flowcharts.md
        │   └── member4_application_conclusion.md
        ├── flowcharts/
        │   └── .gitkeep                  # Algorithm and user flowcharts
        └── figures/
            └── .gitkeep                  # Timelines, illustrations, and output
```

## Work Allocation

| Member | Code in `CT_Project/src/booking.py` | Report sections |
| --- | --- | --- |
| 1 | `Booking`, status constants, `request()`, `add_confirmed()` | [Problem & Abstraction](CT_Project/report/sections/member1_problem_abstraction.md) |
| 2 | `Booking.occupied`, `overlap()`, `_conflicts()` | [Decomposition & Patterns](CT_Project/report/sections/member2_decomposition_patterns.md) |
| 3 | `request_move()`, `_what_if_pool()`, `_evaluate()`, `decide_move()` | [Rules & Flowcharts](CT_Project/report/sections/member3_rules_flowcharts.md) |
| 4 | `ready_time()`, `free_until()`, `next_free()`, `_offer()`, `board()` | [Application & Conclusion](CT_Project/report/sections/member4_application_conclusion.md) |

## Using the Structure

- Implement booking logic in `CT_Project/src/booking.py` and the scenario demo in `CT_Project/src/main.py`.
- Store sample data in `CT_Project/data/` and tests in `CT_Project/tests/`.
- Each member writes in the corresponding file under `report/sections/`.
- Store flowcharts in `report/flowcharts/` and illustrations in `report/figures/`.
- Member 4 assembles the report in `report/final_report.md`.

## Running the Member 4 Component

The member 4 component includes working logic, a demo, and 14 independent tests. The demo uses sample records in place of the models from members 1–3. The full application requires integration tests after the remaining components are merged.

Run from the repository root with Python 3.9 or later. No external dependencies are required:

```powershell
py -3 -X utf8 -m CT_Project.src.main
py -3 -m unittest discover -s CT_Project/tests -v
```

On systems using the `python` command, replace `py -3` with `python`.

Demo result: Group A's 09:00–10:00 booking remains effective while its move to 10:30 is pending. The room is ready at 10:10 after cleanup. Group B is offered 10:10–10:40 instead of 10:00–10:30.

Data interfaces and integration limitations are documented in the [member 4 report](CT_Project/report/sections/member4_application_conclusion.md).

## Working on Separate Branches

The merged datetime model now exposes `group`, `occupied`, and `requested_start` so member 1 records can be passed to member 4 functions. Three integration tests cover cleanup, pending-move display, and preservation of confirmation guards. The minute-based `Room` engine in `CT_Project/booking.py` remains a separate API with its own operating-hour rules; its records must not be passed directly to the datetime functions.

Member 4 works on `member4/reply-and-board`. Each member works on a separate branch. Before merging into the shared branch, align the data interfaces in `booking.py`, resolve conflicts, and rerun tests. Member 4 receives effective bookings with statuses already resolved by members 1–3, plus a separate list of pending move requests.
