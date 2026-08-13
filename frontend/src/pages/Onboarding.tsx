import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Instagram, Leaf,
  Repeat, Sparkles, Youtube,
} from "lucide-react";
import { Button } from "../components/ui";
import { composeNiche, NICHE_DETAIL_LIMIT, OTHER_THEME, starterGoals, THEMES } from "../data/themes";
import { useCompass } from "../store/store";
import { paths } from "../routes";
import type { Platform, Profile } from "../types";

/**
 * Onboarding: four questions, then a plan.
 *
 * Two things it refuses to do, both learned the hard way:
 *
 * 1. **No free-text niche.** A dropdown means every goal suggestion is already
 *    on the device — no request, no spinner, no empty state while you wait.
 * 2. **No goal longer than the cycle.** "12 videos in 3 months" cannot be
 *    planned for in a four-week plan, so it is refused here rather than
 *    quietly producing a plan that cannot deliver it.
 */

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const LEVELS: { value: Profile["level"]; detail: string }[] = [
  { value: "Just starting", detail: "Nothing published yet" },
  { value: "Posted a few times", detail: "Started, not consistent" },
  { value: "Posting on and off", detail: "Rhythm keeps breaking" },
];

const PACE = [
  { hours: 2, label: "2 hours", detail: "A couple of evenings" },
  { hours: 3, label: "3 hours", detail: "The usual starting point" },
  { hours: 5, label: "5 hours", detail: "Room for extra practice" },
  { hours: 8, label: "8 hours", detail: "This is a serious push" },
];

export type GoalQuality = "empty" | "reach" | "too-long" | "measurable" | "needs-number";

const REACH = /\b(views?|likes?|followers?|subscribers?|reach|impressions?|viral|blow up)\b/i;

/** Aimed past the end of the cycle, so the plan cannot contain it. */
export function exceedsOneCycle(goal: string): boolean {
  if (/\b(years?|quarters?|annually|yearly)\b/i.test(goal)) return true;
  const months = goal.match(/\b(\d+)\s*months?\b/i);
  if (months && Number(months[1]) > 1) return true;
  const weeks = goal.match(/\b(\d+)\s*weeks?\b/i);
  if (weeks && Number(weeks[1]) > 4) return true;
  const days = goal.match(/\b(\d+)\s*days?\b/i);
  return Boolean(days && Number(days[1]) > 31);
}

export function goalQuality(goal: string): GoalQuality {
  const trimmed = goal.trim();
  if (trimmed.length < 4) return "empty";
  if (REACH.test(trimmed)) return "reach";
  if (exceedsOneCycle(trimmed)) return "too-long";
  return /\d/.test(trimmed) ? "measurable" : "needs-number";
}

export function GoalFeedback({ quality }: { quality: GoalQuality }) {
  if (quality === "reach") return <p className="goal-feedback warning"><AlertCircle size={14} /> Views and followers are not fully in your control. Aim at what you publish instead.</p>;
  if (quality === "too-long") return <p className="goal-feedback warning"><AlertCircle size={14} /> Plans are built one month at a time. Scale this to what fits in four weeks.</p>;
  if (quality === "needs-number") return <p className="goal-feedback"><AlertCircle size={14} /> Add a number so you can tell whether you got there.</p>;
  if (quality === "measurable") return <p className="goal-feedback success"><CheckCircle2 size={14} /> Measurable and within your control.</p>;
  return null;
}

const STEPS = ["You", "Your subject", "Your week", "Your goal"];

