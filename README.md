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

   On Windows PowerShell, use `npm.cmd` in place of `npm` if script execution is disabled.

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

The 32 automated tests cover the original booking rules, the September scenario, operating hours, cancellation, check-in, checkout, cleanup, backup validation, and workspace recovery.

### Storage and operating rules

- The room opens **Monday–Saturday, 07:00–17:00** and is closed on Sunday. Bookings and their cleanup must finish by 17:00.
- Cleanup is specific to each booking and defaults to zero. A booking may begin exactly when the previous occupied interval ends.
- Schedules and activity history are stored in **the current browser**, with no shared server database or staff login. Clearing browser storage removes that browser's saved schedules.
- Use **Export backup** and **Import backup** to save or restore the workspace currently open.
- The app is served locally; it does not need a hosting deployment. The optional Google font requires an internet connection and falls back to system fonts when unavailable.

The browser entry point is [src/app.js](src/app.js); staff workflows are implemented in [src/staff.js](src/staff.js), using the rules in [src/booking.js](src/booking.js). The original Python project and reports are retained in [CT_Project](CT_Project/).

## Python Project and Report

A computational thinking project for managing **one library group study room**. The Python implementation tracks effective bookings, cleanup time, conflicting requests, and pending booking moves so staff can see when the room is ready for the next group.

### Requirements

- Python 3.9 or later; standard library only.
- Git, if cloning the repository.

No third-party packages, API keys, database setup, or environment files are required. The Python components provide command-line demos and tests alongside the web app described above.

### Run Locally

Clone the repository and enter its root directory:

```sh
git clone https://github.com/sand012/mini_project.git
cd mini_project
```

Alternatively, download and extract the ZIP from GitHub, then open a terminal in the folder containing this README.

Run the booking engine demo:

```sh
python -X utf8 -m CT_Project.booking
```

This prints three independent versions of the September scenario: the move is pending, approved, or rejected.

Run the availability and staff-reply demo:

```sh
python -X utf8 -m CT_Project.src.main
```

This displays Group A's effective booking, its pending move, the cleanup completion time, and an alternative interval for Group B using fixture records.

On Windows, replace `python` with `py -3` if needed. Run all commands from the repository root. The `-X utf8` option ensures consistent display of Unicode punctuation.

### September 15 Scenario

The examples use **15 September 2026**, with **09:30** as the booking engine's status-board time. The original problem specifies September 15 without a year; 2026 is sample data.

- **Group A:** confirmed from 09:00 to 10:00, with 10 minutes of projector cleanup. Its occupied interval is **[09:00, 10:10)**.
- **Group A's move request:** 10:30 to 11:30, awaiting a staff decision. The original booking stays effective while the move is pending.
- **Group B:** requests 10:00 to 10:30, conflicting with A's cleanup.

In the booking engine, approving A's move replaces its original booking, confirms the move, and automatically rechecks conflicting requests. B then becomes confirmed for 10:00–10:30. Rejecting the move preserves A's original booking and B's conflict.

In the separate availability demo, only A's original booking is supplied as effective. The earliest alternative for B's 30-minute request is **10:10–10:40**. This is a suggestion requiring confirmation; the pending move does not reserve 10:30.

### Implementation and Rules

The repository currently contains two separate Python APIs:

| Component | Responsibilities | Constraints |
| --- | --- | --- |
| [CT_Project/booking.py](CT_Project/booking.py) | Minute-based `Room` engine: booking requests, conflict checks, pending moves, staff decisions, conflict rechecks, and status boards | One room per day; Monday–Saturday, 07:00–17:00; booking and cleanup must finish by closing |
| [CT_Project/src/booking.py](CT_Project/src/booking.py) | Datetime-based `Booking` and `BookingLog`, status definitions, readiness, gap searching, suggested replies, and display | Callers supply effective bookings and pending moves separately; availability helpers do not enforce opening hours or decide moves |

Both APIs represent occupied time as a half-open interval including cleanup. A new booking may begin exactly when the previous occupied interval ends. Cleanup defaults to zero and is specific to each booking.

In the `Room` engine, only `CONFIRMED` bookings block time. Pending moves leave the original booking in effect until approved. Requests that overlap confirmed occupied time receive `CONFLICT` status.

The datetime `BookingLog` records pending requests and explicitly confirms them through `add_confirmed()`. That method validates status transitions but does not check schedule conflicts. Its model is covered by integration tests with the availability/display functions; the two APIs are not yet unified.

The Python components hold booking data in memory and do not provide persistent storage, a graphical interface, or concurrent staff access. The web app separately stores schedules in the current browser.

### Tests

Run both test suites from the repository root:

```sh
python -m unittest discover -s CT_Project -p test_booking.py -v
python -m unittest discover -s CT_Project/tests -v
```

On Windows, `py -3` can replace `python`.

The current suites contain **48 tests**:

| Test file | Tests | Coverage |
| --- | --- | --- |
| `CT_Project/test_booking.py` | 31 | Booking engine, cleanup boundaries, pending moves, approval/rejection, conflict rechecks, operating hours, and closed days |
| `CT_Project/tests/test_member4.py` | 14 | Readiness, gap searching, replies, occupied boundaries, overnight intervals, invalid inputs, and pending-move display |
| `CT_Project/tests/test_member1_member4_integration.py` | 3 | Datetime booking model with availability/display functions, pending moves, and confirmation guards |

## Repository Structure

```text
mini_project/
├── .gitignore
├── README.md
├── package.json                        # Web app commands and dependencies
├── package-lock.json
├── index.html                          # Staff interface
├── staff.css
├── styles.input.css
├── tailwind.config.cjs
├── src/                                # Browser app and booking logic
├── scripts/                            # Build and local server
├── tests/                              # JavaScript tests
└── CT_Project/
    ├── README.md                         # Original scenario and team allocation
    ├── booking.py                        # Minute-based booking engine and demo
    ├── test_booking.py                   # Booking engine tests
    ├── src/
    │   ├── __init__.py
    │   ├── booking.py                    # Datetime model and availability helpers
    │   └── main.py                       # Availability and staff-reply demo
    ├── data/
    │   └── .gitkeep                      # Placeholder for sample data
    ├── tests/
    │   ├── .gitkeep
    │   ├── test_member4.py
    │   └── test_member1_member4_integration.py
    └── report/
        ├── final_report.md               # Partially assembled report
        ├── flowcharts/
        │   └── .gitkeep                  # Placeholder for flowcharts
        └── figures/
            └── .gitkeep                  # Placeholder for illustrations
```

## Team Allocation and Report

See [CT_Project/README.md](CT_Project/README.md) for the original problem and the planned four-member allocation. That allocation describes the intended division of work; use the implementation table above to locate the current APIs.

The [final report](CT_Project/report/final_report.md) currently includes member 4's application, conclusion, and appendix. Sections 1–6 remain incomplete. Some report references describe an earlier project layout, including member section files that are no longer present; the report still needs reconciliation with the current source code.

Store sample data in `CT_Project/data/`, flowcharts in `CT_Project/report/flowcharts/`, and illustrations in `CT_Project/report/figures/`. Update the assembled report as the remaining work is completed.
