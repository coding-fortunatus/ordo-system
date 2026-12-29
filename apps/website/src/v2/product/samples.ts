/* Made-up samples for the product pictures. Every picture says so. */

export const SAMPLE_NOTE = "Illustrative sample";

export interface Paper {
  course: string;
  /** Computer-based or paper-based. */
  type: "CBE" | "PBE";
}

export const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const cbe = (course: string): Paper => ({ course, type: "CBE" });
const pbe = (course: string): Paper => ({ course, type: "PBE" });

/** Two sittings a day. Null is an excluded day. */
export const WEEK: Array<{ sitting: string; papers: Array<Paper | null> }> = [
  {
    sitting: "AM",
    papers: [cbe("GNS 101"), pbe("MCB 201"), pbe("PSY 101"), cbe("GNS 111"), pbe("RAD 201"), null],
  },
  {
    sitting: "PM",
    papers: [pbe("BIO 101"), cbe("GNS 102"), pbe("MKT 401"), pbe("LIN 401"), cbe("GNS 121"), null],
  },
];

export const RECORDS: string[][] = [
  ["Faculties", "Ready", "None"],
  ["Departments", "Ready", "None"],
  ["Classes", "Ready", "None"],
  ["Courses", "3 rows", "Row 14: duplicate course code"],
  ["Students", "Ready", "None"],
  ["Halls", "Ready", "None"],
];

export interface HallLoad {
  name: string;
  /** Share of seats taken, 0 to 100. */
  filled: number;
  note: string;
}

export const HALL_LOADS: HallLoad[] = [
  { name: "Lecture Hall 01", filled: 86, note: "1st sitting" },
  { name: "Lecture Hall 02", filled: 72, note: "1st sitting" },
  { name: "Auditorium", filled: 90, note: "1st sitting" },
  { name: "Lecture Hall 03", filled: 0, note: "Closed" },
];

export const HALL_LOADS_SHORT: HallLoad[] = [
  { name: "Hall 01", filled: 86, note: "Open" },
  { name: "Hall 02", filled: 70, note: "Open" },
  { name: "Hall 03", filled: 0, note: "Closed" },
];

/** Matric number and seat, in matric order. */
export const SEATED: Array<[matric: string, seat: number]> = [
  ["BIO/25/0014", 12],
  ["BIO/25/0019", 14],
  ["BIO/25/0023", 16],
  ["BIO/25/0031", 18],
  ["BIO/25/0040", 20],
  ["BIO/25/0052", 22],
  ["BIO/25/0058", 24],
  ["BIO/25/0061", 26],
  ["BIO/25/0070", 28],
];

export const BROADSHEET: string[][] = [
  ["Biology", "BIO 101", "MCB 201", ""],
  ["Marketing", "GNS 101", "GNS 102", "MKT 401"],
  ["Psychology", "GNS 101", "", "PSY 101"],
  ["Linguistics", "", "GNS 102", ""],
];
