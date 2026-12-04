import { useEffect, useMemo, useState } from "react";
import CalendarView from "./components/CalendarView";
import Editor from "./components/Editor";
import Settings from "./components/Settings";
import { seedNotes } from "./data/seed";
import { useLocalStorageState } from "./hooks/useLocalStorageState";
import { AccentColor, Note, NoteType, Schedule, TabId, ThemeMode, ViewMode } from "./types";
import { uid } from "./utils/id";
import { formatSchedule } from "./utils/schedule";

type Filter = "all" | "notes" | "checklists" | "pinned";

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function createNote(type: NoteType, schedule?: Schedule | null): Note {
  const now = new Date().toISOString();
  return {
    id: uid("note"),
    title: "",
    type,
    content: "",
    items: type === "checklist" ? [{ id: uid("item"), text: "", done: false }] : [],
    tags: [],
    pinned: false,
    schedule: schedule ?? null,
    createdAt: now,
    updatedAt: now,
  };
}

const REPEATS = new Set(["none", "daily", "weekdays", "weekly", "monthly"]);

function migrateNote(n: any): Note {
  const rawSchedule = n.schedule;
  const date = typeof rawSchedule?.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(rawSchedule.date) ? rawSchedule.date : "";
  const repeat = REPEATS.has(rawSchedule?.repeat) ? rawSchedule.repeat : "none";
  const endDate = typeof rawSchedule?.endDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(rawSchedule.endDate) && rawSchedule.endDate >= date ? rawSchedule.endDate : undefined;
  return {
    id: n.id || uid("note"),
    title: n.title || "",
    type: n.type === "checklist" ? "checklist" : "note",
    content: n.content || "",
    items: Array.isArray(n.items) ? n.items.map((i: any) => ({ id: i.id || uid("item"), text: i.text || "", done: !!i.done })) : [],
    tags: Array.isArray(n.tags) ? n.tags.filter(Boolean) : [],
    pinned: !!n.pinned,
    schedule: date ? { date, time: rawSchedule?.time || undefined, repeat, endDate } : null,
    createdAt: n.createdAt || new Date().toISOString(),
    updatedAt: n.updatedAt || new Date().toISOString(),
  };
}

function normalize(note: Note): Note {
  const date = note.schedule?.date && /^\d{4}-\d{2}-\d{2}$/.test(note.schedule.date) ? note.schedule.date : "";
  const repeat = note.schedule?.repeat && REPEATS.has(note.schedule.repeat) ? note.schedule.repeat : "none";
  const endDate = note.schedule?.endDate && /^\d{4}-\d{2}-\d{2}$/.test(note.schedule.endDate) && note.schedule.endDate >= date ? note.schedule.endDate : undefined;
  const schedule = date
    ? { date, time: note.schedule?.time || undefined, repeat, endDate }
    : null;
  return {
    ...note,
    title: note.title.trim(),
    content: note.content.trim(),
    tags: note.tags.map((t) => t.trim()).filter(Boolean),
    items: note.items.map((i) => ({ ...i, text: i.text.trim() })).filter((i) => i.text.length > 0),
    schedule,
    updatedAt: new Date().toISOString(),
  };
}

function isMeaningful(note: Note) {
  return !!(note.title || note.content || note.tags.length > 0 || note.items.length > 0 || note.schedule?.date);
}

function preview(note: Note) {
  if (note.type === "checklist") {
    const done = note.items.filter((i) => i.done).length;
    const remaining = note.items.filter((i) => !i.done).slice(0, 3).map((i) => `• ${i.text}`);
    return [done + "/" + note.items.length + " completed", ...remaining].filter(Boolean).join("\n");
  }
  return note.content || "No content yet";
}

