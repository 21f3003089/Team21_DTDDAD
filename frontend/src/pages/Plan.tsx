import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle, ArrowRight, CalendarPlus, Check, ChevronDown, Clock3, Lightbulb, Lock,
  Mic, PartyPopper, PenSquare, Rocket, Search, Settings2, ShieldCheck, Sparkles,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button, Card, Meter, PageHeader, SectionTitle } from "../components/ui";
import { addDays, formatDay, formatTime, isoDate, TYPE_COLOR, upcomingWorkingDays } from "../calendar";
import { previewCascade } from "../data/schedule";
import { useCompass } from "../store/store";
import { snapshot } from "../store/selectors";
import type { MilestoneState } from "../store/completion";
import { paths } from "../routes";
import type { MilestoneType } from "../types";

/**
 * The four weeks — which is also the production plan.
 *
 * There used to be a Roadmap tab and a Planner tab and no honest answer to how
 * they related. They were the same thing seen twice: the roadmap listed
 * milestones, the planner listed the work those milestones described. This page
 * is the merge.
 *
 * Nothing here is tickable. Every milestone states the evidence that completes
 * it and watches the store for that evidence, so the only way to finish a
 * milestone is to do the thing — and doing the thing always finishes it, even
 * if you never come back to this page.
 */

const TYPE_ICON: Record<MilestoneType, LucideIcon> = {
  capture: Lightbulb, develop: Sparkles, plan: PenSquare, research: Search,
  practice: Mic, draft: PenSquare, review: ShieldCheck, publish: Rocket, reflect: Check,
};

const TYPE_LABEL: Record<MilestoneType, string> = {
  capture: "Capture", develop: "Choose", plan: "Plan", research: "Research",
  practice: "Practice", draft: "Draft", review: "Check", publish: "Publish", reflect: "Reflect",
};

