import {
  AlertCircle, ArrowLeft, Check, CheckCircle2, Instagram, Leaf, RefreshCw,
  Lock, Repeat, RotateCcw, Save, Sparkles, Trophy, Youtube,
} from "lucide-react";
import type { FormEvent, ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Card, ErrorBanner, PageHeader } from "../components/ui";
import { goalQuality, LEVELS, NICHE_DETAIL_LIMIT, OTHER_THEME } from "../hooks/useOnboarding";
import { useProfileSettings } from "../hooks/useProfileSettings";
import { paths } from "../routes";
import type { CycleStatus, MutationEnvelope, Profile, Project, Theme } from "../types";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/**
 * Everything onboarding collected, editable — and honest about consequences.
 *
 * Onboarding ends with "you can adjust all of this later", which was false for a
 * long time: there was no settings screen and no route back. Once there was one,
 * it asked different questions than onboarding had, and it changed everything
 * silently — switching platform left an active project full of "design the
 * slides" blocks after you had moved to video.
 *
 * So this mirrors onboarding's questions exactly, and recognises two tiers of
 * change. Adjusting your week is forward-only. Changing your direction makes the
 * roadmap describe the wrong subject, so saving regenerates it in the same
 * action — asking the creator to press a second "rebuild" button would be the
 * app delegating its own housekeeping. The one thing it does ask about is work
 * already in flight, because only the creator can decide that.
 */
