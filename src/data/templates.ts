import type { Note, NoteColor, NoteType } from "../types";
import { uid } from "../utils/id";

export interface NoteTemplate {
  id: string;
  title: string;
  description: string;
  type: NoteType;
  color: NoteColor;
  tags: string[];
  content?: string;
  items?: string[];
}

/**
 * Built-in starters: fast checklists and note skeletons that are ready to edit.
 * They intentionally stay local and dependency-free.
 */
export const NOTE_TEMPLATES: NoteTemplate[] = [
  {
    id: "grocery",
    title: "Grocery run",
    description: "Shopping essentials",
    type: "checklist",
    color: "green",
    tags: ["personal", "shopping"],
    items: ["Milk", "Eggs", "Bread", "Fruit", "Vegetables"],
  },
  {
    id: "packing",
    title: "Packing list",
    description: "Travel checklist",
    type: "checklist",
    color: "violet",
    tags: ["travel"],
    items: ["Passport & tickets", "Phone charger", "Clothes", "Toiletries", "Medication"],
  },
  {
    id: "meeting",
    title: "Meeting notes",
    description: "Agenda and follow-ups",
    type: "note",
    color: "blue",
    tags: ["work"],
    content: "Attendees:\n\nAgenda:\n\nNotes:\n\nAction items:",
  },
  {
    id: "daily",
    title: "Daily reset",
    description: "A short evening routine",
    type: "checklist",
    color: "slate",
    tags: ["personal", "routine"],
    items: ["Plan the top 3", "Clear inbox", "Review tomorrow", "Tidy workspace"],
  },
  {
    id: "weekly",
    title: "Weekly review",
    description: "Reflect and plan ahead",
    type: "note",
    color: "amber",
    tags: ["work", "review"],
    content: "Wins this week:\n\nWhat slowed me down:\n\nNext week's focus:",
  },
];

/** Builds an unsaved note from a starter without mutating the template. */
export function createNoteFromTemplate(template: NoteTemplate, now: Date = new Date()): Note {
  const stamp = now.toISOString();
  return {
    id: uid("note"),
    title: template.title,
    type: template.type,
    content: template.content ?? "",
    items: (template.items ?? []).map((text) => ({ id: uid("item"), text, done: false })),
    tags: [...template.tags],
    pinned: false,
    color: template.color,
    schedule: null,
    createdAt: stamp,
    updatedAt: stamp,
  };
}
