import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

import { Capacitor, SystemBars, SystemBarsStyle } from "@capacitor/core";

import CalendarView from "./components/CalendarView";

import Editor from "./components/Editor";

import ConfirmSheet, { type ConfirmAction } from "./components/ConfirmSheet";

import CreateSheet from "./components/CreateSheet";

import Icon, { type IconName } from "./components/Icon";

import MarkdownView from "./components/MarkdownView";

import QuickAdd from "./components/QuickAdd";

import Settings from "./components/Settings";

import { seedNotes } from "./data/seed";

import { createNoteFromTemplate, type NoteTemplate } from "./data/templates";

import { useLocalStorageState } from "./hooks/useLocalStorageState";

import { useDialogFocus } from "./hooks/useDialogFocus";

import { useBackToClose } from "./hooks/useBackToClose";

import { useSheetDrag } from "./hooks/useSheetDrag";

import { AccentColor, Note, NoteColor, NoteType, Schedule, TabId, TextSize, ThemeMode, ViewMode } from "./types";

import { uid } from "./utils/id";

import { purgeExpiredTrash } from "./utils/trash";

import { isActiveNote, isArchived } from "./utils/archive";

import { toggleAllIds, toggleId } from "./utils/selection";

import { noteToMarkdown, notesToMarkdownBundle } from "./utils/share";

import { collectTags, normalizeTag, removeTagFromNotes, renameTagInNotes } from "./utils/tags";

import { markdownToPlainText } from "./utils/markdown";

import { vibrate, setHapticsEnabled } from "./utils/haptics";

import { formatSchedule, isValidDateKey, normalizeDays, occursOnDate, scheduleStatus, shiftDateKey, shiftScheduleDate, toDateKey } from "./utils/schedule";

import { quickAddScheduleLabel } from "./utils/quickAdd";

type Filter = "all" | "today" | "overdue" | "notes" | "checklists" | "pinned" | "done" | "archived";

type SortMode = "updated" | "created" | "title" | "due";

type HomeSection = { key: string; title: string; subtitle?: string; items: Note[] };

type Notice = { id: number; message: string; undo?: () => void; icon?: IconName };

const NOTE_COLORS: NoteColor[] = ["blue", "green", "amber", "rose", "violet", "slate"];

function formatDate(iso: string) {

  const d = new Date(iso);

  if (Number.isNaN(d.getTime())) return "Unknown date";

  const sameYear = d.getFullYear() === new Date().getFullYear();

  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) });

}

function createNote(type: NoteType, schedule?: Schedule | null): Note {

  const now = new Date().toISOString();

  const color = NOTE_COLORS[Math.floor(Math.random() * NOTE_COLORS.length)];

  return {

    id: uid("note"),

    title: "",

    type,

    content: "",

    items: type === "checklist" ? [{ id: uid("item"), text: "", done: false }] : [],

    tags: [],

    pinned: false,

    color,

    schedule: schedule ?? null,

    createdAt: now,

    updatedAt: now,

  };

}

const REPEATS = new Set(["none", "daily", "weekdays", "weekly", "monthly", "custom"]);

function sanitizeSchedule(raw: any): Schedule | null {

  const date = isValidDateKey(raw?.date) ? raw.date : "";

  if (!date) return null;

  const repeat = REPEATS.has(raw?.repeat) ? raw.repeat : "none";

  const endDate = isValidDateKey(raw?.endDate) && raw.endDate >= date ? raw.endDate : undefined;

  const daysOfWeek = normalizeDays(raw?.daysOfWeek);

  return {

    date,

    repeat,

    ...(repeat === "custom" ? { daysOfWeek: daysOfWeek.length > 0 ? daysOfWeek : [new Date(date + "T00:00:00").getDay()] } : {}),

    ...(endDate ? { endDate } : {}),

  };

}

function migrateNote(n: any): Note {

  const src = n && typeof n === "object" ? n : {};

  const type: NoteType = src.type === "checklist" ? "checklist" : "note";

  const tags: string[] = Array.isArray(src.tags) ? Array.from(new Set(src.tags.map((t: any) => String(t || "").trim()).filter((t: string) => t.length > 0))) : [];

  const schedule = sanitizeSchedule(src.schedule);

  const color = NOTE_COLORS.includes(src.color) ? src.color : NOTE_COLORS[0];

  return {

    id: typeof src.id === "string" && src.id ? src.id : uid("note"),

    title: typeof src.title === "string" ? src.title : "",

    type,

    content: typeof src.content === "string" ? src.content : "",

    items: Array.isArray(src.items)

      ? src.items.filter((i: any) => i && typeof i === "object").map((i: any) => ({ id: typeof i.id === "string" && i.id ? i.id : uid("item"), text: typeof i.text === "string" ? i.text : "", done: !!i.done }))

      : [],

    tags,

    pinned: !!src.pinned,

    color,

    schedule,

    createdAt: typeof src.createdAt === "string" ? src.createdAt : new Date().toISOString(),

    updatedAt: typeof src.updatedAt === "string" ? src.updatedAt : new Date().toISOString(),

    ...(isValidDateKey(src.checklistResetAt) ? { checklistResetAt: src.checklistResetAt } : {}),

    ...(typeof src.completedAt === "string" ? { completedAt: src.completedAt } : {}),

    ...(typeof src.archivedAt === "string" && src.archivedAt ? { archivedAt: src.archivedAt } : {}),

    ...(typeof src.deletedAt === "string" && src.deletedAt ? { deletedAt: src.deletedAt } : {}),

  };

}

function normalize(note: Note): Note {

  return {

    ...note,

    title: note.title.trim(),

    content: note.content.trim(),

    tags: Array.from(new Set(note.tags.map((t) => t.trim()).filter(Boolean))),

    items: note.items.map((i) => ({ ...i, text: i.text.trim() })).filter((i) => i.text.length > 0),

    color: NOTE_COLORS.includes(note.color as NoteColor) ? note.color : "blue",

    schedule: sanitizeSchedule(note.schedule),

    updatedAt: new Date().toISOString(),

  };

}

function isMeaningful(note: Note) {

  return !!(note.title || note.content || note.tags.length > 0 || note.items.length > 0 || note.schedule?.date || note.pinned);

}

function preview(note: Note) {
  if (note.type === "checklist") {
    const remaining = note.items.filter((i) => !i.done).slice(0, 2).map((i) => i.text);
    if (remaining.length > 0) return remaining.join(", ");
    if (note.items.length > 0) return "All items completed";
    return "No checklist items yet";
  }
  return markdownToPlainText(note.content, 240) || "No content yet";
}

function checklistProgress(note: Note) {

  const total = note.items.length;

  const done = note.items.filter((i) => i.done).length;

  const pct = total === 0 ? 0 : Math.round((done / total) * 100);

  return { total, done, pct };

}

function highlighted(text: string, query: string): ReactNode {
  const q = query.trim().toLowerCase();
  if (!q) return text;
  const lower = text.toLowerCase();
  const parts: ReactNode[] = [];
  let i = 0;
  for (;;) {
    const idx = lower.indexOf(q, i);
    if (idx === -1) { parts.push(text.slice(i)); break; }
    if (idx > i) parts.push(text.slice(i, idx));
    parts.push(<mark key={`h-${idx}`}>{text.slice(idx, idx + q.length)}</mark>);
    i = idx + q.length;
  }
  return parts;
}

function isOverdue(note: Note, today: string) {

  return scheduleStatus(note.schedule, today) === "overdue";

}

function isDueToday(note: Note, today: string) {

  return occursOnDate(note.schedule, today);

}

/** A checklist with every item done is finished, and so is an explicitly completed item. */
function isCompleted(note: Note) {

  return !!note.completedAt || (note.type === "checklist" && note.items.length > 0 && note.items.every((i) => i.done));

}

function isOpenNote(note: Note) {

  return !isCompleted(note);

}

function relativeDayLabel(dateKey: string, today: string) {

  if (!isValidDateKey(dateKey)) return "";

  const d = new Date(dateKey + "T00:00:00");

  const t = new Date(today + "T00:00:00");

  const diff = Math.round((d.getTime() - t.getTime()) / 86400000);

  if (diff === 0) return "Today";

  if (diff === 1) return "Tomorrow";

  if (diff === -1) return "Yesterday";

  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });

}

