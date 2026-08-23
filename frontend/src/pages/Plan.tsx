import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowRight, CalendarDays, CalendarPlus, Check, Clock3, Lightbulb, Lock, Mic, PenSquare, Rocket, Search, Settings2, ShieldCheck, Sparkles, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button, Meter, PageHeader } from "../components/ui";
import { addDays, formatDay, isoDate, TYPE_COLOR, upcomingWorkingDays } from "../calendar";
import { previewCascade } from "../data/schedule";
import { useCompass } from "../store/store";
import { snapshot } from "../store/selectors";
import type { MilestoneState } from "../store/completion";
import { paths } from "../routes";
import type { MilestoneType } from "../types";

const TYPE_ICON: Record<MilestoneType, LucideIcon> = { capture: Lightbulb, develop: Sparkles, plan: PenSquare, research: Search, practice: Mic, draft: PenSquare, review: ShieldCheck, publish: Rocket, reflect: Check };

export function Plan() {
  const navigate = useNavigate();
  const { state, dispatch } = useCompass();
  const view = useMemo(() => snapshot(state), [state]);
  const [adjusting, setAdjusting] = useState<MilestoneState | null>(null);
  const cycle = state.cycle!;
  const profile = state.profile!;
  const required = view.states.filter((item) => item.milestone.required);
  const requiredDone = required.filter((item) => item.done).length;

  return <>
    <PageHeader eyebrow={`Cycle ${cycle.number} · day ${view.status?.dayOfCycle} of ${view.status?.cycleDays}`} title="Your four-week creator plan" description={cycle.goal} action={<Button variant="ghost" onClick={() => navigate(paths.settings)}><Settings2 size={16}/> Edit availability</Button>}/>

    <section className="plan-rhythm" aria-label="Selected creation days">
      <div className="plan-rhythm__heading"><CalendarDays size={19}/><span><strong>Your creation rhythm</strong><small>These are the days you selected during setup.</small></span></div>
      <div className="plan-rhythm__days">{profile.days.map((day) => <span key={day}><strong>{day}</strong><small>{profile.hoursByDay?.[day] ?? (profile.hoursPerWeek / profile.days.length).toFixed(1)}h</small></span>)}</div>
      <div className="plan-rhythm__total"><strong>{profile.hoursPerWeek}h</strong><small>each week</small></div>
    </section>

    <section className="roadmap-progress">
      <header><div><span className="card-kicker">Roadmap</span><h2>Four stages, in one sequence</h2></div><Meter value={requiredDone} total={required.length} label="Required work"/></header>
      <div className="roadmap-track">{cycle.weeks.map((week, index) => { const progress = view.weeks[index]; const current = view.next?.milestone.week === week.week; return <div key={week.week} className={`${progress.complete ? "complete" : ""} ${current ? "current" : ""}`}><i>{progress.complete ? <Check size={14}/> : week.week}</i><span><small>Week {week.week}</small><strong>{week.title}</strong><em>{progress.done}/{progress.total} done</em></span></div>; })}</div>
    </section>

    {view.next && !view.status?.needsReview && <section className="plan-focus"><div><span className="card-kicker">Up next · {view.next.milestone.minutes} min</span><h2>{view.next.milestone.title}</h2><p>{view.next.milestone.detail}</p></div><div><Button variant="ghost" onClick={() => setAdjusting(view.next)}><CalendarPlus size={15}/> Reschedule</Button><Button variant="light" onClick={() => navigate(view.next!.route)}>{view.next.actionLabel}<ArrowRight size={15}/></Button></div></section>}

    <section className="plan-board">
      <header><span className="card-kicker">Schedule</span><h2>The work, in order</h2><p>Dates follow your creation rhythm. Moving one task safely moves everything connected after it.</p></header>
      <div className="plan-week-grid">{cycle.weeks.map((week, index) => <article className="plan-week" key={week.week}><header><span>Week {week.week}</span><strong>{week.title}</strong><small>{week.outcome}</small></header><div>{view.weeks[index].all.map((item) => { const Icon = TYPE_ICON[item.milestone.type]; const isNext = view.next?.milestone.id === item.milestone.id; return <div key={item.milestone.id} className={`plan-task ${item.done ? "done" : ""} ${isNext ? "next" : ""}`}><i style={{ color: item.done ? undefined : TYPE_COLOR[item.milestone.type] }}>{item.done ? <Check size={13}/> : item.locked ? <Lock size={12}/> : <Icon size={13}/>}</i><span><strong>{item.milestone.title}</strong><small><Clock3 size={11}/>{item.milestone.minutes} min{!item.milestone.required ? " · optional" : ""}</small></span>{!item.done && <button onClick={() => setAdjusting(item)}>{item.milestone.scheduledFor ? formatDay(item.milestone.scheduledFor) : "Choose date"}</button>}</div>; })}</div></article>)}</div>
    </section>

    {adjusting && (
      <ScheduleDialog item={adjusting} state={state} onClose={() => setAdjusting(null)} onConfirm={(changes) => {
        dispatch({ type: "applySchedule", changes: changes.map((item) => ({ milestoneId: item.milestoneId, date: item.to })) });
        setAdjusting(null);
      }}/>
    )}
  </>;
}

