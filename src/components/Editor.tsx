import { useEffect, useState } from "react";
import { ChecklistItem, Note, NoteType, RepeatRule } from "../types";
import { uid } from "../utils/id";
import Icon from "./Icon";

interface Props {
  note: Note;
  isNew: boolean;
  onChange: (note: Note) => void;
  onSave: () => void;
  onCancel: () => void;
  onDelete: () => void;
}

export default function Editor({ note, isNew, onChange, onSave, onCancel, onDelete }: Props) {
  const [newItem, setNewItem] = useState("");

  const set = (patch: Partial<Note>) => onChange({ ...note, ...patch });
  const setType = (type: NoteType) => {
    if (type === note.type) return;
    set({
      type,
      items: type === "checklist" && note.items.length === 0 ? [{ id: uid("item"), text: "", done: false }] : note.items,
      schedule: type === "checklist" ? note.schedule ?? null : note.schedule ?? null,
    });
  };

  const updateItem = (id: string, patch: Partial<ChecklistItem>) => {
    set({ items: note.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) });
  };
  const removeItem = (id: string) => set({ items: note.items.filter((i) => i.id !== id) });
  const addItem = () => {
    const text = newItem.trim();
    if (!text) return;
    set({ items: [...note.items, { id: uid("item"), text, done: false }] });
    setNewItem("");
  };

  const tagsValue = note.tags.join(", ");
  const schedule = note.schedule ?? null;
  const setSchedule = (patch: Partial<NonNullable<Note["schedule"]>> | null) => {
    if (patch === null) return set({ schedule: null });
    const base = schedule ?? { date: new Date().toISOString().slice(0, 10), repeat: "none" as RepeatRule };
    const next = { ...base, ...patch };
    if (next.endDate && next.date && next.endDate < next.date) next.endDate = next.date;
    set({ schedule: next });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onCancel(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={isNew ? "Create item" : "Edit item"}>
        <div className="modal-header">
          <h2>{isNew ? "Create" : "Edit"} {note.type === "checklist" ? "checklist" : "note"}</h2>
          <button className="icon-btn" onClick={onCancel} aria-label="Close">
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="editor-toolbar">
            <div className="segmented" role="group" aria-label="Item type">
              <button
                className={note.type === "note" ? "active" : ""}
                aria-pressed={note.type === "note"}
                onClick={() => setType("note")}
              >
                Note
              </button>
              <button
                className={note.type === "checklist" ? "active" : ""}
                aria-pressed={note.type === "checklist"}
                onClick={() => setType("checklist")}
              >
                Checklist
              </button>
            </div>
            <button
              className={`pin-toggle ${note.pinned ? "active" : ""}`}
              aria-pressed={note.pinned}
              onClick={() => set({ pinned: !note.pinned })}
            >
              <Icon name={note.pinned ? "star-filled" : "star"} size={16} />
              <span>{note.pinned ? "Pinned" : "Pin"}</span>
            </button>
          </div>

          <div className="field">
            <label htmlFor="title">Title</label>
            <input
              id="title"
              type="text"
              value={note.title}
              onChange={(e) => set({ title: e.target.value })}
              placeholder={note.type === "checklist" ? "Checklist name" : "Note title"}
            />
          </div>

          {note.type === "note" ? (
            <div className="field">
              <label htmlFor="content">Note</label>
              <textarea id="content" value={note.content} onChange={(e) => set({ content: e.target.value })} placeholder="Write something..." />
            </div>
          ) : (
            <div className="field">
              <span className="field-label">Checklist items</span>
              <div className="checklist-editor">
                {note.items.map((item, index) => (
                  <div key={item.id} className={`check-item ${item.done ? "done" : ""}`}>
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={(e) => updateItem(item.id, { done: e.target.checked })}
                      aria-label={`Mark ${item.text || `item ${index + 1}`} done`}
                    />
                    <input
                      type="text"
                      value={item.text}
                      onChange={(e) => updateItem(item.id, { text: e.target.value })}
                      placeholder="Item"
                      aria-label={`Checklist item ${index + 1}`}
                    />
                    <button className="icon-btn" onClick={() => removeItem(item.id)} aria-label="Remove item">
                      <Icon name="close" size={16} />
                    </button>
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
                  />
                  <button className="ghost-btn" onClick={addItem}>
                    <Icon name="plus" size={16} />
                    <span>Add</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="field">
            <label htmlFor="tags">Tags</label>
            <input
              id="tags"
              type="text"
              value={tagsValue}
              onChange={(e) => set({ tags: e.target.value.split(",").map((t) => t.trim()).filter(Boolean) })}
              placeholder="work, personal, ideas"
            />
          </div>

          <div className="field schedule-field">
            <div className="schedule-head">
              <span className="field-label">Schedule {note.type === "checklist" ? "(checklist)" : "(optional)"}</span>
              {schedule ? (
                <button className="ghost-btn compact-btn" onClick={() => setSchedule(null)}>Clear</button>
              ) : (
                <button className="ghost-btn compact-btn" onClick={() => setSchedule({ date: new Date().toISOString().slice(0, 10), repeat: "none" })}>
                  <Icon name="calendar" size={16} />
                  <span>Add schedule</span>
                </button>
              )}
            </div>
            {schedule && (
              <div className="schedule-grid">
                <div className="field">
                  <label htmlFor="sched-date">Date</label>
                  <input id="sched-date" type="date" value={schedule.date} onChange={(e) => setSchedule({ date: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="sched-time">Time</label>
                  <input id="sched-time" type="time" value={schedule.time || ""} onChange={(e) => setSchedule({ time: e.target.value || undefined })} />
                </div>
                <div className="field">
                  <label htmlFor="sched-repeat">Repeat</label>
                  <select id="sched-repeat" value={schedule.repeat || "none"} onChange={(e) => setSchedule({ repeat: e.target.value as RepeatRule })}>
                    <option value="none">No repeat</option>
                    <option value="daily">Daily</option>
                    <option value="weekdays">Weekdays</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="sched-end">End date (optional)</label>
                  <input id="sched-end" type="date" min={schedule.date || undefined} value={schedule.endDate || ""} onChange={(e) => setSchedule({ endDate: e.target.value || undefined })} />
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="modal-footer">
          <div className="footer-delete">
            {!isNew && (
              <button className="danger-btn" onClick={onDelete}>
                <Icon name="trash" size={16} />
                <span>Delete</span>
              </button>
            )}
          </div>
          <div className="footer-actions">
            <button className="ghost-btn" onClick={onCancel}>Cancel</button>
            <button className="primary-btn" onClick={onSave}>Save</button>
          </div>
        </div>
      </div>
    </div>
  );
}
