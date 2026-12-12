/** Immutable helpers for multi-select state, kept out of the component for testability. */
export function toggleId(ids: string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
}

/** Selects all visible ids, or clears just those when every visible item is selected. */
export function toggleAllIds(ids: string[], visibleIds: string[]): string[] {
  const visible = Array.from(new Set(visibleIds));
  const allSelected = visible.length > 0 && visible.every((id) => ids.includes(id));
  if (allSelected) return ids.filter((id) => !visible.includes(id));
  return Array.from(new Set([...ids, ...visible]));
}