export function Onboarding() {
  const navigate = useNavigate();
  const { dispatch } = useCompass();
  const [step, setStep] = useState(0);

  const [displayName, setDisplayName] = useState("");
  const [theme, setTheme] = useState("");
  const [nicheDetail, setNicheDetail] = useState("");
  const [level, setLevel] = useState<Profile["level"] | "">("");
  const [platform, setPlatform] = useState<Platform | "">("");
  const [hoursPerWeek, setHoursPerWeek] = useState(3);
  const [days, setDays] = useState<string[]>(["Tue", "Thu", "Sat"]);
  const [confidence, setConfidence] = useState<Profile["confidence"]>("Nervous, but ready");
  const [goal, setGoal] = useState("");

  const selectedTheme = THEMES.find((item) => item.id === theme) ?? null;
  const niche = composeNiche(theme, nicheDetail);
  const quality = goalQuality(goal);

  const suggestions = useMemo(
    () => (theme && platform ? starterGoals(theme, platform as Platform) : []),
    [theme, platform],
  );

  const stepValid = [
    displayName.trim().length >= 2,
    Boolean(theme) && (theme !== OTHER_THEME || nicheDetail.trim().length >= 2) && Boolean(level) && Boolean(platform),
    days.length > 0,
    goal.trim().length >= 4 && !exceedsOneCycle(goal),
  ];

  function toggleDay(day: string) {
    setDays((current) => (current.includes(day) ? current.filter((item) => item !== day) : [...current, day]));
  }

  function finish() {
    const profile: Profile = {
      theme, nicheDetail: nicheDetail.trim(), niche,
      level: level as Profile["level"],
      platform: platform as Platform,
      goal: goal.trim(), hoursPerWeek, days, confidence,
      displayName: displayName.trim(),
      createdAt: new Date().toISOString(),
    };
    dispatch({ type: "onboard", profile });
    navigate(paths.plan);
  }

  return (
    <div className="onboarding-layout">
      <aside className="onboarding-aside">
        <span className="eyebrow">A path made for you</span>
        <h1>Four weeks. Three pieces. One rhythm you keep.</h1>
        <p>
          Answer four questions and Creator Compass builds a four-week plan sized to the time you
          actually have — not the time you wish you had.
        </p>
        <ol>
          {STEPS.map((label, index) => (
            <li key={label} className={index === step ? "active" : index < step ? "done" : ""}>{label}</li>
          ))}
        </ol>
      </aside>

      <div className="onboarding-form">
        <div className="form-heading">
          <span>Step {step + 1} of {STEPS.length}</span>
          <h2>{["What should we call you?", "What do you make?", "When do you actually work?", "What are you aiming at?"][step]}</h2>
          <p>{[
            "Just a first name is fine. It only ever appears in this app.",
            "This shapes every suggestion the app makes from here.",
            "The plan will only ever put work on days you pick.",
            "One month, one target, something you control.",
          ][step]}</p>
        </div>

        {step === 0 && (
          <label className="field">
            <span>Your name</span>
            <input
              autoFocus value={displayName} maxLength={40} placeholder="e.g. Abhinav"
              onChange={(event) => setDisplayName(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Enter" && stepValid[0]) setStep(1); }}
            />
          </label>
        )}

        {step === 1 && <>
          <label className="field">
            <span>What do you create about?</span>
            <select value={theme} onChange={(event) => setTheme(event.target.value)}>
              <option value="" disabled>Choose a theme…</option>
              {THEMES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
            {selectedTheme && <small className="field-note">{selectedTheme.blurb}</small>}
          </label>

          <label className="field">
            <span>Anything more specific? <em className="field-optional">{theme === OTHER_THEME ? "required" : "optional"}</em></span>
            <input
              value={nicheDetail} maxLength={NICHE_DETAIL_LIMIT}
              placeholder={theme === OTHER_THEME ? "e.g. woodworking for small flats" : "e.g. for weekend players"}
              onChange={(event) => setNicheDetail(event.target.value)}
            />
            <small className="field-note">
              {nicheDetail.length}/{NICHE_DETAIL_LIMIT} · saved as “{niche || "—"}”
            </small>
          </label>

          <fieldset>
            <legend>Where are you now?</legend>
            <div className="option-grid option-grid--three">
              {LEVELS.map((item, index) => (
                <Option
                  key={item.value} selected={level === item.value} onClick={() => setLevel(item.value)}
                  icon={[<Sparkles key="a" />, <Leaf key="b" />, <Repeat key="c" />][index]}
                  title={item.value} detail={item.detail}
                />
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend>Main platform</legend>
            <div className="option-grid">
              <Option selected={platform === "Instagram"} onClick={() => setPlatform("Instagram")} icon={<Instagram />} title="Instagram" detail="Carousels & Reels" />
              <Option selected={platform === "YouTube"} onClick={() => setPlatform("YouTube")} icon={<Youtube />} title="YouTube" detail="Videos & Shorts" />
            </div>
          </fieldset>
        </>}

        {step === 2 && <>
          <fieldset>
            <legend>How much time do you really have each week?</legend>
            <div className="option-grid option-grid--four">
              {PACE.map((item) => (
                <Option
                  key={item.hours} selected={hoursPerWeek === item.hours} onClick={() => setHoursPerWeek(item.hours)}
                  title={item.label} detail={item.detail}
                />
              ))}
            </div>
            <small className="field-note">
              More time adds optional milestones — it never adds pressure to the required ones.
            </small>
          </fieldset>

          <fieldset>
            <legend>Days that usually work</legend>
            <div className="day-grid">
              {DAYS.map((day) => (
                <button
                  type="button" key={day} className={days.includes(day) ? "selected" : ""}
                  onClick={() => toggleDay(day)} aria-pressed={days.includes(day)}
                >
                  <span>{day[0]}</span><small>{day}</small>
                </button>
              ))}
            </div>
            {days.length === 0 && (
              <p className="goal-feedback warning"><AlertCircle size={14} /> Pick at least one, or there is nowhere to put the work.</p>
            )}
          </fieldset>

          <label className="field">
            <span>Publishing feels…</span>
            <select value={confidence} onChange={(event) => setConfidence(event.target.value as Profile["confidence"])}>
              <option>Nervous, but ready</option>
              <option>Unsure where to start</option>
              <option>Comfortable, need consistency</option>
            </select>
            <small className="field-note">This sets where the Practice Studio starts you, nothing else.</small>
          </label>
        </>}

        {step === 3 && <>
          <div className="goal-field">
            <label className="field">
              <span className="field-label">Set your goal for next month</span>
              <input
                autoFocus value={goal} maxLength={180} placeholder="e.g. Publish 3 videos this month"
                onChange={(event) => setGoal(event.target.value)}
              />
            </label>
            <GoalFeedback quality={quality} />
          </div>

          <div className="goal-suggestions">
            <span className="card-kicker">Or start from one of these</span>
            {suggestions.map((suggestion) => (
              <button type="button" key={suggestion} className={goal === suggestion ? "selected" : ""} onClick={() => setGoal(suggestion)}>
                <Sparkles size={14} /> {suggestion}
              </button>
            ))}
          </div>
        </>}

        <div className="form-footer">
          {step > 0
            ? <Button variant="ghost" onClick={() => setStep(step - 1)}><ArrowLeft size={16} /> Back</Button>
            : <span>Nothing here leaves your device.</span>}
          {step < STEPS.length - 1
            ? <Button disabled={!stepValid[step]} onClick={() => setStep(step + 1)}>Continue <ArrowRight size={16} /></Button>
            : <Button disabled={!stepValid[3]} onClick={finish}>Build my four weeks <ArrowRight size={16} /></Button>}
        </div>
      </div>
    </div>
  );
}

function Option({ selected, onClick, icon, title, detail }: {
  selected: boolean; onClick: () => void; icon?: React.ReactNode; title: string; detail: string;
}) {
  return (
    <button type="button" className={`option ${selected ? "selected" : ""}`} onClick={onClick} aria-pressed={selected}>
      {icon && <span className="option__icon">{icon}</span>}
      <span><strong>{title}</strong><small>{detail}</small></span>
      <i />
    </button>
  );
}
