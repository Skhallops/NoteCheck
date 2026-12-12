import { Note, Schedule } from "../types";

export function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/** Shift a YYYY-MM-DD key by whole days, staying in local time. */
export function shiftDateKey(key: string, days: number): string {
  if (!isValidDateKey(key) || !Number.isFinite(days)) return key;
  const d = parseDateKey(key);
  d.setDate(d.getDate() + Math.trunc(days));
  return toDateKey(d);
}

/** Move a schedule's start date, keeping an end date that is still in range. */
export function shiftScheduleDate(schedule: Schedule, dateKey: string): Schedule {
  if (!isValidDateKey(dateKey)) return schedule;
  const { endDate, ...rest } = schedule;
  return {
    ...rest,
    date: dateKey,
    ...(isValidDateKey(endDate) && endDate >= dateKey ? { endDate } : {}),
  };
}

export function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

export function addMonths(d: Date, delta: number): Date {
  return new Date(d.getFullYear(), d.getMonth() + delta, 1);
}

function dayDiff(a: Date, b: Date): number {
  const ms = 24 * 60 * 60 * 1000;
  const da = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const db = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.floor((db - da) / ms);
}

export function isValidDateKey(key: string | undefined): key is string {
  if (!key || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function normalizeDays(days: unknown): number[] {
  if (!Array.isArray(days)) return [];
  return Array.from(new Set(days.map((d) => Number(d)).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))).sort((a, b) => a - b);
}

export function occursOnDate(schedule: Schedule | null | undefined, dateKey: string): boolean {
  if (!schedule?.date || !isValidDateKey(schedule.date) || !isValidDateKey(dateKey)) return false;
  const startDate = schedule.date;
  const endDate = isValidDateKey(schedule.endDate) && schedule.endDate >= startDate ? schedule.endDate : undefined;
  if (endDate && dateKey > endDate) return false;
  if (dateKey < startDate) return false;
  if (dateKey === startDate) return true;

  const start = parseDateKey(startDate);
  const target = parseDateKey(dateKey);
  const diff = dayDiff(start, target);
  const repeat = schedule.repeat || "none";

  if (repeat === "none") return false;
  if (repeat === "daily") return diff >= 0;
  if (repeat === "weekdays") return diff >= 0 && target.getDay() >= 1 && target.getDay() <= 5;
  if (repeat === "weekly") return diff >= 0 && diff % 7 === 0;
  if (repeat === "custom") {
    const days = normalizeDays(schedule.daysOfWeek);
    return diff >= 0 && days.includes(target.getDay());
  }
  if (repeat === "monthly") {
    const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    const expectedDay = Math.min(start.getDate(), lastDay);
    return (
      target.getDate() === expectedDay &&
      (target.getFullYear() > start.getFullYear() ||
        (target.getFullYear() === start.getFullYear() && target.getMonth() >= start.getMonth()))
    );
  }
  return false;
}

export function isActiveChecklist(note: Note): boolean {
  if (note.completedAt) return false;
  return note.type === "checklist" && (note.items.length === 0 || note.items.some((i) => !i.done));
}

export function notesForDate(notes: Note[], dateKey: string, activeOnly = false): Note[] {
  return notes.filter((n) => occursOnDate(n.schedule, dateKey) && (!activeOnly || isActiveChecklist(n)));
}

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
function formatCustomDays(days: number[]): string {
  const d = normalizeDays(days);
  if (d.length === 0) return "custom";
  if (d.length === 7) return "daily";
  const weekdays = [1, 2, 3, 4, 5];
  const weekend = [0, 6];
  if (weekdays.every((x) => d.includes(x)) && d.length === 5) return "weekdays";
  if (weekend.every((x) => d.includes(x)) && d.length === 2) return "weekends";
  return d.map((i) => DAY_LABELS[i]).join(", ");
}

export function formatSchedule(schedule?: Schedule | null): string {
  if (!schedule?.date || !isValidDateKey(schedule.date)) return "No schedule";
  const d = parseDateKey(schedule.date);
    const dateLabel = d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  const rep = schedule.repeat && schedule.repeat !== "none"
    ? ` · ${schedule.repeat === "custom" ? formatCustomDays(schedule.daysOfWeek || []) : schedule.repeat}`
    : "";
  return `${dateLabel}${rep}`;
}

export function scheduleStatus(schedule: Schedule | null | undefined, todayKey = toDateKey(new Date())): "none" | "overdue" | "today" | "upcoming" {
  if (!schedule?.date || !isValidDateKey(schedule.date)) return "none";
  const start = schedule.date;
  const end = isValidDateKey(schedule.endDate) && schedule.endDate >= start ? schedule.endDate : undefined;
  if (occursOnDate(schedule, todayKey)) return "today";
  if (end && todayKey > end) return "none";
  if ((schedule.repeat || "none") === "none") {
    return start < todayKey ? "overdue" : "upcoming";
  }
  if (start > todayKey) return "upcoming";
  return "upcoming";
}
