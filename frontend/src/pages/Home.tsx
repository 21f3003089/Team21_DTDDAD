import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle, ArrowRight, BarChart3, CalendarDays, Check, Eye, Flame, Heart, LifeBuoy, MessageCircle, PartyPopper, Settings2, Sparkles, X,
} from "lucide-react";
import { Button, Card, Meter, PageHeader } from "../components/ui";
import { addDays, formatDay, formatLongDate, isoDate, sameDay, TYPE_COLOR, upcomingWorkingDays } from "../calendar";
import { previewCascade } from "../data/schedule";
import { useCompass } from "../store/store";
import { scheduledOn, snapshot } from "../store/selectors";
import { paths } from "../routes";
import type { MilestoneState } from "../store/completion";

/**
 * Today.
 *
 * One decision, computed rather than enumerated. Everything below the hero is a
 * read-only glance with a link to its real home — Home summarises the other
 * tabs and never competes with them, which is the rule that stopped it from
 * turning into a second planner.
 */
export function Home() {
  const navigate = useNavigate();
  const { state, dispatch } = useCompass();
  const view = useMemo(() => snapshot(state), [state]);
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [recoveryMode, setRecoveryMode] = useState<"move" | "lighten">("move");
  const [recoveryResult, setRecoveryResult] = useState<number | null>(null);

  const today = new Date();
  const week = Array.from({ length: 7 }, (_, index) => addDays(today, index));
  const requiredTotal = view.states.filter((item) => item.milestone.required).length;
  const requiredDone = view.states.filter((item) => item.milestone.required && item.done).length;
  const name = state.profile?.displayName ?? "there";
  const nextRoute = view.next ? routeForNext(view.next, state) : paths.plan;
  const nextReason = view.next ? reasonForNext(view.next, state) : "Your plan is ready when you are.";
  const overloaded = view.capacity.filter((day) => day.overloaded);
  const hasUsedRecovery = state.events.some((event) => event.type === "recovery_accepted");

  return <div className="home">
    <PageHeader
      eyebrow={`Dashboard · ${formatLongDate(today)}`}
      title={`${greeting()}, ${name}.`}
      description="Your next move and the numbers behind your creator rhythm."
      action={<div className="reward-pill"><Flame size={17} /> {view.streak} day rhythm</div>}
    />

    {/* An ending outranks everything else on this screen — there is no point
        nudging someone back into a cycle that is already over. */}
    {view.status?.needsReview ? (
      <button className="home-banner home-banner--done" onClick={() => navigate(paths.review)}>
        <PartyPopper size={18} />
        <span>
          <strong>{view.status.workDone ? `You finished all four weeks of cycle ${view.status.number}` : `Cycle ${view.status.number} is over`}</strong>
          <small>{view.published} published · {requiredDone}/{requiredTotal} milestones · See how it went and set next month's goal.</small>
        </span>
        <ArrowRight size={16} />
      </button>
    ) : recoveryResult !== null ? (
      <div className="home-banner home-banner--done">
        <Check size={17} />
        <span><strong>Comeback plan applied</strong><small>{recoveryResult} connected task{recoveryResult === 1 ? "" : "s"} moved. Your plan and next seven days now use the new dates.</small></span>
      </div>
    ) : view.overdue.length > 0 ? (
      <button className="home-banner home-banner--slip" onClick={() => setRecoveryOpen(true)}>
        <LifeBuoy size={17} />
        <span>
          <strong>{view.overdue.length} thing{view.overdue.length === 1 ? "" : "s"} slipped past its day</strong>
          <small>A plan changed, not your potential. Review a connected comeback plan.</small>
        </span>
        <ArrowRight size={16} />
      </button>
    ) : view.next && !hasUsedRecovery && (
      <button className="home-banner home-banner--slip" onClick={() => setRecoveryOpen(true)}>
        <LifeBuoy size={17} />
        <span>
          <strong>1 task slipped past its day</strong>
          <small>“{view.next.milestone.title}” is late. Build a connected comeback plan.</small>
        </span>
        <ArrowRight size={16} />
      </button>
    )}

    {view.next && !view.status?.needsReview && (
      <section className="home-hero">
        <div className="home-hero__copy">
          <span className="card-kicker">Today · {view.next.milestone.minutes} minutes</span>
          <h2>{view.next.milestone.title}</h2>
          <p>{view.next.milestone.detail}</p>
          <p className="home-hero__why"><Sparkles size={14}/><span><strong>Why this is next</strong>{nextReason}</span></p>
          <Button variant="light" onClick={() => navigate(nextRoute)}>
            {view.next.actionLabel} <ArrowRight size={16} />
          </Button>
        </div>
        <div className="home-hero__aside">
          <span className="card-kicker">Week {view.next.milestone.week}</span>
          <Meter
            value={requiredDone} total={requiredTotal} tone="mint"
            label="Cycle progress"
          />
          <small>{view.status?.daysRemaining} days left in this cycle</small>
        </div>
      </section>
    )}

    {overloaded.length > 0 && <section className="capacity-alert">
      <AlertTriangle size={19}/><div><strong>{overloaded.length} creation day{overloaded.length === 1 ? " is" : "s are"} over capacity</strong><p>{overloaded.map((day) => `${day.weekday}: ${day.plannedMinutes} planned / ${day.availableMinutes} available`).join(" · ")}</p></div><div><Button variant="secondary" onClick={() => dispatch({ type: "unscheduleOptional" })}>Move optional work out</Button><Button variant="ghost" onClick={() => navigate(paths.settings)}><Settings2 size={14}/> Adjust availability</Button></div>
    </section>}

    <CreatorDashboard state={state} requiredDone={requiredDone} requiredTotal={requiredTotal} />

    <section className="home-week">
      <div className="home-week__head">
        <div><span className="card-kicker">Next seven days</span><h2>What you planned</h2></div>
        <button onClick={() => navigate(paths.plan)}>Open the plan <ArrowRight size={14} /></button>
      </div>
      <div className="home-week__strip">
        {week.map((day) => {
          const iso = isoDate(day);
          const items = scheduledOn(view.states, iso);
          const isWorkDay = state.profile!.days.includes(
            day.toLocaleDateString("en-GB", { weekday: "short" }),
          );
          const weekday = day.toLocaleDateString("en-GB", { weekday: "short" });
          const available = state.profile!.hoursByDay?.[weekday];
          const capacity = view.capacity.find((entry) => entry.date === iso);
          return (
            <button
              key={iso}
              className={`${sameDay(day, today) ? "today" : ""} ${isWorkDay ? "workday" : ""} ${capacity?.overloaded ? "overloaded" : ""}`}
              onClick={() => navigate(paths.plan)}
            >
              <small>{day.toLocaleDateString(undefined, { weekday: "short" })}</small>
              <strong>{day.getDate()}</strong>
              <div className="home-week__tasks">
                {items.slice(0, 2).map((item) => (
                  <span key={item.milestone.id}>
                    <i style={{ background: TYPE_COLOR[item.milestone.type] }} />
                    <em>{item.milestone.title}</em>
                    <b>{item.milestone.minutes}m</b>
                  </span>
                ))}
              </div>
              <span className="home-week__status">{items.length > 2 ? `+${items.length - 2} more · ` : ""}{capacity ? `${capacity.plannedMinutes}m / ${capacity.availableMinutes}m${capacity.overloaded ? " · overloaded" : ` · ${capacity.remainingMinutes}m open`}` : isWorkDay ? `${available ?? ""}${available ? "h " : ""}available` : "Rest day"}</span>
            </button>
          );
        })}
      </div>
    </section>

    {recoveryOpen && (
      <RecoveryDialog state={state} mode={recoveryMode} onMode={setRecoveryMode} onClose={() => setRecoveryOpen(false)} onApply={(changes, deferredIds, recoveredDates) => {
        dispatch({ type: "applySchedule", changes: changes.map((item) => ({ milestoneId: item.milestoneId, date: item.to })), deferredIds, recoveredDates });
        setRecoveryResult(changes.length);
        setRecoveryOpen(false);
      }}/>
    )}
  </div>;
}

