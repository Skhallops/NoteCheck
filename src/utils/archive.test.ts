import { describe, expect, it } from "vitest";
import { isActiveNote, isArchived } from "./archive";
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

describe("archive helpers", () => {
  it("detects archived notes", () => {
    expect(isArchived(note({}))).toBe(false);
    expect(isArchived(note({ archivedAt: "" }))).toBe(false);
    expect(isArchived(note({ archivedAt: "2026-07-01T12:00:00.000Z" }))).toBe(true);
  });

  it("keeps only non-archived and non-trashed notes active", () => {
    expect(isActiveNote(note({}))).toBe(true);
    expect(isActiveNote(note({ archivedAt: "2026-07-01T12:00:00.000Z" }))).toBe(false);
    expect(isActiveNote(note({ deletedAt: "2026-07-02T12:00:00.000Z" }))).toBe(false);
    expect(
      isActiveNote(
        note({
          archivedAt: "2026-07-01T12:00:00.000Z",
          deletedAt: "2026-07-02T12:00:00.000Z",
        }),
      ),
    ).toBe(false);
  });
});
