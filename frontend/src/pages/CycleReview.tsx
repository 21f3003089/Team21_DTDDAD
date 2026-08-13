import {
  AlertCircle, ArrowRight, Award, CheckCircle2, Coins, Flame, Lightbulb,
  Mic, Rocket, Settings2, ShieldCheck, Trophy,
} from "lucide-react";
import type { FormEvent, ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Card, ErrorBanner, PageHeader } from "../components/ui";
import { useCycleReview } from "../hooks/useCycleReview";
import { paths } from "../routes";
import type { CarriedForward, CycleReview as Review, MutationEnvelope, Profile } from "../types";

/**
 * The end of a four-week cycle.
 *
 * The app had no ending. A creator who finished all twelve milestones fell
 * through to "capture your first idea" — the same empty-state prompt a brand
 * new account sees — so a month of work closed with the interface behaving as
 * though nothing had happened.
 *
 * Three things happen here, in this order deliberately:
 *
 * 1. **What you did.** Read from the event log, and only things the creator
 *    controlled. No views, no followers. The one figure that would flatter and
 *    mean nothing is the one figure that is absent.
 * 2. **What you keep.** Starting again is the one action in the app that feels
 *    destructive. It is not, and the counts prove it rather than promising it.
 * 3. **What's next.** The goal is pre-filled from what actually shipped, not
 *    from last month's ambition — someone who published twice is offered
 *    three, not the four they missed. The working days come along too, because
 *    the honest lesson of a cycle is usually about the week, not the target.
 */
