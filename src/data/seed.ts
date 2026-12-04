import { Note } from "../types";

const now = Date.now();
const iso = (offsetMinutes: number) =>
  new Date(now - offsetMinutes * 60 * 1000).toISOString();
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
      "Keep capture fast and calm.\n\n• One-tap quick note\n• Swipe actions for organize\n• Accent color presets with contrast guardrails",
    items: [],
    tags: ["work", "ideas"],
    pinned: true,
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
    schedule: { date: ymd(0), time: "18:00", repeat: "weekly" },
    createdAt: iso(60 * 30),
    updatedAt: iso(90),
  },
  {
    id: "n3",
    title: "Meeting notes",
    type: "note",
    content:
      "Design review takeaways:\n- Prioritize quick capture and readability\n- Dark mode needs layered surfaces, not pure inversion\n- Keep customization behind clear presets",
    items: [],
    tags: ["work"],
    pinned: false,
    schedule: null,
    createdAt: iso(60 * 48),
    updatedAt: iso(60 * 5),
  },
  {
    id: "n4",
    title: "Weekend reset",
    type: "checklist",
    content: "",
    items: [
      { id: "i5", text: "Tidy desk", done: false },
      { id: "i6", text: "Plan next week", done: false },
      { id: "i7", text: "Backup photos", done: true },
    ],
    tags: ["personal", "routine"],
    pinned: false,
    schedule: { date: ymd(2), time: "09:00", repeat: "weekly" },
    createdAt: iso(60 * 72),
    updatedAt: iso(60 * 20),
  },
  {
    id: "n5",
    title: "Daily standup prep",
    type: "checklist",
    content: "",
    items: [
      { id: "i8", text: "Review yesterday", done: false },
      { id: "i9", text: "Set top 3 priorities", done: false },
    ],
    tags: ["work", "routine"],
    pinned: false,
    schedule: { date: ymd(0), time: "08:30", repeat: "weekdays" },
    createdAt: iso(60 * 12),
    updatedAt: iso(60 * 2),
  },
];