export function Settings({ profile, themes, projects, cycle, applyMutation, onProfileChange }: {
  profile: Profile;
  themes: Theme[];
  projects: Project[];
  cycle: CycleStatus | null;
  applyMutation: (envelope: MutationEnvelope) => void;
  onProfileChange: (profile: Profile) => void;
}) {
  const navigate = useNavigate();
  const {
    form, niche, update, setDetail, toggleDay, submit,
    changed, canSave, saved, impact, selectedTheme, directionSettled, startNewCycle,
    saving, startingCycle, error, clearError,
  } = useProfileSettings(profile, themes, projects, cycle, applyMutation, onProfileChange);
  const quality = goalQuality(form.goal);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void submit();
  }

  return <>
    <PageHeader
      eyebrow="Your setup"
      title="Adjust how Creator Compass works for you."
      description="Your progress, coins, badges and published work are never affected by anything on this page."
      action={<Button variant="ghost" onClick={() => navigate(paths.roadmap)}><ArrowLeft size={16} /> Back to roadmap</Button>}
    />

    <form className="settings-form" onSubmit={handleSubmit}>
      <ErrorBanner message={error} onClose={clearError} />

      <div className="settings-grid">
        <Card className="settings-card">
          <span className="card-kicker">Direction</span>
          <p className="settings-hint">What you make, and where you publish it.</p>
          {directionSettled && cycle && <p className="settings-lock">
            <Lock size={14} />
            <span>
              You are on <strong>day {cycle.dayOfCycle} of {cycle.cycleDays}</strong>. Your direction is settled
              for the rest of this cycle — four weeks only means something if it holds. Your week below stays
              editable, and you can start a fresh cycle at any time.
            </span>
          </p>}
          <fieldset className="settings-direction" disabled={directionSettled}>

          <label className="field">
            <span>What do you create about?</span>
            <select value={form.theme ?? ""} onChange={(event) => update("theme", event.target.value)}>
              <option value="" disabled>Choose a theme…</option>
              {themes.map((theme) => <option key={theme.id} value={theme.id}>{theme.label}</option>)}
            </select>
            {selectedTheme && <small className="field-note">{selectedTheme.examples}</small>}
          </label>

          <label className="field">
            <span>
              Anything more specific? <em className="field-optional">{form.theme === OTHER_THEME ? "required" : "optional"}</em>
            </span>
            <input
              value={form.nicheDetail ?? ""}
              maxLength={NICHE_DETAIL_LIMIT}
              placeholder="e.g. for first-time earners"
              onChange={(event) => setDetail(event.target.value)}
            />
            <small className="field-note">{(form.nicheDetail ?? "").length}/{NICHE_DETAIL_LIMIT} · saved as “{niche || "—"}”</small>
          </label>

          <fieldset><legend>Where are you now?</legend><div className="option-grid option-grid--three">
            {LEVELS.map((level, index) => (
              <Option
                key={level.value}
                selected={form.level === level.value}
                onClick={() => update("level", level.value)}
                icon={[<Sparkles key="a" />, <Leaf key="b" />, <Repeat key="c" />][index]}
                title={level.value}
                detail={level.detail}
              />
            ))}
          </div></fieldset>

          <fieldset><legend>Main platform</legend><div className="option-grid">
            <Option selected={form.platform === "Instagram"} onClick={() => update("platform", "Instagram")} icon={<Instagram />} title="Instagram" detail="Posts & Reels" />
            <Option selected={form.platform === "YouTube"} onClick={() => update("platform", "YouTube")} icon={<Youtube />} title="YouTube" detail="Videos & Shorts" />
          </div></fieldset>
          {changed("platform") && <p className="goal-feedback warning">
            <AlertCircle size={14} /> Changing platform changes the formats your plans are built from.
          </p>}
          </fieldset>
        </Card>

        <Card className="settings-card">
          <span className="card-kicker">Your week</span>
          <p className="settings-hint">
            The planner only suggests slots on the days you pick, and sizes blocks to the time you have.
            Changes apply to future scheduling — nothing already on your calendar moves.
          </p>

          <div className="field-row">
            <label className="field"><span>Weekly pace</span>
              <select value={form.time} onChange={(event) => update("time", event.target.value)}>
                <option>3 hours / week</option><option>5 hours / week</option><option>30 minutes / day</option>
              </select>
            </label>
            <label className="field"><span>Publishing feels…</span>
              <select value={form.confidence} onChange={(event) => update("confidence", event.target.value)}>
                <option>Nervous, but ready</option><option>Unsure where to start</option><option>Comfortable, need consistency</option>
              </select>
            </label>
          </div>

          <fieldset><legend>Days that usually work</legend>
            <div className="day-grid">{DAYS.map((day) => <button
              type="button" key={day}
              className={form.days.includes(day) ? "selected" : ""}
              onClick={() => toggleDay(day)}
            ><span>{day[0]}</span><small>{day}</small></button>)}</div>
          </fieldset>
          {form.days.length === 0 && <p className="goal-feedback warning">
            <AlertCircle size={14} /> Pick at least one day, or the planner has nowhere to put your work.
          </p>}

          <label className="field"><span>Set your goal for next month</span>
            <input value={form.goal} onChange={(event) => update("goal", event.target.value)} />
          </label>
          {quality === "reach" && <p className="goal-feedback warning"><AlertCircle size={14} /> Views and followers are not fully controllable. Try a publishing or drafting target instead.</p>}
          {quality === "too-long" && <p className="goal-feedback warning"><AlertCircle size={14} /> Plans are built one month at a time. Scale this down to what you can finish in four weeks.</p>}
          {quality === "needs-number" && <p className="goal-feedback"><AlertCircle size={14} /> Add a realistic quantity to make this trackable.</p>}
          {quality === "measurable" && <p className="goal-feedback success"><CheckCircle2 size={14} /> Measurable and within your control.</p>}
        </Card>
      </div>

      {/* A disclosure, not a menu. Saving keeps the app consistent with itself;
          the only genuine question is what to do with work already in flight. */}
      {impact.roadmapStale && <Card className="impact-card">
        <span className="card-kicker">What saving will do</span>
        <ul className="impact-list">
          <li className="keep"><Check size={15} /> <span><strong>Kept</strong> — coins, streak, badges, published work, and everything in your Vault.</span></li>
          <li className="stale"><RefreshCw size={15} /> <span>
            <strong>Rebuilt</strong> — your four-week roadmap, so it describes {niche || "your new direction"} on {form.platform} instead of
            {" "}{profile.niche} on {profile.platform}. Milestones you have already completed stay in your history.
          </span></li>
          {impact.conflictingProject && (
            <li className="conflict"><AlertCircle size={15} /> <span>
              <strong>Left alone, and worth a look</strong> — “{impact.conflictingProject.title}” is still in flight and was
              planned as {profile.platform} work. Finish it or pause it from the Planner when you are ready.
            </span></li>
          )}
        </ul>
      </Card>}

      <div className="settings-footer">
        {saved && <span className="settings-saved"><Check size={15} /> Saved</span>}
        <Button loading={saving} disabled={!canSave}>
          <Save size={16} /> {impact.roadmapStale ? "Save and rebuild my plan" : "Save changes"}
        </Button>
      </div>

      {/* The door out of a settled direction. Named for what it actually does,
          with the consequence stated, so it is a decision rather than a trap. */}
      {cycle && <Card className="cycle-card">
        <span className="card-kicker">Cycle {cycle.cycleNumber}</span>
        <div className="cycle-card__body">
          <div>
            <h3>{cycle.needsReview ? "This cycle is finished" : `Day ${cycle.dayOfCycle} of ${cycle.cycleDays}`}</h3>
            <p>
              {cycle.needsReview
                ? "Four weeks are up. The review shows what you did and sets next month's goal from it."
                : `${cycle.daysRemaining} days left. Starting a new cycle now ends this one early and rebuilds your plan — your coins, streak, badges, published work and Vault all stay.`}
            </p>
          </div>
          {/* A finished cycle goes through the review rather than straight to a
              new roadmap: starting blind from here would skip the recalibration
              that is the whole point of an ending. */}
          {cycle.needsReview
            ? <Button type="button" onClick={() => navigate(paths.review)}>
                <Trophy size={16} /> See how it went
              </Button>
            : <Button type="button" variant="ghost" loading={startingCycle} onClick={() => void startNewCycle()}>
                <RotateCcw size={16} /> End this cycle and start a new one
              </Button>}
        </div>
      </Card>}
    </form>
  </>;
}

function Option({ selected, onClick, icon, title, detail }: {
  selected: boolean; onClick: () => void; icon: ReactNode; title: string; detail: string;
}) {
  return <button type="button" className={`option ${selected ? "selected" : ""}`} onClick={onClick} aria-pressed={selected}>
    <span className="option__icon">{icon}</span>
    <span><strong>{title}</strong><small>{detail}</small></span>
    <i />
  </button>;
}
