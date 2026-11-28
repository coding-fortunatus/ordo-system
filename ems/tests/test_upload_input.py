"""Messy CSVs as spreadsheets really save them: every upload handler reads
them through ``_read_csv``, so blank rows, Windows encodings and loose
headers behave the same for departments, halls, courses and classes."""
from django.core.files.uploadedfile import SimpleUploadedFile

from ems.models import Class, Course, Department, Hall, Student
from ems.upload_handlers import (
    UploadError,
    upload_class_courses,
    upload_class_students,
    upload_classes_for_department,
    upload_courses,
    upload_departments,
    upload_halls,
)
from tenancy.testcases import SchoolTestCase

from .helpers import make_class


def csv_file(text, encoding="utf-8"):
    return SimpleUploadedFile("data.csv", text.encode(encoding), content_type="text/csv")


class BlankRowTests(SchoolTestCase):
    """Excel leaves ``,,,`` rows at the end of a sheet. They were read as
    the text "nan" and created a department ``NAN`` or a class ``nan``."""

    def test_departments_skip_blank_rows(self):
        upload_departments(csv_file("Name,Code\nComputer Science,CSC\n,\n,\n"))
        self.assertEqual(list(Department.objects.values_list("slug", flat=True)), ["CSC"])

    def test_courses_skip_blank_rows(self):
        result = upload_courses(csv_file(
            "COURSE CODE,COURSE TITLE,EXAM TYPE\nCSC101,Intro,PBE\n,,\n"
        ))
        self.assertEqual(result, {"created": 1, "updated": 0})

    def test_halls_skip_blank_rows(self):
        upload_halls(csv_file("EXAM VENUE,CAPACITY,ROWS,COLS\nHall A,9,3,3\n,,,\n"))
        self.assertEqual(list(Hall.objects.values_list("name", flat=True)), ["Hall A"])

    def test_classes_skip_blank_rows(self):
        dept = Department.objects.create(name="Physics", slug="PHY")
        upload_classes_for_department(csv_file("Name\nPHY 100\n\n   \n"), dept)
        self.assertEqual(
            list(Class.objects.filter(department=dept).values_list("name", flat=True)),
            ["PHY 100"],
        )


class RequiredCellTests(SchoolTestCase):
    def test_a_blank_department_code_is_refused_with_its_row(self):
        with self.assertRaisesMessage(UploadError, "row 3 has no Code"):
            upload_departments(csv_file("Name,Code\nComputer Science,CSC\nPhysics,\n"))
        self.assertFalse(Department.objects.exists())

    def test_every_blank_cell_is_listed(self):
        with self.assertRaises(UploadError) as ctx:
            upload_courses(csv_file(
                "COURSE CODE,COURSE TITLE,EXAM TYPE\nCSC101,,PBE\nCSC102,Data,\n"
            ))
        self.assertIn("row 2 has no COURSE TITLE", str(ctx.exception))
        self.assertIn("row 3 has no EXAM TYPE", str(ctx.exception))


class HallNumberTests(SchoolTestCase):
    """A bad CAPACITY raised a bare ValueError, which the views do not
    catch, so the request failed with a 500."""

    def test_blank_capacity_is_an_upload_error(self):
        with self.assertRaisesMessage(UploadError, "row 2 has no CAPACITY"):
            upload_halls(csv_file("EXAM VENUE,CAPACITY,ROWS,COLS\nHall A,,3,3\n"))

    def test_text_capacity_is_an_upload_error(self):
        with self.assertRaisesMessage(UploadError, "Hall 'Hall A': CAPACITY must be a whole number"):
            upload_halls(csv_file("EXAM VENUE,CAPACITY,ROWS,COLS\nHall A,120 seats,3,3\n"))

    def test_text_rows_is_an_upload_error(self):
        with self.assertRaisesMessage(UploadError, "Hall 'Hall A': ROWS must be a whole number"):
            upload_halls(csv_file("EXAM VENUE,CAPACITY,ROWS,COLS\nHall A,9,three,3\n"))

    def test_excel_float_numbers_are_accepted(self):
        upload_halls(csv_file("EXAM VENUE,CAPACITY,ROWS,COLS\nHall A,9.0,3.0,3\n"))
        hall = Hall.objects.get()
        self.assertEqual((hall.capacity, hall.rows, hall.columns), (9, 3, 3))


class EncodingTests(SchoolTestCase):
    def test_windows_1252_file_is_read(self):
        upload_courses(csv_file(
            "COURSE CODE,COURSE TITLE,EXAM TYPE\nFRE101,Français – Intro,PBE\n",
            encoding="cp1252",
        ))
        self.assertEqual(Course.objects.get().name, "Français – Intro")

    def test_utf8_with_bom_is_read(self):
        upload_departments(csv_file("﻿Name,Code\nComputer Science,CSC\n"))
        self.assertTrue(Department.objects.filter(slug="CSC").exists())

    def test_empty_file_is_an_upload_error(self):
        with self.assertRaisesMessage(UploadError, "The file is empty."):
            upload_departments(csv_file(""))


class HeaderTests(SchoolTestCase):
    def test_headers_match_without_case_or_extra_spaces(self):
        upload_courses(csv_file(
            " Course  Code ,course title,Exam Type\nCSC101,Intro,cbe\n"
        ))
        course = Course.objects.get()
        self.assertEqual((course.code, course.exam_type), ("CSC101", "CBE"))

    def test_department_headers_in_capitals_are_accepted(self):
        upload_departments(csv_file("NAME,CODE\nComputer Science,csc\n"))
        self.assertTrue(Department.objects.filter(slug="CSC").exists())

    def test_student_headers_match_loosely(self):
        cls = make_class(0)
        upload_class_students(
            csv_file(
                "Matric Number,FirstName,LastName,Email,Phone Number\n"
                "2520320002,Ada,Obi,ada@example.com,08031234567\n"
            ),
            cls,
        )
        self.assertEqual(Student.objects.get().phone, "08031234567")

    def test_cells_are_trimmed(self):
        upload_departments(csv_file("Name,Code\n  Computer Science  , csc \n"))
        dept = Department.objects.get()
        self.assertEqual((dept.slug, dept.name), ("CSC", "Computer Science"))


class StudentBlankCellTests(SchoolTestCase):
    def test_blank_phone_and_email_are_stored_empty_not_nan(self):
        cls = make_class(0)
        upload_class_students(
            csv_file(
                "MATRIC NUMBER,FIRSTNAME,LASTNAME,EMAIL,PHONE NUMBER\n"
                "2520320002,Ada,Obi,,\n"
            ),
            cls,
        )
        student = Student.objects.get()
        self.assertEqual((student.email, student.phone), ("", ""))


class ClassCoursesTests(SchoolTestCase):
    def test_adds_only_new_courses(self):
        cls = make_class(0)
        a = Course.objects.create(code="CSC101", name="Intro", exam_type="PBE")
        Course.objects.create(code="CSC102", name="Data", exam_type="PBE")
        cls.courses.add(a)

        result = upload_class_courses(csv_file("course code\nCSC101\nCSC102\n\n"), cls)

        self.assertEqual(result, {"created": 1, "updated": 1})
        self.assertEqual(
            sorted(cls.courses.values_list("code", flat=True)), ["CSC101", "CSC102"]
        )
