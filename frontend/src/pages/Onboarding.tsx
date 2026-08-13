import { AlertCircle, ArrowRight, CheckCircle2, Clock3, Dices, Instagram, Leaf, Repeat, Sparkles, Target, Youtube } from "lucide-react";
import type { FormEvent, ReactNode } from "react";
import { LEVELS, NICHE_DETAIL_LIMIT, OTHER_THEME, useOnboarding } from "../hooks/useOnboarding";
import { Button, ErrorBanner } from "../components/ui";
import { RoadmapBuildOverlay } from "../components/RoadmapBuildOverlay";
import type { MutationEnvelope, Profile, Roadmap, Theme } from "../types";

const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function Onboarding({ themes, onComplete }: {
  themes: Theme[];
  onComplete: (result: {profile: Profile; roadmap: Roadmap} & MutationEnvelope) => void;
}) {
  const {
    form, selectedTheme, update, setDetail, toggleDay, submit, quality,
    suggestions, usingAiSuggestions, generateSuggestions,
    contextReady, canSubmit,
    saving, error, clearError, suggesting, suggestError, clearSuggestError,
  } = useOnboarding(themes, onComplete);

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
        <label className="field">
          <span>What do you create about?</span>
          <select value={form.theme ?? ""} onChange={(e) => update("theme", e.target.value)}>
            <option value="" disabled>Choose a theme…</option>
            {themes.map((theme) => <option key={theme.id} value={theme.id}>{theme.label}</option>)}
          </select>
          {selectedTheme && <small className="field-note">{selectedTheme.examples}</small>}
        </label>
        {/* Optional, and the only free text on the form. A category alone is
            generic; this is what makes the roadmap sound like the creator. */}
        <label className="field">
          <span>
            Anything more specific? <em className="field-optional">{form.theme === OTHER_THEME ? "required" : "optional"}</em>
          </span>
          <input
            value={form.nicheDetail ?? ""}
            maxLength={NICHE_DETAIL_LIMIT}
            placeholder={form.theme === OTHER_THEME ? "e.g. competitive chess for beginners" : "e.g. for first-time earners"}
            onChange={(e) => setDetail(e.target.value)}
          />
          <small className="field-note">{(form.nicheDetail ?? "").length}/{NICHE_DETAIL_LIMIT}</small>
        </label>
        <fieldset><legend>Where are you starting?</legend><div className="option-grid option-grid--three">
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
        <div className="field-row">
          <label className="field"><span>Time available</span><select value={form.time} onChange={(e) => update("time", e.target.value)}><option>3 hours / week</option><option>5 hours / week</option><option>30 minutes / day</option></select></label>
          <label className="field"><span>Publishing feels…</span><select value={form.confidence} onChange={(e) => update("confidence", e.target.value)}><option>Nervous, but ready</option><option>Unsure where to start</option><option>Comfortable, need consistency</option></select></label>
        </div>
        <fieldset><legend>Days that usually work</legend><div className="day-grid">{days.map((day) => <button type="button" key={day} className={form.days.includes(day) ? "selected" : ""} onClick={() => toggleDay(day)}><span>{day[0]}</span><small>{day}</small></button>)}</div></fieldset>

        {/* Goal comes last and arrives pre-written. A creator who could already
            state a measurable four-week goal would not need this product, so the
            job here is picking or editing one — not inventing it from nothing. */}
        <div className="goal-field">
          <span className="field-label">Set your goal for next month</span>

          {/* Gated, not merely nagged. The input used to stay editable while the
              suggestions were unavailable, so the creator typed a goal by hand
              rather than picking one — which is the whole point of this step. */}
          {!contextReady
            ? <p className="field-hint"><Target size={14} /> Pick your theme, level and platform above and we'll suggest three goals.</p>
            : <div className="goal-suggestions" aria-label="Suggested goals">
              {suggesting && <p className="field-hint"><Dices size={14} className="spin" /> Writing three fresh goals…</p>}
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
              {suggestions.length > 0 && (
                <button className="goal-inspiration" type="button" disabled={suggesting} onClick={generateSuggestions}>
                  <Dices size={15} /> {usingAiSuggestions ? "Roll three new ideas" : "Write me something more specific"}
                </button>
              )}
            </div>}

          <label className="field">
            <span>{suggestions.length ? "Or write your own" : "Your goal"}</span>
            <input
              required
              disabled={!contextReady}
              placeholder={`e.g. Publish 4 ${form.platform === "YouTube" ? "videos" : "carousels"} this month`}
              value={form.goal}
              onChange={(e) => update("goal", e.target.value)}
            />
          </label>
          {quality === "reach" && <p className="goal-feedback warning"><AlertCircle size={14} /> Views and followers are not fully controllable. Try a publishing, drafting, or idea-backlog target instead.</p>}
          {quality === "too-long" && <p className="goal-feedback warning"><AlertCircle size={14} /> Plans are built one month at a time. Scale this down to what you can finish in four weeks.</p>}
          {quality === "needs-number" && <p className="goal-feedback"><AlertCircle size={14} /> Make this easier to track by adding a realistic quantity.</p>}
          {quality === "measurable" && <p className="goal-feedback success"><CheckCircle2 size={14} /> This gives the roadmap a measurable finish line.</p>}
        </div>

        <div className="form-footer"><span><Clock3 size={16} /> Takes about two minutes</span><Button loading={saving} disabled={!canSubmit}>Create my roadmap <ArrowRight size={17} /></Button></div>
        </fieldset>
      </form>
    </div>
  );
}

function Option({ selected, onClick, icon, title, detail }: {selected: boolean; onClick: () => void; icon: ReactNode; title: string; detail: string}) {
  return <button type="button" className={`option ${selected ? "selected" : ""}`} onClick={onClick}><span className="option__icon">{icon}</span><span><strong>{title}</strong><small>{detail}</small></span><i /></button>;
}
