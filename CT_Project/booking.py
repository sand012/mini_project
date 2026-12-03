"""Group study room booking: core status board (Topic 1, 15 September).

Python 3, standard library only. One room, one day.
Rules: R1 only CONFIRMED blocks the room; R2 occupied = [start, end+buffer),
half-open; R3 move requests are PENDING until staff decides; R4 a request
overlapping a CONFIRMED booking is CONFLICT; R5 ready time and board.
R6 operating hours: 07:00-17:00, including buffer.
R7 operating days: Monday-Saturday, closed on Sunday.
"""
from dataclasses import dataclass
from datetime import date
from typing import List, Optional

OPEN_TIME = 7 * 60
CLOSE_TIME = 17 * 60

# Step 2: status constants
CONFIRMED, PENDING, CONFLICT, REJECTED, REPLACED = (
    "CONFIRMED", "PENDING", "CONFLICT", "REJECTED", "REPLACED")


def t(hhmm: str) -> int:
    """Convert 'HH:MM' to minutes from 00:00."""
    h, m = hhmm.split(":")
    return int(h) * 60 + int(m)


def f(minutes: int) -> str:
    """Convert minutes from 00:00 to 'HH:MM'."""
    return "%02d:%02d" % divmod(minutes, 60)


@dataclass
class Booking:
    """Step 2: record status of one booking or request."""
    id: int
    group: str
    start: int
    end: int
    buffer: int = 0
    status: str = CONFIRMED
    replaces: Optional[int] = None
    note: str = ""

    @property
    def occupied(self):
        """Step 3, R2: the room is occupied in [start, end + buffer)."""
        return (self.start, self.end + self.buffer)


def overlap(a, b) -> bool:
    """Step 4, R2: half-open overlap of two (start, end) pairs.
    Touching at a boundary is NOT an overlap."""
    return a[0] < b[1] and b[0] < a[1]


