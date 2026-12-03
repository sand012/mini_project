BUFFER_TIME = 10


def to_minutes(time):
    hour, minute = time.split(":")
    return int(hour) * 60 + int(minute)


def to_time(minutes):
    hour = minutes // 60
    minute = minutes % 60
    return f"{hour:02d}:{minute:02d}"


class Booking:
    def __init__(self, booking_id, group, date, start, end,
                 status="confirmed"):
        self.booking_id = booking_id
        self.group = group
        self.date = date
        self.start = to_minutes(start)
        self.end = to_minutes(end)
        self.status = status

    @property
    def occupied(self):
        return self.start, self.end + BUFFER_TIME


def overlap(a, b):
    start_a, end_a = a
    start_b, end_b = b

    return start_a < end_b and start_b < end_a


class BookingSystem:
    def __init__(self):
        self.bookings = []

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
"""Group study room booking: core status board (Topic 1, 15 September).

Python 3, standard library only. One room, one day.
Rules: R1 only CONFIRMED blocks the room; R2 occupied = [start, end+buffer),
half-open; R3 move requests are PENDING until staff decides; R4 a request
overlapping a CONFIRMED booking is CONFLICT; R5 ready time and board.
"""
from dataclasses import dataclass
from typing import List, Optional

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

    def __init__(self):
        self.bookings: List[Booking] = []
        self._next_id = 1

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
        s = t(new_start)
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
            hit = self.blockers(req.occupied, ignore=req.replaces)
            if hit:
                raise ValueError("cannot approve: overlaps booking %d"
                                 % hit[0].id)
            self.get(req.replaces).status = REPLACED
            req.status = CONFIRMED
        else:
            req.status = REJECTED
        return req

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
        return self.free_until(now)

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
        lines.append("Ready for next group: " + f(self.ready_time(now)))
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
    r = Room()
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
