import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { ChecklistItem, Note, NoteColor, NoteType, RepeatRule } from "../types";
import { uid } from "../utils/id";
import { vibrate } from "../utils/haptics";
import { applyMarkdownAction, type MarkdownAction } from "../utils/markdown";
import { sortDoneLast, splitItemLines } from "../utils/checklist";
import { textStats } from "../utils/textStats";
import { normalizeDays, toDateKey } from "../utils/schedule";
import { useDialogFocus } from "../hooks/useDialogFocus";
import { useBackToClose } from "../hooks/useBackToClose";
import { useSheetDrag } from "../hooks/useSheetDrag";
import Icon from "./Icon";

interface Props {
  note: Note;
  isNew: boolean;
  onChange: (note: Note) => void;
  onSave: (noteOverride?: Note) => void;
  onCancel: () => void;
  onDelete: () => void;
  tagSuggestions?: string[];
}

const DAY_OPTIONS: { value: number; label: string; long: string }[] = [
  { value: 0, label: "S", long: "Sunday" },
  { value: 1, label: "M", long: "Monday" },
  { value: 2, label: "T", long: "Tuesday" },
  { value: 3, label: "W", long: "Wednesday" },
  { value: 4, label: "T", long: "Thursday" },
  { value: 5, label: "F", long: "Friday" },
  { value: 6, label: "S", long: "Saturday" },
];
const COLORS: { value: NoteColor; label: string }[] = [
  { value: "blue", label: "Blue" },
  { value: "green", label: "Green" },
  { value: "amber", label: "Amber" },
  { value: "rose", label: "Rose" },
  { value: "violet", label: "Violet" },
  { value: "slate", label: "Slate" },
];

