import type { ChecklistItem } from "../types";

/** Move completed items to the end without changing open-item order. */
export function sortDoneLast(items: ChecklistItem[]): ChecklistItem[] {
  return [...items.filter((item) => !item.done), ...items.filter((item) => item.done)];
}

/** Split pasted text into clean item labels, stripping list markers and blanks. */
export function splitItemLines(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*+•]|\d{1,3}[.)])\s+(?:\[[ xX]\]\s+)?/, "").trim())
    .filter(Boolean);
}
