import { useEffect, useMemo, useState } from "react";
import CalendarView from "./components/CalendarView";
import Editor from "./components/Editor";
import Icon, { type IconName } from "./components/Icon";
import Settings from "./components/Settings";
import { seedNotes } from "./data/seed";
import { useLocalStorageState } from "./hooks/useLocalStorageState";
import { AccentColor, Note, NoteColor, NoteType, Schedule, TabId, ThemeMode, ViewMode } from "./types";
import { uid } from "./utils/id";
import { formatSchedule, isValidDateKey, normalizeDays, occursOnDate, scheduleStatus, toDateKey } from "./utils/schedule";

type Filter = "all" | "today" | "overdue" | "notes" | "checklists" | "pinned";
type SortMode = "updated" | "created" | "title";
type HomeSection = { key: string; title: string; subtitle?: string; items: Note[] };

const NOTE_COLORS: NoteColor[] = ["blue", "green", "amber", "rose", "violet", "slate"];

function formatDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Unknown date";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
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

function migrateNote(n: any): Note {
  const src = n && typeof n === "object" ? n : {};
  const rawSchedule = src.schedule && typeof src.schedule === "object" ? src.schedule : null;
  const date = isValidDateKey(rawSchedule?.date) ? rawSchedule.date : "";
  const repeat = REPEATS.has(rawSchedule?.repeat) ? rawSchedule.repeat : "none";
  const endDate = isValidDateKey(rawSchedule?.endDate) && rawSchedule.endDate >= date ? rawSchedule.endDate : undefined;
  const daysOfWeek = normalizeDays(rawSchedule?.daysOfWeek);
  const type: NoteType = src.type === "checklist" ? "checklist" : "note";
  const tags: string[] = Array.isArray(src.tags) ? Array.from(new Set(src.tags.map((t: any) => String(t || "").trim()).filter((t: string) => t.length > 0))) : [];
  const schedule = date
    ? {
        date,
        repeat,
        ...(repeat === "custom" ? { daysOfWeek: daysOfWeek.length > 0 ? daysOfWeek : [new Date(date + "T00:00:00").getDay()] } : {}),
        ...(endDate ? { endDate } : {}),
      }
    : null;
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
  };
}

function normalize(note: Note): Note {
  const date = isValidDateKey(note.schedule?.date) ? note.schedule!.date : "";
  const repeat = note.schedule?.repeat && REPEATS.has(note.schedule.repeat) ? note.schedule.repeat : "none";
  const endDate = isValidDateKey(note.schedule?.endDate) && note.schedule!.endDate! >= date ? note.schedule!.endDate : undefined;
  const daysOfWeek = normalizeDays(note.schedule?.daysOfWeek);
  const schedule = date
    ? {
        date,
        repeat,
        ...(repeat === "custom" ? { daysOfWeek: daysOfWeek.length > 0 ? daysOfWeek : [new Date(date + "T00:00:00").getDay()] } : {}),
        ...(endDate ? { endDate } : {}),
      }
    : null;
  return {
    ...note,
    title: note.title.trim(),
    content: note.content.trim(),
    tags: Array.from(new Set(note.tags.map((t) => t.trim()).filter(Boolean))),
    items: note.items.map((i) => ({ ...i, text: i.text.trim() })).filter((i) => i.text.length > 0),
    color: NOTE_COLORS.includes(note.color as NoteColor) ? note.color : "blue",
    schedule,
    updatedAt: new Date().toISOString(),
  };
}

function isMeaningful(note: Note) {
  return !!(note.title || note.content || note.tags.length > 0 || note.items.length > 0 || note.schedule?.date || note.pinned);
}

function preview(note: Note) {
  if (note.type === "checklist") {
    const remaining = note.items.filter((i) => !i.done).slice(0, 2).map((i) => i.text);
    if (remaining.length > 0) return remaining.join(" · ");
    if (note.items.length > 0) return "All items completed";
    return "No checklist items yet";
  }
  return note.content || "No content yet";
}

function checklistProgress(note: Note) {
  const total = note.items.length;
  const done = note.items.filter((i) => i.done).length;
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);
  return { total, done, pct };
}

function isOverdue(note: Note, today: string) {
  return scheduleStatus(note.schedule, today) === "overdue";
}

