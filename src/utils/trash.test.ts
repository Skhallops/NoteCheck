import { describe, expect, it } from "vitest";
import { isTrashed, purgeExpiredTrash, TRASH_TTL_DAYS } from "./trash";
import type { Note } from "../types";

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

describe("trash", () => {
  const now = new Date("2026-06-30T12:00:00.000Z");
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86400000).toISOString();

  it("recognizes trashed notes", () => {
    expect(isTrashed(note({}))).toBe(false);
    expect(isTrashed(note({ deletedAt: "" }))).toBe(false);
    expect(isTrashed(note({ deletedAt: daysAgo(1) }))).toBe(true);
  });

  it("keeps trash inside the retention window", () => {
    const notes = [note({ id: "a", deletedAt: daysAgo(TRASH_TTL_DAYS - 1) })];
    expect(purgeExpiredTrash(notes, now)).toBe(notes);
  });

  it("drops trash past the retention window", () => {
    const notes = [
      note({ id: "old", deletedAt: daysAgo(TRASH_TTL_DAYS + 1) }),
      note({ id: "fresh", deletedAt: daysAgo(2) }),
      note({ id: "live" }),
    ];
    expect(purgeExpiredTrash(notes, now).map((n) => n.id)).toEqual(["fresh", "live"]);
  });

  it("returns the same array when nothing expires", () => {
    const notes = [note({ id: "a" }), note({ id: "b", deletedAt: daysAgo(3) })];
    expect(purgeExpiredTrash(notes, now)).toBe(notes);
  });

  it("keeps entries with an unparseable date", () => {
    const notes = [note({ id: "weird", deletedAt: "not-a-date" })];
    expect(purgeExpiredTrash(notes, now)).toEqual(notes);
  });
});
