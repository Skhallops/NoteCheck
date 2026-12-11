import { useEffect, useMemo, useRef, useState } from "react";
import { Note, NoteType } from "../types";
import { addMonths, formatSchedule, isActiveChecklist, notesForDate, scheduleStatus, startOfMonth, toDateKey } from "../utils/schedule";
import { useReturnFocus, useFocusTrap } from "../hooks/useDialogFocus";
import { useBackToClose } from "../hooks/useBackToClose";
import { useSheetDrag } from "../hooks/useSheetDrag";
import Icon from "./Icon";

interface Props {
  notes: Note[];
  onView: (note: Note) => void;
  onAddForDate: (dateKey: string, type?: NoteType) => void;
}

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

export default function CalendarView({ notes, onView, onAddForDate }: Props) {
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [selectedDate, setSelectedDate] = useState<string | null>(() => toDateKey(new Date()));
  const [sheetOpen, setSheetOpen] = useState(false);
  const addBtnRef = useRef<HTMLButtonElement | null>(null);
  const dayTriggerRef = useRef<HTMLElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const dayGrabRef = useRef<HTMLDivElement | null>(null);

  useReturnFocus(sheetOpen, dayTriggerRef);

  useFocusTrap(sheetRef, sheetOpen);

  useSheetDrag(sheetRef, dayGrabRef, () => setSheetOpen(false), sheetOpen);

  useBackToClose(sheetOpen, () => setSheetOpen(false));

  const todayKey = toDateKey(new Date());

  useEffect(() => {
    if (!sheetOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setSheetOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheetOpen]);

  useEffect(() => {
    if (!sheetOpen) return;
    const t = window.setTimeout(() => addBtnRef.current?.focus(), 60);
    return () => window.clearTimeout(t);
  }, [sheetOpen, selectedDate]);

  useEffect(() => {
    if (!sheetOpen) return;
    const body = document.body;
    const count = Number(body.dataset.modalCount || "0");
    body.dataset.modalCount = String(count + 1);
    body.classList.add("modal-open");
    return () => {
      const next = Number(body.dataset.modalCount || "1") - 1;
      if (next <= 0) { delete body.dataset.modalCount; body.classList.remove("modal-open"); }
      else { body.dataset.modalCount = String(next); }
    };
  }, [sheetOpen]);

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
  const selectedLabel = selectedDate ? parseDisplayDate(selectedDate) : "";
  const selectedShort = selectedDate ? parseShortDate(selectedDate) : "";

  const openDay = (key: string) => {
    dayTriggerRef.current = document.activeElement as HTMLElement | null;
    setSelectedDate(key);
    setSheetOpen(true);
  };

  return (
    <section className="section calendar-section" aria-label="Calendar" style={{ paddingBottom: 100 }}>
      <div className="calendar panel">
        <div className="calendar-header">
          <div className="calendar-title">
            <p className="eyebrow">Calendar</p>
            <h2>{month.toLocaleString(undefined, { month: "long", year: "numeric" })}</h2>
            <p className="calendar-sub">Tap a day to view scheduled items</p>
          </div>
          <div className="calendar-nav">
            <button className="ghost-btn today-btn" onClick={() => { const t = startOfMonth(new Date()); setMonth(t); setSelectedDate(todayKey); }}>Today</button>
            <button className="icon-btn" onClick={() => setMonth((m) => addMonths(m, -1))} aria-label="Previous month">
              <Icon name="chevron-left" size={18} />
            </button>
            <button className="icon-btn" onClick={() => setMonth((m) => addMonths(m, 1))} aria-label="Next month">
              <Icon name="chevron-right" size={18} />
            </button>
          </div>
        </div>

        <div className="calendar-weekdays" aria-hidden="true">
          {WEEKDAYS.map((d, i) => <div key={d + i} className="calendar-weekday">{d}</div>)}
        </div>

        <div className="calendar-grid" key={month.getTime()}>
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
                onClick={() => openDay(key)}
                aria-label={cellLabel(d, inMonth, isToday, dayItems.length)}
                aria-current={isToday ? "date" : undefined}
                aria-pressed={isSelected}
              >
                <div className="calendar-cell-top">
                  <span className="calendar-day">{d.getDate()}</span>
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
                  {dayItems.length > 3 && <span className="dot-more">+{dayItems.length - 3}</span>}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="calendar-hint panel">
        <div className="calendar-hint-icon" aria-hidden="true"><Icon name="calendar" size={18} /></div>
        <div>
          <strong>Clean month view</strong>
          <p>Dots show scheduled activity. Tap a day to open its agenda.</p>
        </div>
      </div>

      {sheetOpen && selectedDate && (
        <div className="day-sheet-backdrop" role="presentation" data-modal-open onClick={(e) => { if (e.target === e.currentTarget) setSheetOpen(false); }}>
          <div ref={sheetRef} className="day-sheet" role="dialog" aria-modal="true" aria-labelledby="day-sheet-title">
            <div className="sheet-grab" ref={dayGrabRef} aria-hidden="true"><span /></div>
            <div className="day-sheet-head">
              <div className="day-sheet-title-wrap">
                <p className="eyebrow">Selected day</p>
                <h3 id="day-sheet-title">{selectedLabel}</h3>
                <p className="page-subtitle">
                  {selectedNotes.length === 0
                    ? "No active notes or checklists scheduled for this day."
                    : `${selectedNotes.length} scheduled item${selectedNotes.length === 1 ? "" : "s"} · Active notes & checklists`}
                </p>
              </div>
              <button ref={addBtnRef} className="primary-btn" onClick={() => { setSheetOpen(false); onAddForDate(selectedDate, "note"); }}>
                <Icon name="plus" size={16} />
                <span>Add</span>
              </button>
            </div>

            <div className="day-sheet-body">
              {selectedNotes.length === 0 ? (
                <div className="empty compact-empty day-sheet-empty">
                  <strong>Nothing scheduled</strong>
                  <span>Create a note or checklist for {selectedShort}.</span>
                </div>
              ) : (
                <div className="agenda-groups">
                  {activeSelected.length > 0 && <DayGroup title="Active checklists" notes={activeSelected} onView={(n) => { setSheetOpen(false); onView(n); }} />}
                  {otherSelected.length > 0 && <DayGroup title="Notes & other items" notes={otherSelected} onView={(n) => { setSheetOpen(false); onView(n); }} />}
                </div>
              )}
            </div>

            <div className="day-sheet-footer">
              <button className="ghost-btn" onClick={() => setSheetOpen(false)}>Close</button>
              <button className="ghost-btn" onClick={() => { setSheetOpen(false); onAddForDate(selectedDate, "note"); }}>Add note</button>
              <button className="primary-btn" onClick={() => { setSheetOpen(false); onAddForDate(selectedDate, "checklist"); }}>Add checklist</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function DayGroup({ title, notes, onView }: { title: string; notes: Note[]; onView: (n: Note) => void }) {
  return (
    <div className="day-group">
      <h3>{title}</h3>
      <div className="day-items">
        {notes.map((n) => {
          const total = n.items.length;
          const done = n.items.filter((i) => i.done).length;
          const pct = total === 0 ? 0 : Math.round((done / total) * 100);
          const label = n.title || (n.type === "checklist" ? "untitled checklist" : "untitled note");
          return (
            <div key={n.id} className={`day-item color-${n.color || "blue"}`}>
              <button type="button" className="day-item-hit" aria-label={`Open ${label}`} onClick={() => onView(n)} />
              <span className={`day-item-marker color-${n.color || "blue"}`} aria-hidden="true" />
              <div className="day-item-main">
                <div className="day-item-title">
                  <strong>{n.title || (n.type === "checklist" ? "Untitled checklist" : "Untitled note")}</strong>
                  <span className={`badge ${n.type === "checklist" ? "accent" : ""}`}>{n.type}</span>
                </div>
                <div className="note-meta">
                  <span>{formatSchedule(n.schedule)}</span>
                  {n.type === "checklist" && <span>{done}/{total} done</span>}
                </div>
                {n.type === "checklist" && total > 0 && (
                  <div className="day-item-progress" aria-hidden="true">
                    <span style={{ width: `${pct}%` }} />
                  </div>
                )}
              </div>
              <span className="day-item-chevron" aria-hidden="true"><Icon name="chevron-right" size={16} /></span>
            </div>
          );
        })}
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

function parseShortDate(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  if (Number.isNaN(dt.getTime())) return key;
  return dt.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