function ScheduleDialog({ item, state, onClose, onConfirm }: { item: MilestoneState; state: ReturnType<typeof useCompass>["state"]; onClose: () => void; onConfirm: (changes: ReturnType<typeof previewCascade>["changes"]) => void }) {
  const today = isoDate(new Date());
  const maxDate = isoDate(addDays(new Date(state.cycle!.endsAt), -1));
  const choices = upcomingWorkingDays(state.profile!.days, 30, addDays(new Date(), -1)).filter((value) => value <= maxDate);
  const initial = item.milestone.scheduledFor && item.milestone.scheduledFor >= today ? item.milestone.scheduledFor : choices[0] ?? today;
  const [date, setDate] = useState(initial);
  const doneIds = useMemo(() => new Set(snapshot(state).states.filter((entry) => entry.done).map((entry) => entry.milestone.id)), [state]);
  const preview = useMemo(() => previewCascade({ milestones: state.cycle!.milestones, doneIds, profile: state.profile!, milestoneId: item.milestone.id, targetDate: date, maxDate }), [date, doneIds, item.milestone.id, maxDate, state.cycle, state.profile]);

  return createPortal(<div className="modal-backdrop" data-creator-theme={state.profile?.theme ?? "other"} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="modal schedule-dialog" role="dialog" aria-modal="true" aria-labelledby="schedule-title"><header className="modal__head"><h2 id="schedule-title">Reschedule connected work</h2><button onClick={onClose} aria-label="Close"><X size={17}/></button></header><div className="modal__body">
    <p className="modal-lead">Choose a new day for <strong>{item.milestone.title}</strong>. Only your selected creation days are shown.</p>
    <div className="schedule-rhythm"><span>Your rhythm</span>{state.profile!.days.map((day) => <strong key={day}>{day} · {state.profile!.hoursByDay?.[day] ?? "—"}h</strong>)}</div>
    <div className="schedule-day-list">{choices.map((choice) => { const value = new Date(`${choice}T12:00:00`); return <button key={choice} className={choice === date ? "selected" : ""} onClick={() => setDate(choice)}><small>{value.toLocaleDateString(undefined,{weekday:"short"})}</small><strong>{value.getDate()}</strong><span>{value.toLocaleDateString(undefined,{month:"short"})}</span></button>; })}</div>
    {preview.error ? <p className="schedule-error"><AlertTriangle size={15}/>{preview.error}</p> : <div className="schedule-impact"><strong>{preview.changes.length || "No"} connected change{preview.changes.length === 1 ? "" : "s"}</strong><small>Sequence and daily capacity remain valid.</small></div>}
    {!preview.error && preview.changes.length > 0 && <div className="schedule-change-summary"><span>{preview.changes[0].title}</span><small>{preview.changes[0].from ? formatDay(preview.changes[0].from) : "Unscheduled"} <ArrowRight size={11}/> {preview.changes[0].to ? formatDay(preview.changes[0].to) : "Removed"}</small>{preview.changes.length > 1 && <em>+ {preview.changes.length - 1} connected task{preview.changes.length === 2 ? "" : "s"} adjusted automatically</em>}</div>}
    <div className="modal-actions"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button disabled={Boolean(preview.error) || preview.changes.length === 0} onClick={() => onConfirm(preview.changes)}>Confirm new plan</Button></div>
  </div></section></div>, document.body);
}
