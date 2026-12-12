import { describe, expect, it } from "vitest";
import {
  addMonths,
  formatSchedule,
  isActiveChecklist,
  isValidDateKey,
  notesForDate,
  normalizeDays,
  occursOnDate,
  parseDateKey,
  scheduleStatus,
  shiftDateKey,
  shiftScheduleDate,
  startOfMonth,
  toDateKey,
} from "./schedule";
import type { Note, Schedule } from "../types";

const note = (patch: Partial<Note>): Note => ({
  id: "n",
  title: "",
  type: "note",
  content: "",
  items: [],
  tags: [],
  pinned: false,
  color: "blue",
  schedule: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  ...patch,
});

describe("date keys", () => {
  it("round-trips a date", () => {
    const d = new Date(2026, 11, 9);
    expect(toDateKey(d)).toBe("2026-12-09");
    expect(parseDateKey("2026-12-09")).toEqual(d);
  });

  it("accepts real dates only", () => {
    expect(isValidDateKey("2028-02-29")).toBe(true);
    expect(isValidDateKey("2026-02-30")).toBe(false);
    expect(isValidDateKey("2026-2-3")).toBe(false);
    expect(isValidDateKey(undefined)).toBe(false);
    expect(isValidDateKey("")).toBe(false);
  });

  it("moves months from the first of the month", () => {
    expect(startOfMonth(new Date(2026, 11, 9))).toEqual(new Date(2026, 11, 1));
    expect(addMonths(new Date(2026, 0, 31), 1)).toEqual(new Date(2026, 1, 1));
    expect(addMonths(new Date(2026, 0, 1), -1)).toEqual(new Date(2025, 11, 1));
  });
});

describe("normalizeDays", () => {
  it("dedupes, sorts and clamps to 0-6", () => {
    expect(normalizeDays([6, 1, 6, 9, -1, "3"])).toEqual([1, 3, 6]);
  });
  it("returns [] for non-arrays", () => {
    expect(normalizeDays("monday")).toEqual([]);
    expect(normalizeDays(undefined)).toEqual([]);
  });
});

describe("occursOnDate", () => {
  it("one-off schedules occur on their start date only", () => {
    expect(occursOnDate({ date: "2026-01-01", repeat: "none" }, "2026-01-01")).toBe(true);
    expect(occursOnDate({ date: "2026-01-01", repeat: "none" }, "2026-01-02")).toBe(false);
  });

  it("never occurs before the start", () => {
    for (const repeat of ["daily", "weekdays", "weekly", "monthly", "custom"] as const) {
      expect(occursOnDate({ date: "2026-01-01", repeat, daysOfWeek: [1] }, "2025-12-31")).toBe(false);
    }
  });

  it("daily occurs every day after the start", () => {
    expect(occursOnDate({ date: "2026-01-01", repeat: "daily" }, "2026-03-05")).toBe(true);
  });

  it("weekdays skips the weekend", () => {
    // 2026-01-03 is a Saturday, 2026-01-05 a Monday.
    expect(occursOnDate({ date: "2026-01-01", repeat: "weekdays" }, "2026-01-03")).toBe(false);
    expect(occursOnDate({ date: "2026-01-01", repeat: "weekdays" }, "2026-01-05")).toBe(true);
  });

  it("weekly repeats on the start weekday", () => {
    expect(occursOnDate({ date: "2026-01-01", repeat: "weekly" }, "2026-01-15")).toBe(true);
    expect(occursOnDate({ date: "2026-01-01", repeat: "weekly" }, "2026-01-16")).toBe(false);
  });

  it("monthly clamps to the last day of short months", () => {
    expect(occursOnDate({ date: "2026-01-31", repeat: "monthly" }, "2026-02-28")).toBe(true);
    expect(occursOnDate({ date: "2026-01-31", repeat: "monthly" }, "2026-02-27")).toBe(false);
    expect(occursOnDate({ date: "2028-01-31", repeat: "monthly" }, "2028-02-29")).toBe(true);
    expect(occursOnDate({ date: "2026-01-31", repeat: "monthly" }, "2025-12-31")).toBe(false);
  });

  it("custom repeats on the chosen weekdays", () => {
    const schedule = { date: "2026-01-01", repeat: "custom" as const, daysOfWeek: [0, 6] };
    expect(occursOnDate(schedule, "2026-01-04")).toBe(true); // Sunday
    expect(occursOnDate(schedule, "2026-01-05")).toBe(false); // Monday
  });

  it("respects the end date inclusively", () => {
    const schedule = { date: "2026-01-01", repeat: "daily" as const, endDate: "2026-01-10" };
    expect(occursOnDate(schedule, "2026-01-10")).toBe(true);
    expect(occursOnDate(schedule, "2026-01-11")).toBe(false);
  });

  it("ignores invalid schedules", () => {
    expect(occursOnDate(null, "2026-01-01")).toBe(false);
    expect(occursOnDate({ date: "2026-13-01", repeat: "daily" }, "2026-02-01")).toBe(false);
    expect(occursOnDate({ date: "2026-01-01", repeat: "daily" }, "bad")).toBe(false);
  });
});