export function Plan() {
  const navigate = useNavigate();
  const { state, dispatch } = useCompass();
  const view = useMemo(() => snapshot(state), [state]);
  const [openWeek, setOpenWeek] = useState<number | null>(null);
  const [adjusting, setAdjusting] = useState<MilestoneState | null>(null);

  const cycle = state.cycle!;
  const activeWeek = view.next?.milestone.week ?? cycle.weeks[cycle.weeks.length - 1].week;
  const expanded = openWeek ?? activeWeek;
  const requiredTotal = view.states.filter((item) => item.milestone.required).length;
  const requiredDone = view.states.filter((item) => item.milestone.required && item.done).length;

  return <>
    <PageHeader
      eyebrow={`Cycle ${cycle.number} · day ${view.status?.dayOfCycle} of ${view.status?.cycleDays}`}
      title={cycle.title}
      description={cycle.summary}
      action={
        <Button variant="ghost" onClick={() => navigate(paths.settings)}>
          <Settings2 size={16} /> Adjust
        </Button>
      }
    />

    <div className="plan-meta">
      <span><strong>{state.profile!.niche}</strong></span>
      <span>{(state.profile!.platforms ?? [state.profile!.platform]).join(" + ")}</span>
      <span>{state.profile!.platformStrategy ?? `${state.profile!.platform}-first`}</span>
      <span>{state.profile!.hoursPerWeek}h / week</span>
      <span>{state.profile!.days.join(", ")}</span>
    </div>

    <div className="plan-tools">
      <Card className="plan-goal">
        <div>
          <span className="card-kicker">Working towards</span>
          <h2>{cycle.goal}</h2>
        </div>
        <Meter value={requiredDone} total={requiredTotal} label="Milestones" />
      </Card>

      {!view.status?.needsReview && view.next && <Card className="planner-control">
        <div className="planner-control__icon"><CalendarPlus size={20}/></div>
        <div><span className="card-kicker">Flexible planner</span><strong>Plans change. The sequence should change with them.</strong><p>Move a task and preview every connected date.</p></div>
        <Button variant="secondary" onClick={() => setAdjusting(view.next)}>Adjust next task</Button>
      </Card>}
    </div>

    {view.status?.needsReview && (
      <Card className="plan-complete">
        <span className="card-kicker">Cycle {cycle.number} · complete</span>
        <h2>{view.status.workDone ? "That's all four weeks." : "Your four weeks are up."}</h2>
        <p>
          {requiredDone} of {requiredTotal} milestones finished and {view.published}{" "}
          {view.published === 1 ? "piece" : "pieces"} published. See how it went, then set next month's goal.
        </p>
        <Button variant="light" onClick={() => navigate(paths.review)}>
          <PartyPopper size={16} /> See how it went
        </Button>
      </Card>
    )}

    {!view.status?.needsReview && view.next && (
      <Card className="plan-next">
        <div>
          <span className="card-kicker">Next · {view.next.milestone.minutes} min</span>
          <h2>{view.next.milestone.title}</h2>
          <p>{view.next.milestone.detail}</p>
        </div>
        <Button variant="light" onClick={() => navigate(view.next!.route)}>
          {view.next.actionLabel} <ArrowRight size={16} />
        </Button>
      </Card>
    )}

    <SectionTitle title="The four weeks" sub="Preview every week now. Actions unlock in order so Today can keep one clear priority." />

    <div className="week-list">
      {cycle.weeks.map((week, index) => {
        const progress = view.weeks[index];
        const isOpen = expanded === week.week;
        return (
          <Card key={week.week} className={`week-card ${progress.unlocked ? "" : "locked"} ${isOpen ? "expanded" : ""}`}>
            <button
              className="week-card__head"
              onClick={() => setOpenWeek(isOpen ? -1 : week.week)}
              aria-expanded={isOpen}
            >
              <div className="week-card__number">
                {progress.complete ? <Check size={18} /> : progress.unlocked ? week.week : <Lock size={16} />}
              </div>
              <div className="week-card__title">
                <span>Week {week.week} · {week.focus}</span>
                <h3>{week.title}</h3>
                <p>{week.outcome}</p>
              </div>
              <div className="week-card__meta">
                <strong>{progress.done}/{progress.total}</strong>
                {progress.minutes > 0 && <small><Clock3 size={12} /> {progress.minutes} min left</small>}
                <ChevronDown size={18} className="week-card__chevron" />
              </div>
            </button>

            {isOpen && (
              <div className="milestone-list">
                {progress.all.map((item) => (
                  <MilestoneRow
                    key={item.milestone.id}
                    item={item}
                    onOpen={() => navigate(item.route)}
                    onAdjust={() => setAdjusting(item)}
                  />
                ))}
              </div>
            )}
          </Card>
        );
      })}
    </div>
    {adjusting && <ScheduleDialog
      item={adjusting}
      state={state}
      onClose={() => setAdjusting(null)}
      onConfirm={(changes) => {
        dispatch({ type: "applySchedule", changes: changes.map((item) => ({ milestoneId: item.milestoneId, date: item.to })) });
        setAdjusting(null);
      }}
    />}
  </>;
}

