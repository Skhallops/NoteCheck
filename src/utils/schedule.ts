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

function isValidDateKey(key: string | undefined): key is string {
  return !!key && /^\d{4}-\d{2}-\d{2}$/.test(key);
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
  return note.type === "checklist" && (note.items.length === 0 || note.items.some((i) => !i.done));
}

export function notesForDate(notes: Note[], dateKey: string, activeOnly = false): Note[] {
  return notes.filter((n) => occursOnDate(n.schedule, dateKey) && (!activeOnly || isActiveChecklist(n)));
}

export function formatSchedule(schedule?: Schedule | null): string {
  if (!schedule?.date) return "No schedule";
  const d = parseDateKey(schedule.date);
  const dateLabel = d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  const time = schedule.time ? ` ${schedule.time}` : "";
  const rep = schedule.repeat && schedule.repeat !== "none" ? ` · ${schedule.repeat}` : "";
  return `${dateLabel}${time}${rep}`;
}


