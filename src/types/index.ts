export type NoteType = "note" | "checklist";
export type RepeatRule = "none" | "daily" | "weekdays" | "weekly" | "monthly" | "custom";

export interface Schedule {
  date: string; // YYYY-MM-DD (start date)
  repeat: RepeatRule;
  daysOfWeek?: number[]; // 0=Sun..6=Sat, used when repeat === "custom"
  endDate?: string; // YYYY-MM-DD
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export type NoteColor = "blue" | "green" | "amber" | "rose" | "violet" | "slate";

export interface Note {
  id: string;
  title: string;
  type: NoteType;
  content: string;
  items: ChecklistItem[];
  tags: string[];
  pinned: boolean;
  color?: NoteColor;
  schedule?: Schedule | null;
  /** Date key of the last day a repeating checklist was reset. */
  checklistResetAt?: string;
  /** Set when the item is marked complete; it leaves overdue/today lists. */
  completedAt?: string;
  /** Set when the item is archived; hidden from normal lists and stats but kept searchable. */
  archivedAt?: string;
  /** Set when the item is moved to trash; it is hidden everywhere else. */
  deletedAt?: string;
  updatedAt: string;
  createdAt: string;
}

export type ThemeMode = "light" | "dark";
export type AccentColor = "blue" | "teal" | "amber" | "coral" | "violet";
export type ViewMode = "list" | "grid";
export type TabId = "home" | "calendar" | "settings";

export type TextSize = "normal" | "large" | "xlarge";
