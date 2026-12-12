import { useMemo, useRef, useState } from "react";
import type { Schedule } from "../types";
import { parseQuickAdd, quickAddScheduleLabel } from "../utils/quickAdd";
import Icon from "./Icon";

interface Props {
  onCreate: (title: string, schedule: Schedule | null) => void;
}

export default function QuickAdd({ onCreate }: Props) {
  const [value, setValue] = useState("");
  const [skipSchedule, setSkipSchedule] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const parsed = useMemo(() => parseQuickAdd(value), [value]);
  const schedule = parsed.recognized && !skipSchedule ? parsed.schedule : null;
  const canAdd = parsed.title.trim().length > 0;

  const submit = () => {
    if (!canAdd) return;
    onCreate(parsed.title.trim(), schedule);
    setValue("");
    setSkipSchedule(false);
  };

  return (
    <div className="quick-add">
      <form
        className="quick-add-row"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
          inputRef.current?.focus();
        }}
      >
        <Icon name="plus" size={17} />
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setSkipSchedule(false);
          }}
          placeholder='Quick add — try "Milk tomorrow"'
          aria-label="Quick add a note with an optional date"
          enterKeyHint="done"
          autoComplete="off"
        />
        <button className="quick-add-submit" type="submit" disabled={!canAdd}>
          Add
        </button>
      </form>

      {parsed.recognized && (
        <p className="quick-add-hint" aria-live="polite">
          <Icon name="calendar" size={13} />
          {schedule ? (
            <>
              <span>Scheduled · {quickAddScheduleLabel(schedule)}</span>
              <button
                type="button"
                className="quick-add-clear"
                aria-label="Add without a date"
                onClick={() => setSkipSchedule(true)}
              >
                Remove date
              </button>
            </>
          ) : (
            <span>Adds without a date</span>
          )}
        </p>
      )}
    </div>
  );
}
