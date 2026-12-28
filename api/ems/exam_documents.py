"""Word attendance sheets and the Excel broadsheet.

``ems.api.views.exports`` serves both.
"""
import io
import zipfile
from datetime import datetime

from django.contrib import messages
from django.contrib.auth.decorators import login_required, user_passes_test
from django.http import HttpResponse
from django.shortcuts import redirect
from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH

from .branding import add_document_branding, load_logo
from .broadsheet import TimetableBroadSheet
from .export_files import XLSX, ZIP, SpooledFileResponse, spool
from .models import SeatArrangement, SystemSettings, TimeTable
from .seating_rules import RELAXED_SHEET_LINE
from .utils import slot_relaxed_course_id


def admin_required(view_func):
    decorated_view_func = user_passes_test(lambda user: user.is_staff)(view_func)
    return decorated_view_func


def write_hall_attendance_sheets(
    zip_file, *, date, period, hall, arrangements, settings_obj,
    relaxed_course_id, logo, folder=""
):
    """Write one DOCX attendance sheet per (course, class) seated in ``hall``
    into ``zip_file`` under ``folder``, and return how many were written.

    ``arrangements`` are the hall's rows for the slot, ordered by course,
    class and matric number. ``logo`` is the image bytes from
    :func:`ems.branding.load_logo`, fetched once by the caller. The per hall
    export and the bulk export both call this, so their sheets are identical.
    """
    # One sheet per (course, class). Keying on course alone merged two
    # classes sitting the same course into one sheet, labelled with only
    # the first class and their matric runs interleaved.
    courses_data = {}
    for arrangement in arrangements:
        if arrangement.seat_number:  # Only placed students
            course_key = (
                f"{arrangement.course.name} ({arrangement.course.code})",
                arrangement.cls_id,
            )
            if course_key not in courses_data:
                courses_data[course_key] = {
                    "course": arrangement.course,
                    "cls": arrangement.cls,
                    "students": [],
                }
            courses_data[course_key]["students"].append(arrangement)

    written = 0
    for course_key, course_data in courses_data.items():
        # Create Word document for each course
        doc = Document()

        # Institution branding header (logo + metadata + session).
        add_document_branding(doc, settings_obj, logo=logo)

        # Add course information header
        course_header = doc.add_paragraph()
        course_header.alignment = WD_ALIGN_PARAGRAPH.LEFT
        course_run = course_header.add_run(
            f"COURSE TITLE: {course_data['course'].name.upper()}"
        )
        course_run.bold = True
        course_run.add_break()
        code_run = course_header.add_run(
            f"COURSE CODE: {course_data['course'].code}"
        )
        code_run.bold = True
        if course_data["course"].id == relaxed_course_id:
            code_run.add_break()
            course_header.add_run(RELAXED_SHEET_LINE).bold = True

        # Add exam details
        exam_details = doc.add_paragraph()
        exam_details.alignment = WD_ALIGN_PARAGRAPH.LEFT
        hall_run = exam_details.add_run(f"EXAM HALL: {hall.name}")
        hall_run.bold = True
        hall_run.add_break()

        date_run = exam_details.add_run(
            f"DATE: {datetime.strptime(date, '%Y-%m-%d').strftime('%d %B, %Y')}"
        )
        date_run.bold = True

        # Add level and period
        level_period = doc.add_paragraph()
        level_period.alignment = WD_ALIGN_PARAGRAPH.LEFT
        level_run = level_period.add_run(
            f"LEVEL/CLASS: {course_data['cls'].full_label}"
        )
        level_run.bold = True
        level_run.add_break()
        period_run = level_period.add_run(f"PERIOD OF EXAM: {period}")
        period_run.bold = True

        # Add attendance sheet header
        attendance_header = doc.add_paragraph()
        attendance_header.alignment = WD_ALIGN_PARAGRAPH.CENTER
        attendance_run = attendance_header.add_run("ATTENDANCE SHEET")
        attendance_run.bold = True

        # Add spacing
        doc.add_paragraph()
        doc.add_paragraph()

        # Create attendance table
        table = doc.add_table(rows=1, cols=7)
        table.style = "Table Grid"
        table.alignment = WD_TABLE_ALIGNMENT.CENTER

        # Add table headers
        hdr_cells = table.rows[0].cells
        headers = [
            "S/NO",
            "MATRIC NO",
            "STUDENT'S NAME",
            "SEAT NO",
            "SCRIPT NO",
            "SIGN IN",
            "SIGN OUT",
        ]
        for i, header in enumerate(headers):
            hdr_cells[i].text = header
            hdr_cells[i].paragraphs[0].runs[0].bold = True

        # Add student data
        for idx, student in enumerate(course_data["students"], 1):
            row_cells = table.add_row().cells
            row_cells[0].text = str(idx)
            row_cells[1].text = student.student.matric_no
            row_cells[
                2
            ].text = (
                f"{student.student.first_name} {student.student.last_name}".upper()
            )
            row_cells[3].text = (
                str(student.seat_number) if student.seat_number else ""
            )
            # Leave script no, sign in, sign out empty for manual filling

        # Add extra blank rows (20-25 as requested)
        for i in range(25):
            row_cells = table.add_row().cells
            if i < 3:  # First 3 extra rows have numbers
                row_cells[0].text = str(len(course_data["students"]) + i + 1)

        # Add spacing
        doc.add_paragraph()
        doc.add_paragraph()

        # Add footer information
        footer_info = doc.add_paragraph()
        footer_info.alignment = WD_ALIGN_PARAGRAPH.CENTER
        total_run = footer_info.add_run(
            "TOTAL NUMBER OF STUDENTS……………………………TOTAL NUMBER OF SCRIPTS……………………."
        )
        total_run.bold = True

        invigilator_info = doc.add_paragraph()
        invigilator_info.alignment = WD_ALIGN_PARAGRAPH.CENTER
        invig_run = invigilator_info.add_run(
            "NAME OF INVIGILATOR SUBMITING SCRIPTS………………………………………………. SIGN…………...."
        )
        invig_run.bold = True

        committee_info = doc.add_paragraph()
        committee_info.alignment = WD_ALIGN_PARAGRAPH.CENTER
        committee_run = committee_info.add_run(
            "NAME OF EXAM COMMITTEE MEMBER RECEIVING SCRIPTS…………………………………………………"
        )
        committee_run.bold = True

        signature_info = doc.add_paragraph()
        signature_info.alignment = WD_ALIGN_PARAGRAPH.CENTER
        sig_run = signature_info.add_run(
            "SIGNATURE……………………………….                                        DATE…………………………………..."
        )
        sig_run.bold = True

        # Add range information
        if course_data["students"]:
            last_matric = course_data["students"][-1].student.matric_no.split("/")[
                -1
            ]
            range_info = doc.add_paragraph()
            range_info.alignment = WD_ALIGN_PARAGRAPH.CENTER
            range_run = range_info.add_run(f"RANGE: {last_matric}")
            range_run.bold = True

        # Save document to buffer
        doc_buffer = io.BytesIO()
        doc.save(doc_buffer)
        doc_buffer.seek(0)

        # Add to zip file
        filename = f"Attendance_{course_data['course'].code}_{hall.name}_{course_data['cls'].full_label}_{date}_{period}.docx"
        zip_file.writestr(folder + filename, doc_buffer.getvalue())
        written += 1
    return written


