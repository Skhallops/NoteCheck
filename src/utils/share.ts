import type { Note } from "../types";
import { formatSchedule } from "./schedule";

/** Plain-text Markdown rendering of a single note, for share-sheet / clipboard use. */
export function noteToMarkdown(note: Note): string {
  const title = note.title.trim() || (note.type === "checklist" ? "Untitled checklist" : "Untitled note");
  const lines: string[] = [`# ${title}`];

  const meta: string[] = [];
  if (note.schedule?.date) meta.push(formatSchedule(note.schedule));
  if (note.tags.length > 0) meta.push(note.tags.map((t) => `#${t}`).join(" "));
  if (note.archivedAt) meta.push("Archived");
  if (note.completedAt) meta.push("Completed");
  if (meta.length > 0) lines.push("", meta.join(" · "));

  if (note.type === "checklist") {
    if (note.items.length > 0) {
      lines.push("", ...note.items.map((i) => `- [${i.done ? "x" : " "}] ${i.text || "Untitled item"}`));
    }
  } else if (note.content.trim()) {
    lines.push("", note.content.trim());
  }

  return lines.join("\n");
}

/** A portable Markdown file containing several notes, separated by rules. */
export function notesToMarkdownBundle(notes: Note[], exportedAt = new Date()): string {
  const date = Number.isNaN(exportedAt.getTime()) ? "" : exportedAt.toISOString().slice(0, 10);
  const header = [
    "# NoteCheck export",
    "",
    date ? `Exported ${date} · ${notes.length} item${notes.length === 1 ? "" : "s"}` : `${notes.length} item${notes.length === 1 ? "" : "s"}`,
  ];
  if (notes.length === 0) return header.join("\n");
  return `${header.join("\n")}\n\n${notes.map(noteToMarkdown).join("\n\n---\n\n")}\n`;
}
