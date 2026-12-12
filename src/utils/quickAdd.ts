import type { RepeatRule, Schedule } from "../types";
import { isValidDateKey, normalizeDays, parseDateKey, shiftDateKey, toDateKey } from "./schedule";

export interface QuickAddResult {
  /** Input with any date/repeat phrase removed. */
  title: string;
  schedule: Schedule | null;
  /** True when a date or repeat phrase was understood. */
  recognized: boolean;
}

const WEEKDAY_ALIASES: Record<string, number> = {
  sunday: 0, sun: 0,
  monday: 1, mon: 1,
  tuesday: 2, tues: 2, tue: 2,
  wednesday: 3, weds: 3, wed: 3,
  thursday: 4, thurs: 4, thur: 4, thu: 4,
  friday: 5, fri: 5,
  saturday: 6, sat: 6,
};

const WEEKDAY_PATTERN = "sunday|sun|monday|mon|tuesday|tues|tue|wednesday|weds|wed|thursday|thurs|thur|thu|friday|fri|saturday|sat";
const WEEKDAY_LONG_PATTERN = "sunday|monday|tuesday|wednesday|thursday|friday|saturday";
const WEEKDAY_SHORT_PATTERN = "sun|mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat";
const MONTH_PATTERN = "january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sept|sep|october|oct|november|nov|december|dec";

const MONTH_ALIASES: Record<string, number> = {
  january: 0, jan: 0,
  february: 1, feb: 1,
  march: 2, mar: 2,
  april: 3, apr: 3,
  may: 4,
  june: 5, jun: 5,
  july: 6, jul: 6,
  august: 7, aug: 7,
  september: 8, sept: 8, sep: 8,
  october: 9, oct: 9,
  november: 10, nov: 10,
  december: 11, dec: 11,
};

const WEEKDAY_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const RE_EVERY_DAY = /\bevery\s+day\b/i;
const RE_EVERY_WEEKDAY = /\bevery\s+weekdays?\b/i;
const RE_EVERY_WEEK = /\bevery\s+week\b/i;
const RE_EVERY_MONTH = /\bevery\s+month\b/i;
const RE_EVERY_NAMED_DAY = new RegExp(`\\bevery\\s+(${WEEKDAY_PATTERN})\\b`, "i");