function isDueToday(note: Note, today: string) {
  return occursOnDate(note.schedule, today);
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

export default function App() {
  const [storedNotes, setStoredNotes, saveError] = useLocalStorageState<Note[]>("notes", seedNotes);
  const notes = useMemo(() => (Array.isArray(storedNotes) ? storedNotes : []).map(migrateNote), [storedNotes]);
  const setNotes: typeof setStoredNotes = (value) => {
    setStoredNotes((prev) => {
      const prevMigrated = (Array.isArray(prev) ? prev : []).map(migrateNote);
      const next = typeof value === "function" ? (value as any)(prevMigrated) : value;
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
  const [sortMode, setSortMode] = useLocalStorageState<SortMode>("sort", "updated");
  const [tab, setTab] = useState<TabId>("home");
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Note | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.setAttribute("data-accent", accent);
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", theme === "dark" ? "#0e1319" : "#f5f7fa");
  }, [theme, accent]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 2200);
    return () => window.clearTimeout(t);
  }, [notice]);

  const today = toDateKey(new Date());

  const visibleNotes = useMemo(() => {
    const q = query.toLowerCase().trim();
    return notes
      .filter((n) => {
        if (filter === "notes" && n.type !== "note") return false;
        if (filter === "checklists" && n.type !== "checklist") return false;
        if (filter === "pinned" && !n.pinned) return false;
        if (filter === "today") { if (!occursOnDate(n.schedule, today)) return false; }
        if (filter === "overdue") { if (!isOverdue(n, today)) return false; }
        if (!q) return true;
        const haystack = [n.title, n.content, n.tags.join(" "), n.items.map((i) => i.text).join(" "), n.schedule?.date || "", n.schedule?.repeat || ""].join(" ").toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => {
        if (sortMode === "title") return (a.title || "Untitled").localeCompare(b.title || "Untitled") || +new Date(b.updatedAt) - +new Date(a.updatedAt);
        if (sortMode === "created") return +new Date(b.createdAt) - +new Date(a.createdAt);
        return +new Date(b.updatedAt) - +new Date(a.updatedAt);
      });
  }, [notes, filter, query, sortMode, today]);

  const stats = useMemo(() => {
    const checklists = notes.filter((n) => n.type === "checklist");
    const items = checklists.flatMap((n) => n.items);
    const overdue = notes.filter((n) => isOverdue(n, today)).length;
    const dueToday = notes.filter((n) => isDueToday(n, today)).length;
    return {
      total: notes.length,
      pinned: notes.filter((n) => n.pinned).length,
      done: items.filter((i) => i.done).length,
      overdue,
      dueToday,
    };
  }, [notes, today]);

  const homeSections = useMemo<HomeSection[]>(() => {
    const q = query.trim();
    const useSections = !q && filter === "all" && sortMode === "updated";
    if (!useSections) return [{ key: "results", title: q || filter !== "all" ? "Results" : "Recent", subtitle: `${visibleNotes.length} item${visibleNotes.length !== 1 ? "s" : ""}`, items: visibleNotes }];

    const overdue: Note[] = [];
    const todayItems: Note[] = [];
    const upcoming: Note[] = [];
    const pinned: Note[] = [];
    const others: Note[] = [];
    for (const n of visibleNotes) {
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
    return sections.length ? sections : [{ key: "empty", title: "Recent", subtitle: "0 items", items: [] }];
  }, [visibleNotes, query, filter, sortMode, today]);

  const openNew = (type: NoteType = "note", schedule?: Schedule | null) => {
    setEditing(createNote(type, schedule));
    setIsNew(true);
  };

  const openNewForDate = (dateKey: string, type: NoteType = "note") => {
    openNew(type, { date: dateKey, repeat: "none" });
  };

  const openEdit = (note: Note) => {
    setEditing({ ...note, items: note.items.map((i) => ({ ...i })), tags: [...note.tags], schedule: note.schedule ? { ...note.schedule } : null });
    setIsNew(false);
  };

  const closeEditor = () => { setEditing(null); setIsNew(false); };

    const saveEditor = (noteOverride?: Note) => {
    const source = noteOverride ?? editing;
    if (!source) return;
    const next = normalize(source);
    if (!isMeaningful(next)) {
      // If an existing note was cleared out, remove it instead of leaving stale content.
      if (!isNew) setNotes((prev) => prev.filter((n) => n.id !== next.id));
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
    setNotes((prev) => prev.filter((n) => n.id !== editing.id));
    closeEditor();
  };

  const togglePin = (id: string) => {
    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, pinned: !n.pinned, updatedAt: new Date().toISOString() } : n)));
  };

    const toggleChecklistItem = (noteId: string, itemId: string) => {
    setNotes((prev) => prev.map((n) => n.id !== noteId ? n : {
      ...n,
      items: n.items.map((i) => i.id === itemId ? { ...i, done: !i.done } : i),
    }));
  };

  const duplicateNote = (id: string) => {
    setNotes((prev) => {
      const src = prev.find((n) => n.id === id);
      if (!src) return prev;
      const now = new Date().toISOString(); // local midnight reset handled by schedule date (no time)
      const copy: Note = {
        ...src,
        id: uid("note"),
        title: src.title ? `${src.title} (copy)` : "",
        items: src.items.map((i) => ({ ...i, id: uid("item") })),
        tags: [...src.tags],
        schedule: src.schedule ? { ...src.schedule } : null,
        pinned: false,
        createdAt: now,
        updatedAt: now,
      };
      return [copy, ...prev];
    });
    setNotice("Note duplicated");
  };

  const exportData = () => {
    const payload = {
      app: "NoteCheck",
      version: 1,
      exportedAt: new Date().toISOString(),
      notes: notes.map(migrateNote),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `notecheck-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice("Backup exported");
  };

  const importData = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const rawNotes = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.notes) ? parsed.notes : null;
      if (!rawNotes) { window.alert("Invalid backup file."); return; }
      const imported = rawNotes.map(migrateNote).filter(isMeaningful);
      if (imported.length === 0) { window.alert("No valid notes found in that file."); return; }
      const merge = window.confirm(`Import ${imported.length} item(s)?\n\nOK = merge into existing notes.\nCancel = replace existing notes.`);
      if (merge) {
        setNotes((prev) => {
          const byId = new Map(prev.map((n) => [n.id, n]));
          for (const n of imported) byId.set(n.id, n);
          return Array.from(byId.values());
        });
        setNotice("Backup imported (" + imported.length + ")");
      } else if (window.confirm("Replace all existing notes with this backup?")) {
        setNotes(imported);
        closeEditor();
        setNotice("Backup restored");
      }
    } catch {
      window.alert("Could not read that backup file.");
    }
  };

  const clearAllData = () => {
    if (window.confirm("Delete all notes and checklists from this device? This can't be undone.")) {
      setNotes([]);
      closeEditor();
      setNotice("All data cleared");
    }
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
    <div className="app-shell">
      {saveError && <div className="save-banner" role="status">Couldn't save changes. Storage may be full.</div>}
      {notice && <div className="notice-toast" role="status" aria-live="polite">{notice}</div>}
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
            {tab !== "settings" && (
              <button className="primary-btn new-btn compact" onClick={() => openNew("note")}>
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

      {tab === "home" && (
        <>
          <div className="summary-row" role="group" aria-label="Overview">
            <button className={`summary-card ${filter === 'overdue' ? 'is-active' : ''}`} onClick={() => { setFilter('overdue'); setQuery(''); }}>
              <div className="summary-value warn">{stats.overdue}</div>
              <div className="summary-label">Overdue</div>
            </button>
            <button className={`summary-card ${filter === 'today' ? 'is-active' : ''}`} onClick={() => { setFilter('today'); setQuery(''); }}>
              <div className="summary-value accent">{stats.dueToday}</div>
              <div className="summary-label">Due today</div>
            </button>
            <button className={`summary-card ${filter === 'all' && !query ? 'is-active' : ''}`} onClick={() => { setFilter('all'); setQuery(''); }}>
              <div className="summary-value ok">{stats.done}</div>
              <div className="summary-label">Tasks done</div>
            </button>
          </div>

          <div className="toolbar">
            <div className="search-input" role="search">
              <Icon name="search" size={18} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search notes, tags, tasks..."
                aria-label="Search notes"
              />
              {query && (
                <button className="search-clear" onClick={() => setQuery("")} aria-label="Clear search">
                  <Icon name="close" size={16} />
                </button>
              )}
            </div>
            <div className="toolbar-row">
              <div className="chip-row" role="group" aria-label="Filter notes">
                {([
                    ["all", "All"],
                    ["today", "Today"],
                    ["overdue", "Overdue"],
                    ["notes", "Notes"],
                    ["checklists", "Checklists"],
                    ["pinned", "Pinned"],
                  ] as [Filter, string][]).map(([f, label]) => (
                    <button
                      key={f}
                      className={`chip ${filter === f ? "active" : ""}`}
                      aria-pressed={filter === f}
                      onClick={() => setFilter(f)}
                    >
                      {label}
                    </button>
                  ))}
              </div>
              <label className="sort-control">
                <span>Sort</span>
                <select value={sortMode} onChange={(e) => setSortMode(e.target.value as SortMode)} aria-label="Sort notes">
                  <option value="updated">Last edited</option>
                  <option value="created">Date created</option>
                  <option value="title">Title</option>
                </select>
              </label>
            </div>
          </div>
        </>
      )}

      {tab === "settings" ? (
        <Settings
          theme={theme}
          accent={accent}
          viewMode={viewMode}
          onTheme={setTheme}
          onAccent={setAccent}
          onViewMode={setViewMode}
          onExport={exportData}
          onImport={importData}
          onClearAll={clearAllData}
          noteCount={notes.length}
        />
      ) : tab === "calendar" ? (
        <CalendarView
          notes={notes}
          onEdit={openEdit}
          onAddForDate={openNewForDate}
        />
      ) : (
        <section className="section" aria-labelledby="recent-title">
          {visibleNotes.length === 0 ? (
            <div className="empty">
              <strong>{notes.length === 0 ? "No notes yet" : "No items found"}</strong>
              <span>{notes.length === 0 ? "Tap + to create your first note or checklist." : "Try a different search, filter, or sort."}</span>
              {notes.length === 0 ? (
                <button className="primary-btn" onClick={() => openNew("note")} style={{ marginTop: 8 }}>Create a note</button>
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
                      <h2 id={section.key === "today" ? "recent-title" : undefined}>{section.title}</h2>
                      <p>{section.subtitle || `${section.items.length} item${section.items.length !== 1 ? "s" : ""}`}</p>
                    </div>
                  </div>
                  <div className={`notes-grid ${viewMode === "list" ? "list" : ""}`}>
                    {section.items.map((note) => {
                      const prog = checklistProgress(note);
                      const status = scheduleStatus(note.schedule, today);
                      const statusLabel = status === "today" ? "Today" : status === "overdue" ? "Overdue" : status === "upcoming" ? (note.schedule?.date ? relativeDayLabel(note.schedule.date, today) : "Upcoming") : null;
                      return (
                        <article
                          key={note.id}
                          className={`note-card ${viewMode === "list" ? "list-card" : ""} color-${note.color || "blue"}`}
                          onClick={() => openEdit(note)}
                          onKeyDown={(e) => { if (e.target !== e.currentTarget) return; if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openEdit(note); } }}
                          role="button"
                          tabIndex={0}
                        >
                          <div className={`card-accent color-${note.color || "blue"}`} aria-hidden="true" />
                          {viewMode === "list" && (
                            <div className={`list-mark ${note.type === "checklist" ? "checklist" : ""}`} aria-hidden="true">
                              <Icon name={note.type === "checklist" ? "checklist" : "note"} size={18} />
                            </div>
                          )}
                          <div className="note-card-main">
                            <div className="note-card-header">
                              <div className="note-card-title">
                                <h3>
                                  <span className="note-title-btn">
                                    {note.title || (note.type === "checklist" ? "Untitled checklist" : "Untitled note")}
                                  </span>
                                </h3>
                                <div className="note-meta">
                                  <span className={`badge ${note.type === "checklist" ? "accent" : ""}`}>{note.type}</span>
                                  {statusLabel && <span className={`badge ${status === "overdue" ? "warn" : status === "today" ? "accent" : ""}`}>{statusLabel}</span>}
                                  {note.schedule?.date && <span className="meta-muted">{formatSchedule(note.schedule)}</span>}
                                </div>
                              </div>
                              <div className="card-actions">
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

                            <p className="note-preview">{preview(note)}</p>

                            {note.type === "checklist" && note.items.length > 0 && (
                              <div className="checklist-editor card-checklist" onClick={(e) => e.stopPropagation()}>
                                {note.items.slice(0, 2).map((item) => (
                                  <label key={item.id} className={`check-item card-check ${item.done ? "done" : ""}`}>
                                    <input
                                      type="checkbox"
                                      checked={item.done}
                                      onChange={() => toggleChecklistItem(note.id, item.id)}
                                      aria-label={`Toggle ${item.text || "item"}`}
                                    />
                                    <span className="card-check-text">{item.text}</span>
                                  </label>
                                ))}
                              </div>
                            )}

                            <div className="note-card-footer">
                              <div className="tags">{note.tags.slice(0, 3).map((t) => <span key={t} className="tag">#{t}</span>)}</div>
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

      {tab !== "settings" && (
        <button className="fab" aria-label="Create new note" onClick={() => openNew("note")}>
          <Icon name="plus" size={26} />
        </button>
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
        />
      )}
    </div>
  );
}
















