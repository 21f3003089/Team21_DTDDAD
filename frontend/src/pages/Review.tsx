import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight, Award, CheckCircle2, Coins, Flame, Lightbulb, Mic,
  Rocket, Settings2, ShieldCheck, Trophy,
} from "lucide-react";
import { Button, Card, Modal, PageHeader } from "../components/ui";
import { GoalFeedback, goalQuality, exceedsOneCycle } from "./Onboarding";
import { badges, coins, streak } from "../store/rewards";
import { useCompass } from "../store/store";
import { snapshot } from "../store/selectors";
import { PLATFORM_FORMAT, PLATFORM_FORMAT_ONE } from "../data/themes";
import { paths } from "../routes";

/**
 * The end of a cycle.
 *
 * Three things happen here, in this order deliberately: what you did, what you
 * keep, and what's next. The middle one matters most — starting again is the
 * only action in the app that *feels* destructive, and it is not, so the counts
 * prove it rather than a sentence promising it.
 *
 * The next goal is pre-filled from what actually shipped, not from last month's
 * ambition. Someone who published two is offered three, not the four they
 * missed.
 */

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function Review() {
  const navigate = useNavigate();
  const { state, dispatch } = useCompass();
  const view = useMemo(() => snapshot(state), [state]);

  const profile = state.profile!;
  const cycle = state.cycle!;
  const status = view.status!;

  const published = view.published;
  const suggested = published > 0
    ? `Publish ${published + 1} ${PLATFORM_FORMAT[profile.platform]} about ${profile.niche} this month`
    : `Publish 1 ${PLATFORM_FORMAT_ONE[profile.platform]} about ${profile.niche} this month`;

  const [goal, setGoal] = useState(suggested);
  const [days, setDays] = useState<string[]>(profile.days);
  const [hoursByDay, setHoursByDay] = useState<Record<string, number>>(profile.hoursByDay ?? Object.fromEntries(profile.days.map((day) => [day, Math.max(.5, profile.hoursPerWeek / profile.days.length)])));
  const [confirmNext, setConfirmNext] = useState(false);

  const requiredStates = view.states.filter((item) => item.milestone.required);
  const done = requiredStates.filter((item) => item.done).length;
  const total = requiredStates.length;
  const remaining = total - done;

  const takes = state.practice;
  const bestTake = takes.length ? Math.max(...takes.map((take) => take.overall)) : null;
  const firstTake = takes.length ? takes[takes.length - 1].overall : null;
  const checks = state.pieces.filter((piece) => piece.check);
  const bestCheck = checks.length ? Math.max(...checks.map((piece) => piece.check!.overall)) : null;

  // Days worked, bounded to this cycle so an older history cannot inflate it.
  const startedAt = cycle.startedAt.slice(0, 10);
  const daysWorked = new Set(
    state.events.filter((event) => event.at.slice(0, 10) >= startedAt).map((event) => event.at.slice(0, 10)),
  ).size;
  const daysPlanned = Math.max(1, Math.round(profile.days.length * (status.dayOfCycle / 7)));

  const canStart = goal.trim().length >= 4 && !exceedsOneCycle(goal) && days.length > 0 && days.every((day) => (hoursByDay[day] ?? 0) > 0);

  function toggleDay(day: string) {
    setDays((current) => current.includes(day) ? current.filter((item) => item !== day) : [...current, day]);
    setHoursByDay((current) => ({ ...current, [day]: current[day] || 1 }));
  }

  function startNext() {
    setConfirmNext(true);
  }

  function confirmStart() {
    dispatch({ type: "startCycle", goal: goal.trim(), days, hoursByDay: Object.fromEntries(days.map((day) => [day, hoursByDay[day]])) });
    navigate(paths.home);
  }

  return <div className="review">
    <PageHeader
      eyebrow={`Cycle ${cycle.number} · complete`}
      title={status.workDone ? "You finished all four weeks." : "Your four weeks are up."}
      description={status.workDone
        ? "Every required milestone is done. Here is what that took."
        : "Unfinished milestones are not a debt — they are information for the next four weeks."}
      action={<div className="reward-pill"><Trophy size={17} /> {done}/{total} milestones</div>}
    />

    <section className="review-stats">
      <Stat icon={<Rocket />} value={published} label={published === 1 ? "piece published" : "pieces published"} />
      <Stat icon={<Mic />} value={takes.length} label={takes.length === 1 ? "practice take" : "practice takes"} />
      <Stat icon={<Flame />} value={daysWorked} label={`days worked of ${daysPlanned} planned`} />
      <Stat icon={<Coins />} value={`+${coins(state)}`} label="coins earned" />
    </section>

    <div className="review-layout">
      <div className="review-main">
        <Card className="review-goal">
          <span className="card-kicker">The goal you set</span>
          <blockquote>{cycle.goal}</blockquote>
          <p className="review-goal__note">
            <ShieldCheck size={15} />
            <span>
              Only you can say whether you got there — Creator Compass counts the work, not the outcome.
              What it can tell you is that you published <strong>{published}</strong>{" "}
              {published === 1 ? "piece" : "pieces"} and finished <strong>{done}</strong> of{" "}
              <strong>{total}</strong> milestones.
            </span>
          </p>
        </Card>

        {!status.workDone && remaining > 0 && (
          <Card className="review-open">
            <span className="card-kicker">Still open</span>
            <h3>{remaining} milestone{remaining === 1 ? "" : "s"} unfinished — and still yours</h3>
            <p>
              Nothing is locked or lost. Finish them at your own pace, or start the next four weeks and
              let this month's real pace shape the plan. Either is a good answer.
            </p>
            <Button variant="ghost" onClick={() => navigate(paths.plan)}>Back to the plan <ArrowRight size={15} /></Button>
          </Card>
        )}

        {takes.length >= 2 && (
          <Card className="review-practice">
            <span className="card-kicker">Your delivery</span>
            <h3>{firstTake} → {bestTake}</h3>
            <p>
              {bestTake! > firstTake!
                ? `Your best take scored ${bestTake! - firstTake!} points higher than your first. That gap is the month's real result — it is the only number here that came purely from practice.`
                : "Scores moved around rather than up. That is normal over four weeks; the takes themselves are the point."}
            </p>
          </Card>
        )}

        <Card className="review-detail">
          <span className="card-kicker">The rest of it</span>
          <ul className="review-detail__list">
            <li><Lightbulb size={16} /> <span><strong>{state.ideas.length}</strong> ideas captured · <strong>{state.ideas.filter((idea) => idea.status === "published").length}</strong> made</span></li>
            <li><Mic size={16} /> <span><strong>{takes.length}</strong> private takes{bestTake !== null && <> · best <strong>{bestTake}</strong></>}</span></li>
            <li><ShieldCheck size={16} /> <span><strong>{checks.length}</strong> pre-publish checks{bestCheck !== null && <> · best draft <strong>{bestCheck}</strong></>}</span></li>
            <li><CheckCircle2 size={16} /> <span><strong>{state.reflections.length}</strong> reflections written</span></li>
          </ul>
          {badges(state).length > 0 && (
            <div className="review-badges">
              <span className="card-kicker">Badges you hold</span>
              <div>{badges(state).map((badge) => <span key={badge.name}><Award size={14} /> {badge.name}</span>)}</div>
            </div>
          )}
        </Card>
      </div>

      <aside className="review-next">
        <Card className="review-next__card">
          <span className="card-kicker">Cycle {cycle.number + 1}</span>
          <h2>Set your goal for next month</h2>
          <p className="review-next__hint">
            Scaled from what you actually published, not from what you hoped for last time. Change it freely.
          </p>

          <label className="field">
            <span className="field-label">Next month's goal</span>
            <input value={goal} maxLength={180} onChange={(event) => setGoal(event.target.value)} />
          </label>
          <GoalFeedback quality={goalQuality(goal)} />

          <fieldset>
            <legend>Which days can you create?</legend>
            <div className="day-grid">
              {DAYS.map((day) => (
                <button
                  type="button" key={day} className={days.includes(day) ? "selected" : ""}
                  onClick={() => toggleDay(day)}
                >
                  <span>{day[0]}</span><small>{day}</small>
                </button>
              ))}
            </div>
          </fieldset>
          {days.length === 0 && <p className="goal-feedback warning">Pick at least one day.</p>}

          {days.length > 0 && <fieldset>
            <legend>Hours available on each creation day</legend>
            <div className="availability-grid">
              {DAYS.filter((day) => days.includes(day)).map((day) => <label key={day}>
                <span>{day}</span><input type="number" min="0.5" max="16" step="0.5" value={hoursByDay[day] ?? 1} onChange={(event) => setHoursByDay((current) => ({ ...current, [day]: Number(event.target.value) }))}/><small>hours</small>
              </label>)}
            </div>
            <small className="field-note"><strong>{days.reduce((sum, day) => sum + (hoursByDay[day] || 0), 0)} hours total per week.</strong></small>
          </fieldset>}

          <Button disabled={!canStart} onClick={startNext}>
            Preview cycle {cycle.number + 1} <ArrowRight size={16} />
          </Button>

          <button className="review-change" onClick={() => navigate(paths.settings)}>
            <Settings2 size={14} /> Changing what you create about? Adjust your direction first
          </button>
        </Card>

        <Card className="review-keep">
          <span className="card-kicker">What you keep</span>
          <p>Starting a new cycle builds a fresh plan. It does not touch any of this.</p>
          <ul>
            <li><strong>{coins(state)}</strong> coins</li>
            <li><strong>{streak(state)}</strong> day rhythm</li>
            <li><strong>{badges(state).length}</strong> badges</li>
            <li><strong>{state.ideas.length}</strong> ideas in your Vault</li>
            <li><strong>{published}</strong> published {published === 1 ? "piece" : "pieces"}</li>
          </ul>
        </Card>
      </aside>
    </div>
    {confirmNext && <Modal title={`Ready to build cycle ${cycle.number + 1}?`} onClose={() => setConfirmNext(false)}>
      <p className="modal-lead">Confirm the inputs Creator Compass will use. The generated plan opens on Today with one clear next action.</p>
      <div className="cycle-preview-summary">
        <div><span>Goal</span><strong>{goal}</strong></div>
        <div><span>Platforms</span><strong>{(profile.platforms ?? [profile.platform]).join(" + ")} · {profile.platformStrategy ?? `${profile.platform}-first`}</strong></div>
        <div><span>Creation week</span><strong>{days.map((day) => `${day} ${hoursByDay[day]}h`).join(" · ")}</strong></div>
        <div><span>Total capacity</span><strong>{days.reduce((sum, day) => sum + (hoursByDay[day] || 0), 0)} hours per week</strong></div>
      </div>
      <div className="modal-actions"><Button variant="ghost" onClick={() => setConfirmNext(false)}>Keep editing</Button><Button onClick={confirmStart}>Build it and open Today <ArrowRight size={15}/></Button></div>
    </Modal>}
  </div>;
}

function Stat({ icon, value, label }: { icon: React.ReactNode; value: React.ReactNode; label: string }) {
  return <Card className="review-stat">{icon}<strong>{value}</strong><span>{label}</span></Card>;
}
