export type NoteType = "note" | "checklist";
export type RepeatRule = "none" | "daily" | "weekdays" | "weekly" | "monthly";

export interface Schedule {
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm
  repeat: RepeatRule;
  endDate?: string; // YYYY-MM-DD
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface Note {
  id: string;
  title: string;
  type: NoteType;
  content: string;
  items: ChecklistItem[];
  tags: string[];
  pinned: boolean;
  schedule?: Schedule | null;
  updatedAt: string;
  createdAt: string;
}

export type ThemeMode = "light" | "dark";
export type AccentColor = "blue" | "teal" | "amber" | "coral" | "violet";
export type ViewMode = "list" | "grid";
export type TabId = "home" | "calendar" | "settings";
