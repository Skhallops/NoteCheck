import type { Note } from "../types";
import { isTrashed } from "./trash";

/** Archived items stay stored and searchable, but leave the normal lists and stats. */
export function isArchived(note: Pick<Note, "archivedAt">): boolean {
  return typeof note.archivedAt === "string" && note.archivedAt.length > 0;
}

/** A note that is neither in the trash nor archived: the normal working set. */
export function isActiveNote(note: Note): boolean {
  return !isTrashed(note) && !isArchived(note);
}
