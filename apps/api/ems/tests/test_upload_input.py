"""Messy CSVs as spreadsheets really save them: every upload handler reads
them through ``_read_csv``, so blank rows, Windows encodings and loose
headers behave the same for departments, halls, courses and classes."""
from django.core.files.uploadedfile import SimpleUploadedFile

from ems.models import Class, Course, Department, Hall, Student, User
from ems.upload_handlers import (
    UploadError,
    upload_class_courses,
    upload_class_students,
    upload_classes_for_department,
    upload_courses,
    upload_departments,
    upload_halls,
)
from tenancy.testcases import SchoolClient, SchoolTestCase

from .helpers import enrol, make_class, make_department


def client_for_admin():
    user = User.objects.create_user(
        email="sa@example.com", password="x", role=User.Role.SUPER_ADMIN, is_staff=True
    )
    c = SchoolClient()
    c.force_authenticate(user)
    return c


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


def rows_of(call, *args, **kwargs):
    """The row problems an upload is refused with."""
    try:
        call(*args, **kwargs)
    except UploadError as exc:
        return exc.rows
    raise AssertionError("the upload was not refused")


class RequiredCellTests(SchoolTestCase):
    def test_a_blank_department_code_is_refused_with_its_row(self):
        rows = rows_of(upload_departments, csv_file("Name,Code\nComputer Science,CSC\nPhysics,\n"))
        self.assertEqual(rows, [{"row": 3, "message": "Code is blank."}])
        self.assertFalse(Department.objects.exists())

    def test_every_blank_cell_is_listed(self):
        rows = rows_of(upload_courses, csv_file(
            "COURSE CODE,COURSE TITLE,EXAM TYPE\nCSC101,,PBE\nCSC102,Data,\n"
        ))
        self.assertEqual(rows, [
            {"row": 2, "message": "COURSE TITLE is blank."},
            {"row": 3, "message": "EXAM TYPE is blank."},
        ])


class HallNumberTests(SchoolTestCase):
    """A bad CAPACITY raised a bare ValueError, which the views do not
    catch, so the request failed with a 500."""

    def test_blank_capacity_is_an_upload_error(self):
        rows = rows_of(upload_halls, csv_file("EXAM VENUE,CAPACITY,ROWS,COLS\nHall A,,3,3\n"))
        self.assertEqual(rows, [{"row": 2, "message": "CAPACITY is blank."}])

    def test_text_capacity_is_an_upload_error(self):
        rows = rows_of(upload_halls, csv_file("EXAM VENUE,CAPACITY,ROWS,COLS\nHall A,120 seats,3,3\n"))
        self.assertIn("Hall 'Hall A': CAPACITY must be a whole number", rows[0]["message"])

    def test_text_rows_is_an_upload_error(self):
        rows = rows_of(upload_halls, csv_file("EXAM VENUE,CAPACITY,ROWS,COLS\nHall A,9,three,3\n"))
        self.assertIn("Hall 'Hall A': ROWS must be a whole number", rows[0]["message"])

    def test_excel_float_numbers_are_accepted(self):
        upload_halls(csv_file("EXAM VENUE,CAPACITY,ROWS,COLS\nHall A,9.0,3.0,3\n"))
        hall = Hall.objects.get()
        self.assertEqual((hall.capacity, hall.rows, hall.columns), (9, 3, 3))


