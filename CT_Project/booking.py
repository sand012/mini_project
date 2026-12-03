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
