import { useEffect, useMemo, useState } from "react";
import { Note } from "../types";
import { addMonths, formatSchedule, isActiveChecklist, notesForDate, scheduleStatus, startOfMonth, toDateKey } from "../utils/schedule";
import Icon from "./Icon";

interface Props {
  notes: Note[];
  onEdit: (note: Note) => void;
  onAddForDate: (dateKey: string) => void;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function CalendarView({ notes, onEdit, onAddForDate }: Props) {
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [selectedDate, setSelectedDate] = useState<string | null>(() => toDateKey(new Date()));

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
  const selectedLabel = selectedDate ? parseDisplayDate(selectedDate) : "";





  return (
    <section className="section calendar-section" aria-label="Calendar" style={{ paddingBottom: 100 }}>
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
                onClick={() => setSelectedDate(isSelected ? null : key)}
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
                  {dayItems.slice(0, 3).map((n) => {
                    const status = scheduleStatus(n.schedule);
                    const isDone = n.type === "checklist" && n.items.length > 0 && n.items.every((i) => i.done);
                    return (
                      <span
                        key={n.id}
                        className={`dot ${isDone ? "done" : status === "overdue" ? "warn" : status === "today" ? "today" : ""}`}
                      />
                    );
                  })}
                  {dayItems.length > 3 && <span className="dot-more">+</span>}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="agenda panel" aria-label="Day agenda">
        <div className="agenda-head">
          <div>
            <p className="eyebrow">Day agenda</p>
            <h3>{selectedDate ? selectedLabel : "Select a day"}</h3>
            <p className="page-subtitle">{selectedDate ? `${selectedNotes.length} scheduled item${selectedNotes.length === 1 ? "" : "s"}` : "Tap a date to see scheduled items."}</p>
          </div>
          {selectedDate && (
            <button className="primary-btn" onClick={() => onAddForDate(selectedDate)}>
              <Icon name="plus" size={16} />
              <span>Add</span>
            </button>
          )}
        </div>

        {!selectedDate ? (
          <div className="empty compact-empty"><strong>Pick a day</strong><span>Your agenda will appear here.</span></div>
        ) : selectedNotes.length === 0 ? (
          <div className="empty compact-empty">
            <strong>No items scheduled</strong>
            <span>Add a note or checklist for this day.</span>
          </div>
        ) : (
          <div className="agenda-groups">
            {activeSelected.length > 0 && <DayGroup title="Active checklists" notes={activeSelected} onEdit={(n) => { onEdit(n); }} />}
            {otherSelected.length > 0 && <DayGroup title="Other scheduled items" notes={otherSelected} onEdit={(n) => { onEdit(n); }} />}
          </div>
        )}
      </div>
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