const RE_ISO_DATE = /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/;
const RE_RELATIVE_DAY = /\b(today|tonight|tomorrow)(?!['’]s)\b/i;
const RE_IN_DAYS = /\bin\s+(\d{1,2}|an?)\s+(days?|weeks?)\b/i;
const RE_NEXT_WEEK = /\bnext\s+week\b/i;
const RE_NEXT_DAY = new RegExp(`\\bnext\\s+(${WEEKDAY_PATTERN})\\b`, "i");
const RE_NAMED_DAY = new RegExp(`\\b(${WEEKDAY_LONG_PATTERN})\\b`, "i");
const RE_ON_SHORT_DAY = new RegExp(`\\b(?:on|this)\\s+(${WEEKDAY_SHORT_PATTERN})\\b`, "i");
const RE_MONTH_DAY = new RegExp(`\\b(${MONTH_PATTERN})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?\\b`, "i");
const RE_DAY_MONTH = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH_PATTERN})(?:,?\\s+(\\d{4}))?\\b`, "i");
const RE_TIME = /\bat\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?\b/i;

interface Span {
  start: number;
  end: number;
}

interface DateMatch extends Span {
  date: string;
}

interface RepeatMatch extends Span {
  repeat: RepeatRule;
  daysOfWeek?: number[];
}

function weekdayDate(day: number, fromKey: string, strict: boolean): string {
  const from = parseDateKey(fromKey);
  let delta = (day - from.getDay() + 7) % 7;
  if (strict && delta === 0) delta = 7;
  return shiftDateKey(fromKey, delta);
}

function monthDate(month: number, day: number, year: number | undefined, nowKey: string): string | null {
  const today = parseDateKey(nowKey);
  const tryYear = (y: number): string | null => {
    const d = new Date(y, month, day);
    if (d.getFullYear() !== y || d.getMonth() !== month || d.getDate() !== day) return null;
    return toDateKey(d);
  };

  if (year !== undefined) return tryYear(year);

  const thisYear = tryYear(today.getFullYear());
  if (thisYear && thisYear >= nowKey) return thisYear;
  return tryYear(today.getFullYear() + 1);
}

function firstRepeatMatch(text: string): RepeatMatch | null {
  const candidates: RepeatMatch[] = [];
  const add = (match: RegExpExecArray | null, repeat: RepeatRule, daysOfWeek?: number[]) => {
    if (!match) return;
    candidates.push({ start: match.index, end: match.index + match[0].length, repeat, ...(daysOfWeek ? { daysOfWeek } : {}) });
  };

  add(RE_EVERY_DAY.exec(text), "daily");
  add(RE_EVERY_WEEKDAY.exec(text), "weekdays");
  add(RE_EVERY_WEEK.exec(text), "weekly");
  add(RE_EVERY_MONTH.exec(text), "monthly");

  const named = RE_EVERY_NAMED_DAY.exec(text);
  if (named) {
    const day = WEEKDAY_ALIASES[named[1].toLowerCase()];
    if (day !== undefined) add(named, "custom", [day]);
  }

  if (candidates.length === 0) return null;
  return candidates.sort((a, b) => a.start - b.start)[0];
}

function firstDateMatch(text: string, nowKey: string, ignored?: Span | null): DateMatch | null {
  const candidates: DateMatch[] = [];
  const overlapping = (start: number, end: number) => !!ignored && start < ignored.end && end > ignored.start;
  const add = (match: RegExpExecArray | null, date: string | null) => {
    if (!match || !date) return;
    const start = match.index;
    const end = start + match[0].length;
    if (overlapping(start, end)) return;
    candidates.push({ start, end, date });
  };

  const iso = RE_ISO_DATE.exec(text);
  if (iso) {
    const key = [iso[1], iso[2].padStart(2, "0"), iso[3].padStart(2, "0")].join("-");
    if (isValidDateKey(key)) add(iso, key);
  }

  const relative = RE_RELATIVE_DAY.exec(text);
  if (relative) {
    const word = relative[1].toLowerCase();
    add(relative, word === "tomorrow" ? shiftDateKey(nowKey, 1) : nowKey);
  }

  const inDays = RE_IN_DAYS.exec(text);
  if (inDays) {
    const amount = /^\d+$/.test(inDays[1]) ? Number(inDays[1]) : 1;
    const days = /week/i.test(inDays[2]) ? amount * 7 : amount;
    add(inDays, shiftDateKey(nowKey, Math.min(days, 366)));
  }

  const nextWeek = RE_NEXT_WEEK.exec(text);
  if (nextWeek) add(nextWeek, shiftDateKey(nowKey, 7));

  const nextDay = RE_NEXT_DAY.exec(text);
  if (nextDay) {
    const day = WEEKDAY_ALIASES[nextDay[1].toLowerCase()];
    if (day !== undefined) add(nextDay, weekdayDate(day, nowKey, true));
  }

  const namedDay = RE_NAMED_DAY.exec(text);
  if (namedDay) {
    const day = WEEKDAY_ALIASES[namedDay[1].toLowerCase()];
    if (day !== undefined) add(namedDay, weekdayDate(day, nowKey, false));
  }

  const shortDay = RE_ON_SHORT_DAY.exec(text);
  if (shortDay) {
    const day = WEEKDAY_ALIASES[shortDay[1].toLowerCase()];
    if (day !== undefined) add(shortDay, weekdayDate(day, nowKey, false));
  }

  const monthDay = RE_MONTH_DAY.exec(text);
  if (monthDay) {
    const month = MONTH_ALIASES[monthDay[1].toLowerCase()];
    if (month !== undefined) {
      const year = monthDay[3] ? Number(monthDay[3]) : undefined;
      add(monthDay, monthDate(month, Number(monthDay[2]), year, nowKey));
    }
  }

  const dayMonth = RE_DAY_MONTH.exec(text);
  if (dayMonth) {
    const month = MONTH_ALIASES[dayMonth[2].toLowerCase()];
    if (month !== undefined) {
      const year = dayMonth[3] ? Number(dayMonth[3]) : undefined;
      add(dayMonth, monthDate(month, Number(dayMonth[1]), year, nowKey));
    }
  }

  if (candidates.length === 0) return null;
  return candidates.sort((a, b) => a.start - b.start)[0];
}

function stripSpans(text: string, spans: Span[]): string {
  const sorted = [...spans].sort((a, b) => b.start - a.start);
  let next = text;
  for (const span of sorted) {
    next = next.slice(0, span.start) + " " + next.slice(span.end);
  }

  const cleaned = next
    .replace(/\s+/g, " ")
    .replace(/^[\s,;:.·–—-]+/, "")
    .replace(/[\s,;:.·–—-]+$/, "")
    .replace(/\s+(?:on|at|by|due|for|from|starting|start|this|next|coming)$/i, "")
    .replace(/^(?:on|at|by|due|from|this|next|coming)\s+/i, "")
    .trim();

  return cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : "";
}

/**
 * Lightweight, local-only natural language for quick capture.
 * Supports: today/tomorrow, weekdays ("friday", "next friday"), "in 3 days",
 * "next week", ISO dates, "Dec 20" / "20 Dec", and "every day / week /
 * weekday / month / <weekday>". Times are understood only well enough to be
 * removed ("tomorrow at 6pm") because NoteCheck schedules by day.
 */
export function parseQuickAdd(raw: string, now = new Date()): QuickAddResult {
  const text = raw.replace(/\s+/g, " ").trim();
  if (!text) return { title: "", schedule: null, recognized: false };

  const nowKey = toDateKey(now);
  const repeatMatch = firstRepeatMatch(text);
  const dateMatch = firstDateMatch(text, nowKey, repeatMatch);

  if (!repeatMatch && !dateMatch) {
    return { title: text, schedule: null, recognized: false };
  }

  const spans: Span[] = [];
  let repeat: RepeatRule = "none";
  let daysOfWeek: number[] | undefined;
  let start = dateMatch?.date;

  if (repeatMatch) {
    repeat = repeatMatch.repeat;
    daysOfWeek = repeatMatch.daysOfWeek;
    spans.push(repeatMatch);

    if (!start) {
      if (repeat === "weekdays") start = weekdayDate(1, nowKey, false);
      else if (repeat === "custom" && daysOfWeek?.length) start = weekdayDate(daysOfWeek[0], nowKey, false);
      else start = nowKey;
    }
  }

  if (dateMatch) spans.push(dateMatch);

  const time = RE_TIME.exec(text);
  if (time) spans.push({ start: time.index, end: time.index + time[0].length });

  if (!start || !isValidDateKey(start)) {
    return { title: stripSpans(text, []), schedule: null, recognized: false };
  }

  const schedule: Schedule = {
    date: start,
    repeat,
    ...(repeat === "custom" ? { daysOfWeek: normalizeDays(daysOfWeek) } : {}),
  };

  return {
    title: stripSpans(text, spans),
    schedule,
    recognized: true,
  };
}

/** Short, human label for the quick-add preview line. */
export function quickAddScheduleLabel(schedule: Schedule, now = new Date()): string {
  const repeat = schedule.repeat || "none";
  if (repeat === "daily") return "Every day";
  if (repeat === "weekdays") return "Every weekday";
  if (repeat === "weekly") return "Every week";
  if (repeat === "monthly") return "Every month";
  if (repeat === "custom") {
    const days = normalizeDays(schedule.daysOfWeek);
    if (days.length === 7) return "Every day";
    if (days.length === 0) return "Custom repeat";
    return `Every ${days.map((d) => WEEKDAY_LONG[d]).join(", ")}`;
  }

  if (!isValidDateKey(schedule.date)) return "Scheduled";
  const today = toDateKey(now);
  const target = parseDateKey(schedule.date);
  const diff = Math.round((target.getTime() - parseDateKey(today).getTime()) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff > 1 && diff < 7) return WEEKDAY_LONG[target.getDay()];
  return target.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