export default function App() {
  const [storedNotes, setStoredNotes] = useLocalStorageState<Note[]>("notes", seedNotes);
  const notes = useMemo(() => storedNotes.map(migrateNote), [storedNotes]);
  const setNotes: typeof setStoredNotes = (value) => {
    setStoredNotes((prev) => {
      const prevMigrated = prev.map(migrateNote);
      const next = typeof value === "function" ? (value as any)(prevMigrated) : value;
      return (next as Note[]).map(migrateNote);
    });
  };
  const [theme, setTheme] = useLocalStorageState<ThemeMode>("theme", () =>
    typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light",
  );
  const [accent, setAccent] = useLocalStorageState<AccentColor>("accent", "blue");
  const [viewMode, setViewMode] = useLocalStorageState<ViewMode>("view", "grid");
  const [tab, setTab] = useState<TabId>("home");
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Note | null>(null);
  const [isNew, setIsNew] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.setAttribute("data-accent", accent);
  }, [theme, accent]);

  const visibleNotes = useMemo(() => {
    const q = query.toLowerCase().trim();
    return notes
      .filter((n) => {
        if (filter === "notes" && n.type !== "note") return false;
        if (filter === "checklists" && n.type !== "checklist") return false;
        if (filter === "pinned" && !n.pinned) return false;
        if (!q) return true;
        const haystack = [n.title, n.content, n.tags.join(" "), n.items.map((i) => i.text).join(" "), n.schedule?.date || "", n.schedule?.repeat || ""].join(" ").toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || +new Date(b.updatedAt) - +new Date(a.updatedAt));
  }, [notes, filter, query]);

  const stats = useMemo(() => {
    const checklists = notes.filter((n) => n.type === "checklist");
    const items = checklists.flatMap((n) => n.items);
    return {
      notes: notes.length,
      pinned: notes.filter((n) => n.pinned).length,
      done: items.filter((i) => i.done).length,
    };
  }, [notes]);

  const openNew = (type: NoteType = "note", schedule?: Schedule | null) => {
    setEditing(createNote(type, schedule));
    setIsNew(true);
  };

  const openEdit = (note: Note) => {
    setEditing({ ...note, items: note.items.map((i) => ({ ...i })), tags: [...note.tags], schedule: note.schedule ? { ...note.schedule } : null });
    setIsNew(false);
  };

  const closeEditor = () => { setEditing(null); setIsNew(false); };

  const saveEditor = () => {
    if (!editing) return;
    const next = normalize(editing);
    if (!isMeaningful(next)) { closeEditor(); return; }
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
      updatedAt: new Date().toISOString(),
      items: n.items.map((i) => i.id === itemId ? { ...i, done: !i.done } : i),
    }));
  };

  const activeTitle = tab === "home" ? "Your notes" : tab === "calendar" ? "Calendar" : "Settings";
  const activeSubtitle =
    tab === "home"
      ? "Capture ideas and organize what matters."
      : tab === "calendar"
        ? "Plan checklists by day and keep routines on track."
        : "Make the app feel like yours.";

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">NoteCheck</p>
          <h1>{activeTitle}</h1>
          <p className="subtitle">{activeSubtitle}</p>
        </div>
        <div className="topbar-actions">
          {tab === "home" && (
            <div className="segmented" aria-label="View mode">
              <button className={viewMode === "grid" ? "active" : ""} onClick={() => setViewMode("grid")}>Grid</button>
              <button className={viewMode === "list" ? "active" : ""} onClick={() => setViewMode("list")}>List</button>
            </div>
          )}
          {tab !== "settings" && <button className="primary-btn" onClick={() => openNew("note")}>+ New</button>}
        </div>
      </header>

      {tab === "home" && (
        <>
          <div className="stat-row">
            <div className="stat"><div className="value">{stats.notes}</div><div className="label">Total items</div></div>
            <div className="stat"><div className="value">{stats.pinned}</div><div className="label">Pinned</div></div>
            <div className="stat"><div className="value">{stats.done}</div><div className="label">Tasks done</div></div>
          </div>

          <div className="toolbar">
            <div className="search-input" role="search">
              <span aria-hidden="true">⌕</span>
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search notes, tags, tasks..." aria-label="Search" />
            </div>
            <div className="chip-row" aria-label="Filters">
              {(["all", "notes", "checklists", "pinned"] as Filter[]).map((f) => (
                <button key={f} className={`chip ${filter === f ? "active" : ""}`} onClick={() => setFilter(f)}>
                  {f[0].toUpperCase() + f.slice(1)}
                </button>
              ))}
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
        />
      ) : tab === "calendar" ? (
        <CalendarView
          notes={notes}
          onEdit={openEdit}
          onAddForDate={(dateKey) => openNew("checklist", { date: dateKey, repeat: "none" })}
        />
      ) : (
        <section className="section">
          <div className="section-header">
            <div>
              <h2>Recent</h2>
              <p>{visibleNotes.length} item{visibleNotes.length !== 1 ? "s" : ""}</p>
            </div>
          </div>
          {visibleNotes.length === 0 ? (
            <div className="empty">
              <strong>No items found</strong>
              <span>Create a note or checklist, or adjust your search/filter.</span>
            </div>
          ) : (
            <div className={`notes-grid ${viewMode === "list" ? "list" : ""}`}>
              {visibleNotes.map((note) => (
                <article key={note.id} className={`note-card ${viewMode === "list" ? "list-card" : ""}`} onClick={() => openEdit(note)}>
                  <div className="note-card-header">
                    <div>
                      <h3>{note.title || (note.type === "checklist" ? "Untitled checklist" : "Untitled note")}</h3>
                      <div className="note-meta">
                        <span className={`badge ${note.type === "checklist" ? "accent" : ""}`}>{note.type}</span>
                        <span>Updated {formatDate(note.updatedAt)}</span>
                        {note.schedule?.date && <span className="badge">{formatSchedule(note.schedule)}</span>}
                      </div>
                    </div>
                    <button className="icon-btn" aria-label={note.pinned ? "Unpin" : "Pin"} onClick={(e) => { e.stopPropagation(); togglePin(note.id); }}>
                      {note.pinned ? "★" : "☆"}
                    </button>
                  </div>
                  <p className="note-preview">{preview(note)}</p>
                  {note.type === "checklist" && note.items.length > 0 && (
                    <div className="checklist-editor" onClick={(e) => e.stopPropagation()}>
                      {note.items.slice(0, 3).map((item) => (
                        <label key={item.id} className={`check-item ${item.done ? "done" : ""}`} style={{ gridTemplateColumns: "28px 1fr", padding: 0 }}>
                          <input type="checkbox" checked={item.done} onChange={() => toggleChecklistItem(note.id, item.id)} />
                          <span style={{ fontSize: 14, color: item.done ? "var(--text-muted)" : "inherit", textDecoration: item.done ? "line-through" : "none" }}>{item.text}</span>
                        </label>
                      ))}
                    </div>
                  )}
                  <div className="note-card-footer">
                    <div className="tags">{note.tags.slice(0, 3).map((t) => <span key={t} className="tag">#{t}</span>)}</div>
                    {note.pinned && <span className="pin">Pinned</span>}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      <nav className="bottom-nav" aria-label="Primary">
        {([
          ["home", "⌂", "Home"],
          ["calendar", "▦", "Calendar"],
          ["settings", "⚙", "Settings"],
        ] as [TabId, string, string][]).map(([id, icon, label]) => (
          <button key={id} className={`tab-btn ${tab === id ? "active" : ""}`} onClick={() => setTab(id)}>
            <span aria-hidden="true">{icon}</span>{label}
          </button>
        ))}
      </nav>

      {tab !== "settings" && <button className="fab" aria-label="Create" onClick={() => openNew("note")}>+</button>}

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
