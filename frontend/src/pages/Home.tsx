import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle, ArrowRight, BarChart3, CalendarDays, Check, Clock3, Eye, Flame, Heart, LifeBuoy, MessageCircle, Mic, PartyPopper, Settings2, Sparkles, X,
} from "lucide-react";
import { Button, Card, EmptyState, Meter, PageHeader } from "../components/ui";
import { SCORE_LABELS } from "../data/practice";
import { addDays, formatDay, formatLongDate, isoDate, sameDay, TYPE_COLOR, upcomingWorkingDays } from "../calendar";
import { previewCascade } from "../data/schedule";
import { useCompass } from "../store/store";
import { scheduledOn, snapshot } from "../store/selectors";
import { paths } from "../routes";
import type { PracticeTake } from "../types";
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

  const today = new Date();
  const todayIso = isoDate(today);
  const week = Array.from({ length: 7 }, (_, index) => addDays(today, index));
  const todayItems = scheduledOn(view.states, todayIso);
  const requiredTotal = view.states.filter((item) => item.milestone.required).length;
  const requiredDone = view.states.filter((item) => item.milestone.required && item.done).length;
  const name = state.profile?.displayName ?? "there";
  const nextRoute = view.next ? routeForNext(view.next, state) : paths.plan;
  const nextReason = view.next ? reasonForNext(view.next, state) : "Your plan is ready when you are.";
  const overloaded = view.capacity.filter((day) => day.overloaded);
  const measuredPieces = state.pieces.filter((piece) => piece.publishedAt && piece.publishedMetrics);
  const engagement = measuredPieces.reduce((total, piece) => ({
    views: total.views + (piece.publishedMetrics?.views ?? 0),
    likes: total.likes + (piece.publishedMetrics?.likes ?? 0),
    comments: total.comments + (piece.publishedMetrics?.comments ?? 0),
  }), { views: 0, likes: 0, comments: 0 });
  const maxViews = Math.max(...measuredPieces.map((piece) => piece.publishedMetrics?.views ?? 0), 1);

  return <div className="home">
    <PageHeader
      eyebrow={formatLongDate(today)}
      title={`${greeting()}, ${name}.`}
      description="One well-placed block is enough to keep the work moving."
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
    ) : view.overdue.length > 0 && (
      <button className="home-banner home-banner--slip" onClick={() => setRecoveryOpen(true)}>
        <LifeBuoy size={17} />
        <span>
          <strong>{view.overdue.length} thing{view.overdue.length === 1 ? "" : "s"} slipped past its day</strong>
          <small>A plan changed, not your potential. Review a connected comeback plan.</small>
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

    <div className="home-grid">
      {measuredPieces.length > 0 && (
        <Card className="home-performance">
          <header>
            <div><span className="card-kicker">Demo performance</span><h3>Since you started</h3></div>
            <span className="demo-badge"><Sparkles size={12}/> Mock data</span>
          </header>
          <div className="performance-metrics">
            <span><Eye size={16}/><small>Views</small><strong>{compactNumber(engagement.views)}</strong></span>
            <span><Heart size={16}/><small>Likes</small><strong>{compactNumber(engagement.likes)}</strong></span>
            <span><MessageCircle size={16}/><small>Comments</small><strong>{compactNumber(engagement.comments)}</strong></span>
            <span><BarChart3 size={16}/><small>Engagement</small><strong>{engagement.views ? `${(((engagement.likes + engagement.comments) / engagement.views) * 100).toFixed(1)}%` : "—"}</strong></span>
          </div>
          <div className="performance-chart" aria-label="Demo views by published piece">
            {measuredPieces.map((piece, index) => (
              <div key={piece.id} title={`${piece.title}: ${piece.publishedMetrics!.views.toLocaleString()} demo views`}>
                <span style={{ height: `${Math.max(14, (piece.publishedMetrics!.views / maxViews) * 100)}%` }}/>
                <small>{index + 1}</small>
              </div>
            ))}
          </div>
          <p>Each bar is a published piece. These stable sample values demonstrate how connected analytics could look later.</p>
        </Card>
      )}
      <Card className="home-today">
        <div className="card-heading">
          <div><span className="card-kicker">Today</span><h3>{formatLongDate(today)}</h3></div>
          <CalendarDays size={18} />
        </div>
        {todayItems.length ? todayItems.map((item) => (
          <button key={item.milestone.id} className="agenda-row" onClick={() => navigate(item.route)}>
            <i style={{ background: TYPE_COLOR[item.milestone.type] }} />
            <div>
              <strong>{item.milestone.title}</strong>
              <small>{item.milestone.minutes} min</small>
            </div>
            <span>{item.done ? <Check size={15} /> : <Clock3 size={15} />}</span>
          </button>
        )) : (
          <div className="mini-empty">
            <Sparkles size={18} />
            <span>Nothing scheduled today. Your next move is ready when you are.</span>
          </div>
        )}
      </Card>

      <Card className="home-piece">
        <span className="card-kicker">In production</span>
        {view.piece ? <>
          <h3>{view.piece.title}</h3>
          <p>{view.piece.format}</p>
          <ul className="piece-checklist">
            <li className={view.piece.draft.trim().split(/\s+/).filter(Boolean).length >= 40 ? "done" : ""}>
              <Check size={13} /> Script written
            </li>
            <li className={view.piece.check ? "done" : ""}><Check size={13} /> Checked</li>
            <li className={view.piece.publishedAt ? "done" : ""}><Check size={13} /> Published</li>
          </ul>
          <Button variant="ghost" onClick={() => navigate(paths.studio)}>Open the Studio <ArrowRight size={14} /></Button>
        </> : <>
          <h3>Nothing yet</h3>
          <p>Choose an angle in your Vault and it appears here.</p>
          <Button variant="ghost" onClick={() => navigate(paths.ideas)}>Open the Vault <ArrowRight size={14} /></Button>
        </>}
      </Card>

      <SkillProfile takes={state.practice} onPractise={() => navigate(paths.practice)} />

      <Card className="home-vault">
        <span className="card-kicker">Your Vault</span>
        <h3>{state.ideas.filter((idea) => idea.status === "captured").length} ready to make</h3>
        <p>{state.ideas.length} captured in total · {view.published} published</p>
        <Button variant="ghost" onClick={() => navigate(paths.ideas)}>Capture something <ArrowRight size={14} /></Button>
      </Card>
    </div>
    {recoveryOpen && (
      <RecoveryDialog state={state} mode={recoveryMode} onMode={setRecoveryMode} onClose={() => setRecoveryOpen(false)} onApply={(changes, deferredIds, recoveredDates) => {
        dispatch({ type: "applySchedule", changes: changes.map((item) => ({ milestoneId: item.milestoneId, date: item.to })), deferredIds, recoveredDates });
        setRecoveryOpen(false);
      }}/>
    )}
  </div>;
}