@login_required(login_url="login")
@admin_required
def generate_attendance_sheets(request):
    """Generate attendance sheets for all courses in a specific hall"""
    date = request.GET.get("date")
    period = request.GET.get("period")
    hall_id = request.GET.get("hall_id")

    if not all([date, period, hall_id]):
        messages.error(request, "Date, period, and hall must be specified.")
        return redirect("hall-allocation")

    try:
        # Validate date format
        datetime.strptime(date, "%Y-%m-%d")
    except ValueError:
        messages.error(request, "Invalid date format.")
        return redirect("allocation")

    # Get system settings for session and semester
    settings_obj = SystemSettings.objects.first()
    if not settings_obj:
        settings_obj = SystemSettings.objects.create(
            session="2024/2025", semester="1st Semester"
        )

    # Get arrangements for the specific hall, date, and period
    arrangements = (
        SeatArrangement.objects.filter(date=date, period=period, hall_id=hall_id)
        .select_related("student", "course", "cls", "hall")
        .order_by("course__name", "cls_id", "student__matric_no")
    )

    if not arrangements.exists():
        messages.error(
            request, "No seat arrangements found for the specified criteria."
        )
        return redirect("allocation")

    hall = arrangements.first().hall
    # The slot's relaxed course, looked up once for the whole export.
    relaxed_course_id = slot_relaxed_course_id(date, period)

    # Create a zip file containing all attendance sheets
    zip_buffer = spool()
    with zipfile.ZipFile(zip_buffer, "w", zipfile.ZIP_DEFLATED) as zip_file:
        written = write_hall_attendance_sheets(
            zip_file,
            date=date,
            period=period,
            hall=hall,
            arrangements=arrangements,
            settings_obj=settings_obj,
            relaxed_course_id=relaxed_course_id,
            logo=load_logo(settings_obj),
        )
    if not written:
        zip_buffer.close()
        messages.error(request, "No placed students found for attendance sheets.")
        return redirect("allocation")

    return SpooledFileResponse(
        zip_buffer,
        f"Attendance_Sheets_{hall.name.strip()}_{date.strip()}_{period.strip()}.zip",
        ZIP,
    )


@login_required(login_url="login")
@admin_required
def generate_broadsheet(request):
    """Export timetable as Excel file"""

    # To be collected system setting
    settings = SystemSettings.objects.first()
    semester = settings.semester
    academic_year = settings.session

    try:
        # Get all timetables
        timetables = TimeTable.objects.select_related(
            "course", "class_obj", "class_obj__department"
        ).all()

        # Order by date and period
        timetables = timetables.order_by("date", "period")

        if not timetables.exists():
            return HttpResponse(
                "No examination records found for the specified criteria.", status=404
            )

        # Generate Excel file
        exporter = TimetableBroadSheet()
        workbook = exporter.generate_excel(list(timetables), semester, academic_year)

        filename = f"Examination_Timetable_{semester}_Semester_{academic_year.replace('/', '_')}.xlsx"
        virtual_workbook = spool()
        workbook.save(virtual_workbook)
        return SpooledFileResponse(virtual_workbook, filename, XLSX)

    except Exception as e:
        return HttpResponse(f"Error generating Excel file: {str(e)}", status=500)
