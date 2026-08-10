import { AlertCircle, ArrowRight, CheckCircle2, Clock3, Dices, Instagram, Leaf, Sparkles, Target, Youtube } from "lucide-react";
import type { FormEvent, ReactNode } from "react";
import { useOnboarding } from "../hooks/useOnboarding";
import { Button, ErrorBanner } from "../components/ui";
import { RoadmapBuildOverlay } from "../components/RoadmapBuildOverlay";
import type { MutationEnvelope, Profile, Roadmap } from "../types";

const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function Onboarding({ onComplete }: {onComplete: (result: {profile: Profile; roadmap: Roadmap} & MutationEnvelope) => void}) {
  const {
    form, update, toggleDay, submit, quality,
    suggestions, generateSuggestions,
    saving, error, clearError, suggesting, suggestError, clearSuggestError,
  } = useOnboarding(onComplete);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit();
  }

  return (
    <div className="onboarding-layout">
      <aside className="onboarding-aside">
        <span className="eyebrow">A path made for you</span>
        <h1>Turn your ambition into a week that works.</h1>
        <p>We use your answers to shape task size, creative formats, and the kind of support you see.</p>
        {/* These are the stages of the journey, not steps of this form. The
            form is one screen; labelling it "Step 1 of 3" promised two more
            screens that never existed. */}
        <p className="onboarding-journey-label">What happens next</p>
        <ol><li className="active">You set your direction</li><li>We build your four-week roadmap</li><li>You take your first creator action</li></ol>
      </aside>
      <form className="onboarding-form" onSubmit={handleSubmit} aria-busy={saving}>
        {saving && <RoadmapBuildOverlay />}
        <fieldset className="onboarding-controls" disabled={saving}>
        <div className="form-heading"><span>Set your direction</span><h2>Tell us about your creating</h2><p>All of this stays editable in Settings—changing it later never costs you progress.</p></div>
        <ErrorBanner message={error} onClose={clearError} />
        <label className="field"><span>What do you create about?</span><input value={form.niche} onChange={(e) => update("niche", e.target.value)} /></label>
        <fieldset><legend>Where are you starting?</legend><div className="option-grid">
          <Option selected={form.level === "Beginner"} onClick={() => update("level", "Beginner")} icon={<Sparkles />} title="Beginner" detail="Planning a first publish" />
          <Option selected={form.level === "Posted a few times"} onClick={() => update("level", "Posted a few times")} icon={<Leaf />} title="Posted a few times" detail="Building consistency" />
        </div></fieldset>
        <fieldset><legend>Main platform</legend><div className="option-grid">
          <Option selected={form.platform === "Instagram"} onClick={() => update("platform", "Instagram")} icon={<Instagram />} title="Instagram" detail="Posts & Reels" />
          <Option selected={form.platform === "YouTube"} onClick={() => update("platform", "YouTube")} icon={<Youtube />} title="YouTube" detail="Videos & Shorts" />
        </div></fieldset>
        <div className="goal-field">
          <label className="field">
            <span>Your first achievable goal</span>
            <input required placeholder={`e.g. Publish 4 ${form.niche.trim() || "topic-specific"} ${form.platform === "YouTube" ? "videos" : "posts"} in 4 weeks`} value={form.goal} onChange={(e) => update("goal", e.target.value)} />
          </label>
          <p className="field-hint"><Target size={14} /> Use a number, a concrete output, and a four-week window. Choose something you control—not an audience result.</p>
          {quality === "reach" && <p className="goal-feedback warning"><AlertCircle size={14} /> Views and followers are not fully controllable. Try a publishing, drafting, or idea-backlog target instead.</p>}
          {quality === "needs-number" && <p className="goal-feedback"><AlertCircle size={14} /> Make this easier to track by adding a realistic quantity.</p>}
          {quality === "measurable" && <p className="goal-feedback success"><CheckCircle2 size={14} /> This gives the roadmap a measurable finish line.</p>}
          <div className="goal-suggestions" aria-label="Suggested goals">
            <button className="goal-inspiration" type="button" disabled={suggesting || form.niche.trim().length < 2} onClick={generateSuggestions}>
              <Dices size={15} /> {suggesting ? "Finding measurable goals…" : suggestions.length ? "Roll three new ideas" : "Give me three goal ideas"}
            </button>
            <ErrorBanner message={suggestError} onClose={clearSuggestError} />
            {suggestions.length > 0 && <div>
              {suggestions.map((suggestion) => (
                <button
                  type="button"
                  key={suggestion}
                  className={form.goal === suggestion ? "selected" : ""}
                  aria-pressed={form.goal === suggestion}
                  onClick={() => update("goal", suggestion)}
                >
                  {suggestion}
                </button>
              ))}
            </div>}
          </div>
        </div>
        <div className="field-row">
          <label className="field"><span>Time available</span><select value={form.time} onChange={(e) => update("time", e.target.value)}><option>3 hours / week</option><option>5 hours / week</option><option>30 minutes / day</option></select></label>
          <label className="field"><span>Publishing feels…</span><select value={form.confidence} onChange={(e) => update("confidence", e.target.value)}><option>Nervous, but ready</option><option>Unsure where to start</option><option>Comfortable, need consistency</option></select></label>
        </div>
        <fieldset><legend>Days that usually work</legend><div className="day-grid">{days.map((day) => <button type="button" key={day} className={form.days.includes(day) ? "selected" : ""} onClick={() => toggleDay(day)}><span>{day[0]}</span><small>{day}</small></button>)}</div></fieldset>
        <div className="form-footer"><span><Clock3 size={16} /> Takes about two minutes</span><Button loading={saving}>Create my roadmap <ArrowRight size={17} /></Button></div>
        </fieldset>
      </form>
    </div>
  );
}

function Option({ selected, onClick, icon, title, detail }: {selected: boolean; onClick: () => void; icon: ReactNode; title: string; detail: string}) {
  return <button type="button" className={`option ${selected ? "selected" : ""}`} onClick={onClick}><span className="option__icon">{icon}</span><span><strong>{title}</strong><small>{detail}</small></span><i /></button>;
}
