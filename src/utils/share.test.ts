import { describe, expect, it } from "vitest";
import { noteToMarkdown } from "./share";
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
});
