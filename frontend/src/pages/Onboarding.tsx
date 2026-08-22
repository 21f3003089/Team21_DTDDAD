import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle, ArrowLeft, ArrowRight, CalendarDays, CheckCircle2, Clock3, Instagram, Leaf,
  Repeat, Sparkles, Target, Youtube,
} from "lucide-react";
import { Button } from "../components/ui";
import { composeNiche, NICHE_DETAIL_LIMIT, OTHER_THEME, starterGoals, THEMES } from "../data/themes";
import { useCompass } from "../store/store";
import { paths } from "../routes";
import type { Platform, PlatformStrategy, Profile } from "../types";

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
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [platformStrategy, setPlatformStrategy] = useState<PlatformStrategy>("Adapt for both");
  const [days, setDays] = useState<string[]>(["Tue", "Thu", "Sat"]);
  const [hoursByDay, setHoursByDay] = useState<Record<string, number>>({ Tue: 1, Thu: 1, Sat: 1 });
  const [confidence, setConfidence] = useState<Profile["confidence"]>("Nervous, but ready");
  const [goal, setGoal] = useState("");

  const selectedTheme = THEMES.find((item) => item.id === theme) ?? null;
  const niche = composeNiche(theme, nicheDetail);
  const quality = goalQuality(goal);

  const primaryPlatform: Platform | undefined = platformStrategy === "YouTube-first" ? "YouTube" : platformStrategy === "Instagram-first" ? "Instagram" : platforms[0];
  const suggestions = useMemo(
    () => (theme && primaryPlatform ? starterGoals(theme, primaryPlatform) : []),
    [theme, primaryPlatform],
  );

  const stepValid = [
    displayName.trim().length >= 2,
    Boolean(theme) && (theme !== OTHER_THEME || nicheDetail.trim().length >= 2) && Boolean(level) && platforms.length > 0
      && (platforms.length === 1 || (platformStrategy === "Adapt for both" || platforms.includes(platformStrategy === "Instagram-first" ? "Instagram" : "YouTube"))),
    days.length > 0 && days.every((day) => (hoursByDay[day] ?? 0) > 0),
    goal.trim().length >= 4 && !exceedsOneCycle(goal) && quality === "measurable",
  ];

  function toggleDay(day: string) {
    setDays((current) => {
      if (current.includes(day)) return current.filter((item) => item !== day);
      setHoursByDay((hours) => ({ ...hours, [day]: hours[day] || 1 }));
      return [...current, day];
    });
  }

  function togglePlatform(platform: Platform) {
    setPlatforms((current) => current.includes(platform)
      ? current.filter((item) => item !== platform)
      : [...current, platform]);
  }

  function finish() {
    const profile: Profile = {
      theme, nicheDetail: nicheDetail.trim(), niche,
      level: level as Profile["level"],
      platform: primaryPlatform!, platforms, platformStrategy: platforms.length > 1 ? platformStrategy : `${platforms[0]}-first` as PlatformStrategy,
      goal: goal.trim(),
      hoursPerWeek: days.reduce((sum, day) => sum + (hoursByDay[day] || 0), 0),
      hoursByDay, days, confidence,
      displayName: displayName.trim(),
      createdAt: new Date().toISOString(),
    };
    dispatch({ type: "onboard", profile });
    navigate(paths.home);
  }

  return (
    <div className="onboarding-layout">
      <aside className="onboarding-aside">
        <div className="onboarding-orbits" aria-hidden="true"><i/><i/><i/><span><Sparkles/></span><span><Target/></span><span><CalendarDays/></span></div>
        <div className="onboarding-brand"><img src="/creator-compass-logo.svg" alt=""/><span>Creator Compass</span></div>
        <span className="eyebrow">A path made for you</span>
        <h1>{["Let’s make this yours.","Give your ideas a direction.","Build a week that can actually happen.","Choose the finish line."][step]}</h1>
        <p>
          {["Start with your name. Your plan will take shape beside you as you answer.","Your subject and publishing strategy shape every format and suggestion.","Pick real creation days and hours. Watch the weekly capacity update instantly.","A measurable goal turns four weeks into a finish line you can recognise."][step]}
        </p>
        <div className="onboarding-live" key={step}>
          <span className="onboarding-live__label"><Sparkles size={13}/> LIVE PLAN PREVIEW</span>
          <div className="onboarding-live__card">
            <i>{[<Sparkles key="s"/>,<Target key="t"/>,<CalendarDays key="c"/>,<CheckCircle2 key="g"/>][step]}</i>
            <div><small>{[displayName || "Your name",niche || "Your subject",`${days.length} creation days`,"Four-week goal"][step]}</small><strong className="live-value" key={[displayName,niche,`${days.length}-${days.reduce((sum, day) => sum + (hoursByDay[day] || 0), 0)}`,goal][step]}>{[displayName ? `Welcome, ${displayName}` : "Your compass starts here",niche || "Choose what you create",`${days.reduce((sum, day) => sum + (hoursByDay[day] || 0), 0)} hours available each week`,goal || "Add a measurable target"][step]}</strong></div>
          </div>
          <div className="onboarding-live__facts"><span><Clock3/> Four weeks</span><span><Target/> Three publishable pieces</span></div>
        </div>
        <ol>
          {STEPS.map((label, index) => (
            <li key={label} className={index === step ? "active" : index < step ? "done" : ""}>{label}</li>
          ))}
        </ol>
      </aside>

      <div className="onboarding-form">
        <div className="form-heading" key={`heading-${step}`}>
          <span>Step {step + 1} of {STEPS.length}</span>
          <h2>{["What should we call you?", "What do you make?", "When do you actually work?", "What are you aiming at?"][step]}</h2>
          <p>{[
            "Just a first name is fine. It only ever appears in this app.",
            "This shapes every suggestion the app makes from here.",
            "The plan will only ever put work on days you pick.",
            "One month, one target, something you control.",
          ][step]}</p>
        </div>

        {step === 0 && <div className="onboarding-step" key="step-you">{
          <label className="field">
            <span>Your name</span>
            <input
              autoFocus value={displayName} maxLength={40} placeholder="e.g. Abhinav"
              onChange={(event) => setDisplayName(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Enter" && stepValid[0]) setStep(1); }}
            />
          </label>
        }</div>}

        {step === 1 && <div className="onboarding-step" key="step-subject">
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
            <legend>Where do you publish? <em className="field-optional">choose one or both</em></legend>
            <div className="option-grid">
              <Option selected={platforms.includes("Instagram")} onClick={() => togglePlatform("Instagram")} icon={<Instagram />} title="Instagram" detail="Carousels & Reels" />
              <Option selected={platforms.includes("YouTube")} onClick={() => togglePlatform("YouTube")} icon={<Youtube />} title="YouTube" detail="Videos & Shorts" />
            </div>
            <small className="field-note">Choose both if you cross-post. You will choose how the formats relate next.</small>
          </fieldset>
          {platforms.length === 2 && <fieldset className="strategy-field">
            <legend>How should one idea travel across both?</legend>
            <div className="strategy-options">
              {(["Adapt for both", "Instagram-first", "YouTube-first"] as PlatformStrategy[]).map((strategy) => <button type="button" key={strategy} className={platformStrategy === strategy ? "selected" : ""} onClick={() => setPlatformStrategy(strategy)}><strong>{strategy}</strong><small>{strategy === "Adapt for both" ? "One core idea, tailored into both formats" : strategy === "Instagram-first" ? "Build the Reel/carousel first, then adapt" : "Build the video first, then adapt"}</small></button>)}
            </div>
          </fieldset>}
        </div>}

        {step === 2 && <div className="onboarding-step" key="step-week">
          <fieldset>
            <legend>Which days can you create?</legend>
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
            <small className="field-note">Choose your creation days—not the days your posts perform best.</small>
          </fieldset>

          {days.length > 0 && <fieldset>
            <legend>Hours available on each creation day</legend>
            <div className="availability-grid">
              {DAYS.filter((day) => days.includes(day)).map((day) => <label key={day}>
                <span>{day}</span>
                <input type="number" min="0.5" max="16" step="0.5" value={hoursByDay[day] ?? 1}
                  onChange={(event) => setHoursByDay((current) => ({ ...current, [day]: Number(event.target.value) }))} />
                <small>hours</small>
              </label>)}
            </div>
            <small className="field-note"><strong>{days.reduce((sum, day) => sum + (hoursByDay[day] || 0), 0)} hours total per week.</strong> Use any number that fits—weekends can differ from weekdays.</small>
          </fieldset>}

          <label className="field">
            <span>Publishing feels…</span>
            <select value={confidence} onChange={(event) => setConfidence(event.target.value as Profile["confidence"])}>
              <option>Nervous, but ready</option>
              <option>Unsure where to start</option>
              <option>Comfortable, need consistency</option>
            </select>
            <small className="field-note">This sets where the Practice Studio starts you, nothing else.</small>
          </label>
        </div>}

        {step === 3 && <div className="onboarding-step" key="step-goal">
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
            <span className="card-kicker">{quality === "needs-number" ? "Make it measurable in one click" : "Or start from one of these"}</span>
            {suggestions.map((suggestion) => (
              <button type="button" key={suggestion} className={goal === suggestion ? "selected" : ""} onClick={() => setGoal(suggestion)}>
                <Sparkles size={14} /> {suggestion}
              </button>
            ))}
          </div>
        </div>}

        <div className="form-footer">
          {step > 0
            ? <Button variant="ghost" onClick={() => setStep(step - 1)}><ArrowLeft size={16} /> Back</Button>
            : <span>Nothing here leaves your device.</span>}
          {step < STEPS.length - 1
            ? <Button disabled={!stepValid[step]} onClick={() => setStep(step + 1)}>Continue <ArrowRight size={16} /></Button>
            : <Button disabled={!stepValid[3]} onClick={finish}>Open my Today page <ArrowRight size={16} /></Button>}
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
