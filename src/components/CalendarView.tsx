import { useEffect, useMemo, useState } from "react";
import { Note } from "../types";
import { addMonths, formatSchedule, isActiveChecklist, notesForDate, startOfMonth, toDateKey } from "../utils/schedule";
import Icon from "./Icon";

interface Props {
  notes: Note[];
  onEdit: (note: Note) => void;
  onAddForDate: (dateKey: string) => void;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function CalendarView({ notes, onEdit, onAddForDate }: Props) {
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const cells = useMemo(() => {
    const first = startOfMonth(month);
    const start = new Date(first);
    start.setDate(first.getDate() - first.getDay());
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [month]);

  const selectedNotes = selectedDate ? notesForDate(notes, selectedDate, false) : [];
  const activeSelected = selectedNotes.filter(isActiveChecklist);
  const otherSelected = selectedNotes.filter((n) => !isActiveChecklist(n));
  const todayKey = toDateKey(new Date());

  useEffect(() => {
    if (!selectedDate) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (document.querySelector(".editor-modal")) return;
      setSelectedDate(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedDate]);

  // Lock background scroll while day popup is open (mobile).
  useEffect(() => {
    if (!selectedDate) return;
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
  }, [selectedDate]);

  return (
    <section className="section" aria-label="Calendar">
      <div className="calendar panel">
        <div className="calendar-header">
          <div className="calendar-title">
            <p className="eyebrow">{month.getFullYear()}</p>
            <h2>{month.toLocaleString(undefined, { month: "long" })}</h2>
          </div>
          <div className="calendar-nav">
            <button className="ghost-btn today-btn" onClick={() => setMonth(startOfMonth(new Date()))}>Today</button>
            <button className="icon-btn" onClick={() => setMonth((m) => addMonths(m, -1))} aria-label="Previous month">
              <Icon name="chevron-left" size={18} />
            </button>
            <button className="icon-btn" onClick={() => setMonth((m) => addMonths(m, 1))} aria-label="Next month">
              <Icon name="chevron-right" size={18} />
            </button>
          </div>
        </div>

        <div className="calendar-weekdays" aria-hidden="true">
          {WEEKDAYS.map((d) => <div key={d} className="calendar-weekday">{d}</div>)}
        </div>

        <div className="calendar-grid">
          {cells.map((d) => {
            const key = toDateKey(d);
            const inMonth = d.getMonth() === month.getMonth();
            const isToday = key === todayKey;
            const isSelected = key === selectedDate;
            const dayItems = notesForDate(notes, key, false);
            return (
              <button
                key={key}
                className={`calendar-cell ${inMonth ? "" : "muted"} ${isToday ? "today" : ""} ${isSelected ? "selected" : ""}`}
                onClick={() => setSelectedDate(key)}
                aria-label={cellLabel(d, inMonth, isToday, dayItems.length)}
                aria-current={isToday ? "date" : undefined}
                aria-pressed={isSelected}
              >
                <div className="calendar-cell-top">
                  <span className="calendar-day">{d.getDate()}</span>
                  {dayItems.length > 0 && <span className="calendar-count">{dayItems.length}</span>}
                </div>
                <div className="calendar-items">
                  {dayItems.slice(0, 2).map((n) => (
                    <span key={n.id} className={`calendar-item-pill ${n.type === "checklist" && n.items.length > 0 && n.items.every((i) => i.done) ? "done" : ""}`}>
                      {n.title || "Untitled checklist"}
                    </span>
                  ))}
                  {dayItems.length > 2 && <span className="calendar-more">+{dayItems.length - 2} more</span>}
                </div>
                <div className="calendar-dots" aria-hidden="true">
                  {dayItems.slice(0, 3).map((n) => (
                    <span
                      key={n.id}
                      className={`dot ${n.type === "checklist" && n.items.length > 0 && n.items.every((i) => i.done) ? "done" : ""}`}
                    />
                  ))}
                  {dayItems.length > 3 && <span className="dot-more">+</span>}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {selectedDate && (
        <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && setSelectedDate(null)}>
          <div className="modal" role="dialog" aria-modal="true" aria-label={`Schedule for ${parseDisplayDate(selectedDate)}`}>
            <div className="modal-header">
              <div>
                <p className="eyebrow">Scheduled day</p>
                <h2>{parseDisplayDate(selectedDate)}</h2>
              </div>
              <button className="icon-btn" onClick={() => setSelectedDate(null)} aria-label="Close">
                <Icon name="close" size={18} />
              </button>
            </div>
            <div className="modal-body day-popup-body">
              <div className="day-popup-head">
                <p className="page-subtitle">Scheduled items for this day.</p>
                <button className="primary-btn" onClick={() => { onAddForDate(selectedDate); setSelectedDate(null); }}>
                  <Icon name="plus" size={16} />
                  <span>Add</span>
                </button>
              </div>

              {selectedNotes.length === 0 ? (
                <div className="empty">
                  <strong>No items scheduled</strong>
                  <span>Add a note or checklist for this day.</span>
                </div>
              ) : (
                <>
                  {activeSelected.length > 0 && <DayGroup title="Active checklists" notes={activeSelected} onEdit={(n) => { onEdit(n); setSelectedDate(null); }} />}
                  {otherSelected.length > 0 && <DayGroup title="Other scheduled items" notes={otherSelected} onEdit={(n) => { onEdit(n); setSelectedDate(null); }} />}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function DayGroup({ title, notes, onEdit }: { title: string; notes: Note[]; onEdit: (n: Note) => void }) {
  return (
    <div className="day-group">
      <h3>{title}</h3>
      <div className="day-items">
        {notes.map((n) => (
          <div key={n.id} className="day-item">
            <div className="day-item-main">
              <div className="day-item-title">
                <strong>{n.title || (n.type === "checklist" ? "Untitled checklist" : "Untitled note")}</strong>
                <span className={`badge ${n.type === "checklist" ? "accent" : ""}`}>{n.type}</span>
              </div>
              <div className="note-meta">
                <span>{formatSchedule(n.schedule)}</span>
                {n.type === "checklist" && <span>{n.items.filter((i) => i.done).length}/{n.items.length} done</span>}
              </div>
            </div>
            <button className="ghost-btn" onClick={() => onEdit(n)}>Edit</button>
          </div>
        ))}
      </div>
    </div>
  );
}

function cellLabel(d: Date, inMonth: boolean, isToday: boolean, count: number) {
  const dateLabel = d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
  const parts = [dateLabel];
  if (!inMonth) parts.push("outside current month");
  if (isToday) parts.push("today");
  parts.push(count === 0 ? "no scheduled items" : `${count} scheduled item${count === 1 ? "" : "s"}`);
  return parts.join(", ");
}

function parseDisplayDate(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  if (Number.isNaN(dt.getTime())) return key;
  return dt.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}