export default function Editor({ note, isNew, onChange, onSave, onCancel, onDelete, tagSuggestions }: Props) {
  const [newItem, setNewItem] = useState("");
  const [tagsDraft, setTagsDraft] = useState(note.tags.join(", "));
  const [discardPrompt, setDiscardPrompt] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [movingId, setMovingId] = useState<string | null>(null);
  const movingRef = useRef<string | null>(null);
  movingRef.current = movingId;
  const justDragged = useRef(false);
  const longPressTimer = useRef<number | null>(null);
  const pointerStartY = useRef(0);
  const pointerStartX = useRef(0);
  const activePointerId = useRef<number | null>(null);
  const activeHandleEl = useRef<HTMLElement | null>(null);
  const dragIdRef = useRef<string | null>(null);
  const dragOverRef = useRef<string | null>(null);
  const touchBlockerRef = useRef<((e: TouchEvent) => void) | null>(null);
  const noteRef = useRef(note);
  noteRef.current = note;
  const modalRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLTextAreaElement | null>(null);
  const pendingSelection = useRef<{ start: number; end: number } | null>(null);
  const saveRef = useRef<() => void>(() => {});

  useDialogFocus(modalRef);

  const initialSnapshot = useRef(JSON.stringify({ note, tags: note.tags.join(", "), pending: "" }));

  const isDirty = () => JSON.stringify({ note: noteRef.current, tags: tagsDraft, pending: newItem }) !== initialSnapshot.current;

  const requestClose = () => {
    if (discardPrompt) { setDiscardPrompt(false); return; }
    if (isDirty()) setDiscardPrompt(true);
    else onCancel();
  };

  const requestCloseRef = useRef(requestClose);
  requestCloseRef.current = requestClose;

  useBackToClose(true, () => requestCloseRef.current());

  const grabRef = useRef<HTMLDivElement | null>(null);

  useSheetDrag(modalRef, grabRef, () => requestCloseRef.current());

  useEffect(() => { setTagsDraft(note.tags.join(", ")); }, [note.id, isNew]);

  // Restore the caret after React commits the formatted text. Doing this in a
  // layout effect avoids the caret jumping to the end when a commit lands
  // after a requestAnimationFrame callback.
  useLayoutEffect(() => {
    const pending = pendingSelection.current;
    if (!pending) return;
    pendingSelection.current = null;
    const el = contentRef.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(pending.start, pending.end);
  }, [note.content]);

  const set = (patch: Partial<Note>) => onChange({ ...noteRef.current, ...patch });
  const formatContent = (action: MarkdownAction) => {
    const el = contentRef.current;
    const current = noteRef.current.content;
    const edit = applyMarkdownAction(current, el?.selectionStart ?? current.length, el?.selectionEnd ?? current.length, action);
    pendingSelection.current = { start: edit.selectionStart, end: edit.selectionEnd };
    set({ content: edit.value });
  };
  const setType = (type: NoteType) => {
    if (type === note.type) return;
    set({
      type,
      items: type === "checklist" && note.items.length === 0 ? [{ id: uid("item"), text: "", done: false }] : note.items,
      schedule: note.schedule ?? null,
    });
  };

  const updateItem = (id: string, patch: Partial<ChecklistItem>) => {
    if ("done" in patch) vibrate(8);
    set({ items: noteRef.current.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) });
  };
  const removeItem = (id: string) => set({ items: noteRef.current.items.filter((i) => i.id !== id) });
  const addItem = () => {
    const text = newItem.trim();
    if (!text) return;
    set({ items: [...noteRef.current.items, { id: uid("item"), text, done: false }] });
    setNewItem("");
  };
  const addItems = (texts: string[]) => {
    if (texts.length === 0) return;
    set({ items: [...noteRef.current.items, ...texts.map((text) => ({ id: uid("item"), text, done: false }))] });
    setNewItem("");
  };

  const commitTags = (raw: string) => {
    const tags = Array.from(new Set(raw.split(",").map((t) => t.trim()).filter(Boolean)));
    set({ tags });
    setTagsDraft(tags.join(", "));
  };

  const schedule = note.schedule ?? null;
  const setSchedule = (patch: Partial<NonNullable<Note["schedule"]>> | null) => {
    if (patch === null) return set({ schedule: null });
    const base = schedule ?? { date: toDateKey(new Date()), repeat: "none" as RepeatRule, daysOfWeek: [] as number[] };
    const next = { ...base, ...patch } as NonNullable<Note["schedule"]>;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(next.date || "")) next.date = toDateKey(new Date());
    next.daysOfWeek = normalizeDays(next.daysOfWeek);
    if (next.repeat === "custom" && next.daysOfWeek.length === 0) {
      const d = /^\d{4}-\d{2}-\d{2}$/.test(next.date) ? new Date(next.date + "T00:00:00").getDay() : new Date().getDay();
      next.daysOfWeek = [d];
    }
    if (next.repeat !== "custom") next.daysOfWeek = undefined;
    if (next.endDate && !/^\d{4}-\d{2}-\d{2}$/.test(next.endDate)) next.endDate = undefined;
    if (next.endDate && next.date && next.endDate < next.date) next.endDate = next.date;
    set({ schedule: next });
  };

  const toggleDay = (day: number) => {
    if (!schedule) return;
    const current = normalizeDays(schedule.daysOfWeek);
    const has = current.includes(day);
    const next = has ? current.filter((d) => d !== day) : [...current, day];
    setSchedule({ repeat: "custom", daysOfWeek: next.length > 0 ? next : current });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); saveRef.current(); return; }
      if (e.key !== "Escape") return;
      e.stopPropagation();
      if (movingRef.current) { setMovingId(null); return; }
      requestCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Lock background scroll while modal is open (mobile).
  // Uses a ref-count so closing one modal doesn't unlock another still-open modal.
  useEffect(() => {
    const body = document.body;
    const html = document.documentElement;
    const n = Number(body.dataset.modalLocks || "0");
    if (n === 0) {
      body.dataset.modalPrevOverflow = body.style.overflow;
      body.dataset.modalPrevTouchAction = body.style.touchAction;
      body.dataset.modalPrevHtmlOverflow = html.style.overflow;
      body.style.overflow = "hidden";
      body.style.touchAction = "manipulation";
      html.style.overflow = "hidden";
    }
    body.dataset.modalLocks = String(n + 1);
    return () => {
      const next = Math.max(0, Number(body.dataset.modalLocks || "1") - 1);
      body.dataset.modalLocks = String(next);
      if (next === 0) {
        body.style.overflow = body.dataset.modalPrevOverflow || "";
        body.style.touchAction = body.dataset.modalPrevTouchAction || "";
        html.style.overflow = body.dataset.modalPrevHtmlOverflow || "";
        delete body.dataset.modalPrevOverflow;
        delete body.dataset.modalPrevTouchAction;
        delete body.dataset.modalPrevHtmlOverflow;
      }
    };
  }, []);

  useEffect(() => () => { if (longPressTimer.current) window.clearTimeout(longPressTimer.current); }, []);

  const confirmDelete = () => onDelete();

  const doneCount = note.items.filter((i) => i.done).length;
  const allDone = note.items.length > 0 && doneCount === note.items.length;
  const dirty = isDirty();
  const toggleAll = () => set({ items: noteRef.current.items.map((i) => ({ ...i, done: !allDone })) });
  const clearCompleted = () => set({ items: noteRef.current.items.filter((i) => !i.done) });
  const moveDoneToEnd = () => set({ items: sortDoneLast(noteRef.current.items) });
  const stats = textStats(note.content);

  const handleSave = () => {
    const pendingTags = Array.from(new Set(tagsDraft.split(",").map((t) => t.trim()).filter(Boolean)));
    const pendingItem = newItem.trim();
    const nextItems = pendingItem ? [...note.items, { id: uid("item"), text: pendingItem, done: false }] : note.items;
    const finalNote = { ...note, tags: pendingTags, items: nextItems };
    onChange(finalNote);
    setNewItem("");
    onSave(finalNote);
  };
  saveRef.current = handleSave;

  const cancelLongPress = () => {
    if (longPressTimer.current) { window.clearTimeout(longPressTimer.current); longPressTimer.current = null; }
  };

  const finishDrag = () => {
    cancelLongPress();
    const fromId = dragIdRef.current;
    const toId = dragOverRef.current;
    if (fromId && toId && fromId !== toId) {
      const items = noteRef.current.items;
      const from = items.findIndex((i) => i.id === fromId);
      const to = items.findIndex((i) => i.id === toId);
      if (from >= 0 && to >= 0) {
        const next = [...items];
        const [moved] = next.splice(from, 1);
        next.splice(to, 0, moved);
        onChange({ ...noteRef.current, items: next });
      }
    }
    if (dragIdRef.current) justDragged.current = true;
    if (touchBlockerRef.current) {
      window.removeEventListener("touchmove", touchBlockerRef.current);
      touchBlockerRef.current = null;
    }
    if (activeHandleEl.current && activePointerId.current != null) {
      try {
        activeHandleEl.current.releasePointerCapture(activePointerId.current);
        activeHandleEl.current.style.touchAction = "";
      } catch {}
    }
    activePointerId.current = null;
    activeHandleEl.current = null;
    dragIdRef.current = null;
    dragOverRef.current = null;
    setDragId(null);
    setDragOverId(null);
  };

  const moveItem = (id: string, toIndex: number) => {
    const items = noteRef.current.items;
    const from = items.findIndex((i) => i.id === id);
    if (from < 0 || toIndex < 0 || toIndex >= items.length || from === toIndex) return;
    const next = [...items];
    const [moved] = next.splice(from, 1);
    next.splice(toIndex, 0, moved);
    onChange({ ...noteRef.current, items: next });
  };

  const onHandleClick = (id: string) => {
    if (justDragged.current) { justDragged.current = false; return; }
    if (!movingId) { setMovingId(id); return; }
    if (movingId === id) { setMovingId(null); return; }
    moveItem(movingId, noteRef.current.items.findIndex((i) => i.id === id));
    setMovingId(null);
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!dragIdRef.current) return;
      // Prevent page/modal scroll while actively reordering an item.
      if (e.cancelable) e.preventDefault();
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-item-id]");
      const overId = el?.dataset.itemId || null;
      if (overId && overId !== dragOverRef.current) {
        dragOverRef.current = overId;
        setDragOverId(overId);
      }
    };
    const onUp = () => {
      if (dragIdRef.current || longPressTimer.current) finishDrag();
      else {
        if (activeHandleEl.current && activePointerId.current != null) {
          try { activeHandleEl.current.releasePointerCapture(activePointerId.current); } catch {}
        }
        activePointerId.current = null;
        activeHandleEl.current = null;
      }
    };
    // Keep pointer listeners always attached so a released press before activation
    // can't leave a stale long-press timer behind. Touch scroll is blocked only
    // during active drag via an imperatively-added non-passive touchmove listener.
    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      if (touchBlockerRef.current) {
        window.removeEventListener("touchmove", touchBlockerRef.current);
        touchBlockerRef.current = null;
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startLongPress = (id: string, e: ReactPointerEvent<HTMLButtonElement>) => {
    pointerStartY.current = e.clientY;
    pointerStartX.current = e.clientX;
    activePointerId.current = e.pointerId;
    activeHandleEl.current = e.currentTarget as HTMLElement;
    if (longPressTimer.current) window.clearTimeout(longPressTimer.current);
    longPressTimer.current = window.setTimeout(() => {
      // Ignore stale timers (pointer already released/moved/canceled).
      if (activePointerId.current !== e.pointerId) return;
      dragIdRef.current = id;
      dragOverRef.current = id;
      setDragId(id);
      setDragOverId(id);
      // Block scrolling only while an actual reorder drag is active.
      if (!touchBlockerRef.current) {
        const preventTouchScroll = (ev: TouchEvent) => {
          if (dragIdRef.current && ev.cancelable) ev.preventDefault();
        };
        touchBlockerRef.current = preventTouchScroll;
        window.addEventListener("touchmove", preventTouchScroll, { passive: false });
      }
      // Capture only after long-press activates so normal scrolling still works.
      if (activeHandleEl.current && activePointerId.current != null) {
        try {
          activeHandleEl.current.style.touchAction = "none";
          activeHandleEl.current.setPointerCapture(activePointerId.current);
        } catch {}
      }
      if (navigator.vibrate) navigator.vibrate(10);
    }, 320);
  };

  const onHandlePointerDown = (id: string, e: ReactPointerEvent<HTMLButtonElement>) => {
    // Only primary pointer; allow native scroll until long-press activates.
    if (e.button !== 0) return;
    e.stopPropagation();
    startLongPress(id, e);
  };
  const onHandlePointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    if (dragIdRef.current) {
      e.preventDefault();
      return;
    }
    const dy = Math.abs(e.clientY - pointerStartY.current);
    const dx = Math.abs(e.clientX - pointerStartX.current);
    if (dy > 8 || dx > 8) cancelLongPress();
  };
  const onHandlePointerEnd = () => {
    if (activeHandleEl.current && activePointerId.current != null) {
      try {
        activeHandleEl.current.releasePointerCapture(activePointerId.current);
        activeHandleEl.current.style.touchAction = "";
      } catch {}
    }
    activePointerId.current = null;
    activeHandleEl.current = null;
    if (dragIdRef.current) finishDrag();
    else cancelLongPress();
  };

  return (
    <div className="modal-backdrop" data-modal-open onClick={(e) => e.target === e.currentTarget && requestClose()}>
      <div ref={modalRef} className="modal editor-modal" role="dialog" aria-modal="true" aria-label={isNew ? "Create item" : "Edit item"}>
        <div className="sheet-grab" ref={grabRef} aria-hidden="true"><span /></div>
        <div className="modal-header">
          <h2>{isNew ? "Create" : "Edit"} {note.type === "checklist" ? "checklist" : "note"}</h2>
          {dirty && <span className="save-state">Unsaved</span>}
          <button className="icon-btn" type="button" onClick={requestClose} aria-label="Close">
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="editor-toolbar">
            <div className="toolbar-group" role="group" aria-label="Options">
              <div className="segmented" role="group" aria-label="Item type">
                <button type="button" className={note.type === "note" ? "active" : ""} aria-pressed={note.type === "note"} onClick={() => setType("note")}>Note</button>
                <button type="button" className={note.type === "checklist" ? "active" : ""} aria-pressed={note.type === "checklist"} onClick={() => setType("checklist")}>Checklist</button>
              </div>
              <button type="button" className={`pin-toggle ${note.pinned ? "active" : ""}`} aria-pressed={note.pinned} onClick={() => set({ pinned: !note.pinned })}>
                <Icon name={note.pinned ? "star-filled" : "star"} size={16} />
                <span>{note.pinned ? "Pinned" : "Pin"}</span>
              </button>
            </div>
          </div>

          <div className="field">
            <label htmlFor="title">Title</label>
            <input id="title" type="text" value={note.title} onChange={(e) => set({ title: e.target.value })} placeholder={note.type === "checklist" ? "Checklist name" : "Note title"} autoFocus />
          </div>

          <div className="field">
            <span className="field-label">Color label</span>
            <div className="color-picker" role="group" aria-label="Note color">
              {COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  className={`color-dot color-${c.value} ${note.color === c.value ? "active" : ""}`}
                  aria-label={c.label}
                  aria-pressed={note.color === c.value}
                  title={c.label}
                  onClick={() => set({ color: c.value })}
                />
              ))}
            </div>
          </div>

          {note.type === "note" ? (
            <div className="field">
              <label htmlFor="content">Note</label>
              <div className="md-toolbar" role="group" aria-label="Markdown formatting">
                <button type="button" className="md-tool" aria-label="Bold" title="Bold" onPointerDown={(e) => e.preventDefault()} onClick={() => formatContent("bold")}>
                  <Icon name="bold" size={15} />
                </button>
                <button type="button" className="md-tool" aria-label="Italic" title="Italic" onPointerDown={(e) => e.preventDefault()} onClick={() => formatContent("italic")}>
                  <Icon name="italic" size={15} />
                </button>
                <button type="button" className="md-tool" aria-label="Heading" title="Heading" onPointerDown={(e) => e.preventDefault()} onClick={() => formatContent("heading")}>
                  <Icon name="heading" size={15} />
                </button>
                <span className="md-tool-sep" aria-hidden="true" />
                <button type="button" className="md-tool" aria-label="Bullet list" title="Bullet list" onPointerDown={(e) => e.preventDefault()} onClick={() => formatContent("bullet")}>
                  <Icon name="list" size={16} />
                </button>
                <button type="button" className="md-tool" aria-label="Checklist" title="Checklist" onPointerDown={(e) => e.preventDefault()} onClick={() => formatContent("task")}>
                  <Icon name="checklist" size={16} />
                </button>
                <button type="button" className="md-tool" aria-label="Quote" title="Quote" onPointerDown={(e) => e.preventDefault()} onClick={() => formatContent("quote")}>
                  <Icon name="quote" size={15} />
                </button>
                <button type="button" className="md-tool" aria-label="Inline code" title="Inline code" onPointerDown={(e) => e.preventDefault()} onClick={() => formatContent("code")}>
                  <Icon name="code" size={15} />
                </button>
                <span className="md-tool-sep" aria-hidden="true" />
                <button type="button" className="md-tool" aria-label="Link" title="Link" onPointerDown={(e) => e.preventDefault()} onClick={() => formatContent("link")}>
                  <Icon name="link" size={15} />
                </button>
                <button type="button" className="md-tool" aria-label="Divider" title="Divider" onPointerDown={(e) => e.preventDefault()} onClick={() => formatContent("divider")}>
                  <Icon name="divider" size={15} />
                </button>
                <button type="button" className="md-tool" aria-label="Code block" title="Code block" onPointerDown={(e) => e.preventDefault()} onClick={() => formatContent("codeblock")}>
                  <Icon name="code-block" size={15} />
                </button>
              </div>
              <textarea ref={contentRef} id="content" value={note.content} onChange={(e) => set({ content: e.target.value })} placeholder="Write something... Markdown is supported." />
              <p className="field-hint">
                Markdown: **bold**, *italic*, `code`, - lists, &gt; quotes, links.
                <span className="editor-count"> · {stats.words} word{stats.words === 1 ? "" : "s"} · {stats.characters} character{stats.characters === 1 ? "" : "s"}</span>
              </p>
            </div>
          ) : (
            <div className="field">
              <div className="checklist-head">
                <span className="field-label">Checklist items</span>
                {note.items.length > 0 && (
                  <div className="checklist-head-actions">
                    <span className="checklist-progress">{doneCount}/{note.items.length} done</span>
                    <button className="ghost-btn compact-btn" type="button" onClick={toggleAll}>{allDone ? "Uncheck all" : "Check all"}</button>
                    {doneCount > 0 && doneCount < note.items.length && <button className="ghost-btn compact-btn" type="button" onClick={moveDoneToEnd}>Done last</button>}
                    {doneCount > 0 && <button className="ghost-btn compact-btn" type="button" onClick={clearCompleted}>Clear done</button>}
                  </div>
                )}
              </div>
              <div className={`checklist-editor ${dragId ? "is-sorting" : ""}`}>
                {note.items.map((item, index) => (
                  <div
                    key={item.id}
                    data-item-id={item.id}
                    className={`check-item ${item.done ? "done" : ""} ${dragId === item.id ? "dragging" : ""} ${dragOverId === item.id && dragId ? "drag-over" : ""} ${movingId === item.id ? "moving" : ""}`}
                  >
                    <button
                      type="button"
                      className="drag-handle"
                      aria-label={
                        movingId === item.id
                          ? "Cancel move"
                          : movingId
                            ? `Move here: ${item.text || `item ${index + 1}`}`
                            : `Reorder ${item.text || `item ${index + 1}`}. Press and hold to drag, use arrow keys, or tap then tap a target.`
                      }
                      aria-pressed={movingId === item.id}
                      onPointerDown={(e) => onHandlePointerDown(item.id, e)}
                      onPointerMove={onHandlePointerMove}
                      onPointerUp={onHandlePointerEnd}
                      onPointerCancel={onHandlePointerEnd}
                      onClick={() => onHandleClick(item.id)}
                      onKeyDown={(e) => {
                        if (e.key === "ArrowUp") { e.preventDefault(); moveItem(item.id, index - 1); }
                        else if (e.key === "ArrowDown") { e.preventDefault(); moveItem(item.id, index + 1); }
                      }}
                      onContextMenu={(e) => e.preventDefault()}
                    >
                      <span className="drag-dots" aria-hidden="true" />
                    </button>
                    <input type="checkbox" checked={item.done} onChange={(e) => updateItem(item.id, { done: e.target.checked })} aria-label={`Mark ${item.text || `item ${index + 1}`} done`} />
                    <input type="text" value={item.text} onChange={(e) => updateItem(item.id, { text: e.target.value })} placeholder="Item" aria-label={`Checklist item ${index + 1}`} />
                    <button className="icon-btn" type="button" onClick={() => removeItem(item.id)} aria-label={`Remove ${item.text || `item ${index + 1}`}`}><Icon name="close" size={16} /></button>
                  </div>
                ))}
                <div className="add-item-row">
                  <input
                    type="text"
                    value={newItem}
                    onChange={(e) => setNewItem(e.target.value)}
                    placeholder="Add an item..."
                    aria-label="New checklist item"
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addItem(); } }}
                    onPaste={(e) => {
                      const text = e.clipboardData.getData("text/plain");
                      if (!/\r?\n/.test(text)) return;
                      e.preventDefault();
                      addItems(splitItemLines(`${newItem}\n${text}`));
                    }}
                  />
                  <button className="ghost-btn" type="button" onClick={addItem} disabled={!newItem.trim()}><Icon name="plus" size={16} /><span>Add</span></button>
                </div>
              </div>
              <p className="field-hint">Tip: paste several lines to add them at once. Drag the handle to reorder, or tap it then tap a target.</p>
            </div>
          )}

          <div className="field">
            <label htmlFor="tags">Tags</label>
            <input id="tags" type="text" value={tagsDraft} onChange={(e) => setTagsDraft(e.target.value)} onBlur={(e) => commitTags(e.target.value)} placeholder="work, personal, ideas" list="tag-suggestions" />
            <datalist id="tag-suggestions">
              {(tagSuggestions || []).map((t) => <option key={t} value={t} />)}
            </datalist>
          </div>

          <div className="field schedule-field">
            <div className="schedule-head">
              <span className="field-label">Schedule {note.type === "checklist" ? "(checklist)" : "(optional)"}</span>
              {schedule ? (
                <button className="ghost-btn compact-btn" type="button" onClick={() => setSchedule(null)}>Clear</button>
              ) : (
                <button className="ghost-btn compact-btn" type="button" onClick={() => setSchedule({ date: toDateKey(new Date()), repeat: "none" })}>
                  <Icon name="calendar" size={16} /><span>Add schedule</span>
                </button>
              )}
            </div>
            {schedule && (
              <div className="schedule-grid">
                <p className="field-hint field-span-2" style={{ marginTop: 0 }}>Day-based schedule (starts at 12:00 AM).</p>
                <div className="field">
                  <label htmlFor="sched-date">Start date</label>
                  <input id="sched-date" type="date" value={schedule.date} onChange={(e) => setSchedule({ date: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="sched-repeat">Repeat</label>
                  <select id="sched-repeat" value={schedule.repeat || "none"} onChange={(e) => setSchedule({ repeat: e.target.value as RepeatRule })}>
                    <option value="none">No repeat</option>
                    <option value="daily">Daily</option>
                    <option value="weekdays">Weekdays (Mon–Fri)</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                    <option value="custom">Custom days</option>
                  </select>
                </div>
                {schedule.repeat === "custom" && (
                  <div className="field field-span-2">
                    <span className="field-label">Repeat on</span>
                    <div className="day-picker" role="group" aria-label="Repeat on days">
                      {DAY_OPTIONS.map((d) => {
                        const active = normalizeDays(schedule.daysOfWeek).includes(d.value);
                        return (
                          <button key={d.value} type="button" className={`day-pill ${active ? "active" : ""}`} aria-pressed={active} aria-label={d.long} onClick={() => toggleDay(d.value)}>
                            {d.label}
                          </button>
                        );
                      })}
                    </div>
                    <p className="field-hint">Choose the exact days to repeat.</p>
                  </div>
                )}
                <div className="field field-span-2">
                  <label htmlFor="sched-end">End date (optional)</label>
                  <input id="sched-end" type="date" min={schedule.date || undefined} value={schedule.endDate || ""} onChange={(e) => setSchedule({ endDate: e.target.value || undefined })} />
                </div>
              </div>
            )}
          </div>
        </div>

        {discardPrompt ? (
          <div className="modal-footer discard-footer">
            <p className="discard-text" role="alert">Discard unsaved changes?</p>
            <div className="footer-actions">
              <button className="ghost-btn" type="button" onClick={() => setDiscardPrompt(false)}>Keep editing</button>
              <button className="danger-btn" type="button" onClick={onCancel}>Discard</button>
            </div>
          </div>
        ) : (
          <div className="modal-footer">
            <div className="footer-delete">
              {!isNew && <button className="danger-btn editor-delete-btn" type="button" onClick={confirmDelete} aria-label="Delete item"><Icon name="trash" size={16} /><span className="btn-label">Delete</span></button>}
            </div>
            <div className="footer-actions">
              <button className="ghost-btn" type="button" onClick={requestClose}>Cancel</button>
              <button className="primary-btn" type="button" onClick={handleSave}>Save</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

