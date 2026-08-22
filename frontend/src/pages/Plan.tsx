import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight, CalendarPlus, Check, ChevronDown, Clock3, Lightbulb, Lock,
  Mic, PartyPopper, PenSquare, Rocket, Search, Settings2, ShieldCheck, Sparkles,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button, Card, Meter, PageHeader, SectionTitle } from "../components/ui";
import { formatDay, formatTime, isoDate, TYPE_COLOR, upcomingWorkingDays } from "../calendar";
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

    <Card className="plan-goal">
      <div>
        <span className="card-kicker">Working towards</span>
        <h2>{cycle.goal}</h2>
      </div>
      <Meter value={requiredDone} total={requiredTotal} label="Milestones" />
    </Card>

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
                    onSchedule={(date) =>
                      dispatch({ type: "scheduleMilestone", milestoneId: item.milestone.id, date, time: null })
                    }
                    workingDays={state.profile!.days}
                  />
                ))}
              </div>
            )}
          </Card>
        );
      })}
    </div>
  </>;
}

function MilestoneRow({ item, onOpen, onSchedule, workingDays }: {
  item: MilestoneState;
  onOpen: () => void;
  onSchedule: (date: string | null) => void;
  workingDays: string[];
}) {
  const [picking, setPicking] = useState(false);
  const Icon = TYPE_ICON[item.milestone.type];
  const options = useMemo(() => upcomingWorkingDays(workingDays, 4), [workingDays]);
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
            <button onClick={() => onSchedule(null)}>Clear</button>
          </span>
        )}
      </div>

      <div className="milestone__actions">
        {!item.done && !item.locked && (
          <>
            <Button variant="secondary" onClick={onOpen}>{item.actionLabel}</Button>
            {!item.milestone.scheduledFor && (
              <button className="milestone__plan" onClick={() => setPicking(!picking)}>
                <CalendarPlus size={13} /> Plan it
              </button>
            )}
          </>
        )}
        {item.locked && <span className="milestone__lockedNote">Preview only · Today keeps the current priority clear</span>}
      </div>

      {picking && (
        <div className="milestone__picker">
          <span>Move this to one of your selected creation days:</span>
          <div>
            {options.map((date) => (
              <button key={date} onClick={() => { onSchedule(date); setPicking(false); }}>{formatDay(date)}</button>
            ))}
            <button onClick={() => { onSchedule(isoDate(new Date())); setPicking(false); }}>Today</button>
          </div>
        </div>
      )}
    </div>
  );
}
