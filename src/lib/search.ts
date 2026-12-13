/** Trader search input rules, shared by the API route and the search box. Pure, no I/O. */

export const SEARCH_MIN_LENGTH = 2;
export const SEARCH_MAX_LENGTH = 60;
export const SEARCH_RESULT_LIMIT = 10;

/**
 * Cleans a free-text trader search. Returns null when there is nothing worth sending to Centaur.
 * A leading "@" is dropped so "@handle" and "handle" find the same trader. Control characters are removed.
 */
export function normaliseSearch(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const s = raw
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^@+/, "")
    .trim();
  if (s.length < SEARCH_MIN_LENGTH) return null;
  return s.slice(0, SEARCH_MAX_LENGTH);
}