function compactNumber(value: number) {
  return new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

function CreatorDashboard({ state, requiredDone, requiredTotal }: { state: ReturnType<typeof useCompass>["state"]; requiredDone: number; requiredTotal: number }) {
  const pieces = state.pieces;
  const published = pieces.filter((piece) => piece.publishedAt);
  const measured = published.filter((piece) => piece.publishedMetrics).sort((a, b) => (a.publishedAt ?? "").localeCompare(b.publishedAt ?? ""));
  const totals = measured.reduce((sum, piece) => ({
    views: sum.views + (piece.publishedMetrics?.views ?? 0),
    likes: sum.likes + (piece.publishedMetrics?.likes ?? 0),
    comments: sum.comments + (piece.publishedMetrics?.comments ?? 0),
  }), { views: 0, likes: 0, comments: 0 });
  const engagementRate = totals.views ? ((totals.likes + totals.comments) / totals.views) * 100 : 0;
  const maxViews = Math.max(1, ...measured.map((piece) => piece.publishedMetrics?.views ?? 0));
  const points = measured.map((piece, index) => {
    const x = measured.length === 1 ? 500 : 35 + index * (930 / (measured.length - 1));
    const y = 170 - ((piece.publishedMetrics?.views ?? 0) / maxViews) * 135;
    return { x, y, piece };
  });
  const funnel = [
    { label: "Ideas", value: state.ideas.length },
    { label: "Angles", value: state.ideas.filter((idea) => idea.chosenAngle).length },
    { label: "Scripts", value: pieces.filter((piece) => piece.draft.trim().split(/\s+/).filter(Boolean).length >= 40).length },
    { label: "Checked", value: pieces.filter((piece) => piece.check).length },
    { label: "Published", value: published.length },
  ];
  const funnelPeak = Math.max(1, ...funnel.map((step) => step.value));
  const cyclePercent = requiredTotal ? Math.round((requiredDone / requiredTotal) * 100) : 0;
  const cycleStart = new Date(state.cycle!.startedAt).getTime();
  const weeklyPosts = [0, 0, 0, 0];
  published.forEach((piece) => {
    const week = Math.max(0, Math.min(3, Math.floor((new Date(piece.publishedAt!).getTime() - cycleStart) / (7 * 86400000))));
    weeklyPosts[week] += 1;
  });
  const activePublishingWeeks = weeklyPosts.filter(Boolean).length;
  const peakWeek = Math.max(1, ...weeklyPosts);

  return <section className="creator-dashboard">
    <header className="dashboard-heading">
      <div><span className="card-kicker">Creator dashboard</span><h2>Your growth at a glance</h2></div>
      <span>{published.length} post{published.length === 1 ? "" : "s"} tracked</span>
    </header>

    <div className="dashboard-kpis">
      <Card><Eye/><span>Total views</span><strong>{compactNumber(totals.views)}</strong><small>Across published posts</small></Card>
      <Card><Heart/><span>Total likes</span><strong>{compactNumber(totals.likes)}</strong><small>{totals.views ? `${((totals.likes / totals.views) * 100).toFixed(1)}% like rate` : "No posts tracked yet"}</small></Card>
      <Card><MessageCircle/><span>Comments</span><strong>{compactNumber(totals.comments)}</strong><small>{totals.views ? `${((totals.comments / totals.views) * 100).toFixed(1)}% comment rate` : "No posts tracked yet"}</small></Card>
      <Card><BarChart3/><span>Engagement rate</span><strong>{engagementRate.toFixed(1)}%</strong><small>Likes + comments / views</small></Card>
    </div>

    <div className="dashboard-grid">
      <Card className="views-trend">
        <header><div><span className="card-kicker">Content performance</span><h3>Views by published post</h3></div><strong>{compactNumber(totals.views)}</strong></header>
        {points.length ? <>
          <svg viewBox="0 0 1000 190" preserveAspectRatio="none" role="img" aria-label="Views trend across published posts">
            <defs><linearGradient id="viewsFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--purple)" stopOpacity=".24"/><stop offset="1" stopColor="var(--purple)" stopOpacity="0"/></linearGradient></defs>
            {[40,85,130,175].map((y) => <line key={y} x1="20" x2="980" y1={y} y2={y} className="chart-gridline"/>)}
            {points.length > 1 && <path d={`M ${points.map((point) => `${point.x} ${point.y}`).join(" L ")} L ${points.at(-1)!.x} 180 L ${points[0].x} 180 Z`} className="trend-area"/>}
            {points.length > 1 && <polyline points={points.map((point) => `${point.x},${point.y}`).join(" ")} className="trend-line"/>}
            {points.map(({ x, y, piece }) => <circle key={piece.id} cx={x} cy={y} r="7" className="trend-point"><title>{piece.title}: {piece.publishedMetrics!.views.toLocaleString()} views</title></circle>)}
          </svg>
          <div className="trend-labels">{points.map(({ piece }, index) => <span key={piece.id}><strong>Post {index + 1}</strong><small>{compactNumber(piece.publishedMetrics!.views)} views</small></span>)}</div>
        </> : <div className="chart-empty">Publish your first post to start the performance trend.</div>}
      </Card>

      <Card className="cycle-score">
        <span className="card-kicker">Current cycle</span>
        <div className="cycle-ring" style={{ "--progress": `${cyclePercent * 3.6}deg` } as Record<string, string>}><span><strong>{cyclePercent}%</strong><small>complete</small></span></div>
        <div><strong>{requiredDone} of {requiredTotal}</strong><span>required milestones complete</span></div>
      </Card>

      <Card className="creation-funnel">
        <header><span className="card-kicker">Creation funnel</span><h3>Where ideas become posts</h3></header>
        <div>{funnel.map((step) => <span key={step.label}><small>{step.label}</small><i style={{ width: `${Math.max(5, (step.value / funnelPeak) * 100)}%` }}/><strong>{step.value}</strong></span>)}</div>
      </Card>

      <Card className="consistency-panel">
        <span className="card-kicker">Publishing consistency</span>
        <strong>{activePublishingWeeks}/4</strong>
        <p>weeks with a published post</p>
        <div>{weeklyPosts.map((count, index) => <span key={index} className={count ? "on" : ""}><b>{count || "–"}</b><i style={{ height: `${Math.max(8, (count / peakWeek) * 44)}px` }}/><small>W{index + 1}</small></span>)}</div>
      </Card>
    </div>
  </section>;
}

function RecoveryDialog({ state, mode, onMode, onClose, onApply }: {
  state: ReturnType<typeof useCompass>["state"];
  mode: "move" | "lighten";
  onMode: (mode: "move" | "lighten") => void;
  onClose: () => void;
  onApply: (changes: ReturnType<typeof previewCascade>["changes"], deferredIds: string[], recoveredDates: string[]) => void;
}) {
  const view = useMemo(() => snapshot(state), [state]);
  const first = view.overdue[0] ?? view.next;
  if (!first) return null;
  const isPreview = view.overdue.length === 0;
  const today = new Date();
  const targetDate = upcomingWorkingDays(state.profile!.days, 1, addDays(today, -1))[0] ?? isoDate(today);
  const maxDate = isoDate(addDays(new Date(state.cycle!.endsAt), -1));
  const doneIds = new Set(view.states.filter((item) => item.done).map((item) => item.milestone.id));
  const recoveryMilestones = isPreview
    ? state.cycle!.milestones.map((milestone) => milestone.id === first.milestone.id
      ? { ...milestone, scheduledFor: isoDate(addDays(today, -1)) }
      : milestone)
    : state.cycle!.milestones;
  const preview = previewCascade({ milestones: recoveryMilestones, doneIds, profile: state.profile!, milestoneId: first.milestone.id, targetDate, maxDate, lighten: mode === "lighten" });
  const recoveredDates = isPreview
    ? [first.milestone.scheduledFor ?? isoDate(addDays(today, -1))]
    : [...new Set(view.overdue.map((item) => item.milestone.scheduledFor).filter((date): date is string => Boolean(date)))];

  return createPortal(<div className="modal-backdrop" data-creator-theme={state.profile?.theme ?? "other"} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="modal modal--wide recovery-dialog" role="dialog" aria-modal="true" aria-labelledby="recovery-title">
      <header className="modal__head"><h2 id="recovery-title">Build your comeback plan</h2><button onClick={onClose} aria-label="Close"><X size={17}/></button></header>
      <div className="modal__body">
        <p className="modal-lead"><strong>{isPreview ? `1 task slipped: ${first.milestone.title}.` : `${view.overdue.length} task${view.overdue.length === 1 ? "" : "s"} slipped.`}</strong> Choose how much the next part of the cycle should carry.</p>
        <div className="recovery-options">
          <button className={mode === "move" ? "selected" : ""} onClick={() => onMode("move")}><CalendarDays size={18}/><span><strong>Move the connected plan</strong><small>Keep every task and reflow the sequence from {formatDay(targetDate)}.</small></span></button>
          <button className={mode === "lighten" ? "selected" : ""} onClick={() => onMode("lighten")}><LifeBuoy size={18}/><span><strong>Make the cycle lighter</strong><small>Keep required work and remove remaining optional tasks.</small></span></button>
        </div>
        {preview.error ? <p className="schedule-error"><AlertTriangle size={15}/>{preview.error}</p> : <div className="recovery-summary"><strong>{preview.changes.length} schedule changes</strong><span>{preview.deferredIds.length ? `${preview.deferredIds.length} optional task${preview.deferredIds.length === 1 ? "" : "s"} removed · ` : ""}{recoveredDates.length} missed day{recoveredDates.length === 1 ? "" : "s"} protected</span></div>}
        <div className="schedule-change-list">{preview.changes.slice(0, 7).map((change) => <div key={change.milestoneId}><span>{change.title}</span><small>{change.from ? formatDay(change.from) : "Unscheduled"} <ArrowRight size={11}/> {change.to ? formatDay(change.to) : "Removed"}</small></div>)}</div>
        {preview.changes.length > 7 && <p className="recovery-more">+{preview.changes.length - 7} later changes</p>}
        <div className="modal-actions"><Button variant="ghost" onClick={onClose}>Not now</Button><Button disabled={Boolean(preview.error) || preview.changes.length === 0} onClick={() => onApply(preview.changes, preview.deferredIds, recoveredDates)}>Use this comeback plan</Button></div>
      </div>
    </section>
  </div>, document.body);
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function routeForNext(next: MilestoneState, state: ReturnType<typeof useCompass>["state"]) {
  if (next.milestone.type === "develop") {
    const idea = state.ideas.find((item) => item.status === "captured");
    return idea ? `${paths.ideas}?idea=${idea.id}` : paths.ideas;
  }
  return next.route;
}

function reasonForNext(next: MilestoneState, state: ReturnType<typeof useCompass>["state"]) {
  const type = next.milestone.type;
  if (type === "capture") return "Your cycle needs one real observation before it can suggest a direction.";
  if (type === "develop") return `You have ${state.ideas.filter((idea) => idea.status === "captured").length} captured idea${state.ideas.filter((idea) => idea.status === "captured").length === 1 ? "" : "s"}. Choosing one angle unlocks drafting.`;
  if (type === "draft") return "Your angle is chosen. Writing the actual script or caption is the next evidence your plan needs.";
  if (type === "review") return "Your draft has enough context. A check now catches the obvious before publishing.";
  if (type === "publish") return "The draft is checked, so publishing is the only remaining step for this piece.";
  if (type === "practice") return "A private take fits here before the next real recording.";
  if (type === "reflect") return "The work is done; capturing what changed makes the next cycle smarter.";
  return "This is the earliest unfinished action in your four-week plan.";
}
