import { BASE } from "../config";

/*
 * A made-up quote, holding the place of a real one. It is never shown on the
 * public site until it is approved in writing. Do not name the institution
 * anywhere in the code before then.
 */
export const QUOTE: {
  approved: boolean;
  permissionRef: string | null;
  words: string;
  name: string;
  role: string;
  institution: string;
  logo: string | null;
} = {
  approved: false,
  permissionRef: null,
  words:
    "We used to keep the timetable, the halls and the seat lists in separate files. Now the examination office works from one plan, and every department sees its own part.",
  name: "[Name]",
  role: "[role]",
  institution: "[Institution, pending written permission]",
  logo: null,
};

export const QUOTE_STAMP = "Placeholder. Not for publication until the school approves it";

/** Previews may show the placeholder, always with its stamp. */
export const SHOW_QUOTE = QUOTE.approved || BASE === "/v2";
