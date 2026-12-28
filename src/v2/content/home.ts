/* Words for the Home page. */

export const HERO = {
  title: ["Examination planning,", "from timetable to seat."],
  lead: "One coordinated plan for the timetable, the halls, the seats and the paperwork.",
  status: ["Checking the records", "Building the timetable", "Placing the seats"],
  files: ["timetable_final_v3.xlsx", "hall_plan_semester1.xlsx", "seat_numbers_ND2.xlsx", "attendance_sheets.docx"],
} as const;

export const WHY = {
  label: "Why Ordo",
  title: "Change one thing. The rest keeps up.",
  lead: "Timetable, halls, seats and paperwork come from the same records, so a late change shows up where it matters.",
} as const;

export const TIMETABLE = {
  label: "Timetable",
  title: "A timetable, drafted across your dates.",
  lead: "Ordo estimates the window you need, then builds a draft. Nothing reaches departments until your office publishes it.",
} as const;

export const ROLES_HEAD = {
  label: "Roles",
  title: "Everyone sees their part.",
  lead: "Faculties and departments keep their own work. The examination office keeps oversight.",
} as const;

/** Eight areas of the product. A role lists the ones it can use. */
export const AREAS = [
  "Settings and users",
  "Manage data",
  "Generate the plan",
  "Publish and withdraw",
  "Views and exports",
  "Audit log",
  "Own department",
  "Published timetable",
] as const;

export type Area = (typeof AREAS)[number];

export interface Role {
  name: string;
  summary: string;
  can: string[];
  areas: Area[];
}

export const ROLES: Role[] = [
  {
    name: "Super administrator",
    summary: "Runs the plan from settings to publication.",
    can: ["Settings, users and rules", "Generation, publication and resets", "The audit log"],
    areas: [
      "Settings and users",
      "Manage data",
      "Generate the plan",
      "Publish and withdraw",
      "Views and exports",
      "Audit log",
    ],
  },
  {
    name: "Data officer",
    summary: "Keeps the records the plan is built on.",
    can: ["Departments, courses and classes", "Students and halls", "Uploads and portal sync"],
    areas: ["Manage data", "Views and exports"],
  },
  {
    name: "Faculty officer",
    summary: "Looks after faculties and sees the shared plan.",
    can: ["Faculties", "Shared views", "Exports"],
    areas: ["Views and exports"],
  },
  {
    name: "Examination committee",
    summary: "Checks the plan without changing the data.",
    can: ["Shared views", "Exports", "No changes to data"],
    areas: ["Views and exports"],
  },
  {
    name: "Department officer",
    summary: "Sees and keeps their own part of the work.",
    can: ["Their department’s classes", "Their department’s students", "Its published timetable"],
    areas: ["Own department", "Published timetable"],
  },
];

export const DOCUMENTS = {
  label: "Documents",
  title: "Examination day, on paper.",
  lead: "Every sheet comes from the approved plan, so the hall list, the seat list and the register agree.",
} as const;

export const SEATS = {
  label: "Seats",
  title: "A clear place for every student.",
  lead: "Numbered seats in matric order. Strict seating keeps students on the same course fully apart. Relaxed seating lets them touch only diagonally.",
  seat: "Seat 66, BIO 101",
  seatNote: "No one from the same course around it",
} as const;

export const HOW_WE_WORK = {
  label: "How we work",
  title: "Your team decides.",
  lead: "Ordo prepares each stage, shows what it could not settle, and waits for a person before the next one starts.",
  traits: [
    { name: "Clear", text: "Anything Ordo cannot place is listed by name, never hidden." },
    {
      name: "Dependable",
      text: "Once a timetable exists, uploads lock so class lists cannot shift underneath it.",
    },
    {
      name: "Deliberate",
      text: "Each stage is reviewed before the next begins. Every change is on record.",
    },
  ],
} as const;

export const GOING_LIVE = {
  label: "Going live",
  title: "From agreement to examination day.",
  lead: "You rehearse the full cycle on your own data before it counts.",
  steps: [
    { name: "Agree the scope", text: "Data sources, roles, planning rules, and who approves the timetable." },
    {
      name: "Load real data",
      text: "A representative set of faculties, classes, courses, students and halls.",
    },
    {
      name: "Rehearse the cycle",
      text: "Timetable to attendance sheets, including closed halls and unplaced students.",
    },
    { name: "Go live", text: "Orient staff first, then check the result at each stage." },
  ],
} as const;