function MilestoneRow({ item, onOpen, onAdjust }: {
  item: MilestoneState;
  onOpen: () => void;
  onAdjust: () => void;
}) {
  const Icon = TYPE_ICON[item.milestone.type];
  const status = item.done ? "done" : item.locked ? "locked" : "open";

  return (
    <div className={`milestone milestone--${status}`}>
      <span className="milestone__icon" style={{ background: item.done ? undefined : `${TYPE_COLOR[item.milestone.type]}1a`, color: item.done ? undefined : TYPE_COLOR[item.milestone.type] }}>
        {item.done ? <Check size={15} /> : <Icon size={15} />}
      </span>

      <div className="milestone__body">
        <div className="milestone__title">
          <strong>{item.milestone.title}</strong>
          <em className="milestone__type">{TYPE_LABEL[item.milestone.type]}</em>
          {!item.milestone.required && <em className="milestone__optional">optional</em>}
        </div>
        <p>{item.milestone.detail}</p>

        {/* Why it counts as done. Completion is computed, so it must never look
            like something the app simply decided. */}
        {item.done && item.evidence && (
          <span className="milestone__evidence"><Check size={12} /> {item.evidence}</span>
        )}

        {!item.done && item.milestone.scheduledFor && (
          <span className="milestone__scheduled">
            <CalendarPlus size={12} /> {formatDay(item.milestone.scheduledFor)}
            {item.milestone.scheduledTime && ` · ${formatTime(item.milestone.scheduledTime)}`}
            <button onClick={onAdjust}>Adjust</button>
          </span>
        )}
      </div>

      <div className="milestone__actions">
        {!item.done && !item.locked && (
          <>
            <Button variant="secondary" onClick={onOpen}>{item.actionLabel}</Button>
            <button className="milestone__plan" onClick={onAdjust}><CalendarPlus size={13} /> {item.milestone.scheduledFor ? "Reschedule" : "Plan it"}</button>
          </>
        )}
        {item.locked && <><span className="milestone__lockedNote">Preview only · work unlocks in order</span><button className="milestone__plan" onClick={onAdjust}><CalendarPlus size={13}/> Adjust date</button></>}
      </div>
    </div>
  );
}

function ScheduleDialog({ item, state, onClose, onConfirm }: {
  item: MilestoneState;
  state: ReturnType<typeof useCompass>["state"];
  onClose: () => void;
  onConfirm: (changes: ReturnType<typeof previewCascade>["changes"]) => void;
}) {
  const today = isoDate(new Date());
  const maxDate = isoDate(addDays(new Date(state.cycle!.endsAt), -1));
  const nextCreationDay = upcomingWorkingDays(state.profile!.days, 1, addDays(new Date(), -1))[0] ?? today;
  const initial = item.milestone.scheduledFor && item.milestone.scheduledFor >= today ? item.milestone.scheduledFor : nextCreationDay;
  const [date, setDate] = useState(initial);
  const doneIds = useMemo(() => new Set(snapshot(state).states.filter((entry) => entry.done).map((entry) => entry.milestone.id)), [state]);
  const preview = useMemo(() => previewCascade({ milestones: state.cycle!.milestones, doneIds, profile: state.profile!, milestoneId: item.milestone.id, targetDate: date, maxDate }), [date, doneIds, item.milestone.id, maxDate, state.cycle, state.profile]);

  return createPortal(<div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="modal schedule-dialog" role="dialog" aria-modal="true" aria-labelledby="schedule-title">
      <header className="modal__head"><h2 id="schedule-title">Adjust the connected plan</h2><button onClick={onClose} aria-label="Close"><X size={17}/></button></header>
      <div className="modal__body">
        <p className="modal-lead">Move <strong>{item.milestone.title}</strong>. Every incomplete task that depends on it will be reflowed automatically.</p>
        <label className="schedule-date"><span>New date</span><input type="date" value={date} min={today} max={maxDate} onChange={(event) => setDate(event.target.value)}/><small>Creation days only · no later than {formatDay(maxDate)}</small></label>
        {preview.error ? <p className="schedule-error"><AlertTriangle size={15}/>{preview.error}</p> : <>
          <div className="schedule-impact"><strong>{preview.changes.length || "No"} connected change{preview.changes.length === 1 ? "" : "s"}</strong><small>The order and your daily capacity stay intact.</small></div>
          <div className="schedule-change-list">{preview.changes.map((change) => <div key={change.milestoneId}><span>{change.title}</span><small>{change.from ? formatDay(change.from) : "Unscheduled"} <ArrowRight size={11}/> {change.to ? formatDay(change.to) : "Removed"}</small></div>)}</div>
        </>}
        <div className="modal-actions"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button disabled={Boolean(preview.error) || preview.changes.length === 0} onClick={() => onConfirm(preview.changes)}>Confirm connected changes</Button></div>
      </div>
    </section>
  </div>, document.body);
}
