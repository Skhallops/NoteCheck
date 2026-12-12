import type { ChecklistItem } from "../types";

/** Move completed items to the end without changing open-item order. */
export function sortDoneLast(items: ChecklistItem[]): ChecklistItem[] {
  return [...items.filter((item) => !item.done), ...items.filter((item) => item.done)];
}
