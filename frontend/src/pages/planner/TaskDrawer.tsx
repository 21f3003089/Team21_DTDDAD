import { Check, Clock3, LifeBuoy, RotateCcw, X } from "lucide-react";
import { useState } from "react";
import { type CalendarItem, isOverdue, taskDateLabel } from "../../calendar";
import { Button, ErrorBanner } from "../../components/ui";
import { useRescheduleOptions } from "../../hooks/useRescheduleOptions";
import type { TaskPatch } from "../../hooks/usePlannerBoard";
import type { PlannerCheck } from "../../types";

const CUSTOM = "__custom__";

/**
 * Block details, and the reschedule flow from `09-reschedule.png`.
 *
 * Two behaviours worth knowing:
 *
 * 1. Date, time and size are edited locally and committed on "Save change".
 *    The old drawer patched the server on every keystroke of the date input,
 *    which made a Cancel button impossible and wrote a row per intermediate
 *    value. "Mark complete" stays immediate, because that is a decision, not
 *    an edit.
 * 2. The suggested slots and the planner-check sentence come from the server
 *    precomputed per slot AND per size, so switching between "keep current
 *    scope" and "make it lighter" updates the sentence with no request.
 */
export function TaskDrawer({ item, busy, onClose, onPatch, onOpenRecovery }: {
  item: CalendarItem;
  busy: boolean;
  onClose: () => void;
  onPatch: (patch: TaskPatch) => Promise<void> | void;
  onOpenRecovery: () => void;
}) {
  const { task } = item;
  const { slots, sizes, loading, error } = useRescheduleOptions(item.project.id, task.id, task.minutes);
  const [slotKey, setSlotKey] = useState<string>(CUSTOM);
  const [minutes, setMinutes] = useState(task.minutes);
  const [customDate, setCustomDate] = useState(task.scheduledDate || "");
  const [customTime, setCustomTime] = useState(task.scheduledTime || "");

  // Default to the best suggestion once it arrives, unless the creator has
  // already chosen something themselves.
  const effectiveSlotKey = slotKey === CUSTOM && slots.length && customDate === (task.scheduledDate || "")
    ? `${slots[0].date}T${slots[0].time}`
    : slotKey;
  const chosenSlot = slots.find((slot) => `${slot.date}T${slot.time}` === effectiveSlotKey);
  const check: PlannerCheck | undefined = chosenSlot?.checks[String(minutes)];

  const target = chosenSlot
    ? { scheduledDate: chosenSlot.date, scheduledTime: chosenSlot.time }
    : { scheduledDate: customDate || null, scheduledTime: customDate ? (customTime || null) : null };
  const dirty = target.scheduledDate !== task.scheduledDate
    || target.scheduledTime !== task.scheduledTime
    || minutes !== task.minutes;

  async function save() {
    await onPatch({ ...target, minutes });
    onClose();
  }

  return <div className="drawer-scrim" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <aside className="task-drawer" aria-label="Task details">
      <header className="drawer-head">
        <div>
          <span className="drawer-project"><i style={{ background: item.color }} />{item.project.title}</span>
          <h2>{task.title}</h2>
          <p>
            {task.type} block · {task.minutes} minutes
            {task.scheduledDate ? ` · ${taskDateLabel(task)}` : " · unscheduled"}
            {isOverdue(task) && <em className="drawer-overdue"> · slipped past</em>}
          </p>
        </div>
        <button className="drawer-close" onClick={onClose} aria-label="Close task details"><X size={18} /></button>
      </header>

      <div className="drawer-body">
        <ErrorBanner message={error} />

        <label className="drawer-field">
          <span>Move to</span>
          <select value={effectiveSlotKey} onChange={(event) => setSlotKey(event.target.value)}>
            {slots.map((slot) => <option key={`${slot.date}T${slot.time}`} value={`${slot.date}T${slot.time}`}>{slot.label}</option>)}
            <option value={CUSTOM}>Pick a specific date…</option>
          </select>
          {loading && <small className="drawer-hint">Finding times that fit your week…</small>}
        </label>

        {effectiveSlotKey === CUSTOM && <div className="drawer-form">
          <label>Scheduled date
            <input type="date" value={customDate} onChange={(event) => setCustomDate(event.target.value)} />
          </label>
          <label>Start time
            <input type="time" value={customTime} disabled={!customDate} onChange={(event) => setCustomTime(event.target.value)} />
          </label>
        </div>}

        <div className="drawer-field">
          <span>Task size</span>
          <div className="size-tiles">{sizes.map((size) => <button
            key={size.minutes}
            type="button"
            className={`size-tile ${minutes === size.minutes ? "selected" : ""}`}
            onClick={() => setMinutes(size.minutes)}
          >
            {size.lighter ? <RotateCcw size={15} /> : <Clock3 size={15} />}
            <strong>{size.label}</strong>
            <small>{size.detail}</small>
          </button>)}</div>
        </div>

        {check && <div className={`planner-check planner-check--${check.tone}`}>
          <span className="card-kicker">Planner check</span>
          <p>{check.message}</p>
        </div>}

        <div className="drawer-secondary">
          <Button variant="secondary" loading={busy} onClick={() => onPatch({ done: !task.done })}>
            {task.done ? <RotateCcw size={16} /> : <Check size={16} />}{task.done ? "Reopen block" : "Mark complete"}
          </Button>
          {task.scheduledDate && <Button variant="ghost" onClick={() => onPatch({ scheduledDate: null, scheduledTime: null })}>
            Move to unscheduled
          </Button>}
        </div>

        <button className="drawer-link" onClick={onOpenRecovery}><LifeBuoy size={14} /> Preview missed-task recovery</button>
      </div>

      {/* Pinned, so the commit action is always reachable no matter how long the
          slot list runs — and so it reads as the end of the form rather than
          floating above empty space. */}
      <footer className="drawer-foot">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button loading={busy} disabled={!dirty} onClick={save}>Save change</Button>
      </footer>
    </aside>
  </div>;
}
