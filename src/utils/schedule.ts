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
  const da = new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime();
  const db = new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime();
  return Math.floor((db - da) / ms);
}

export function occursOnDate(schedule: Schedule | null | undefined, dateKey: string): boolean {
  if (!schedule?.date) return false;
  if (schedule.endDate && dateKey > schedule.endDate) return false;
  if (dateKey < schedule.date) return false;
  if (dateKey === schedule.date) return true;

  const start = parseDateKey(schedule.date);
  const target = parseDateKey(dateKey);
  const diff = dayDiff(start, target);
  const repeat = schedule.repeat || "none";

  if (repeat === "none") return false;
  if (repeat === "daily") return diff >= 0;
  if (repeat === "weekdays") return diff >= 0 && target.getDay() >= 1 && target.getDay() <= 5;
  if (repeat === "weekly") return diff >= 0 && diff % 7 === 0;
  if (repeat === "monthly") {
    return (
      target.getDate() === start.getDate() &&
      (target.getFullYear() > start.getFullYear() ||
        (target.getFullYear() === start.getFullYear() && target.getMonth() >= start.getMonth()))
    );
  }
  return false;
}

export function isActiveChecklist(note: Note): boolean {
  return note.type === "checklist" && note.items.some((i) => !i.done);
}

export function notesForDate(notes: Note[], dateKey: string, activeOnly = false): Note[] {
  return notes.filter((n) => occursOnDate(n.schedule, dateKey) && (!activeOnly || isActiveChecklist(n)));
}

export function formatSchedule(schedule?: Schedule | null): string {
  if (!schedule?.date) return "No schedule";
  const repeat = schedule.repeat && schedule.repeat !== "none" ? ` · ${schedule.repeat}` : "";
  const time = schedule.time ? ` ${schedule.time}` : "";
  return `${schedule.date}${time}${repeat}`;
}