export function CycleReview({ review, profile, carriedForward, applyMutation }: {
  review: Review;
  profile: Profile | null;
  carriedForward: CarriedForward;
  applyMutation: (envelope: MutationEnvelope) => void;
}) {
  const navigate = useNavigate();
  const {
    goal, setGoal, days, toggleDay, allDays,
    quality, canStart, pacing, startNextCycle, starting, error, clearError,
  } = useCycleReview(review, profile, applyMutation);

  const finished = review.reason === "finished";
  const remaining = review.milestones.total - review.milestones.done;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (await startNextCycle()) navigate(paths.roadmap);
  }

  return <div className="cycle-review">
    <PageHeader
      eyebrow={`Cycle ${review.cycleNumber} · complete`}
      title={finished ? "You finished all four weeks." : "Your four weeks are up."}
      description={finished
        ? "Every milestone on your roadmap is done. Here is what that took."
        : `You reached the end of cycle ${review.cycleNumber}. Here is what you did in it — unfinished milestones are not a debt, they are information for the next four weeks.`}
      action={<div className="reward-pill"><Trophy size={17} /> {review.milestones.done}/{review.milestones.total} milestones</div>}
    />

    <ErrorBanner message={error} onClose={clearError} />

    <section className="review-stats">
      <Stat icon={<Rocket />} value={review.published} label={review.published === 1 ? "piece published" : "pieces published"} />
      <Stat icon={<CheckCircle2 />} value={`${review.weeks.done}/${review.weeks.total}`} label="weeks finished" />
      <Stat icon={<Flame />} value={review.days.worked} label={`days worked${review.days.planned ? ` of ${review.days.planned} planned` : ""}`} />
      <Stat icon={<Coins />} value={`+${review.coins}`} label="coins this cycle" />
    </section>

    <div className="review-layout">
      <div className="review-main">
        <Card className="review-goal-card">
          <span className="card-kicker">The goal you set</span>
          <blockquote>{review.goal || "No goal was recorded for this cycle."}</blockquote>
          {/* The app cannot verify a free-text goal, and pretending otherwise
              would be the one dishonest number on the page. It reports what it
              can count and leaves the judgement where it belongs. */}
          <p className="review-goal-note">
            <ShieldCheck size={15} />
            <span>
              Only you can say whether you got there — Creator Compass counts the work, not the outcome.
              What it can tell you is that you published <strong>{review.published}</strong> {review.published === 1 ? "piece" : "pieces"} and
              finished <strong>{review.milestones.done}</strong> of <strong>{review.milestones.total}</strong> milestones.
            </span>
          </p>
        </Card>

        {/* Day 28 closes the cycle; it does not close the work. Nothing locks,
            so the honest thing is to say so — otherwise "your four weeks are
            up" reads as a door shutting on unfinished milestones. */}
        {!finished && remaining > 0 && <Card className="review-open-card">
          <span className="card-kicker">Still open</span>
          <h3>{remaining} milestone{remaining === 1 ? "" : "s"} unfinished — and still yours</h3>
          <p>
            Nothing is locked or lost. Finish them at your own pace on the Roadmap, or start the next four
            weeks and let this month's real pace shape the plan. Either is a good answer.
          </p>
          <Button type="button" variant="ghost" onClick={() => navigate(paths.roadmap)}>
            Back to my roadmap <ArrowRight size={15} />
          </Button>
        </Card>}

        {pacing && <Card className={`review-pacing review-pacing--${pacing.tone}`}>
          <span className="card-kicker">Your week, in practice</span>
          <h3>{review.days.worked} of {review.days.planned} planned days</h3>
          <p>{pacing.message}</p>
        </Card>}

        <Card className="review-detail-card">
          <span className="card-kicker">The rest of it</span>
          <ul className="review-detail-list">
            <li><Lightbulb size={16} /> <span><strong>{review.ideas}</strong> {review.ideas === 1 ? "idea" : "ideas"} added to your Vault</span></li>
            <li><Mic size={16} /> <span>
              <strong>{review.practices.count}</strong> private {review.practices.count === 1 ? "practice take" : "practice takes"}
              {review.practices.bestScore !== null && <> · best delivery score <strong>{review.practices.bestScore}</strong></>}
            </span></li>
            <li><CheckCircle2 size={16} /> <span>
              <strong>{review.checks.count}</strong> pre-publish {review.checks.count === 1 ? "check" : "checks"}
              {review.checks.bestScore !== null && <> · best draft scored <strong>{review.checks.bestScore}</strong></>}
            </span></li>
          </ul>
          {review.badges.length > 0 && <div className="review-badges">
            <span className="card-kicker">Earned in these four weeks</span>
            <div>{review.badges.map((badge) => <span key={badge}><Award size={14} /> {badge}</span>)}</div>
          </div>}
        </Card>
      </div>

      <aside className="review-next">
        <form onSubmit={handleSubmit}>
          <Card className="review-next-card">
            <span className="card-kicker">Cycle {review.cycleNumber + 1}</span>
            <h2>Set your goal for next month</h2>
            <p className="review-next-hint">
              Scaled from what you actually published, not from what you hoped for last time. Change it freely.
            </p>

            <label className="field">
              <span className="field-label">Next month's goal</span>
              <input value={goal} maxLength={180} onChange={(event) => setGoal(event.target.value)} />
            </label>
            {quality === "reach" && <p className="goal-feedback warning"><AlertCircle size={14} /> Views and followers are not fully controllable. Try a publishing or drafting target instead.</p>}
            {quality === "too-long" && <p className="goal-feedback warning"><AlertCircle size={14} /> Plans are built one month at a time. Scale this down to what you can finish in four weeks.</p>}
            {quality === "needs-number" && <p className="goal-feedback"><AlertCircle size={14} /> Add a realistic quantity to make this trackable.</p>}
            {quality === "measurable" && <p className="goal-feedback success"><CheckCircle2 size={14} /> Measurable and within your control.</p>}

            <fieldset><legend>Days that usually work</legend>
              <div className="day-grid">{allDays.map((day) => <button
                type="button" key={day}
                className={days.includes(day) ? "selected" : ""}
                onClick={() => toggleDay(day)}
              ><span>{day[0]}</span><small>{day}</small></button>)}</div>
            </fieldset>
            {days.length === 0 && <p className="goal-feedback warning">
              <AlertCircle size={14} /> Pick at least one day, or the planner has nowhere to put your work.
            </p>}

            <Button loading={starting} disabled={!canStart}>
              Start cycle {review.cycleNumber + 1} <ArrowRight size={16} />
            </Button>

            {/* Changing subject entirely is a bigger decision than a new goal,
                so it gets a route rather than a field — but it must be reachable
                from here, because this is the moment people reconsider. */}
            <button type="button" className="review-change-direction" onClick={() => navigate(paths.settings)}>
              <Settings2 size={14} /> Changing what you create about? Adjust your direction first
            </button>
          </Card>
        </form>

        <Card className="review-keep-card">
          <span className="card-kicker">What you keep</span>
          <p>Starting a new cycle replaces your roadmap. It does not touch any of this.</p>
          <ul>
            <li><strong>{carriedForward.coins}</strong> coins</li>
            <li><strong>{carriedForward.streak}</strong> day rhythm</li>
            <li><strong>{carriedForward.badges}</strong> badges</li>
            <li><strong>{carriedForward.ideas}</strong> ideas in your Vault</li>
            <li><strong>{carriedForward.published}</strong> published {carriedForward.published === 1 ? "piece" : "pieces"}</li>
          </ul>
        </Card>
      </aside>
    </div>
  </div>;
}

function Stat({ icon, value, label }: { icon: ReactNode; value: ReactNode; label: string }) {
  return <Card className="review-stat">{icon}<strong>{value}</strong><span>{label}</span></Card>;
}
