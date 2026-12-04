export type NoteType = "note" | "checklist";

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
  updatedAt: string;
  createdAt: string;
}

export type ThemeMode = "light" | "dark";
export type AccentColor = "blue" | "teal" | "amber" | "coral" | "violet";
export type ViewMode = "list" | "grid";
export type TabId = "home" | "tasks" | "search" | "settings";
