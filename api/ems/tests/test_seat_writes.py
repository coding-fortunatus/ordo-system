"""Seat rows are written with one COPY and cleared with one DELETE, so a big
slot's allocation isn't spent building ORM objects and SQL."""
import datetime as dt

from django.db import connection
from django.test.utils import CaptureQueriesContext

from ems.models import SeatArrangement
from ems.utils import clear_seat_arrangements, clear_slot_allocation, save_seat_arrangements
from tenancy.testcases import SchoolTestCase

from .helpers import enrol, make_class, make_course, make_hall

DAY = dt.date(2026, 8, 17)


class SeatWriteTests:
    def setUp(self):
        super().setUp()
        self.cls = make_class(3)
        self.course = make_course("ACC 111")
        self.hall = make_hall("Hall A", 5, 5)
        self.students = enrol(self.cls, ["M001", "M002", "M003"])

    def seat(self, student, seat, date=DAY, period="AM"):
        return SeatArrangement(
            date=date, period=period, student_id=student.id, seat_number=seat,
            hall_id=self.hall.id, course_id=self.course.id, cls_id=self.cls.id,
        )


class SaveSeatArrangementsTests(SeatWriteTests, SchoolTestCase):
    def test_every_field_is_stored_including_an_unplaced_student(self):
        a, b, c = self.students
        save_seat_arrangements([self.seat(a, 1), self.seat(b, 3), self.seat(c, None)])

        stored = set(
            SeatArrangement.objects.values_list(
                "date", "period", "student_id", "seat_number", "hall_id", "course_id", "cls_id"
            )
        )
        common = (self.hall.id, self.course.id, self.cls.id)
        self.assertEqual(stored, {
            (DAY, "AM", a.id, 1, *common),
            (DAY, "AM", b.id, 3, *common),
            (DAY, "AM", c.id, None, *common),
        })

    def test_nothing_to_save_runs_no_query(self):
        with CaptureQueriesContext(connection) as queries:
            save_seat_arrangements([])
        self.assertEqual(len(queries), 0)


class ClearSeatArrangementsTests(SeatWriteTests, SchoolTestCase):
    def setUp(self):
        super().setUp()
        a, b, c = self.students
        SeatArrangement.objects.bulk_create([
            self.seat(a, 1), self.seat(b, 3),
            self.seat(c, 5, period="PM"),
            self.seat(a, 7, date=DAY + dt.timedelta(days=1)),
        ])

    def test_only_the_slot_asked_for_is_cleared(self):
        clear_slot_allocation(DAY, "AM")

        left = set(SeatArrangement.objects.values_list("date", "period"))
        self.assertEqual(left, {(DAY, "PM"), (DAY + dt.timedelta(days=1), "AM")})

    def test_the_rows_are_deleted_without_reading_them_first(self):
        with CaptureQueriesContext(connection) as queries:
            clear_seat_arrangements(date=DAY, period="AM")

        # django-tenants may set the search path first; that's not a read.
        sql = [q["sql"] for q in queries.captured_queries if not q["sql"].startswith("SET ")]
        self.assertEqual(len(sql), 1)
        self.assertTrue(sql[0].startswith("DELETE"))
        self.assertEqual(SeatArrangement.objects.filter(date=DAY, period="AM").count(), 0)
