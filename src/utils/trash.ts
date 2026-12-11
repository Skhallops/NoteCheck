import { Note } from "../types";

/** How long a deleted item stays recoverable. */
export const TRASH_TTL_DAYS = 30;

export function isTrashed(note: Note): boolean {
  return typeof note.deletedAt === "string" && note.deletedAt.length > 0;
}

/**
 * Drops trashed notes older than the retention window.
 * Returns the input array itself when nothing expires (safe for state setters).
 */
export function purgeExpiredTrash(notes: Note[], now: Date = new Date()): Note[] {
  const cutoff = now.getTime() - TRASH_TTL_DAYS * 24 * 60 * 60 * 1000;
  let changed = false;
  const next = notes.filter((n) => {
    if (!isTrashed(n)) return true;
    const deleted = Date.parse(n.deletedAt as string);
    if (Number.isNaN(deleted)) return true; // keep what we can't date
    if (deleted < cutoff) {
      changed = true;
      return false;
    }
    return true;
  });
  return changed ? next : notes;
}
