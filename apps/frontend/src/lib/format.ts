/**
 * Display formatting for uploaded records. Spreadsheet imports arrive with
 * shouty capitals, stray whitespace and pandas' "nan" for empty cells, so
 * every name, email and course title goes through these before it hits the UI.
 */

/** Shown wherever a value is missing. */
export const EMPTY = "—";

const BLANK_TOKENS = new Set(["", "nan", "none", "null", "undefined", "n/a", "na", "-"]);

/** True for null/undefined, empty strings and spreadsheet placeholders like "nan". */
export function isBlank(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === "number") return Number.isNaN(value);
  return BLANK_TOKENS.has(String(value).trim().toLowerCase());
}

/** The value as trimmed text, or EMPTY when it's blank. */
export function orEmpty(value: unknown): string {
  return isBlank(value) ? EMPTY : String(value).trim().replace(/\s+/g, " ");
}

/** Capitalise one word, keeping hyphen/apostrophe parts ("o'neil-ade" → "O'Neil-Ade"). */
function capitalise(word: string): string {
  return word
    .toLowerCase()
    .replace(/(^|[-'’])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase());
}

/** A person's name in Title Case, or EMPTY when every part is blank. */
export function formatName(...parts: Array<string | null | undefined>): string {
  const words = parts
    .filter((p) => !isBlank(p))
    .flatMap((p) => String(p).trim().split(/\s+/))
    .map(capitalise);
  return words.length ? words.join(" ") : EMPTY;
}

/** Initials for avatar chips, from the non-blank name parts. */
export function initials(...parts: Array<string | null | undefined>): string {
  return parts
    .filter((p) => !isBlank(p))
    .map((p) => String(p).trim()[0]?.toUpperCase() ?? "")
    .join("");
}

/** Emails are case-insensitive; show them lowercased and trimmed. */
export function formatEmail(value: string | null | undefined): string {
  return isBlank(value) ? EMPTY : String(value).trim().toLowerCase();
}

const MINOR_WORDS = new Set([
  "a", "an", "and", "as", "at", "by", "for", "from", "in", "into", "of", "on", "or", "the", "to", "with",
]);
const ROMAN = /^(i|ii|iii|iv|v|vi|vii|viii|ix|x)$/i;

/**
 * Course and document titles in Title Case: minor words stay lowercase
 * (except first), Roman numerals stay upper ("Mathematics II"), and tokens
 * with digits are left alone ("Phase 2a").
 */
export function formatTitle(value: string | null | undefined): string {
  if (isBlank(value)) return EMPTY;
  return String(value)
    .trim()
    .split(/\s+/)
    .map((word, i) => {
      if (/\d/.test(word)) return word;
      if (ROMAN.test(word)) return word.toUpperCase();
      if (i > 0 && MINOR_WORDS.has(word.toLowerCase())) return word.toLowerCase();
      return capitalise(word);
    })
    .join(" ");
}

/* ------------------------------------------------------------ dates & numbers
 * One locale and one shape for every date on screen, so a card never shows
 * "Nov 28" next to "28/11/2026". Day first, month as a word, 24-hour time:
 *   formatDate      28 Nov 2026
 *   formatShortDate 28 Nov
 *   formatDateTime  28 Nov 2026, 14:05
 *   formatTime      14:05
 *   formatRelative  just now · 5 min ago · 3 h ago · 2 days ago · 28 Nov 2026
 */

export const LOCALE = "en-GB";

type DateInput = string | number | Date | null | undefined;

/** A Date from an ISO string, timestamp or Date. Bare "YYYY-MM-DD" is read as a local day, not UTC midnight. */
export function toDate(value: DateInput): Date | null {
  if (value === null || value === undefined || value === "") return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function dateFormat(options: Intl.DateTimeFormatOptions) {
  const fmt = new Intl.DateTimeFormat(LOCALE, options);
  return (value: DateInput, empty: string = EMPTY) => {
    const date = toDate(value);
    return date ? fmt.format(date) : empty;
  };
}

export const formatDate = dateFormat({ day: "numeric", month: "short", year: "numeric" });
export const formatShortDate = dateFormat({ day: "numeric", month: "short" });
export const formatTime = dateFormat({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
export const formatTimeSeconds = dateFormat({ hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
export const formatDateTime = dateFormat({
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
/** An exam day: "Mon 28 Nov". */
export const formatExamDay = dateFormat({ weekday: "short", day: "numeric", month: "short" });
/** An exam day with its year, for pickers and titles: "Mon 28 Nov 2026". */
export const formatExamDate = dateFormat({ weekday: "short", day: "numeric", month: "short", year: "numeric" });

/** How long ago, for activity feeds. Older than a week falls back to the date. */
export function formatRelative(value: DateInput, empty: string = EMPTY): string {
  const date = toDate(value);
  if (!date) return empty;
  const seconds = Math.round((Date.now() - date.getTime()) / 1000);
  if (seconds < 0) return formatDateTime(date);
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return days === 1 ? "yesterday" : `${days} days ago`;
  return formatDate(date);
}

/** A whole count with thousands separators: 12,480. */
export function formatCount(value: number | null | undefined, empty: string = EMPTY): string {
  return value === null || value === undefined || Number.isNaN(value) ? empty : Math.round(value).toLocaleString(LOCALE);
}

/** A share as a percentage: 0.873 → "87%", with one decimal below 10%. */
export function formatPercent(ratio: number | null | undefined, empty: string = EMPTY): string {
  if (ratio === null || ratio === undefined || Number.isNaN(ratio)) return empty;
  const pct = ratio * 100;
  const digits = pct !== 0 && Math.abs(pct) < 10 ? 1 : 0;
  return `${pct.toLocaleString(LOCALE, { maximumFractionDigits: digits })}%`;
}

/** A file or backup size: 2.4 MB. */
export function formatBytes(bytes: number | null | undefined, empty: string = EMPTY): string {
  if (bytes === null || bytes === undefined) return empty;
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(value >= 10 || unit === 0 ? 0 : 1)} ${units[unit]}`;
}

/** "1 class", "3 classes": a count with its noun. */
export function plural(count: number, one: string, many = `${one}s`): string {
  return `${formatCount(count)} ${count === 1 ? one : many}`;
}

/** "By quotation", or the price in naira with separators. */
export function priceLabel(value: number | null): string {
  return value === null ? "By quotation" : `₦${value.toLocaleString()}`;
}
