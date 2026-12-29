/*
 * What search engines and shared links show for each page. The sitemap is
 * made from the same list. Keep titles under about 60 characters and
 * descriptions under about 155, or results cut them short.
 */

export const SEARCH = {
  "/": {
    title: "Exam timetable and seating software | Ordo",
    description:
      "Ordo helps institutions plan examinations in one place: the exam timetable, hall allocation, seating plan and attendance sheets.",
  },
  "/why": {
    title: "Why plan exams in one place, not many spreadsheets | Ordo",
    description:
      "Why exam offices plan the timetable, halls, seats and paperwork in one place, so a late change shows up where it matters.",
  },
  "/features": {
    title: "Exam planning modules: timetable, halls and seats | Ordo",
    description:
      "Five modules for exam planning: records, timetable, halls, seats and documents. Each hands its result to the next, and your team reviews it in between.",
  },
  "/features/records": {
    title: "Student and course records for exam planning | Ordo",
    description:
      "Load your faculties, classes, courses, students and halls once. Ordo checks every row on the way in and says exactly what to fix.",
  },
  "/features/timetable": {
    title: "Exam timetable software for institutions | Ordo",
    description:
      "Give Ordo your dates and it drafts the exam timetable, with class clashes kept out. Your team reviews it, and anything that does not fit is listed.",
  },
  "/features/halls": {
    title: "Exam hall allocation software | Ordo",
    description:
      "Match exams to halls as they are really built, with aisles, pillars and short rows. Close a hall for repairs, or let small courses share one.",
  },
  "/features/seats": {
    title: "Exam seating plan software | Ordo",
    description:
      "Give every student a numbered exam seat in matric order. Choose Strict or Relaxed seating to keep students on the same course apart.",
  },
  "/features/documents": {
    title: "Exam attendance sheets and seating lists | Ordo",
    description:
      "Download exam attendance sheets, seating lists, hall directories and the broadsheet, all drawn from one approved plan so that they agree.",
  },
  "/pricing": {
    title: "Exam planning software pricing | Ordo",
    description:
      "Ordo is priced by the size of your institution. Pay by session, by semester or by the exam day. A one-time onboarding fee covers setup with our team.",
  },
  "/demo": {
    title: "Book a demo of the exam planning software | Ordo",
    description:
      "See Ordo on your own exams in a 30 minute walkthrough. Tell us a little about your institution and we will show you around.",
  },
} as const;

export type SearchPath = keyof typeof SEARCH;
