import { CalendarDays, Check, Inbox } from "lucide-react";
import type { DragEvent, CSSProperties } from "react";
import {
  addDays, type CalendarItem, formatTime, isoDate, isOverdue, monthDays,
  sameDay, startOfWeek, WEEK_HOURS, weekRowFor,
} from "../../calendar";

/** Drag payload. Prefixed by source so roadmap work can join the calendar later. */
export const DRAG_PREFIX = "project_task";

export function draggableProps(item: CalendarItem) {
  return {
    draggable: true,
    onDragStart: (event: DragEvent) =>
      event.dataTransfer.setData("text/plain", `${DRAG_PREFIX}:${item.project.id}:${item.task.id}`),
  };
}

export function parseDragPayload(payload: string) {
  const [source, projectId, taskId] = payload.split(":");
  if (source !== DRAG_PREFIX || !projectId || !taskId) return null;
  return { projectId, taskId };
}

type DropHandler = (date: Date, time: string | null) => (event: DragEvent) => void;
interface ViewProps {
  items: CalendarItem[];
  onSelectDate: (date: Date) => void;
  onSelectItem: (item: CalendarItem) => void;
  onDrop: DropHandler;
}

function blockClass(item: CalendarItem) {
  return [item.task.done ? "done" : "", isOverdue(item.task) ? "overdue" : ""].filter(Boolean).join(" ");
}

const MAX_MONTH_CELL_ITEMS = 3;

export function MonthView({ anchor, selected, items, onSelectDate, onSelectItem, onDrop, onOverflow }: ViewProps & {
  anchor: Date; selected: Date; onOverflow: (date: Date) => void;
}) {
  const today = new Date();
  return <div className="month-calendar">
    <div className="weekday-row">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <span key={day}>{day}</span>)}</div>
    <div className="month-grid">{monthDays(anchor).map((date) => {
      const dateItems = items.filter((item) => item.task.scheduledDate === isoDate(date));
      const hidden = dateItems.length - MAX_MONTH_CELL_ITEMS;
      // The cell is a drop target, not a control. It used to be a
      // `role="button"` wrapping real buttons — nested interactive elements,
      // which made the whole day a click target that swallowed presses meant
      // for the blocks inside it. Selecting a day now lives on the day number.
      return <div
        key={isoDate(date)}
        className={`month-day ${date.getMonth() !== anchor.getMonth() ? "outside" : ""} ${sameDay(date, today) ? "today" : ""} ${sameDay(date, selected) ? "selected" : ""}`}
        onDragOver={(event) => event.preventDefault()}
        onDrop={onDrop(date, null)}
      >
        <button
          className="day-number"
          aria-label={`Select ${date.toDateString()}`}
          onClick={() => onSelectDate(date)}
        >{date.getDate()}</button>
        <div className="day-cards">
          {dateItems.slice(0, MAX_MONTH_CELL_ITEMS).map((item) => <button
            key={item.task.id}
            {...draggableProps(item)}
            className={blockClass(item)}
            style={{ "--project": item.color } as CSSProperties}
            onClick={() => onSelectItem(item)}
          >
            <i /> <span>{item.task.scheduledTime && <small>{formatTime(item.task.scheduledTime)}</small>}{item.task.title}</span>
          </button>)}
          {/* Used to be a plain <em>, which left blocks 4+ unreachable from the
              month view with no affordance saying so. */}
          {hidden > 0 && <button className="day-overflow" onClick={() => onOverflow(date)}>+{hidden} more</button>}
        </div>
      </div>;
    })}</div>
  </div>;
}

export function WeekView({ anchor, items, onSelectDate, onSelectItem, onDrop }: ViewProps & { anchor: Date }) {
  const start = startOfWeek(anchor);
  const days = Array.from({ length: 7 }, (_, index) => addDays(start, index));

  const cell = (day: Date, row: string | null) => {
    const blocks = items.filter((item) => item.task.scheduledDate === isoDate(day) && weekRowFor(item.task) === row);
    return <div key={isoDate(day)} onDragOver={(event) => event.preventDefault()} onDrop={onDrop(day, row)}>
      {blocks.map((item) => <button
        key={item.task.id}
        {...draggableProps(item)}
        className={blockClass(item)}
        style={{ "--project": item.color } as CSSProperties}
        onClick={() => onSelectItem(item)}
      >{item.task.title}<small>{item.task.minutes}m</small></button>)}
    </div>;
  };

  return <div className="week-scroll"><div className="week-calendar">
    <div className="week-corner" />
    {days.map((day) => <button key={isoDate(day)} className={sameDay(day, new Date()) ? "today" : ""} onClick={() => onSelectDate(day)}>
      <small>{new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(day)}</small><strong>{day.getDate()}</strong>
    </button>)}
    {/* Untimed work gets a row of its own rather than masquerading as 8am. */}
    <div className="week-row week-row--flexible"><span>Flexible</span>{days.map((day) => cell(day, null))}</div>
    {WEEK_HOURS.map((hour) => <div className="week-row" key={hour}>
      <span>{formatTime(hour)}</span>{days.map((day) => cell(day, hour))}
    </div>)}
  </div></div>;
}

export function AgendaView({ date, items, onSelectItem, onDrop }: Omit<ViewProps, "onSelectDate"> & { date: Date }) {
  const dateItems = items
    .filter((item) => item.task.scheduledDate === isoDate(date))
    .sort((a, b) => (a.task.scheduledTime || "99:00").localeCompare(b.task.scheduledTime || "99:00"));

  // The empty state has always invited a drag; now it actually accepts one.
  const dropProps = { onDragOver: (event: DragEvent) => event.preventDefault(), onDrop: onDrop(date, null) };

  return <div className="agenda-view" {...dropProps}>{dateItems.length
    ? dateItems.map((item) => <button
      key={item.task.id}
      {...draggableProps(item)}
      className={blockClass(item)}
      style={{ "--project": item.color } as CSSProperties}
      onClick={() => onSelectItem(item)}
    >
      <span>{item.task.scheduledTime ? formatTime(item.task.scheduledTime) : "Flexible"}</span>
      <i />
      <div><strong>{item.task.title}</strong><small>{item.project.title} · {item.task.type} · {item.task.minutes} minutes</small></div>
      {item.task.done && <Check />}
    </button>)
    : <div className="agenda-empty"><CalendarDays /><h3>A clear day.</h3><p>Drag an unscheduled block here or enjoy the breathing room.</p></div>
  }</div>;
}

/**
 * A single compact strip rather than the tall two-column panel it used to be:
 * it usually holds one or two chips, and a large dashed box mostly full of
 * whitespace read as broken layout.
 */
export function UnscheduledTray({ items, onSelectItem }: { items: CalendarItem[]; onSelectItem: (item: CalendarItem) => void }) {
  return <section className={`unscheduled-tray ${items.length ? "" : "unscheduled-tray--empty"}`}>
    <div className="tray-label">
      <Inbox size={16} />
      <div>
        <strong>Unscheduled</strong>
        <small>{items.length ? "Drag onto the calendar, or click to pick a slot." : "Nothing loose right now."}</small>
      </div>
    </div>
    <div className="tray-items">{items.length
      ? items.map((item) => <button
        key={item.task.id}
        {...draggableProps(item)}
        style={{ "--project": item.color } as CSSProperties}
        onClick={() => onSelectItem(item)}
      >
        <i /><span><strong>{item.task.title}</strong><small>{item.project.title} · {item.task.minutes}m</small></span>
      </button>)
      : <span className="all-scheduled"><Check size={15} /> Everything has a place</span>
    }</div>
  </section>;
}
