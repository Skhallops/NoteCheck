import type { Note } from "../types";

export interface TagSummary {
  tag: string;
  count: number;
}

/** Trim, drop leading hashes, and collapse repeated spaces. */
export function normalizeTag(raw: string): string {
  return raw.trim().replace(/^#+/, "").replace(/\s+/g, " ").trim();
}

/** Unique tags across the given notes, counted once per note. */
export function collectTags(notes: Note[]): TagSummary[] {
  const found = new Map<string, TagSummary>();

  for (const note of notes) {
    const seen = new Set<string>();
    for (const raw of note.tags) {
      const tag = normalizeTag(raw);
      if (!tag) continue;
      const key = tag.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const existing = found.get(key);
      if (existing) existing.count += 1;
      else found.set(key, { tag, count: 1 });
    }
  }

  return Array.from(found.values()).sort(
    (a, b) => b.count - a.count || a.tag.localeCompare(b.tag, undefined, { sensitivity: "base" }),
  );
}

/**
 * Replace a tag across notes. Matching is case-insensitive; if the target tag
 * already exists on a note the two merge and duplicates are dropped.
 * Edited timestamps are deliberately kept so a bulk tag rename does not
 * reorder the library.
 */
export function renameTagInNotes(notes: Note[], from: string, to: string): Note[] {
  const source = normalizeTag(from).toLowerCase();
  const target = normalizeTag(to);
  if (!source || !target) return notes;

  let changed = false;
  const next = notes.map((note) => {
    const hasSource = note.tags.some((tag) => normalizeTag(tag).toLowerCase() === source);
    if (!hasSource) return note;

    const tags: string[] = [];
    const seen = new Set<string>();
    let noteChanged = false;

    for (const raw of note.tags) {
      const replacement = normalizeTag(raw).toLowerCase() === source ? target : raw;
      const key = normalizeTag(replacement).toLowerCase();
      if (!key) {
        noteChanged = true;
        continue;
      }
      if (seen.has(key)) {
        noteChanged = true;
        continue;
      }
      seen.add(key);
      if (replacement !== raw) noteChanged = true;
      tags.push(replacement);
    }

    if (!noteChanged) return note;
    changed = true;
    return { ...note, tags };
  });

  return changed ? next : notes;
}

/** Remove a tag (case-insensitive) from every note. */
export function removeTagFromNotes(notes: Note[], tag: string): Note[] {
  const target = normalizeTag(tag).toLowerCase();
  if (!target) return notes;

  let changed = false;
  const next = notes.map((note) => {
    const tags = note.tags.filter((value) => normalizeTag(value).toLowerCase() !== target);
    if (tags.length === note.tags.length) return note;
    changed = true;
    return { ...note, tags };
  });

  return changed ? next : notes;
}
