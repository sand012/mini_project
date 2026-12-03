# Mini Project — Booking a Group Study Room

## Web app

StudyRoom is an English-language web application for library staff managing **one group study room**. Staff can create confirmed bookings, cancel bookings with a reason, approve or decline pending requests, record check-in and checkout, and confirm that cleanup is complete. Manual time editing and room transfers are not included.

### Run locally — instructions for the instructor

**Requirements:** Node.js 22 or later (with npm), and Git if using the clone command below. Internet access is needed to install dependencies. No API key, database setup, or environment file is required.

1. Clone the repository and enter its root directory:

   ```sh
   git clone https://github.com/sand012/mini_project.git
   cd mini_project
   ```

   Alternatively, select **Code → Download ZIP** on GitHub, extract the archive, and open a terminal in the extracted folder containing `package.json`.

2. Install the exact dependencies recorded in the lockfile and build the app:

   ```sh
   npm ci
   npm run build
   ```

3. Start the local server:

   ```sh
   npm start
   ```

4. Open **[http://localhost:5173](http://localhost:5173)** in a browser. Keep the terminal running while using the app. Press **Ctrl+C** in the terminal to stop the server.

To run the app again after the first setup, open a terminal in the project root and run `npm start`. After changing application files, run `npm run build` again and refresh the browser.

### September 15 scenario

The app opens the library scenario on **15 September 2026 at 09:30**:

- **Group A:** confirmed booking from 09:00 to 10:00, with 10 minutes to put away the projector. The room is ready at **10:10**.
- **Group A move request:** 10:30 to 11:30, awaiting staff approval. The original booking remains in effect while this request is pending.
- **Group B:** requests 10:00 to 10:30, conflicting with Group A's cleanup until 10:10.

Approve Group A's move under **Requests awaiting a decision** to replace its original booking and automatically recheck Group B's request. Group B then becomes confirmed. Declining the move keeps Group A's original booking and Group B's conflict unchanged.

**Management date** and **Processing time** determine the timestamp used for staff actions. To try check-in, checkout, and cleanup, select an appropriate processing time; check-in is allowed only within a confirmed booking's scheduled time. Cleanup must last at least the recorded number of minutes and requires staff confirmation before the room becomes free.

Click **Use current time** to open daily management with the real clock (UTC+7). Click **View 15 September** to return to the scenario. Scenario decisions and daily bookings are saved separately, so testing the scenario does not replace daily schedules.

### Tests

From the project root, run:

```sh
npm test
```

The 28 automated tests cover the original booking rules, the September scenario, operating hours, cancellation, check-in, checkout, cleanup, and backup validation.

### Storage and operating rules

- The room opens **Monday–Saturday, 07:00–17:00** and is closed on Sunday. Bookings and their cleanup must finish by 17:00.
- Cleanup is specific to each booking and defaults to zero. A booking may begin exactly when the previous occupied interval ends.
- Schedules and activity history are stored in **the current browser**, with no shared server database or staff login. Clearing browser storage removes that browser's saved schedules.
- Use **Export backup** and **Import backup** to save or restore the workspace currently open.
- The app is served locally; it does not need a hosting deployment. The optional Google font requires an internet connection and falls back to system fonts when unavailable.

See [WEB_APP.md](WEB_APP.md) for implementation details. The original Python project and reports are retained in [CT_Project](CT_Project/).

## Original Python project and report

Apply computational thinking to design a group study room booking workflow for a library.

Full problem statement and task allocation for four members: [CT_Project/README.md](CT_Project/README.md).

## Directory Structure

```text
mini_project/
├── .gitignore
├── README.md
├── package.json                        # Web app commands and dependencies
├── package-lock.json                   # Reproducible dependency installation
├── index.html                          # English staff interface
├── staff.css                           # Application styling
├── styles.input.css                    # Tailwind input
├── tailwind.config.cjs                 # Design tokens
├── src/                                # Browser app and booking logic
├── scripts/                            # Build and localhost server
├── tests/                              # JavaScript business-rule tests
├── WEB_APP.md                          # Web app implementation notes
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