class Room:
    """One room, one day. Holds the booking list (the single source of truth)."""

    def __init__(self, booking_date=None):
        self.date = booking_date or date.today()
        self.bookings: List[Booking] = []
        self._next_id = 1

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

    def get(self, bid: int) -> Booking:
        for b in self.bookings:
            if b.id == bid:
                return b
        raise KeyError("no booking with id %s" % bid)

    def _add(self, group, start, end, buffer, status, replaces=None, note=""):
        b = Booking(self._next_id, group, t(start), t(end), buffer,
                    status, replaces, note)
        self._next_id += 1
        self.bookings.append(b)
        return b

    def blockers(self, span, ignore=None) -> List[Booking]:
        """Step 4, R1/R2: CONFIRMED bookings whose occupied time overlaps span.
        Only CONFIRMED blocks the room; 'ignore' is a booking id to skip."""
        return [b for b in self.bookings
                if b.status == CONFIRMED and b.id != ignore
                and overlap(span, b.occupied)]

    def request(self, group, start, end, buffer=0) -> Booking:
        """Step 1, R4: new request. CONFIRMED if free, else CONFLICT with the
        time the room is busy until."""
        self.validate_booking(t(start), t(end), buffer)
        span = (t(start), t(end) + buffer)
        hit = self.blockers(span)
        if not hit:
            return self._add(group, start, end, buffer, CONFIRMED)
        busy = max(b.occupied[1] for b in hit)
        return self._add(group, start, end, buffer, CONFLICT,
                         note="room busy until " + f(busy))

    def request_move(self, bid, new_start) -> Booking:
        """Step 1, R3: move request keeps the old length and buffer. It is
        PENDING: shown separately, blocks nothing, old booking stays in force."""
        old = self.get(bid)
        if old.status != CONFIRMED:
            raise ValueError("only a CONFIRMED booking can be moved")
        if any(b.status == PENDING and b.replaces == bid for b in self.bookings):
            raise ValueError("this booking already has a pending move")
        s = t(new_start)
        self.validate_booking(s, s + old.end - old.start, old.buffer)
        return self._add(old.group, new_start, f(s + old.end - old.start),
                         old.buffer, PENDING, replaces=old.id,
                         note="move request for booking %d" % old.id)

    def decide_move(self, bid, approve) -> Booking:
        """Step 5, R3: staff decision. Approve: old REPLACED, request CONFIRMED.
        Reject: request REJECTED, old unchanged. On approve the old booking is
        ignored when checking conflicts (its own time is being released)."""
        req = self.get(bid)
        if req.status != PENDING or req.replaces is None:
            raise ValueError("booking %d is not a pending move" % bid)
        if approve:
            if self.get(req.replaces).status != CONFIRMED:
                raise ValueError("the original booking is no longer confirmed")
            self.validate_booking(req.start, req.end, req.buffer)
            hit = self.blockers(req.occupied, ignore=req.replaces)
            if hit:
                raise ValueError("cannot approve: overlaps booking %d"
                                 % hit[0].id)
            self.get(req.replaces).status = REPLACED
            req.status = CONFIRMED
        else:
            req.status = REJECTED
        self.recheck_conflicts()
        return req

    def recheck_conflicts(self):
        """Step 5, R4: re-run R4 for every CONFLICT request, in id order.
        No overlap left -> CONFIRMED; still overlapping -> refresh the
        'busy until' note. A request confirmed here blocks later ones."""
        for b in [x for x in self.bookings if x.status == CONFLICT]:
            hit = self.blockers(b.occupied)
            if hit:
                b.note = "room busy until " + f(max(h.occupied[1] for h in hit))
            else:
                b.status, b.note = CONFIRMED, ""

    def free_until(self, x) -> int:
        """Step 6, R5: earliest time >= x not inside any CONFIRMED occupied
        interval. Chains through back-to-back bookings."""
        moved = True
        while moved:
            moved = False
            for b in self.bookings:
                if b.status == CONFIRMED and b.occupied[0] <= x < b.occupied[1]:
                    x = b.occupied[1]
                    moved = True
        return x

    def ready_time(self, now) -> int:
        """Step 6, R5: when the room is ready for the next group."""
        if not self.is_open_day() or now >= CLOSE_TIME:
            return None

        ready = self.free_until(max(now, OPEN_TIME))
        return ready if ready < CLOSE_TIME else None

    def board(self, now_str) -> str:
        """Step 6, R3/R5: one status board. In effect, ready time, pending."""
        now = t(now_str)
        lines = ["Status board at " + now_str, "-" * 44, "In effect:"]
        eff = sorted((b for b in self.bookings if b.status == CONFIRMED),
                     key=lambda b: b.start)
        for b in eff:
            extra = " (+%d min buffer)" % b.buffer if b.buffer else ""
            lines.append("  #%d %s %s-%s%s" % (b.id, b.group, f(b.start),
                                              f(b.end), extra))
        if not eff:
            lines.append("  none")
        ready = self.ready_time(now)
        if ready is None:
            lines.append("Ready for next group: Closed")
        else:
            lines.append("Ready for next group: " + f(ready))
        lines.append("Waiting for staff:")
        waiting = [b for b in self.bookings if b.status in (PENDING, CONFLICT)]
        for b in waiting:
            lines.append("  %-8s #%d %s %s-%s  %s" % (
                b.status, b.id, b.group, f(b.start), f(b.end), b.note))
        if not waiting:
            lines.append("  none")
        return "\n".join(lines)


def setup():
    """The 15 September starting state: A 09:00-10:00 with 10 min buffer, and
    a pending move of A to 10:30 and a request from B for 10:00-10:30."""
    r = Room(date(2026, 9, 15))
    a = r.request("A", "09:00", "10:00", buffer=10)
    mv = r.request_move(a.id, "10:30")
    r.request("B", "10:00", "10:30")
    return r, a, mv


if __name__ == "__main__":
    NOW = "09:30"
    r, a, mv = setup()
    print("Scenario 1: move request pending")
    print(r.board(NOW), "\n")
    r, a, mv = setup()
    r.decide_move(mv.id, True)
    print("Scenario 2: staff approves the move")
    print(r.board(NOW), "\n")
    r, a, mv = setup()
    r.decide_move(mv.id, False)
    print("Scenario 3: staff rejects the move")
    print(r.board(NOW))