function NoteDetail({
  note,
  onClose,
  onEdit,
  onToggleChecklistItem,
  onShare,
  onTagFilter,
  onArchive,
  onReschedule,
}: {
  note: Note;
  onClose: () => void;
  onEdit: () => void;
  onToggleChecklistItem: (noteId: string, itemId: string) => void;
  onShare: (note: Note) => void;
  onTagFilter: (tag: string) => void;
  onArchive: () => void;
  onReschedule: (target: "today" | "tomorrow" | "week") => void;
}) {
  const panelRef = useRef<HTMLDivElement | null>(null);

  const grabRef = useRef<HTMLDivElement | null>(null);

  useDialogFocus(panelRef);

  useBackToClose(true, onClose);

  useSheetDrag(panelRef, grabRef, onClose);

  useEffect(() => {
    panelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    const body = document.body;
    const count = Number(body.dataset.modalCount || "0");
    body.dataset.modalCount = String(count + 1);
    body.classList.add("modal-open");
    return () => {
      const next = Number(body.dataset.modalCount || "1") - 1;
      if (next <= 0) { delete body.dataset.modalCount; body.classList.remove("modal-open"); }
      else { body.dataset.modalCount = String(next); }
    };
  }, []);

  const prog = checklistProgress(note);
  const status = scheduleStatus(note.schedule, toDateKey(new Date()));
  const statusLabel = status === "today" ? "Today" : status === "overdue" ? "Overdue" : status === "upcoming" ? "Upcoming" : null;

  return (
    <div className="modal-backdrop note-detail-backdrop" data-modal-open role="dialog" aria-modal="true" aria-labelledby="note-detail-title" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal note-detail-sheet" ref={panelRef} tabIndex={-1}>
        <div className="sheet-grab" ref={grabRef} aria-hidden="true"><span /></div>
        <div className="modal-header note-detail-header">
          <div className="note-detail-head-main">
            <p className="eyebrow">{note.type === "checklist" ? "Checklist overview" : "Note overview"}</p>
            <h2 id="note-detail-title" className="note-detail-title">{note.title || (note.type === "checklist" ? "Untitled checklist" : "Untitled note")}</h2>
            <div className="note-meta">
              <span className={`badge ${note.type === "checklist" ? "accent" : ""}`}>{note.type}</span>
              {statusLabel && <span className={`badge ${status === "overdue" ? "warn" : status === "today" ? "accent" : ""}`}>{statusLabel}</span>}
              {note.completedAt && <span className="badge done">Completed</span>}
              {note.archivedAt && <span className="badge"><Icon name="archive" size={11} /> Archived</span>}
              {note.schedule?.date && <span className="meta-muted">{formatSchedule(note.schedule)}</span>}
            </div>
          </div>
          <div className="note-detail-head-actions">
            <button className="icon-btn" aria-label="Close details" onClick={onClose}>
              <Icon name="close" size={20} />
            </button>
          </div>
        </div>

        <div className="modal-body note-detail-body">
          {note.type === "checklist" && (
            <div className="detail-block">
              <div className="detail-block-head">
                <span className="detail-label">Progress</span>
                <span className="detail-meta">{prog.done}/{prog.total} done</span>
              </div>
              <div className={`progress-bar ${prog.total > 0 && prog.done === prog.total ? "done" : ""}`}>
                <span style={{ width: `${prog.pct}%` }} />
              </div>
            </div>
          )}

          {note.type === "checklist" ? (
            <div className="detail-block">
              <div className="detail-block-head">
                <span className="detail-label">Checklist items</span>
                <span className="detail-meta">{note.items.length} item{note.items.length === 1 ? "" : "s"}</span>
              </div>
              {note.items.length === 0 ? (
                <p className="detail-empty">No items yet.</p>
              ) : (
                <div className="detail-checklist">
                  {note.items.map((item) => (
                    <label key={item.id} className={`detail-check ${item.done ? "done" : ""}`}>
                      <input type="checkbox" checked={item.done} onChange={() => onToggleChecklistItem(note.id, item.id)} />
                      <span>{item.text || "Untitled item"}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="detail-block">
              <div className="detail-block-head">
                <span className="detail-label">Note</span>
              </div>
              {note.content.trim() ? <MarkdownView content={note.content} /> : <p className="detail-empty">No content yet.</p>}
            </div>
          )}

          {note.tags.length > 0 && (
            <div className="detail-block">
              <div className="detail-block-head"><span className="detail-label">Tags</span></div>
              <div className="tags">{note.tags.map((t) => <button type="button" key={t} className="tag tag-btn" aria-label={`Filter by tag ${t}`} onClick={() => onTagFilter(t)}>#{t}</button>)}</div>
            </div>
          )}

          {note.schedule?.date && !note.completedAt && !note.archivedAt && (
            <div className="detail-block">
              <div className="detail-block-head">
                <span className="detail-label">Reschedule</span>
                <span className="detail-meta">{formatSchedule(note.schedule)}</span>
              </div>
              <div className="reschedule-row" role="group" aria-label="Reschedule item">
                <button type="button" className="ghost-btn compact-btn" onClick={() => onReschedule("today")}>Today</button>
                <button type="button" className="ghost-btn compact-btn" onClick={() => onReschedule("tomorrow")}>Tomorrow</button>
                <button type="button" className="ghost-btn compact-btn" onClick={() => onReschedule("week")}>Next week</button>
              </div>
              <p className="field-hint">Moves the start date; repeats continue from there.</p>
            </div>
          )}

          <div className="detail-block">
            <div className="detail-block-head"><span className="detail-label">Details</span></div>
            <div className="detail-meta-list">
              <span>Created {formatDate(note.createdAt)}</span>
              <span>Edited {formatDate(note.updatedAt)}</span>
              {note.pinned && <span>Pinned</span>}
            </div>
          </div>
        </div>

        <div className="modal-footer note-detail-footer">
          <button className="ghost-btn" onClick={() => onShare(note)}><Icon name="share" size={16} /><span>Share</span></button>
          <button className="ghost-btn" onClick={onArchive}><Icon name="archive" size={16} /><span>{note.archivedAt ? "Unarchive" : "Archive"}</span></button>
          <button className="ghost-btn" onClick={onClose}>Close</button>
          <button className="primary-btn" onClick={onEdit}><Icon name="edit" size={16} /><span>Edit</span></button>
        </div>
      </div>
    </div>
  );
}

export default function App() {

  const [storedNotes, setStoredNotes, saveError] = useLocalStorageState<Note[]>("notes", seedNotes);

  const allNotes = useMemo(() => (Array.isArray(storedNotes) ? storedNotes : []).map(migrateNote), [storedNotes]);

  // Trashed items stay recoverable but disappear from every list, stat and section.
  const notes = useMemo(() => allNotes.filter((n) => !n.deletedAt), [allNotes]);

  // Archive is a separate shelf: it never mixes into normal lists, stats or the calendar.
  const activeNotes = useMemo(() => notes.filter(isActiveNote), [notes]);
  const archivedNotes = useMemo(() => notes.filter(isArchived), [notes]);
  const tagSummaries = useMemo(() => collectTags(notes), [notes]);

  const setNotes: typeof setStoredNotes = (value) => {

    setStoredNotes((prev) => {

      const prevMigrated = (Array.isArray(prev) ? prev : []).map(migrateNote);

      const next = typeof value === "function" ? value(prevMigrated) : value;

      return (Array.isArray(next) ? next : prevMigrated).map(migrateNote);

    });

  };

  const [theme, setTheme] = useLocalStorageState<ThemeMode>("theme", () =>

    typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches

      ? "dark"

      : "light",

  );

  const [accent, setAccent] = useLocalStorageState<AccentColor>("accent", "blue");

  const [viewMode, setViewMode] = useLocalStorageState<ViewMode>("view", "grid");

  const [haptics, setHaptics] = useLocalStorageState<boolean>("haptics", true);

  useEffect(() => {
    setHapticsEnabled(haptics);
  }, [haptics]);

  const [textSize, setTextSize] = useLocalStorageState<TextSize>("textSize", "normal");

  useEffect(() => {
    document.documentElement.dataset.textSize = textSize;
  }, [textSize]);

  const [sortMode, setSortMode] = useLocalStorageState<SortMode>("sort", "updated");

  const [tab, setTab] = useState<TabId>("home");

  const [filter, setFilter] = useState<Filter>("all");

  const [query, setQuery] = useState("");

  const [editing, setEditing] = useState<Note | null>(null);

  const [isNew, setIsNew] = useState(false);

  const [viewing, setViewing] = useState<Note | null>(null);

  const [sortOpen, setSortOpen] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);

  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});

  const [notice, setNotice] = useState<Notice | null>(null);

  const [confirmAsk, setConfirmAsk] = useState<{ title: string; body?: string; actions: ConfirmAction[] } | null>(null);

  const noticeSeq = useRef(0);

  const showNotice = (message: string, opts?: { undo?: () => void; icon?: IconName }) => {
    noticeSeq.current += 1;
    setNotice({ id: noticeSeq.current, message, ...opts });
  };

  const chipRowRef = useRef<HTMLDivElement | null>(null);

  const chipDrag = useRef({ down: false, startX: 0, scrollLeft: 0, moved: false });

  const cardPressTimer = useRef<number | null>(null);
  const cardPressResetTimer = useRef<number | null>(null);
  const cardPressStart = useRef({ x: 0, y: 0 });
  const cardPressId = useRef<string | null>(null);
  const cardPressTriggered = useRef(false);

  const [chipEdges, setChipEdges] = useState({ left: false, right: false });

  useEffect(() => {

    const root = document.documentElement;

    // Suppress the color transition smear: every token changes at once on a theme swap.
    root.classList.add("theme-switching");

    root.setAttribute("data-theme", theme);

    root.setAttribute("data-accent", accent);

    document

      .querySelector('meta[name="theme-color"]')

      ?.setAttribute("content", theme === "dark" ? "#0e1319" : "#f5f7fa");

    void root.offsetHeight;

    root.classList.remove("theme-switching");

    // Match the status/navigation bar icons to the app theme (native only).
    if (Capacitor.isNativePlatform()) {
      SystemBars.setStyle({ style: theme === "dark" ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {});
    }

  }, [theme, accent]);

  useEffect(() => {

    if (!notice) return;

    const t = window.setTimeout(() => setNotice(null), notice.undo ? 4500 : 2200);

    return () => window.clearTimeout(t);

  }, [notice]);

  useEffect(() => {
    const el = chipRowRef.current;
    if (!el) return;
    const check = () => {
      const max = el.scrollWidth - el.clientWidth;
      const left = el.scrollLeft > 2;
      const right = max > 2 && el.scrollLeft < max - 2;
      setChipEdges((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
    };
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    el.addEventListener("scroll", check, { passive: true });
    return () => { ro.disconnect(); el.removeEventListener("scroll", check); };
  }, [archivedNotes.length]);

  useEffect(() => {
    if (tab === "home") return;
    setSelectionMode(false);
    setSelectedIds([]);
  }, [tab]);

  // A new filter can hide selected cards; never keep an invisible selection.
  useEffect(() => {
    setSelectedIds([]);
  }, [filter]);

  // Android back exits multi-select before it leaves the app.
  useBackToClose(selectionMode, () => {
    setSelectionMode(false);
    setSelectedIds([]);
  });

  useEffect(() => {
    if (!selectionMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (document.querySelector(".modal-backdrop")) return;
      setSelectionMode(false);
      setSelectedIds([]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectionMode]);

  useEffect(() => () => {
    if (cardPressTimer.current) window.clearTimeout(cardPressTimer.current);
    if (cardPressResetTimer.current) window.clearTimeout(cardPressResetTimer.current);
  }, []);

  const [today, setToday] = useState(() => toDateKey(new Date()));

  useEffect(() => {
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const t = window.setTimeout(() => setToday(toDateKey(new Date())), Math.max(1000, midnight.getTime() - now.getTime() + 1000));
    return () => window.clearTimeout(t);
  }, [today]);

  // Daily housekeeping: drop expired trash, restart repeating occurrences fresh.
  // Completion is per-occurrence for repeating items: a new occurrence day
  // clears an older completedAt (and resets checklist items).
  useEffect(() => {
    setNotes((prev) => {
      const base = purgeExpiredTrash(prev);
      let changed = base !== prev;
      const next = base.map((n) => {
        if (n.deletedAt || !n.schedule || (n.schedule.repeat || "none") === "none") return n;
        if (!occursOnDate(n.schedule, today)) return n;
        const completedDate = n.completedAt ? new Date(n.completedAt) : null;
        const completedBeforeToday = completedDate ? Number.isNaN(completedDate.getTime()) || toDateKey(completedDate) < today : false;
        if (n.type === "checklist") {
          if (n.checklistResetAt === today && !completedBeforeToday) return n;
          changed = true;
          return {
            ...n,
            checklistResetAt: today,
            items: n.checklistResetAt === today ? n.items : n.items.map((i) => (i.done ? { ...i, done: false } : i)),
            ...(completedBeforeToday ? { completedAt: undefined } : {}),
          };
        }
        if (!completedBeforeToday) return n;
        changed = true;
        return { ...n, completedAt: undefined };
      });
      return changed ? next : prev;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today]);

  const visibleNotes = useMemo(() => {

    const q = query.toLowerCase().trim();

    return notes

      .filter((n) => {

        if (filter === "archived") {
          if (!isArchived(n)) return false;
        } else if (isArchived(n)) {
          return false;
        }

        if (filter === "notes" && n.type !== "note") return false;

        if (filter === "checklists" && n.type !== "checklist") return false;

        if (filter === "pinned" && !n.pinned) return false;

        if (filter === "done" && !(isCompleted(n) || (n.type === "checklist" && n.items.some((i) => i.done)))) return false;

        if (filter === "today" && (!isDueToday(n, today) || !isOpenNote(n))) return false;

        if (filter === "overdue" && (!isOverdue(n, today) || !isOpenNote(n))) return false;

        if (!q) return true;

        const haystack = [n.title, n.content, n.tags.join(" "), n.items.map((i) => i.text).join(" "), n.schedule?.date || "", n.schedule?.repeat || ""].join(" ").toLowerCase();

        return haystack.includes(q);

      })

      .sort((a, b) => {

        // Pinned items lead every section and every sort mode.
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;

        // Finished items trail flat lists; grouped views put them in their own section.
        const ac = isCompleted(a) ? 1 : 0;
        const bc = isCompleted(b) ? 1 : 0;
        if (ac !== bc) return ac - bc;

        if (sortMode === "due") {
          const ad = a.schedule?.date || "9999-12-31";
          const bd = b.schedule?.date || "9999-12-31";
          return ad.localeCompare(bd) || +new Date(b.updatedAt) - +new Date(a.updatedAt);
        }

        if (sortMode === "title") return (a.title || "Untitled").localeCompare(b.title || "Untitled") || +new Date(b.updatedAt) - +new Date(a.updatedAt);

        if (sortMode === "created") return +new Date(b.createdAt) - +new Date(a.createdAt);

        return +new Date(b.updatedAt) - +new Date(a.updatedAt);

      });

  }, [notes, filter, query, sortMode, today]);

  const selectedNotes = useMemo(() => notes.filter((n) => selectedIds.includes(n.id)), [notes, selectedIds]);
  const allVisibleSelected = visibleNotes.length > 0 && visibleNotes.every((n) => selectedIds.includes(n.id));
  const allSelectedPinned = selectedNotes.length > 0 && selectedNotes.every((n) => n.pinned);
  const allSelectedCompleted = selectedNotes.length > 0 && selectedNotes.every((n) => !!n.completedAt);
  const allSelectedArchived = selectedNotes.length > 0 && selectedNotes.every((n) => isArchived(n));

  const stats = useMemo(() => {

    const open = activeNotes.filter(isOpenNote);

    const checklists = activeNotes.filter((n) => n.type === "checklist");

    const items = checklists.flatMap((n) => n.items);

    return {

      done: items.filter((i) => i.done).length,

      totalItems: items.length,

      overdue: open.filter((n) => isOverdue(n, today)).length,

      dueToday: open.filter((n) => isDueToday(n, today)).length,

    };

  }, [activeNotes, today]);

  const filterOptions = useMemo<[Filter, string][]>(() => {
    const base: [Filter, string][] = [
      ["all", "All"],
      ["today", "Today"],
      ["overdue", "Overdue"],
      ["notes", "Notes"],
      ["checklists", "Checklists"],
      ["pinned", "Pinned"],
    ];
    if (archivedNotes.length > 0 || filter === "archived") base.push(["archived", "Archived"]);
    return base;
  }, [archivedNotes.length, filter]);

  const homeSections = useMemo<HomeSection[]>(() => {

    const q = query.trim();

    const useSections = !q && filter === "all" && sortMode === "updated";

    if (!useSections) return [{ key: "results", title: q || filter !== "all" ? (filter === "archived" && !q ? "Archive" : "Results") : "Recent", subtitle: `${visibleNotes.length} item${visibleNotes.length !== 1 ? "s" : ""}`, items: visibleNotes }];

    const overdue: Note[] = [];

    const todayItems: Note[] = [];

    const upcoming: Note[] = [];

    const pinned: Note[] = [];

    const others: Note[] = [];

    const completed: Note[] = [];

    for (const n of visibleNotes) {

      if (isCompleted(n)) { completed.push(n); continue; }

      const status = scheduleStatus(n.schedule, today);

      if (status === "overdue") overdue.push(n);

      else if (status === "today") todayItems.push(n);

      else if (status === "upcoming") upcoming.push(n);

      else if (n.pinned) pinned.push(n);

      else others.push(n);

    }

    const sections: HomeSection[] = [];

    if (overdue.length) sections.push({ key: "overdue", title: "Overdue", subtitle: "Needs attention", items: overdue });

    if (todayItems.length) sections.push({ key: "today", title: "Today", subtitle: "Scheduled for today", items: todayItems });

    if (upcoming.length) sections.push({ key: "upcoming", title: "Upcoming", subtitle: "Planned ahead", items: upcoming });

    if (pinned.length) sections.push({ key: "pinned", title: "Pinned", subtitle: "Quick access", items: pinned });

    if (others.length) sections.push({ key: "notes", title: "Notes", subtitle: "Everything else", items: others });

    if (completed.length) sections.push({ key: "completed", title: "Completed", subtitle: "Finished items", items: completed });

    return sections.length ? sections : [{ key: "empty", title: "Recent", subtitle: "0 items", items: [] }];

  }, [visibleNotes, query, filter, sortMode, today]);

  const openNew = (type: NoteType = "note", schedule?: Schedule | null) => {

    setEditing(createNote(type, schedule));

    setIsNew(true);

  };

  const openCreate = () => { setSelectionMode(false); setSelectedIds([]); setCreateOpen(true); };

  const createFrom = (type: NoteType) => {
    setCreateOpen(false);
    openNew(type);
  };

  const createFromTemplate = (template: NoteTemplate) => {
    setCreateOpen(false);
    setEditing(createNoteFromTemplate(template));
    setIsNew(true);
  };

  const quickAddNote = (title: string, schedule: Schedule | null) => {
    const note = { ...createNote("note", schedule), title };
    setNotes((prev) => [note, ...prev]);
    setQuery("");
    setFilter("all");
    vibrate(12);
    showNotice(schedule ? `Added · ${quickAddScheduleLabel(schedule)}` : "Quick note added", {
      undo: () => setNotes((prev) => prev.filter((n) => n.id !== note.id)),
    });
  };

  const rescheduleNote = (id: string, target: "today" | "tomorrow" | "week") => {
    const note = notes.find((n) => n.id === id);
    if (!note?.schedule) return;
    const days = target === "today" ? 0 : target === "tomorrow" ? 1 : 7;
    const label = target === "today" ? "today" : target === "tomorrow" ? "tomorrow" : "next week";
    const previous = { ...note.schedule };
    const nextDate = shiftDateKey(today, days);
    setNotes((prev) => prev.map((n) => (n.id === id && n.schedule ? { ...n, schedule: shiftScheduleDate(n.schedule, nextDate) } : n)));
    showNotice(`Moved to ${label}`, {
      undo: () => setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, schedule: previous } : n))),
    });
  };

  const openNewForDate = (dateKey: string, type: NoteType = "note") => {

    openNew(type, { date: dateKey, repeat: "none" });

  };

  const openEdit = (note: Note) => {

    setEditing({ ...note, items: note.items.map((i) => ({ ...i })), tags: [...note.tags], schedule: note.schedule ? { ...note.schedule } : null });

    setIsNew(false);

  };

  const closeEditor = () => { setEditing(null); setIsNew(false); };

  const openView = (note: Note) => { setViewing(note); };

  const closeView = () => { setViewing(null); };

  const editFromView = () => { if (!viewing) return; const n = viewing; setViewing(null); openEdit(n); };

  const clearCardPress = () => {
    if (cardPressTimer.current) { window.clearTimeout(cardPressTimer.current); cardPressTimer.current = null; }
    cardPressId.current = null;
  };

  const beginCardPress = (id: string, e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0 || selectionMode) return;
    if ((e.target as HTMLElement).closest(".card-actions, .card-checklist, .tags")) return;
    clearCardPress();
    if (cardPressResetTimer.current) { window.clearTimeout(cardPressResetTimer.current); cardPressResetTimer.current = null; }
    cardPressTriggered.current = false;
    cardPressStart.current = { x: e.clientX, y: e.clientY };
    cardPressId.current = id;
    cardPressTimer.current = window.setTimeout(() => {
      if (cardPressId.current !== id) return;
      cardPressTimer.current = null;
      cardPressTriggered.current = true;
      setSelectionMode(true);
      setSelectedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      vibrate(12);
      // If the browser does not synthesize a click after the long press, don't swallow the next one.
      cardPressResetTimer.current = window.setTimeout(() => { cardPressTriggered.current = false; }, 900);
    }, 420);
  };

  const moveCardPress = (e: ReactPointerEvent<HTMLElement>) => {
    if (!cardPressId.current) return;
    if (Math.abs(e.clientX - cardPressStart.current.x) > 8 || Math.abs(e.clientY - cardPressStart.current.y) > 8) {
      clearCardPress();
    }
  };

  const endCardPress = () => { clearCardPress(); };

  const activateCard = (note: Note) => {
    if (cardPressTriggered.current) { cardPressTriggered.current = false; return; }
    if (selectionMode) {
      setSelectedIds((prev) => toggleId(prev, note.id));
      return;
    }
    openView(note);
  };

  const startSelection = () => {
    setSelectionMode(true);
    setSelectedIds([]);
  };

  const clearSelection = () => {
    setSelectionMode(false);
    setSelectedIds([]);
  };

  const selectAllVisible = () => {
    setSelectedIds((prev) => toggleAllIds(prev, visibleNotes.map((n) => n.id)));
  };

  const bulkPin = () => {
    if (selectedNotes.length === 0) return;
    const target = !allSelectedPinned;
    const before = selectedNotes.map((n) => ({ id: n.id, pinned: n.pinned }));
    setNotes((prev) => prev.map((n) => (before.some((b) => b.id === n.id) ? { ...n, pinned: target } : n)));
    showNotice(`${target ? "Pinned" : "Unpinned"} ${before.length} item${before.length === 1 ? "" : "s"}`, {
      icon: target ? "star-filled" : "star",
      undo: () => setNotes((prev) => prev.map((n) => {
        const old = before.find((b) => b.id === n.id);
        return old ? { ...n, pinned: old.pinned } : n;
      })),
    });
  };

  const bulkComplete = () => {
    if (selectedNotes.length === 0) return;
    const target = !allSelectedCompleted;
    const stamp = new Date().toISOString();
    const before = selectedNotes.map((n) => ({ id: n.id, completedAt: n.completedAt }));
    vibrate(target ? 15 : 8);
    setNotes((prev) => prev.map((n) => (before.some((b) => b.id === n.id) ? { ...n, completedAt: target ? stamp : undefined } : n)));
    showNotice(`${target ? "Marked" : "Reopened"} ${before.length} item${before.length === 1 ? "" : "s"}`, {
      undo: () => setNotes((prev) => prev.map((n) => {
        const old = before.find((b) => b.id === n.id);
        return old ? { ...n, completedAt: old.completedAt } : n;
      })),
    });
  };

  const bulkArchive = () => {
    if (selectedNotes.length === 0) return;
    const target = !allSelectedArchived;
    const stamp = new Date().toISOString();
    const before = selectedNotes.map((n) => ({ id: n.id, archivedAt: n.archivedAt }));
    setNotes((prev) => prev.map((n) => (before.some((b) => b.id === n.id) ? { ...n, archivedAt: target ? stamp : undefined } : n)));
    clearSelection();
    showNotice(`${target ? "Archived" : "Unarchived"} ${before.length} item${before.length === 1 ? "" : "s"}`, {
      icon: "archive",
      undo: () => setNotes((prev) => prev.map((n) => {
        const old = before.find((b) => b.id === n.id);
        return old ? { ...n, archivedAt: old.archivedAt } : n;
      })),
    });
  };

  const bulkDelete = () => {
    if (selectedNotes.length === 0) return;
    const stamp = new Date().toISOString();
    const before = selectedNotes.map((n) => ({ id: n.id, deletedAt: n.deletedAt }));
    setNotes((prev) => prev.map((n) => (before.some((b) => b.id === n.id) ? { ...n, deletedAt: stamp } : n)));
    clearSelection();
    showNotice(`Moved ${before.length} item${before.length === 1 ? "" : "s"} to trash`, {
      undo: () => setNotes((prev) => prev.map((n) => {
        const old = before.find((b) => b.id === n.id);
        return old ? { ...n, deletedAt: old.deletedAt } : n;
      })),
    });
  };

  const toggleArchive = (id: string) => {
    const note = notes.find((n) => n.id === id);
    if (!note) return;
    const wasArchived = isArchived(note);
    const stamp = new Date().toISOString();
    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, archivedAt: wasArchived ? undefined : stamp } : n)));
    showNotice(wasArchived ? "Unarchived" : "Archived", {
      icon: "archive",
      undo: () => setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, archivedAt: note.archivedAt } : n))),
    });
  };

  const renameTag = (from: string, to: string) => {
    const target = normalizeTag(to);
    if (!target) {
      showNotice("Tag can't be empty", { icon: "close" });
      return;
    }
    const source = normalizeTag(from).toLowerCase();
    const affected = allNotes.filter((n) => n.tags.some((tag) => normalizeTag(tag).toLowerCase() === source));
    if (affected.length === 0) return;
    const before = affected.map((n) => ({ id: n.id, tags: [...n.tags] }));
    setNotes((prev) => renameTagInNotes(prev, from, target));
    showNotice(`Renamed tag to #${target}`, {
      icon: "edit",
      undo: () => setNotes((prev) => prev.map((n) => {
        const old = before.find((b) => b.id === n.id);
        return old ? { ...n, tags: old.tags } : n;
      })),
    });
  };

  const deleteTag = (tag: string) => {
    const target = normalizeTag(tag);
    const key = target.toLowerCase();
    const affectedAll = allNotes.filter((n) => n.tags.some((value) => normalizeTag(value).toLowerCase() === key));
    const affected = affectedAll.filter((n) => !n.deletedAt);
    if (!affected.length) return;
    setConfirmAsk({
      title: `Remove #${target}?`,
      body: `The tag will be removed from ${affected.length} item${affected.length === 1 ? "" : "s"}. The notes themselves stay.`,
      actions: [
        {
          label: "Remove tag",
          tone: "danger",
          onSelect: () => {
            const before = affectedAll.map((n) => ({ id: n.id, tags: [...n.tags] }));
            setNotes((prev) => removeTagFromNotes(prev, target));
            showNotice(`Tag #${target} removed`, {
              undo: () => setNotes((prev) => prev.map((n) => {
                const old = before.find((b) => b.id === n.id);
                return old ? { ...n, tags: old.tags } : n;
              })),
            });
          },
        },
      ],
    });
  };

  const saveEditor = (noteOverride?: Note) => {

    const source = noteOverride ?? editing;

    if (!source) return;

    const next = normalize(source);

    if (!isMeaningful(next)) {

      // If an existing note was cleared out, remove it instead of leaving stale content.

      if (!isNew) {

        const stamp = new Date().toISOString();

        setNotes((prev) => prev.map((n) => (n.id === next.id ? { ...n, deletedAt: stamp } : n)));

        showNotice("Moved to trash", { undo: () => setNotes((prev) => prev.map((n) => (n.id === next.id ? { ...n, deletedAt: undefined } : n))) });

      }

      closeEditor();

      return;

    }

    setNotes((prev) => {

      const exists = prev.some((n) => n.id === next.id);

      if (exists) return prev.map((n) => (n.id === next.id ? next : n));

      return [next, ...prev];

    });

    closeEditor();

  };

  const deleteEditing = () => {

    if (!editing) return;

    const removed = editing;

    const stamp = new Date().toISOString();

    setNotes((prev) => prev.map((n) => (n.id === removed.id ? { ...n, deletedAt: stamp } : n)));

    closeEditor();

    showNotice("Moved to trash", {
      undo: () => setNotes((prev) => prev.map((n) => (n.id === removed.id ? { ...n, deletedAt: undefined } : n))),
    });

  };

  const restoreTrash = (id: string) => {

    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, deletedAt: undefined } : n)));

    showNotice("Restored from trash");

  };

  const emptyTrash = () => {

    setConfirmAsk({

      title: "Empty trash?",

      body: "Items in the trash will be permanently deleted.",

      actions: [

        {

          label: "Empty trash",

          tone: "danger",

          onSelect: () => {

            setNotes((prev) => prev.filter((n) => !n.deletedAt));

            showNotice("Trash emptied");

          },

        },

      ],

    });

  };

  const togglePin = (id: string) => {

    // Pinning is not an edit: it must not change updatedAt (or the "Edited" date and sort order).
    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n)));

  };

  const toggleComplete = (id: string) => {

    const note = notes.find((n) => n.id === id);

    if (!note) return;

    const wasCompleted = !!note.completedAt;

    vibrate(wasCompleted ? 8 : 15);

    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, completedAt: wasCompleted ? undefined : new Date().toISOString() } : n)));

    showNotice(wasCompleted ? "Reopened" : "Marked complete", {

      undo: () => setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, completedAt: note.completedAt } : n))),

    });

  };

    const toggleChecklistItem = (noteId: string, itemId: string) => {

    vibrate(8);

    setNotes((prev) => prev.map((n) => n.id !== noteId ? n : {

      ...n,

      items: n.items.map((i) => i.id === itemId ? { ...i, done: !i.done } : i),

    }));

  };

  const duplicateNote = (id: string) => {

    const copyId = uid("note");

    setNotes((prev) => {

      const src = prev.find((n) => n.id === id);

      if (!src) return prev;

      const now = new Date().toISOString(); // local midnight reset handled by schedule date (no time)

      const copy: Note = {

        ...src,

        id: copyId,

        title: src.title ? `${src.title} (copy)` : "",

        items: src.items.map((i) => ({ ...i, id: uid("item") })),

        tags: [...src.tags],

        schedule: src.schedule ? { ...src.schedule } : null,

        pinned: false,

        completedAt: undefined,

        archivedAt: undefined,

        createdAt: now,

        updatedAt: now,

      };

      return [copy, ...prev];

    });

    showNotice("Note duplicated", { undo: () => setNotes((prev) => prev.filter((n) => n.id !== copyId)) });

  };

  const shareNote = async (note: Note) => {
    const text = noteToMarkdown(note);
    const title = note.title.trim() || (note.type === "checklist" ? "Untitled checklist" : "Untitled note");
    try {
      if (!navigator.share) throw new Error("share-unavailable");
      await navigator.share({ title, text });
      return;
    } catch (e) {
      if ((e as { name?: string })?.name === "AbortError") return;
      try {
        await navigator.clipboard.writeText(text);
        showNotice("Note copied as Markdown");
      } catch {
        showNotice("Sharing unavailable on this device", { icon: "close" });
      }
    }
  };

  const downloadText = (text: string, filename: string, type: string) => {
    const blob = new Blob([text], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const exportData = () => {

    const payload = {

      app: "NoteCheck",

      version: 1,

      exportedAt: new Date().toISOString(),

      notes: allNotes.map(migrateNote),

    };

    downloadText(JSON.stringify(payload, null, 2), `notecheck-backup-${new Date().toISOString().slice(0, 10)}.json`, "application/json");

    showNotice("Backup exported");

  };

  const exportMarkdown = () => {
    const exportable = allNotes.filter((n) => !n.deletedAt);
    if (exportable.length === 0) {
      showNotice("Nothing to export yet", { icon: "note" });
      return;
    }
    downloadText(
      notesToMarkdownBundle(exportable),
      `notecheck-notes-${new Date().toISOString().slice(0, 10)}.md`,
      "text/markdown",
    );
    showNotice(`Exported ${exportable.length} item${exportable.length === 1 ? "" : "s"} as Markdown`);
  };

  const importData = async (file: File) => {

    try {

      const text = await file.text();

      const parsed = JSON.parse(text);

      const rawNotes = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.notes) ? parsed.notes : null;

      if (!rawNotes) { showNotice("Invalid backup file", { icon: "close" }); return; }

      const imported = rawNotes.map(migrateNote).filter(isMeaningful);

      if (imported.length === 0) { showNotice("No valid notes in that file", { icon: "close" }); return; }

      setConfirmAsk({

        title: `Import ${imported.length} item${imported.length === 1 ? "" : "s"}?`,

        body: "Merge keeps your current notes. Replace overwrites them with the backup.",

        actions: [

          {

            label: "Merge",

            onSelect: () => {

              setNotes((prev) => {

                const byId = new Map(prev.map((n) => [n.id, n]));

                for (const n of imported) byId.set(n.id, n);

                return Array.from(byId.values());

              });

              showNotice("Backup imported (" + imported.length + ")");

            },

          },

          {

            label: "Replace",

            tone: "danger",

            onSelect: () => {

              setNotes(imported);

              closeEditor();

              showNotice("Backup restored");

            },

          },

        ],

      });

    } catch {

      showNotice("Could not read that backup file", { icon: "close" });

    }

  };

  const clearAllData = () => {

    setConfirmAsk({

      title: "Clear all data?",

      body: "Removes every note and checklist from this device. This can't be undone.",

      actions: [

        {

          label: "Clear all",

          tone: "danger",

          onSelect: () => {

            setNotes([]);

            closeEditor();

            showNotice("All data cleared");

          },

        },

      ],

    });

  };

  const activeTitle = tab === "home" ? "Today" : tab === "calendar" ? "Calendar" : "Settings";

  const todayLabel = new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

  const activeSubtitle =

    tab === "home"

      ? `${todayLabel} · Focus on what matters.`

      : tab === "calendar"

        ? "Tap a day to view and plan scheduled items."

        : "Customize the app without clutter.";

  return (

    <div className={`app-shell ${selectionMode ? "selection-active" : ""}`}>

      {saveError && (
        <div className="save-banner" role="status">
          <span>Couldn't save changes. Storage may be full.</span>
          <button type="button" className="ghost-btn compact-btn" onClick={exportData}>Export backup</button>
        </div>
      )}

      {notice && (
        <div key={notice.id} className={`notice-toast ${notice.undo ? "has-undo" : ""}`} role="status" aria-live="polite">
          <Icon name={notice.icon || (notice.undo ? "trash" : "check")} size={14} />
          <span>{notice.message}</span>
          {notice.undo && (
            <button
              type="button"
              className="notice-undo"
              onClick={() => { const undo = notice.undo; setNotice(null); undo?.(); }}
            >
              Undo
            </button>
          )}
        </div>
      )}

      <header className="app-header">

        <div className="brand-row">

          <div className="brand">

            <span className="brand-mark" aria-hidden="true"><Icon name="check" size={16} /></span>

            <span className="brand-name">NoteCheck</span>

          </div>

          <div className="header-actions">

            {tab === "home" && (

              <div className="segmented view-toggle compact" role="group" aria-label="View mode">

                <button

                  className={viewMode === "list" ? "active" : ""}

                  aria-pressed={viewMode === "list"}

                  aria-label="List view"

                  onClick={() => setViewMode("list")}

                >

                  <Icon name="list" size={17} />

                </button>

                <button

                  className={viewMode === "grid" ? "active" : ""}

                  aria-pressed={viewMode === "grid"}

                  aria-label="Grid view"

                  onClick={() => setViewMode("grid")}

                >

                  <Icon name="grid" size={17} />

                </button>

              </div>

            )}

            {tab === "home" && (

              <button
                className={`icon-btn select-toggle ${selectionMode ? "active" : ""}`}
                aria-label={selectionMode ? "Cancel selection" : "Select items"}
                aria-pressed={selectionMode}
                onClick={() => (selectionMode ? clearSelection() : startSelection())}
              >
                <Icon name={selectionMode ? "close" : "select"} size={19} />
              </button>

            )}

            {tab !== "settings" && (

              <button className="primary-btn new-btn compact" onClick={openCreate}>

                <Icon name="plus" size={18} />

                <span>New</span>

              </button>

            )}

          </div>

        </div>

        <div className="page-head">

          <p className="eyebrow">{tab === "home" ? "Your planner" : tab === "calendar" ? "Schedule" : "Preferences"}</p>

          <h1 className="page-title">{activeTitle}</h1>

          <p className="page-subtitle">{activeSubtitle}</p>

        </div>

      </header>

      {tab === "home" && selectionMode && (
        <div className="select-bar" role="status" aria-live="polite">
          <button className="ghost-btn compact-btn select-cancel" onClick={clearSelection}>
            <Icon name="close" size={15} />
            <span>Cancel</span>
          </button>
          <span className="select-count"><strong>{selectedIds.length}</strong> selected</span>
          <button className="ghost-btn compact-btn" onClick={selectAllVisible}>
            {allVisibleSelected ? "Clear all" : "Select all"}
          </button>
        </div>
      )}

      {tab === "home" && (

        <>

          <div className="summary-row" role="group" aria-label="Overview">

            <button className={`summary-card ${filter === 'overdue' ? 'is-active' : ''}`} aria-pressed={filter === 'overdue'} onClick={() => { setFilter((f) => (f === 'overdue' ? 'all' : 'overdue')); setQuery(''); }}>

              <div key={stats.overdue} className="summary-value warn">{stats.overdue}</div>

              <div className="summary-label">Overdue</div>

            </button>

            <button className={`summary-card ${filter === 'today' ? 'is-active' : ''}`} aria-pressed={filter === 'today'} onClick={() => { setFilter((f) => (f === 'today' ? 'all' : 'today')); setQuery(''); }}>

              <div key={stats.dueToday} className="summary-value accent">{stats.dueToday}</div>

              <div className="summary-label">Due today</div>

            </button>

            <button className={`summary-card ${filter === 'done' ? 'is-active' : ''}`} aria-pressed={filter === 'done'} onClick={() => { setFilter((f) => (f === 'done' ? 'all' : 'done')); setQuery(''); }}>

              <div key={`${stats.done}/${stats.totalItems}`} className="summary-value ok">{stats.done}<span className="summary-total">/{stats.totalItems}</span></div>

              <div className="summary-label">Tasks done</div>

            </button>

          </div>

          <QuickAdd onCreate={quickAddNote} />

          <div className="toolbar">

            <div className="search-input" role="search">

              <Icon name="search" size={18} />

              <input

                value={query}

                onChange={(e) => { setQuery(e.target.value); setSelectedIds([]); }}

                placeholder="Search notes, tags, tasks..."

                aria-label="Search notes"

              />

              {query && (

                <button className="search-clear" onClick={() => setQuery("")} aria-label="Clear search">

                  <Icon name="close" size={16} />

                </button>

              )}

            </div>

            <div className={`chip-row-wrap ${chipEdges.left ? "can-scroll-left" : ""} ${chipEdges.right ? "can-scroll-right" : ""}`}>

              <div
                className="chip-row"
                role="group"
                aria-label="Filter notes"
                ref={chipRowRef}
                onPointerDown={(e) => {
                  if (e.pointerType !== "mouse") return;
                  const el = chipRowRef.current; if (!el) return;
                  chipDrag.current = { down: true, startX: e.clientX, scrollLeft: el.scrollLeft, moved: false };
                }}
                onPointerMove={(e) => {
                  const el = chipRowRef.current; const d = chipDrag.current; if (!el || !d.down) return;
                  const dx = e.clientX - d.startX;
                  if (Math.abs(dx) > 6) { d.moved = true; el.scrollLeft = d.scrollLeft - dx; }
                }}
                onPointerUp={() => { chipDrag.current.down = false; window.setTimeout(() => { chipDrag.current.moved = false; }, 0); }}
                onPointerLeave={() => { chipDrag.current.down = false; }}
                onPointerCancel={() => { chipDrag.current.down = false; }}
                onClickCapture={(e) => { if (chipDrag.current.moved) { e.preventDefault(); e.stopPropagation(); } }}
              >{filterOptions.map(([f, label]) => (

                  <button

                    key={f}

                    className={`chip ${filter === f ? "active" : ""}`}

                    aria-pressed={filter === f}

                    onClick={() => { setFilter(f); setSelectedIds([]); }}

                  >

                    {label}

                  </button>

                ))}

              </div>

            </div>

            <div className="sort-row">

              <button

                type="button"

                className={`sort-toggle ${sortOpen ? "open" : ""}`}

                aria-expanded={sortOpen}

                aria-controls="sort-options"

                onClick={() => setSortOpen((v) => !v)}

              >

                <span className="sort-label">Sort</span>

                <span className="sort-value">{sortMode === "updated" ? "Last edited" : sortMode === "created" ? "Date created" : sortMode === "due" ? "Due date" : "Title"}</span>

                <Icon name="chevron-down" size={14} />

              </button>

              {sortOpen && (

                <div id="sort-options" className="sort-options" role="group" aria-label="Sort options">

                  {([

                    ["updated", "Last edited"],

                    ["created", "Date created"],

                    ["title", "Title"],

                    ["due", "Due date"],

                  ] as [SortMode, string][]).map(([value, label]) => (

                    <button

                      key={value}

                      type="button"

                      className={`sort-pill ${sortMode === value ? "active" : ""}`}

                      aria-pressed={sortMode === value}

                      onClick={() => setSortMode(value)}

                    >

                      {label}

                    </button>

                  ))}

                </div>

              )}

            </div>          </div>

        </>

      )}

      <main className="app-main">

      {tab === "settings" ? (

        <Settings

          theme={theme}

          accent={accent}

          viewMode={viewMode}

          haptics={haptics}

          textSize={textSize}

          onTheme={setTheme}

          onAccent={setAccent}

          onViewMode={setViewMode}

          onHaptics={setHaptics}

          onTextSize={setTextSize}

          onExport={exportData}

          onExportMarkdown={exportMarkdown}

          onImport={importData}

          onClearAll={clearAllData}

          noteCount={notes.length}

          tags={tagSummaries}

          onRenameTag={renameTag}

          onDeleteTag={deleteTag}

          trash={allNotes.filter((n) => n.deletedAt)}

          onRestoreNote={restoreTrash}

          onEmptyTrash={emptyTrash}

        />

      ) : tab === "calendar" ? (

        <CalendarView

          notes={activeNotes}

          onView={openView}

          onAddForDate={openNewForDate}

        />

      ) : (

        <section className="section" aria-label="Notes and checklists">

          {visibleNotes.length === 0 ? (

            <div className="empty">

              <span className="empty-icon" aria-hidden="true"><Icon name={filter === "archived" ? "archive" : activeNotes.length === 0 ? "note" : "search"} size={20} /></span>

              <strong>{filter === "archived" ? "Archive is empty" : activeNotes.length === 0 ? "No active items" : "No items found"}</strong>

              <span>
                {filter === "archived"
                  ? "Archived items stay out of your lists, stats and calendar. Archive an item to find it here."
                  : activeNotes.length === 0
                    ? archivedNotes.length > 0
                      ? "Everything is archived. Open the archive to browse it."
                      : "Tap + to create your first note or checklist."
                    : "Try a different search, filter, or sort."}
              </span>

              {filter === "archived" ? (

                <button className="ghost-btn" onClick={() => setFilter("all")} style={{ marginTop: 8 }}>Back to all items</button>

              ) : activeNotes.length === 0 ? (

                archivedNotes.length > 0 ? (
                  <button className="primary-btn" onClick={() => setFilter("archived")} style={{ marginTop: 8 }}>Open archive</button>
                ) : (
                  <button className="primary-btn" onClick={openCreate} style={{ marginTop: 8 }}>Create a note</button>
                )

              ) : (query || filter !== "all") ? (

                <button className="ghost-btn" onClick={() => { setQuery(""); setFilter("all"); }} style={{ marginTop: 8 }}>Clear search & filters</button>

              ) : null}

            </div>

          ) : (

            <div className="home-sections" style={{ paddingBottom: 92 }}>

              {homeSections.map((section) => (

                <div key={section.key} className="home-section">

                  <div className="section-header">

                    <div>

                      <h2>{section.title}</h2>

                      <p>{section.subtitle || `${section.items.length} item${section.items.length !== 1 ? "s" : ""}`}</p>

                    </div>

                  </div>

                  <div className={`notes-grid ${viewMode === "list" ? "list" : ""}`}>

                    {section.items.map((note) => {

                      const prog = checklistProgress(note);

                      const status = scheduleStatus(note.schedule, today);

                      const statusLabel = status === "today" ? "Today" : status === "overdue" ? "Overdue" : status === "upcoming" ? (note.schedule?.date ? relativeDayLabel(note.schedule.date, today) : "Upcoming") : null;

                      const previewLimit = viewMode === "list" ? 2 : 4;

                      const expanded = !!expandedCards[note.id];

                      const visibleItems = expanded ? note.items : note.items.slice(0, previewLimit);

                      const hiddenCount = Math.max(0, note.items.length - visibleItems.length);

                      return (

                        <article

                          key={note.id}

                          className={`note-card ${viewMode === "list" ? "list-card" : ""} color-${note.color || "blue"} ${selectionMode && selectedIds.includes(note.id) ? "selected" : ""}`}

                          onPointerDown={(e) => beginCardPress(note.id, e)}
                          onPointerMove={moveCardPress}
                          onPointerUp={endCardPress}
                          onPointerCancel={endCardPress}
                          onPointerLeave={endCardPress}
                          onContextMenu={(e) => e.preventDefault()}
                        >

                          <button
                            type="button"
                            className="card-hit"
                            aria-label={selectionMode ? `${selectedIds.includes(note.id) ? "Deselect" : "Select"} ${note.title || "untitled item"}` : `Open ${note.title || (note.type === "checklist" ? "untitled checklist" : "untitled note")}`}
                            aria-pressed={selectionMode ? selectedIds.includes(note.id) : undefined}
                            onClick={() => activateCard(note)}
                          />

                          {selectionMode && (
                            <span className={`select-mark ${selectedIds.includes(note.id) ? "on" : ""}`} aria-hidden="true">
                              {selectedIds.includes(note.id) && <Icon name="check" size={14} />}
                            </span>
                          )}

                          <div className={`card-accent color-${note.color || "blue"}`} aria-hidden="true" />

                          {viewMode === "list" && (

                            <div className={`list-mark ${note.type === "checklist" ? "checklist" : ""}`} aria-hidden="true">

                              <Icon name={note.type === "checklist" ? "checklist" : "note"} size={18} />

                            </div>

                          )}

                          <div className="note-card-main" aria-hidden={selectionMode || undefined}>

                            <div className="note-card-header">

                              <div className="note-card-title">

                                <h3>

                                  <span className="note-title-btn">

                                    {highlighted(note.title || (note.type === "checklist" ? "Untitled checklist" : "Untitled note"), query)}

                                  </span>

                                </h3>

                                <div className="note-meta">

                                  <span className={`badge ${note.type === "checklist" ? "accent" : ""}`}>{note.type}</span>

                                  {statusLabel && <span className={`badge ${status === "overdue" ? "warn" : status === "today" ? "accent" : ""}`}>{statusLabel}</span>}

                                  {note.completedAt && <span className="badge done">Completed</span>}

                                  {note.schedule?.date && <span className="meta-muted">{formatSchedule(note.schedule)}</span>}

                                </div>

                              </div>

                              <div className="card-actions">

                                {(note.schedule?.date || note.completedAt) && (

                                  <button

                                    className={`pin-btn complete-btn ${note.completedAt ? "is-completed" : ""}`}

                                    aria-label={note.completedAt ? "Reopen item" : "Mark item complete"}

                                    aria-pressed={!!note.completedAt}

                                    onClick={(e) => { e.stopPropagation(); toggleComplete(note.id); }}

                                    title={note.completedAt ? "Reopen" : "Complete"}

                                  >

                                    <Icon name="check" size={18} />

                                  </button>

                                )}

                                <button

                                  className="pin-btn"

                                  aria-label="Duplicate item"

                                  onClick={(e) => { e.stopPropagation(); duplicateNote(note.id); }}

                                  title="Duplicate"

                                >

                                  <Icon name="copy" size={18} />

                                </button>

                                <button

                                  className={`pin-btn ${note.pinned ? "is-pinned" : ""}`}

                                  aria-label={note.pinned ? "Unpin item" : "Pin item"}

                                  aria-pressed={note.pinned}

                                  onClick={(e) => { e.stopPropagation(); togglePin(note.id); }}

                                >

                                  <Icon name={note.pinned ? "star-filled" : "star"} size={20} />

                                </button>

                              </div>

                            </div>

                            {note.type === "checklist" && (

                              <div className="progress-block">

                                <div className="progress-top">

                                  <span>Progress</span>

                                  <span>{prog.done}/{prog.total}</span>

                                </div>

                                <div className={`progress-bar ${prog.total > 0 && prog.done === prog.total ? "done" : ""}`}>

                                  <span style={{ width: `${prog.pct}%` }} />

                                </div>

                              </div>

                            )}

                            <p className="note-preview">{highlighted(preview(note), query)}</p>

                            {note.type === "checklist" && note.items.length > 0 && (

                              <div className="checklist-editor card-checklist" onClick={(e) => e.stopPropagation()}>

                                {visibleItems.map((item) => (

                                  <label key={item.id} className={`check-item card-check ${item.done ? "done" : ""}`}>

                                    <input

                                      type="checkbox"

                                      checked={item.done}

                                      disabled={selectionMode}

                                      onChange={() => toggleChecklistItem(note.id, item.id)}

                                      aria-label={`${item.done ? "Uncheck" : "Check"} ${item.text || "item"} in ${note.title || (note.type === "checklist" ? "untitled checklist" : "untitled note")}`}

                                    />

                                    <span className="card-check-text">{highlighted(item.text, query)}</span>

                                  </label>

                                ))}

                                {note.items.length > previewLimit && (

                                  <button

                                    type="button"

                                    className="card-more-btn"

                                    onClick={(e) => { e.stopPropagation(); setExpandedCards((prev) => ({ ...prev, [note.id]: !prev[note.id] })); }}

                                    disabled={selectionMode}

                                    aria-expanded={expanded}

                                    aria-label={expanded ? "Show fewer checklist items" : `Show ${hiddenCount} more checklist items`}

                                  >

                                    <span>{expanded ? "Show less" : `Show ${hiddenCount} more`}</span>

                                    <Icon name={expanded ? "chevron-down" : "chevron-right"} size={14} />

                                  </button>

                                )}

                              </div>

                            )}

                            <div className="note-card-footer">

                              <div className="tags">{note.tags.slice(0, 3).map((t) => <button type="button" key={t} tabIndex={selectionMode ? -1 : undefined} className="tag tag-btn" aria-label={`Filter by tag ${t}`} onClick={(e) => { e.stopPropagation(); setQuery(t); }}>#{highlighted(t, query)}</button>)}</div>

                              <div className="card-foot-right">

                                {note.pinned && <span className="pin"><Icon name="star-filled" size={12} /> Pinned</span>}

                                <span className="meta-muted">Edited {formatDate(note.updatedAt)}</span>

                              </div>

                            </div>

                          </div>

                        </article>

                      );

                    })}

                  </div>

                </div>

              ))}

            </div>

          )}

        </section>

      )}

      </main>

      <nav className="bottom-nav" aria-label="Primary navigation">

        {([

          ["home", "home", "Home"],

          ["calendar", "calendar", "Calendar"],

          ["settings", "settings", "Settings"],

        ] as [TabId, IconName, string][]).map(([id, icon, label]) => (

          <button

            key={id}

            className={`tab-btn ${tab === id ? "active" : ""}`}

            onClick={() => setTab(id)}

            aria-current={tab === id ? "page" : undefined}

          >

            <Icon name={icon} size={22} />

            <span className="nav-label">{label}</span>

          </button>

        ))}

      </nav>

      {tab === "home" && selectionMode && selectedIds.length > 0 && (

        <div className="bulk-bar" role="toolbar" aria-label="Bulk actions">

          <button type="button" className="bulk-action" onClick={bulkPin}>

            <Icon name={allSelectedPinned ? "star-filled" : "star"} size={19} />

            <span>{allSelectedPinned ? "Unpin" : "Pin"}</span>

          </button>

          <button type="button" className="bulk-action" onClick={bulkComplete}>

            <Icon name="check" size={19} />

            <span>{allSelectedCompleted ? "Reopen" : "Complete"}</span>

          </button>

          <button type="button" className="bulk-action" onClick={bulkArchive}>

            <Icon name="archive" size={19} />

            <span>{allSelectedArchived ? "Unarchive" : "Archive"}</span>

          </button>

          <button type="button" className="bulk-action danger" onClick={bulkDelete}>

            <Icon name="trash" size={19} />

            <span>Delete</span>

          </button>

        </div>

      )}

      {tab !== "settings" && !selectionMode && (

        <button className="fab" aria-label="Create new item" onClick={openCreate}>

          <Icon name="plus" size={26} />

        </button>

      )}

      {viewing && !editing && (

        <NoteDetail

          note={notes.find((n) => n.id === viewing.id) || viewing}

          onClose={closeView}

          onEdit={editFromView}

          onToggleChecklistItem={toggleChecklistItem}

          onShare={shareNote}

          onTagFilter={(tag) => { setQuery(tag); setViewing(null); }}

          onArchive={() => { const id = viewing.id; setViewing(null); toggleArchive(id); }}

          onReschedule={(target) => rescheduleNote(viewing.id, target)}

        />

      )}

      {createOpen && (

        <CreateSheet

          onCreate={createFrom}

          onTemplate={createFromTemplate}

          onClose={() => setCreateOpen(false)}

        />

      )}

      {editing && (

        <Editor

          key={editing.id + String(isNew)}

          note={editing}

          isNew={isNew}

          onCancel={closeEditor}

          onSave={saveEditor}

          onDelete={deleteEditing}

          onChange={setEditing}

          tagSuggestions={Array.from(new Set(notes.flatMap((n) => n.tags))).sort()}

        />

      )}

      {confirmAsk && (

        <ConfirmSheet

          title={confirmAsk.title}

          body={confirmAsk.body}

          onCancel={() => setConfirmAsk(null)}

          actions={confirmAsk.actions.map((a) => ({ ...a, onSelect: () => { setConfirmAsk(null); a.onSelect(); } }))}

        />

      )}

    </div>

  );

}

