import { describe, expect, it } from "vitest";
import type { Note } from "../types";
import { collectTags, normalizeTag, removeTagFromNotes, renameTagInNotes } from "./tags";

const note = (id: string, tags: string[]): Note => ({
  id,
  title: id,
  type: "note",
  content: "",
  items: [],
  tags,
  pinned: false,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
});

describe("normalizeTag", () => {
  it("trims, strips hashes, and collapses whitespace", () => {
    expect(normalizeTag("  #weekly   review  ")).toBe("weekly review");
    expect(normalizeTag("###")).toBe("");
  });
});

describe("collectTags", () => {
  it("aggregates case-insensitively and counts once per note", () => {
    const tags = collectTags([
      note("a", ["Work", "work", "personal"]),
      note("b", ["work", "Ideas"]),
      note("c", ["  #ideas "]),
    ]);
    expect(tags).toEqual([
      { tag: "Ideas", count: 2 },
      { tag: "Work", count: 2 },
      { tag: "personal", count: 1 },
    ]);
  });
});

describe("renameTagInNotes", () => {
  it("renames across notes and merges with an existing target", () => {
    const notes = [note("a", ["work", "ideas"]), note("b", ["Work"]), note("c", ["home"])];
    const next = renameTagInNotes(notes, "WORK", "Ideas");
    expect(next[0].tags).toEqual(["Ideas"]);
    expect(next[1].tags).toEqual(["Ideas"]);
    expect(next[2]).toBe(notes[2]);
  });

  it("keeps the target casing and drops duplicates", () => {
    const next = renameTagInNotes([note("a", ["work", "Work"])], "work", "Deep Work");
    expect(next[0].tags).toEqual(["Deep Work"]);
  });

  it("returns the same array when nothing matches", () => {
    const notes = [note("a", ["work"])];
    expect(renameTagInNotes(notes, "missing", "new")).toBe(notes);
  });
});

describe("removeTagFromNotes", () => {
  it("removes a tag case-insensitively from every note", () => {
    const notes = [note("a", ["Work", "home"]), note("b", ["work"]), note("c", ["home"])];
    const next = removeTagFromNotes(notes, "WORK");
    expect(next[0].tags).toEqual(["home"]);
    expect(next[1].tags).toEqual([]);
    expect(next[2]).toBe(notes[2]);
  });
});