function compactNumber(value: number) {
  return new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

function RecoveryDialog({ state, mode, onMode, onClose, onApply }: {
  state: ReturnType<typeof useCompass>["state"];
  mode: "move" | "lighten";
  onMode: (mode: "move" | "lighten") => void;
  onClose: () => void;
  onApply: (changes: ReturnType<typeof previewCascade>["changes"], deferredIds: string[], recoveredDates: string[]) => void;
}) {
  const view = useMemo(() => snapshot(state), [state]);
  const first = view.overdue[0];
  if (!first) return null;
  const today = new Date();
  const targetDate = upcomingWorkingDays(state.profile!.days, 1, addDays(today, -1))[0] ?? isoDate(today);
  const maxDate = isoDate(addDays(new Date(state.cycle!.endsAt), -1));
  const doneIds = new Set(view.states.filter((item) => item.done).map((item) => item.milestone.id));
  const preview = previewCascade({ milestones: state.cycle!.milestones, doneIds, profile: state.profile!, milestoneId: first.milestone.id, targetDate, maxDate, lighten: mode === "lighten" });
  const recoveredDates = [...new Set(view.overdue.map((item) => item.milestone.scheduledFor).filter((date): date is string => Boolean(date)))];

  return createPortal(<div className="modal-backdrop" data-creator-theme={state.profile?.theme ?? "other"} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="modal modal--wide recovery-dialog" role="dialog" aria-modal="true" aria-labelledby="recovery-title">
      <header className="modal__head"><h2 id="recovery-title">Build your comeback plan</h2><button onClick={onClose} aria-label="Close"><X size={17}/></button></header>
      <div className="modal__body">
        <p className="modal-lead"><strong>{view.overdue.length} task{view.overdue.length === 1 ? "" : "s"} slipped.</strong> Choose how much the next part of the cycle should carry.</p>
        <div className="recovery-options">
          <button className={mode === "move" ? "selected" : ""} onClick={() => onMode("move")}><CalendarDays size={18}/><span><strong>Move the connected plan</strong><small>Keep every task and reflow the sequence from {formatDay(targetDate)}.</small></span></button>
          <button className={mode === "lighten" ? "selected" : ""} onClick={() => onMode("lighten")}><LifeBuoy size={18}/><span><strong>Make the cycle lighter</strong><small>Keep required work and remove remaining optional tasks.</small></span></button>
        </div>
        {preview.error ? <p className="schedule-error"><AlertTriangle size={15}/>{preview.error}</p> : <div className="recovery-summary"><strong>{preview.changes.length} schedule changes</strong><span>{preview.deferredIds.length ? `${preview.deferredIds.length} optional task${preview.deferredIds.length === 1 ? "" : "s"} removed · ` : ""}{recoveredDates.length} missed day{recoveredDates.length === 1 ? "" : "s"} protected</span></div>}
        <div className="schedule-change-list">{preview.changes.slice(0, 7).map((change) => <div key={change.milestoneId}><span>{change.title}</span><small>{change.from ? formatDay(change.from) : "Unscheduled"} <ArrowRight size={11}/> {change.to ? formatDay(change.to) : "Removed"}</small></div>)}</div>
        {preview.changes.length > 7 && <p className="recovery-more">+{preview.changes.length - 7} later changes</p>}
        <div className="modal-actions"><Button variant="ghost" onClick={onClose}>Not now</Button><Button disabled={Boolean(preview.error)} onClick={() => onApply(preview.changes, preview.deferredIds, recoveredDates)}>Use this comeback plan</Button></div>
      </div>
    </section>
  </div>, document.body);
}

/**
 * Delivery skill across the six dimensions, and how far it has moved.
 *
 * A dumbbell rather than a radar: radar area grows with the square of the value
 * and its axis order implies an adjacency that does not exist, so it flatters
 * and misleads at once. Position on a shared 0–100 track reads exactly, and one
 * mark carries both the level *and* the change.
 *
 * Colour does the same work as the shape: the first take is neutral because it
 * is history, the latest is brand purple because it is now. Validated at ΔE 22
 * normal-vision and 21.3 under protanopia, with both ends direct-labelled so
 * identity never rests on colour alone.
 */
function SkillProfile({ takes, onPractise }: { takes: PracticeTake[]; onPractise: () => void }) {
  if (takes.length === 0) {
    return (
      <Card className="skill-card">
        <span className="card-kicker">Delivery skill</span>
        <EmptyState
          icon={<Mic size={20} />}
          title="No takes yet"
          body="Record one private rehearsal and your skill profile appears here — six dimensions, scored."
          action={<Button variant="ghost" onClick={onPractise}>Open the Studio <ArrowRight size={14} /></Button>}
        />
      </Card>
    );
  }

  const latest = takes[0];
  const first = takes[takes.length - 1];
  const hasMovement = takes.length > 1;

  return (
    <Card className="skill-card">
      <div className="skill-card__head">
        <div>
          <span className="card-kicker">Delivery skill</span>
          <h3>Across {takes.length} {takes.length === 1 ? "take" : "takes"}</h3>
        </div>
        <div className="skill-card__score">
          <strong>{latest.overall}</strong><small>/100</small>
        </div>
      </div>

      <div className="skill-rows">
        {SCORE_LABELS.map(({ key, label, hint }) => {
          const now = latest.scores[key];
          const then = first.scores[key];
          const delta = now - then;
          const lo = Math.min(now, then);
          const hi = Math.max(now, then);
          return (
            <div className="skill-row" key={key} title={`${label}: ${now}/100. ${hint}.`}>
              <span className="skill-row__label">{label}</span>
              <div className="skill-row__track">
                {hasMovement && (
                  <i className="skill-row__span" style={{ left: `${lo}%`, width: `${hi - lo}%` }} />
                )}
                {hasMovement && <i className="skill-row__then" style={{ left: `${then}%` }} />}
                <i className="skill-row__now" style={{ left: `${now}%` }} />
              </div>
              <span className="skill-row__value">
                {now}
                {hasMovement && delta !== 0 && (
                  <em className={delta > 0 ? "up" : "down"}>{delta > 0 ? "+" : ""}{delta}</em>
                )}
              </span>
            </div>
          );
        })}
      </div>

      <div className="skill-card__foot">
        {hasMovement ? (
          <span className="skill-legend">
            <i className="is-then" /> take 1
            <i className="is-now" /> take {takes.length}
          </span>
        ) : (
          <span className="skill-legend skill-legend--single">One take so far — record another to see movement.</span>
        )}
        <button onClick={onPractise}>Practise <ArrowRight size={13} /></button>
      </div>
    </Card>
  );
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
