import { AlertCircle, ArrowRight, CheckCircle2, Clock3, Dices, Instagram, Leaf, Sparkles, Target, Youtube } from "lucide-react";
import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { api } from "../api/client";
import { useMutation } from "../hooks/useMutation";
import { Button, ErrorBanner } from "../components/ui";
import { RoadmapBuildOverlay } from "../components/RoadmapBuildOverlay";
import type { Profile, Roadmap } from "../types";

const initial: Profile = {
  niche: "Personal finance", level: "Beginner", platform: "Instagram",
  goal: "", time: "3 hours / week",
  days: ["Tue", "Thu", "Sat"], confidence: "Nervous, but ready",
};
const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function goalQuality(goal: string): "empty" | "reach" | "measurable" | "needs-number" {
  if (!goal.trim()) return "empty";
  if (/\b(views?|likes?|followers?|subscribers?|reach|impressions?)\b/i.test(goal)) return "reach";
  if (/\d/.test(goal)) return "measurable";
  return "needs-number";
}

export function Onboarding({ onComplete }: {onComplete: (result: {profile: Profile; roadmap: Roadmap}) => void}) {
  const [form, setForm] = useState(initial);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const save = useMutation(api.saveProfile);
  const suggest = useMutation(api.goalSuggestions);
  const quality = goalQuality(form.goal);
  const update = <Key extends keyof Profile>(key: Key, value: Profile[Key]) => {
    const changesGoalContext = key === "niche" || key === "level" || key === "platform" || key === "time";
    setForm((current) => ({
      ...current,
      [key]: value,
      ...(changesGoalContext && current[key] !== value ? { goal: "" } : {}),
    }));
    if (changesGoalContext) {
      setSuggestions([]);
      suggest.clearError();
    }
  };
  const toggleDay = (day: string) => update("days", form.days.includes(day) ? form.days.filter((item) => item !== day) : [...form.days, day]);

  async function generateSuggestions() {
    if (form.niche.trim().length < 2) return;
    try {
      const result = await suggest.mutate({
        niche: form.niche,
        level: form.level,
        platform: form.platform,
        time: form.time,
      });
      setSuggestions(result.suggestions);
    } catch {}
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try { onComplete(await save.mutate(form)); } catch {}
  }

  return (
    <div className="onboarding-layout">
      <aside className="onboarding-aside">
        <span className="eyebrow">A path made for you</span>
        <h1>Turn your ambition into a week that works.</h1>
        <p>We use your answers to shape task size, creative formats, and the kind of support you see.</p>
        <ol><li className="active">Your direction</li><li>Your four-week roadmap</li><li>Your first creator action</li></ol>
      </aside>
      <form className="onboarding-form" onSubmit={submit} aria-busy={save.loading}>
        {save.loading && <RoadmapBuildOverlay />}
        <fieldset className="onboarding-controls" disabled={save.loading}>
        <div className="form-heading"><span>Step 1 of 3</span><h2>Set your direction</h2><p>You can adjust all of this later.</p></div>
        <ErrorBanner message={save.error} onClose={save.clearError} />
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
            <button className="goal-inspiration" type="button" disabled={suggest.loading || form.niche.trim().length < 2} onClick={generateSuggestions}>
              <Dices size={15} /> {suggest.loading ? "Finding measurable goals…" : suggestions.length ? "Roll three new ideas" : "Give me three goal ideas"}
            </button>
            <ErrorBanner message={suggest.error} onClose={suggest.clearError} />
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
        <div className="form-footer"><span><Clock3 size={16} /> Takes about two minutes</span><Button loading={save.loading}>Create my roadmap <ArrowRight size={17} /></Button></div>
        </fieldset>
      </form>
    </div>
  );
}

function Option({ selected, onClick, icon, title, detail }: {selected: boolean; onClick: () => void; icon: ReactNode; title: string; detail: string}) {
  return <button type="button" className={`option ${selected ? "selected" : ""}`} onClick={onClick}><span className="option__icon">{icon}</span><span><strong>{title}</strong><small>{detail}</small></span><i /></button>;
}
