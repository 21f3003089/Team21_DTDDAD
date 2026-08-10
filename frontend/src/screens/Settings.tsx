import { ArrowLeft, Check, Instagram, Leaf, Save, Sparkles, Youtube } from "lucide-react";
import type { FormEvent, ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Card, ErrorBanner, PageHeader } from "../components/ui";
import { useProfileSettings } from "../hooks/useProfileSettings";
import { paths } from "../routes";
import type { MutationEnvelope, Profile } from "../types";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/**
 * Everything onboarding collected, editable.
 *
 * Onboarding has always ended with "You can adjust all of this later." It was
 * not true: `saveProfile` was called exactly once, nothing routed back to
 * onboarding afterwards, and there was no settings screen — so niche, platform,
 * goal, available time and working days were frozen for good.
 *
 * Saving here deliberately does NOT regenerate the roadmap. Changing which days
 * you are free must not cost you the progress you have already made; it changes
 * where *future* work is suggested, which the scheduler reads on the next
 * reschedule or plan.
 */
export function Settings({ profile, applyMutation, onProfileChange }: {
  profile: Profile;
  applyMutation: (envelope: MutationEnvelope) => void;
  onProfileChange: (profile: Profile) => void;
}) {
  const navigate = useNavigate();
  const { form, update, toggleDay, submit, dirty, saved, saving, error, clearError } =
    useProfileSettings(profile, applyMutation, onProfileChange);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void submit();
  }

  return <>
    <PageHeader
      eyebrow="Your setup"
      title="Adjust how Creator Compass works for you."
      description="Changing your workload or working days shapes future suggestions. Your progress, coins and badges stay exactly as they are."
      action={<Button variant="ghost" onClick={() => navigate(paths.roadmap)}><ArrowLeft size={16} /> Back to roadmap</Button>}
    />
    <form className="settings-form" onSubmit={handleSubmit}>
      <ErrorBanner message={error} onClose={clearError} />

      <Card>
        <span className="card-kicker">Direction</span>
        <label className="field"><span>What do you create about?</span>
          <input value={form.niche} onChange={(event) => update("niche", event.target.value)} />
        </label>
        <label className="field"><span>Your goal</span>
          <input value={form.goal} onChange={(event) => update("goal", event.target.value)} />
        </label>
        <fieldset><legend>Where are you now?</legend><div className="option-grid">
          <Option selected={form.level === "Beginner"} onClick={() => update("level", "Beginner")} icon={<Sparkles />} title="Beginner" detail="Planning a first publish" />
          <Option selected={form.level === "Posted a few times"} onClick={() => update("level", "Posted a few times")} icon={<Leaf />} title="Posted a few times" detail="Building consistency" />
        </div></fieldset>
        <fieldset><legend>Main platform</legend><div className="option-grid">
          <Option selected={form.platform === "Instagram"} onClick={() => update("platform", "Instagram")} icon={<Instagram />} title="Instagram" detail="Posts & Reels" />
          <Option selected={form.platform === "YouTube"} onClick={() => update("platform", "YouTube")} icon={<Youtube />} title="YouTube" detail="Videos & Shorts" />
        </div></fieldset>
      </Card>

      <Card>
        <span className="card-kicker">Your week</span>
        <p className="settings-hint">The planner only suggests slots on the days you pick here, and sizes blocks to the time you have.</p>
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
        {form.days.length === 0 && <p className="goal-feedback warning">Pick at least one day, or the planner has nowhere to put your work.</p>}
      </Card>

      <div className="settings-footer">
        {saved && <span className="settings-saved"><Check size={15} /> Saved</span>}
        <Button loading={saving} disabled={!dirty || form.days.length === 0}><Save size={16} /> Save changes</Button>
      </div>
    </form>
  </>;
}

function Option({ selected, onClick, icon, title, detail }: {
  selected: boolean; onClick: () => void; icon: ReactNode; title: string; detail: string;
}) {
  return <button type="button" className={`option ${selected ? "selected" : ""}`} onClick={onClick} aria-pressed={selected}>
    {icon}<strong>{title}</strong><small>{detail}</small>
  </button>;
}
