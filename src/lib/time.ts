// All business times are Miami time, whatever time zone the server or visitor is in.
export const TIME_ZONE = "America/New_York";

/** A calendar day as "YYYY-MM-DD". */
export type Day = string;

function offsetMinutes(instant: Date) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: TIME_ZONE, hourCycle: "h23", year: "numeric", month: "numeric",
      day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",
    }).formatToParts(instant).map((x) => [x.type, Number(x.value)]),
  );
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - Math.floor(instant.getTime() / 1000) * 1000) / 60000);
}

/** Miami wall-clock time (day plus minutes from midnight) to an exact instant. */
export function miamiToDate(day: Day, minutes: number): Date {
  const [y, m, d] = day.split("-").map(Number);
  const guess = Date.UTC(y, m - 1, d, 0, minutes);
  const first = guess - offsetMinutes(new Date(guess)) * 60000;
  return new Date(guess - offsetMinutes(new Date(first)) * 60000);
}

export function miamiDay(instant: Date): Day {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(instant);
}

export function addDays(day: Day, n: number): Day {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export function weekdayOf(day: Day) {
  return new Date(`${day}T00:00:00Z`).getUTCDay();
}

export function isDay(value: string): value is Day {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const t = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === value;
}

const fmt = (o: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, ...o });
  return (d: Date) => f.format(d);
};
export const formatTime = fmt({ hour: "numeric", minute: "2-digit" });
export const formatDate = fmt({ weekday: "short", month: "short", day: "numeric" });
export const formatLongDate = fmt({ weekday: "long", month: "long", day: "numeric", year: "numeric" });
export const formatDateTime = fmt({ month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** Formats a Day without any time zone shift. */
export function formatDay(day: Day, o: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric" }) {
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...o }).format(new Date(`${day}T00:00:00Z`));
}

/** 570 -> "9:30 AM" */
export function formatMinutes(minutes: number) {
  const h = Math.floor(minutes / 60) % 24;
  return `${h % 12 || 12}:${String(minutes % 60).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}
