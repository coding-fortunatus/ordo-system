/*
 * The only figures on the site, kept with the line that says where they come
 * from. Show them through components/Figures, which always adds the basis.
 */

export interface Figure {
  value: string;
  what: string;
  note: string;
}

export const FIGURES = {
  students: { value: "27,020", what: "students seated", note: "In testing" },
  courses: { value: "1,171", what: "courses scheduled", note: "In testing, across 12 faculties" },
  time: { value: "1m 12s", what: "to generate the timetable", note: "In testing" },
} satisfies Record<string, Figure>;

export type FigureName = keyof typeof FIGURES;

export const FIGURES_BASIS =
  "These figures come from Ordo’s internal testing on our own servers. Your results will depend on your data.";
