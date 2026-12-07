import { Note } from "../types";

const now = Date.now();
const iso = (offsetMinutes: number) => new Date(now - offsetMinutes * 60 * 1000).toISOString();
const ymd = (offsetDays: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export const seedNotes: Note[] = [
  {
    id: "n1",
    title: "Product ideas",
    type: "note",
    content:
      "Keep capture fast and calm.\n\n- One-tap quick note\n- Clear day planning\n- Accent color presets with contrast guardrails",
    items: [],
    tags: ["work", "ideas"],
    pinned: true,
    color: "blue",
    schedule: null,
    createdAt: iso(60 * 24),
    updatedAt: iso(25),
  },
  {
    id: "n2",
    title: "Grocery checklist",
    type: "checklist",
    content: "",
    items: [
      { id: "i1", text: "Eggs", done: true },
      { id: "i2", text: "Greek yogurt", done: false },
      { id: "i3", text: "Spinach", done: false },
      { id: "i4", text: "Coffee beans", done: false },
    ],
    tags: ["personal"],
    pinned: true,
    color: "green",
    schedule: { date: ymd(0), repeat: "weekly" },
    createdAt: iso(60 * 24 * 2),
    updatedAt: iso(90),
  },
  {
    id: "n3",
    title: "Meeting notes",
    type: "note",
    content:
      "Design review decisions:\n- Keep bottom nav to 3 tabs\n- Use softer card surfaces\n- Prioritize readability over decoration",
    items: [],
    tags: ["work"],
    pinned: false,
    color: "amber",
    schedule: { date: ymd(1), repeat: "none" },
    createdAt: iso(60 * 24 * 4),
    updatedAt: iso(60 * 8),
  },
  {
    id: "n4",
    title: "Weekend plan",
    type: "checklist",
    content: "",
    items: [
      { id: "i5", text: "Laundry", done: false },
      { id: "i6", text: "Gym", done: false },
      { id: "i7", text: "Call family", done: false },
    ],
    tags: ["personal", "weekend"],
    pinned: false,
    color: "rose",
    schedule: { date: ymd(3), repeat: "custom", daysOfWeek: [6, 0] },
    createdAt: iso(60 * 24 * 5),
    updatedAt: iso(60 * 24),
  },
];