describe("notesForDate / isActiveChecklist", () => {
  const list = [
    note({ id: "a", schedule: { date: "2026-01-05", repeat: "none" } }),
    note({ id: "b", type: "checklist", items: [{ id: "i", text: "x", done: true }], schedule: { date: "2026-01-05", repeat: "none" } }),
    note({ id: "c", type: "checklist", items: [{ id: "i", text: "x", done: false }], schedule: { date: "2026-01-05", repeat: "none" } }),
  ];

  it("lists everything scheduled for a day", () => {
    expect(notesForDate(list, "2026-01-05").map((n) => n.id)).toEqual(["a", "b", "c"]);
  });

  it("can keep only active checklists", () => {
    expect(notesForDate(list, "2026-01-05", true).map((n) => n.id)).toEqual(["c"]);
  });

  it("treats empty checklists as active", () => {
    expect(isActiveChecklist(note({ type: "checklist", items: [] }))).toBe(true);
    expect(isActiveChecklist(note({ type: "checklist", items: [{ id: "i", text: "x", done: true }] }))).toBe(false);
    expect(isActiveChecklist(note({ type: "checklist", items: [{ id: "i", text: "x", done: false }], completedAt: "2026-01-05T12:00:00.000Z" }))).toBe(false);
  });
});

describe("formatSchedule", () => {
  it("labels the start date and repeat", () => {
    const text = formatSchedule({ date: "2026-01-05", repeat: "weekly" });
    expect(text).toContain("Jan 5, 2026");
    expect(text).toContain(" · weekly");
  });

  it("summarizes custom day sets", () => {
    expect(formatSchedule({ date: "2026-01-05", repeat: "custom", daysOfWeek: [1, 2, 3, 4, 5] })).toContain("weekdays");
    expect(formatSchedule({ date: "2026-01-05", repeat: "custom", daysOfWeek: [0, 6] })).toContain("weekends");
    expect(formatSchedule({ date: "2026-01-05", repeat: "custom", daysOfWeek: [1, 3] })).toContain("Mon, Wed");
  });

  it("handles missing schedules", () => {
    expect(formatSchedule(null)).toBe("No schedule");
    expect(formatSchedule({ date: "nope", repeat: "none" })).toBe("No schedule");
  });
});

describe("scheduleStatus", () => {
  const today = "2026-06-10";
  it("reports today, overdue, upcoming and none", () => {
    expect(scheduleStatus({ date: today, repeat: "none" }, today)).toBe("today");
    expect(scheduleStatus({ date: "2026-06-01", repeat: "none" }, today)).toBe("overdue");
    expect(scheduleStatus({ date: "2026-06-20", repeat: "none" }, today)).toBe("upcoming");
    expect(scheduleStatus(null, today)).toBe("none");
  });
  it("a repeating item is never overdue", () => {
    expect(scheduleStatus({ date: "2026-01-01", repeat: "weekly" }, today)).toBe("upcoming");
  });
  it("an ended schedule is none", () => {
    expect(scheduleStatus({ date: "2026-01-01", repeat: "daily", endDate: "2026-02-01" }, today)).toBe("none");
  });
});

describe("shiftDateKey / shiftScheduleDate", () => {
  it("shifts across month and year boundaries", () => {
    expect(shiftDateKey("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftDateKey("2026-03-01", -1)).toBe("2026-02-28");
    expect(shiftDateKey("2024-02-28", 1)).toBe("2024-02-29");
    expect(shiftDateKey("bad", 2)).toBe("bad");
  });

  it("moves the start date and keeps a still-valid end date", () => {
    const schedule: Schedule = { date: "2026-12-10", repeat: "daily", endDate: "2026-12-20" };
    expect(shiftScheduleDate(schedule, "2026-12-15")).toEqual({
      date: "2026-12-15",
      repeat: "daily",
      endDate: "2026-12-20",
    });
  });

  it("drops an end date that would fall before the new start", () => {
    const schedule: Schedule = { date: "2026-12-10", repeat: "none", endDate: "2026-12-12" };
    expect(shiftScheduleDate(schedule, "2026-12-15")).toEqual({ date: "2026-12-15", repeat: "none" });
  });

  it("preserves custom repeat days and ignores invalid targets", () => {
    const schedule: Schedule = { date: "2026-12-10", repeat: "custom", daysOfWeek: [1, 4] };
    expect(shiftScheduleDate(schedule, "2026-12-14")).toEqual({
      date: "2026-12-14",
      repeat: "custom",
      daysOfWeek: [1, 4],
    });
    expect(shiftScheduleDate(schedule, "not-a-date")).toBe(schedule);
  });
});
