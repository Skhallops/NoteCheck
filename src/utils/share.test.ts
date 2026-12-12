import { describe, expect, it } from "vitest";
import { noteToMarkdown, notesToMarkdownBundle } from "./share";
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

describe("noteToMarkdown", () => {
  it("renders a note with schedule and tags", () => {
    const md = noteToMarkdown(
      note({
        title: "Trip",
        content: "Pack light.",
        tags: ["travel", "2026"],
        schedule: { date: "2026-07-01", repeat: "none" },
      }),
    );
    expect(md).toContain("# Trip");
    expect(md).toContain("Jul 1, 2026");
    expect(md).toContain("#travel #2026");
    expect(md).toContain("Pack light.");
  });

  it("renders checklist items as Markdown tasks", () => {
    const md = noteToMarkdown(
      note({
        title: "Groceries",
        type: "checklist",
        items: [
          { id: "1", text: "Eggs", done: true },
          { id: "2", text: "Coffee", done: false },
        ],
      }),
    );
    expect(md).toContain("- [x] Eggs");
    expect(md).toContain("- [ ] Coffee");
  });

  it("falls back to untitled labels", () => {
    expect(noteToMarkdown(note({}))).toContain("# Untitled note");
    expect(noteToMarkdown(note({ type: "checklist" }))).toContain("# Untitled checklist");
  });

  it("marks archived and completed notes", () => {
    const md = noteToMarkdown(
      note({
        title: "Done",
        archivedAt: "2026-02-01T00:00:00.000Z",
        completedAt: "2026-02-02T00:00:00.000Z",
      }),
    );
    expect(md).toContain("Archived · Completed");
  });
});

describe("notesToMarkdownBundle", () => {
  it("writes a dated header and separates notes with rules", () => {
    const bundle = notesToMarkdownBundle(
      [
        note({ title: "One", content: "First" }),
        note({ title: "Two", content: "Second" }),
      ],
      new Date("2026-05-04T12:00:00.000Z"),
    );
    expect(bundle).toContain("# NoteCheck export");
    expect(bundle).toContain("Exported 2026-05-04 · 2 items");
    expect(bundle).toContain("# One\n\nFirst\n\n---\n\n# Two\n\nSecond");
  });

  it("handles an empty library without separators", () => {
    const bundle = notesToMarkdownBundle([], new Date("2026-05-04T12:00:00.000Z"));
    expect(bundle).toBe("# NoteCheck export\n\nExported 2026-05-04 · 0 items");
  });
});
