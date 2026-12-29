/*
 * Words for the Modules page and the five module pages. They come from the
 * build spec, so the pages never need to ask a service for anything.
 */

export const MODULE_SLUGS = ["records", "timetable", "halls", "seats", "documents"] as const;
export type ModuleSlug = (typeof MODULE_SLUGS)[number];

export function isModuleSlug(value: string): value is ModuleSlug {
  return (MODULE_SLUGS as readonly string[]).includes(value);
}

export interface ModuleWords {
  name: string;
  /** The plain name of the job, as people search for it. */
  job: string;
  /** One line for the Modules page. */
  line: string;
  /** The page heading. */
  title: string;
  lead: string;
  /** How the page before it introduces this one. */
  invitation: string;
}

export const MODULES: Record<ModuleSlug, ModuleWords> = {
  records: {
    name: "Records",
    job: "exam records",
    line: "Faculties, departments, classes, courses, students and halls, checked row by row.",
    title: "Records you can build a plan on.",
    lead: "Load your lists once. Ordo checks every row on the way in and says exactly what to fix.",
    invitation: "Start with the records.",
  },
  timetable: {
    name: "Timetable",
    job: "exam timetable",
    line: "A draft across your dates, with clashes kept out and exceptions listed.",
    title: "A timetable, drafted across your dates.",
    lead: "Give Ordo the dates. It builds a draft your team can review, and lists anything it could not place.",
    invitation: "Build the timetable.",
  },
  halls: {
    name: "Halls",
    job: "exam hall allocation",
    line: "Classes matched to open halls, laid out as they are built.",
    title: "Halls, drawn as they are built.",
    lead: "Aisles, pillars, short rows. Describe each hall once and Ordo plans with the seats that are really there.",
    invitation: "Match examinations to halls.",
  },
  seats: {
    name: "Seats",
    job: "exam seating plan",
    line: "A numbered seat for each student, with the same course kept apart.",
    title: "A clear place for every student.",
    lead: "One numbered seat each, planned so that students taking the same course are never side by side.",
    invitation: "Give each student a seat.",
  },
  documents: {
    name: "Documents",
    job: "exam documents",
    line: "The sheets, directories and reports used on the day.",
    title: "Examination day, on paper.",
    lead: "Every sheet is drawn from the approved plan. The hall list, the seat list and the register agree because they come from one place.",
    invitation: "Print the examination day.",
  },
};

export const MODULES_HEAD = {
  label: "Modules",
  title: "Five stages. One plan.",
  lead: "Each module does one job and hands its result to the next. Your team reviews the result in between.",
} as const;

/* --------------------------------------------------------------- Records */

export const RECORD_LISTS = [
  { name: "Faculties", text: "The top of the tree. Added in Ordo, or brought in from your portal." },
  { name: "Departments", text: "Each one can have its own officer." },
  { name: "Classes", text: "ND1, HND2 and so on. Switch one off and planning leaves it out." },
  { name: "Courses", text: "Code, title and exam type, linked to the classes that take them." },
  { name: "Students", text: "Listed by class, with matric numbers. Class sizes count themselves." },
  { name: "Halls", text: "Drawn as they are built, open or closed." },
] as const;

export const UPLOAD_LOCK = [
  { when: "Before the timetable", text: "Uploads are open. Correct and reload as often as you need." },
  { when: "Once a timetable exists", text: "Uploads lock, so class lists cannot shift underneath the plan." },
  {
    when: "If something must change",
    text: "A super administrator reopens uploads. It is a decision, not an accident.",
  },
] as const;

export const PORTAL_SYNC = [
  {
    step: "Preview",
    title: "See what would change.",
    text: "The first sync writes nothing. It shows what is new, what is different and what is missing.",
  },
  {
    step: "Approve",
    title: "An officer says yes.",
    text: "A sync that would remove a large share of records is held until someone confirms it.",
  },
  {
    step: "Write",
    title: "The records update.",
    text: "Only then do the lists change. Anything that did not match is listed.",
  },
] as const;

/* ------------------------------------------------------------- Timetable */

/** Small drawings: a full block, a half block, an excluded day, another course, an open day. */
export type RuleMark = "full" | "half" | "off" | "other" | "open";

export const RULES: Array<{ title: string; text: string; marks: RuleMark[] }> = [
  {
    title: "Morning and afternoon",
    text: "Two sittings a day, across the dates you choose.",
    marks: ["full", "half"],
  },
  {
    title: "Days you exclude stay empty",
    text: "Mark the weekdays that are off. Nothing lands on them.",
    marks: ["full", "full", "off"],
  },
  {
    title: "No class in two places",
    text: "A class never sits two papers at the same time.",
    marks: ["full", "other"],
  },
  {
    title: "Computer papers kept apart",
    text: "Computer-based exams follow their own plan, separate from paper ones.",
    marks: ["other", "full"],
  },
  {
    title: "The window, estimated first",
    text: "Ordo works out how many days you need before you commit to dates.",
    marks: ["open", "open", "open", "open"],
  },
];

export const LEFT_OVER = [
  { course: "GNS 112", why: "No sitting left that suits every class.", options: ["Add a day", "Open a hall"] },
  { course: "BIO 101", why: "Too many students for one sitting.", options: ["Allow relaxed seating", "Open a hall"] },
  { course: "GNS 102", why: "Too many for the computer rooms in a day.", options: ["Add a day"] },
] as const;

export const PUBLICATION = [
  { state: "Draft", text: "Only the examination office can see it. Review it, run it again, or keep it." },
  { state: "Published", text: "Departments see their own part. You choose who is told." },
  { state: "Withdrawn", text: "Taken back to draft. Everyone who was told gets a notice." },
] as const;

/* ----------------------------------------------------------------- Seats */

export const SEAT_RULES = {
  strict:
    "The normal rule. No one from the same course in any of the eight seats around, not even diagonally.",
  relaxed:
    "For one oversized paper in a sitting. No one from the same course in front, behind or to either side. The attendance sheet says so.",
} as const;

export type SeatRuleName = keyof typeof SEAT_RULES;

/* ------------------------------------------------------------- Documents */

export const REGISTER_COLUMNS = [
  { name: "S/No", text: "A running number." },
  { name: "Matric no", text: "In order, as on the class list." },
  { name: "Student's name", text: "As your records hold it." },
  { name: "Seat no", text: "The seat in this hall." },
  { name: "Script no", text: "Filled in by hand." },
  { name: "Sign in", text: "Signed on arrival." },
  { name: "Sign out", text: "Signed on leaving." },
] as const;

const OFFICE = "Examination office";
const EVERYONE = "Everyone, for their part";

export const DOCUMENT_SET = [
  { name: "Timetable", who: EVERYONE, format: "CSV" },
  { name: "Hall distribution", who: OFFICE, format: "CSV" },
  { name: "Seat arrangement", who: OFFICE, format: "Word" },
  { name: "Attendance sheets", who: OFFICE, format: "Word" },
  { name: "Broadsheet", who: OFFICE, format: "Excel" },
  { name: "Hall Directory", who: EVERYONE, format: "PDF, Word, CSV" },
  { name: "Classes by sitting", who: EVERYONE, format: "PDF, Word, CSV" },
] as const;
