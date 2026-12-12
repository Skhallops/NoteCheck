import { describe, expect, it } from "vitest";
import { createNoteFromTemplate, NOTE_TEMPLATES } from "./templates";

describe("note templates", () => {
  it("offers distinct, meaningful starters", () => {
    expect(NOTE_TEMPLATES.length).toBeGreaterThanOrEqual(4);
    expect(new Set(NOTE_TEMPLATES.map((t) => t.id)).size).toBe(NOTE_TEMPLATES.length);
    expect(NOTE_TEMPLATES.some((t) => t.type === "checklist")).toBe(true);
    expect(NOTE_TEMPLATES.some((t) => t.type === "note")).toBe(true);
  });

  it("builds a checklist with fresh item ids", () => {
    const template = NOTE_TEMPLATES.find((t) => t.id === "grocery")!;
    const note = createNoteFromTemplate(template, new Date("2026-07-01T12:00:00.000Z"));
    expect(note.id).toMatch(/^note/);
    expect(note.type).toBe("checklist");
    expect(note.items.map((i) => i.text)).toEqual(template.items);
    expect(new Set(note.items.map((i) => i.id)).size).toBe(note.items.length);
    expect(note.items.every((i) => !i.done)).toBe(true);
    expect(note.tags).toEqual(template.tags);
    expect(note.createdAt).toBe("2026-07-01T12:00:00.000Z");
  });

  it("copies note content and never mutates the template", () => {
    const template = NOTE_TEMPLATES.find((t) => t.id === "meeting")!;
    const note = createNoteFromTemplate(template);
    expect(note.type).toBe("note");
    expect(note.content).toBe(template.content);
    expect(note.items).toEqual([]);
    note.tags.push("mutated");
    expect(template.tags).not.toContain("mutated");
  });
});
