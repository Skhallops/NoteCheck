import { describe, expect, it } from "vitest";
import { parseQuickAdd, quickAddScheduleLabel } from "./quickAdd";

// Saturday, December 12, 2026 (local time).
const now = new Date(2026, 11, 12, 10, 30);

const parsed = (text: string) => parseQuickAdd(text, now);

describe("parseQuickAdd", () => {
  it("leaves plain titles untouched", () => {
    const result = parsed("Weekly review");
    expect(result).toEqual({ title: "Weekly review", schedule: null, recognized: false });
  });

  it("understands today and tomorrow", () => {
    expect(parsed("Buy milk tomorrow")).toMatchObject({
      title: "Buy milk",
      schedule: { date: "2026-12-13", repeat: "none" },
      recognized: true,
    });
    expect(parsed("Call mom today")).toMatchObject({
      title: "Call mom",
      schedule: { date: "2026-12-12", repeat: "none" },
    });
  });

  it("understands relative days and weeks", () => {
    expect(parsed("Trip in 3 days").schedule?.date).toBe("2026-12-15");
    expect(parsed("Reset in 2 weeks").schedule?.date).toBe("2026-12-26");
    expect(parsed("Sprint review next week").schedule?.date).toBe("2026-12-19");
  });

  it("understands weekdays and next weekday", () => {
    expect(parsed("Pay rent on Friday").schedule?.date).toBe("2026-12-18");
    expect(parsed("Standup next monday").schedule?.date).toBe("2026-12-14");
    expect(parsed("Gym Tue").schedule).toBeNull();
    expect(parsed("Gym on Tue").schedule?.date).toBe("2026-12-15");
  });

  it("does not schedule ordinary words that look like short weekdays", () => {
    expect(parsed("Sun cream")).toEqual({ title: "Sun cream", schedule: null, recognized: false });
    expect(parsed("Sat prep course")).toEqual({ title: "Sat prep course", schedule: null, recognized: false });
    expect(parsed("Fri fries")).toEqual({ title: "Fri fries", schedule: null, recognized: false });
  });

  it("understands calendar dates and rolls past dates forward", () => {
    expect(parsed("Dentist Dec 20").schedule?.date).toBe("2026-12-20");
    expect(parsed("Renew Jan 5").schedule?.date).toBe("2027-01-05");
    expect(parsed("Flight 2027-02-03").schedule?.date).toBe("2027-02-03");
  });

  it("removes a time of day when a day is recognized", () => {
    expect(parsed("Call mom tomorrow at 5pm")).toMatchObject({
      title: "Call mom",
      schedule: { date: "2026-12-13", repeat: "none" },
    });
  });

  it("cleans up prepositions left behind by the date phrase", () => {
    expect(parsed("Pay rent on Friday").title).toBe("Pay rent");
    expect(parsed("Buy milk for tomorrow").title).toBe("Buy milk");
    expect(parsed("Tomorrow buy milk").title).toBe("Buy milk");
  });

  it("builds repeating schedules", () => {
    expect(parsed("Gym every friday")).toMatchObject({
      title: "Gym",
      schedule: { date: "2026-12-18", repeat: "custom", daysOfWeek: [5] },
    });
    expect(parsed("Water plants every day").schedule).toEqual({ date: "2026-12-12", repeat: "daily" });
    expect(parsed("Standup every weekday").schedule).toEqual({ date: "2026-12-14", repeat: "weekdays" });
    expect(parsed("Team sync every week").schedule).toEqual({ date: "2026-12-12", repeat: "weekly" });
  });

  it("combines a repeat with an explicit start date", () => {
    expect(parsed("Standup every weekday starting tomorrow")).toMatchObject({
      title: "Standup",
      schedule: { date: "2026-12-13", repeat: "weekdays" },
    });
  });

  it("does not match inside words", () => {
    expect(parsed("Visit Tomorrowland")).toEqual({
      title: "Visit Tomorrowland",
      schedule: null,
      recognized: false,
    });
  });

  it("allows a date-only entry but produces an empty title", () => {
    expect(parsed("tomorrow")).toMatchObject({ title: "", schedule: { date: "2026-12-13" } });
  });

  it("ignores invalid ISO dates", () => {
    expect(parsed("Broken 2026-13-40")).toMatchObject({ title: "Broken 2026-13-40", schedule: null });
  });
});

describe("quickAddScheduleLabel", () => {
  it("labels near and repeating schedules", () => {
    expect(quickAddScheduleLabel({ date: "2026-12-12", repeat: "none" }, now)).toBe("Today");
    expect(quickAddScheduleLabel({ date: "2026-12-13", repeat: "none" }, now)).toBe("Tomorrow");
    expect(quickAddScheduleLabel({ date: "2026-12-18", repeat: "custom", daysOfWeek: [5] }, now)).toBe("Every Friday");
    expect(quickAddScheduleLabel({ date: "2026-12-12", repeat: "daily" }, now)).toBe("Every day");
    expect(quickAddScheduleLabel({ date: "2026-12-14", repeat: "weekdays" }, now)).toBe("Every weekday");
  });
});
