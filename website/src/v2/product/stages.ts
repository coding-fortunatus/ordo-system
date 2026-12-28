/** The five stages of the dashboard pictures, in order. */
export const STAGES = [
  { name: "Records", screen: "records" },
  { name: "Timetable", screen: "timetable" },
  { name: "Halls", screen: "halls" },
  { name: "Seats", screen: "seats" },
  { name: "Documents", screen: "documents" },
];

/** How stage `i` stands while `now` is showing. */
export const stageState = (i: number, now: number) => (i < now ? "done" : i === now ? "now" : undefined);