class RowErrorTests(SchoolTestCase):
    """Every problem in a file is reported at once, by spreadsheet row, and
    a file with any problem saves nothing."""

    def test_problems_on_many_rows_are_all_listed_in_row_order(self):
        rows = rows_of(upload_halls, csv_file(
            "EXAM VENUE,CAPACITY,ROWS,COLS,SEAT_ORDER\n"
            "Good,9,3,3,\n"
            "Hall B,nine,3,3,\n"
            "Hall C,9,3,3,zigzag\n"
            "Good,9,3,3,\n"
            ",9,3,3,\n"
        ))
        self.assertEqual([r["row"] for r in rows], [3, 4, 5, 6])
        self.assertIn("CAPACITY must be a whole number", rows[0]["message"])
        self.assertIn("SEAT_ORDER must be one of", rows[1]["message"])
        self.assertEqual(rows[2]["message"], "EXAM VENUE 'Good' is also on row 2.")
        self.assertEqual(rows[3]["message"], "EXAM VENUE is blank.")
        self.assertFalse(Hall.objects.exists())

    def test_the_message_counts_the_problems(self):
        with self.assertRaisesMessage(UploadError, "2 problems in the file, so nothing was saved."):
            upload_courses(csv_file(
                "COURSE CODE,COURSE TITLE,EXAM TYPE\nA1,A,XYZ\nA2,B,PBE\nA3,C,oral\n"
            ))
        self.assertFalse(Course.objects.exists())

    def test_invalid_exam_types_name_the_value(self):
        rows = rows_of(upload_courses, csv_file(
            "COURSE CODE,COURSE TITLE,EXAM TYPE\nA1,A,oral\n"
        ))
        self.assertEqual(rows, [{"row": 2, "message": "EXAM TYPE must be PBE or CBE (got 'oral')."}])

    def test_department_duplicates_ignore_case(self):
        rows = rows_of(upload_departments, csv_file("Name,Code\nA,csc\nB,CSC\n"))
        self.assertEqual(rows, [{"row": 3, "message": "Code 'CSC' is also on row 2."}])

    def test_row_numbers_count_blank_rows_skipped_above(self):
        rows = rows_of(upload_departments, csv_file("Name,Code\nA,AAA\n,\nB,\n"))
        self.assertEqual(rows, [{"row": 4, "message": "Code is blank."}])

    def test_unknown_class_course_codes_are_listed_by_row(self):
        cls = make_class(0)
        Course.objects.create(code="CSC101", name="Intro", exam_type="PBE")
        rows = rows_of(upload_class_courses, csv_file("COURSE CODE\nCSC101\nXYZ999\nABC1\n"), cls)
        self.assertEqual([r["row"] for r in rows], [3, 4])
        self.assertEqual(rows[0]["message"], "Course 'XYZ999' is not in the course catalog.")
        self.assertFalse(cls.courses.exists())

    def test_only_the_first_hundred_problems_are_returned(self):
        body = "".join(f"C{i},T,BAD\n" for i in range(150))
        with self.assertRaises(UploadError) as ctx:
            upload_courses(csv_file("COURSE CODE,COURSE TITLE,EXAM TYPE\n" + body))
        self.assertEqual(len(ctx.exception.rows), 100)
        self.assertIn("150 problems", str(ctx.exception))
        self.assertIn("The first 100 are listed.", str(ctx.exception))

    def test_a_foreign_matric_is_reported_on_its_row(self):
        vaa, vbb = make_department("vaa"), make_department("vbb")
        own, other = make_class(1, vaa), make_class(1, vbb)
        enrol(other, ["VB0001"])
        rows = rows_of(
            upload_class_students,
            csv_file(
                "MATRIC NUMBER,FIRSTNAME,LASTNAME,EMAIL,PHONE NUMBER\n"
                "VA0001,Ada,Obi,,\nVB0001,Bola,Ade,,\n"
            ),
            own,
            cross_department=False,
        )
        self.assertEqual([r["row"] for r in rows], [3])
        self.assertIn("VB0001 belongs to a student of another department", rows[0]["message"])
        self.assertFalse(Student.objects.filter(matric_no="VA0001").exists())


class RowErrorApiTests(SchoolTestCase):
    def test_the_400_carries_the_row_problems(self):
        c = client_for_admin()
        f = SimpleUploadedFile("d.csv", b"Name,Code\nA,\nB,BBB\nC,bbb\n", content_type="text/csv")

        r = c.post("/api/uploads/departments/", {"file": f}, format="multipart")

        self.assertEqual(r.status_code, 400)
        self.assertEqual(r.json()["rows"], [
            {"row": 2, "message": "Code is blank."},
            {"row": 4, "message": "Code 'bbb' is also on row 3."},
        ])
        self.assertIn("2 problems", r.json()["detail"])

    def test_a_file_level_problem_has_no_rows(self):
        c = client_for_admin()
        f = SimpleUploadedFile("d.csv", b"Title\nA\n", content_type="text/csv")

        r = c.post("/api/uploads/departments/", {"file": f}, format="multipart")

        self.assertEqual(r.status_code, 400)
        self.assertIn("Missing required columns", r.json()["detail"])
        self.assertNotIn("rows", r.json())

    def test_bulk_upload_still_names_its_type(self):
        c = client_for_admin()
        f = SimpleUploadedFile("d.csv", b"Name,Code\nA,AAA\n", content_type="text/csv")

        r = c.post("/api/uploads/bulk/", {"file": f, "upload_type": "departments"}, format="multipart")

        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json(), {"upload_type": "departments", "created": 1, "updated": 0})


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
