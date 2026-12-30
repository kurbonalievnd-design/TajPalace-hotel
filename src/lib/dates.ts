// Dates are handled as YYYY-MM-DD strings. Safe to import in the browser and on the server.

export const DAY = 86_400_000;
export const MAX_NIGHTS = 30;
export const MAX_DAYS_AHEAD = 365;

export const toTime = (date: string) => Date.parse(`${date}T00:00:00Z`);
export const toDate = (time: number) => new Date(time).toISOString().slice(0, 10);
export const addDays = (date: string, days: number) => toDate(toTime(date) + days * DAY);

const isDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(toTime(value)) && toDate(toTime(value)) === value;

/** A date field turns a year typed as "27" into 0027; the guest means 2027. */
export const fixShortYear = (value: string) => value.replace(/^00(\d\d)-/, '20$1-');

/** For people to read: 01.01.2027 */
export const formatDate = (date: string) => (isDate(date) ? date.split('-').reverse().join('.') : date);

/** An empty check-out means "not chosen yet": then only check-in is judged. */
export function datesAreValid(checkIn: string, checkOut: string, todayDate: string): boolean {
  if (!isDate(checkIn)) return false;
  const daysAhead = (toTime(checkIn) - toTime(todayDate)) / DAY;
  if (daysAhead < 0 || daysAhead > MAX_DAYS_AHEAD) return false;
  if (!checkOut) return true;
  if (!isDate(checkOut)) return false;
  const nights = (toTime(checkOut) - toTime(checkIn)) / DAY;
  return nights >= 1 && nights <= MAX_NIGHTS;
}
