import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle, ArrowLeft, Check, Instagram, Leaf, RefreshCw, Repeat,
  RotateCcw, Save, Sparkles, Trash2, Youtube,
} from "lucide-react";
import { Button, Card, Modal, PageHeader, Toast } from "../components/ui";
import { composeNiche, NICHE_DETAIL_LIMIT, OTHER_THEME, THEMES } from "../data/themes";
import { GoalFeedback, goalQuality, exceedsOneCycle } from "./Onboarding";
import { useCompass } from "../store/store";
import { snapshot } from "../store/selectors";
import { paths } from "../routes";
import type { Platform, Profile } from "../types";

/**
 * Everything onboarding asked, editable — and honest about consequences.
 *
 * Two tiers of change hide behind one form, and treating them identically was
 * the old bug. Adjusting your week is forward-only: the plan simply schedules
 * differently from now on. Changing your *direction* makes the whole cycle
 * describe the wrong subject, so it cannot be a silent edit — it starts a fresh
 * cycle, and the page says so before you commit.
 */

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const LEVELS: Profile["level"][] = ["Just starting", "Posted a few times", "Posting on and off"];
export function Settings() {
  const navigate = useNavigate();
  const { state, dispatch } = useCompass();
  const view = useMemo(() => snapshot(state), [state]);
  const profile = state.profile!;

  const [form, setForm] = useState<Profile>({
    ...profile,
    platforms: profile.platforms?.length ? profile.platforms : [profile.platform],
    hoursByDay: profile.hoursByDay ?? Object.fromEntries(profile.days.map((day) => [day, Math.max(.5, profile.hoursPerWeek / profile.days.length)])),
  });
  const [toast, setToast] = useState<string | null>(null);
  const [confirmDirection, setConfirmDirection] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const niche = composeNiche(form.theme, form.nicheDetail);
  const selectedTheme = THEMES.find((item) => item.id === form.theme) ?? null;
  const directionChanged = form.theme !== profile.theme
    || form.nicheDetail !== profile.nicheDetail
    || form.platform !== profile.platform
    || JSON.stringify(form.platforms) !== JSON.stringify(profile.platforms ?? [profile.platform]);
  const goalChanged = form.goal !== profile.goal;
  const normalizedProfile = {
    ...profile,
    platforms: profile.platforms ?? [profile.platform],
    hoursByDay: profile.hoursByDay ?? Object.fromEntries(profile.days.map((day) => [day, Math.max(.5, profile.hoursPerWeek / profile.days.length)])),
  };
  const dirty = JSON.stringify({ ...form, niche }) !== JSON.stringify(normalizedProfile);

  const themeAnswered = form.theme !== OTHER_THEME || form.nicheDetail.trim().length >= 2;
  const canSave = dirty && themeAnswered && form.days.length > 0 && form.days.every((day) => (form.hoursByDay?.[day] ?? 0) > 0)
    && form.goal.trim().length >= 4 && !exceedsOneCycle(form.goal);

  function set<K extends keyof Profile>(key: K, value: Profile[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function flash(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(null), 2600);
  }

  function togglePlatform(platform: Platform) {
    const current = form.platforms ?? [form.platform];
    const next = current.includes(platform) ? current.filter((item) => item !== platform) : [...current, platform];
    if (!next.length) return;
    setForm((value) => ({ ...value, platforms: next, platform: next[0] }));
  }

  function toggleDay(day: string) {
    const selected = form.days.includes(day);
    const days = selected ? form.days.filter((item) => item !== day) : [...form.days, day];
    const hoursByDay = { ...(form.hoursByDay ?? {}), [day]: form.hoursByDay?.[day] || 1 };
    setForm((value) => ({ ...value, days, hoursByDay, hoursPerWeek: days.reduce((sum, item) => sum + (hoursByDay[item] || 0), 0) }));
  }

  function setDayHours(day: string, hours: number) {
    const hoursByDay = { ...(form.hoursByDay ?? {}), [day]: hours };
    setForm((value) => ({ ...value, hoursByDay, hoursPerWeek: value.days.reduce((sum, item) => sum + (hoursByDay[item] || 0), 0) }));
  }

  function save() {
    if (directionChanged) { setConfirmDirection(true); return; }
    dispatch({ type: "updateProfile", patch: { ...form, niche } });
    flash(goalChanged ? "Saved — your goal is updated" : "Saved");
  }

  function saveAndRebuild() {
    dispatch({ type: "updateProfile", patch: { ...form, niche } });
    dispatch({ type: "startCycle", goal: form.goal, days: form.days });
    setConfirmDirection(false);
    navigate(paths.plan);
  }

  return <>
    {toast && <Toast message={toast} />}

    <PageHeader
      eyebrow="Your setup"
      title="Adjust how Creator Compass works for you."
      description="Your coins, badges, rhythm, Vault and published work are never affected by anything on this page."
      action={<Button variant="ghost" onClick={() => navigate(paths.plan)}><ArrowLeft size={16} /> Back to the plan</Button>}
    />

    <div className="settings-grid">
      <Card className="settings-card">
        <span className="card-kicker">Direction</span>
        <p className="settings-hint">What you make, and where you publish it. Changing these rebuilds the plan.</p>

        <label className="field">
          <span>Your name</span>
          <input value={form.displayName} maxLength={40} onChange={(event) => set("displayName", event.target.value)} />
        </label>

        <label className="field">
          <span>What do you create about?</span>
          <select value={form.theme} onChange={(event) => set("theme", event.target.value)}>
            {THEMES.map((theme) => <option key={theme.id} value={theme.id}>{theme.label}</option>)}
          </select>
          {selectedTheme && <small className="field-note">{selectedTheme.blurb}</small>}
        </label>

        <label className="field">
          <span>Anything more specific? <em className="field-optional">{form.theme === OTHER_THEME ? "required" : "optional"}</em></span>
          <input value={form.nicheDetail} maxLength={NICHE_DETAIL_LIMIT} onChange={(event) => set("nicheDetail", event.target.value.slice(0, NICHE_DETAIL_LIMIT))} />
          <small className="field-note">{form.nicheDetail.length}/{NICHE_DETAIL_LIMIT} · saved as “{niche || "—"}”</small>
        </label>

        <fieldset>
          <legend>Where are you now?</legend>
          <div className="option-grid option-grid--three">
            {LEVELS.map((level, index) => (
              <button
                type="button" key={level} className={`option ${form.level === level ? "selected" : ""}`}
                onClick={() => set("level", level)} aria-pressed={form.level === level}
              >
                <span className="option__icon">{[<Sparkles key="a" />, <Leaf key="b" />, <Repeat key="c" />][index]}</span>
                <span><strong>{level}</strong></span>
                <i />
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Where do you publish? <em className="field-optional">choose one or both</em></legend>
          <div className="option-grid">
            {(["Instagram", "YouTube"] as Platform[]).map((platform) => (
              <button
                type="button" key={platform} className={`option ${(form.platforms ?? [form.platform]).includes(platform) ? "selected" : ""}`}
                onClick={() => togglePlatform(platform)} aria-pressed={(form.platforms ?? [form.platform]).includes(platform)}
              >
                <span className="option__icon">{platform === "Instagram" ? <Instagram /> : <Youtube />}</span>
                <span><strong>{platform}</strong><small>{platform === "Instagram" ? "Carousels & Reels" : "Videos & Shorts"}</small></span>
                <i />
              </button>
            ))}
          </div>
        </fieldset>
      </Card>

      <Card className="settings-card">
        <span className="card-kicker">Your week</span>
        <p className="settings-hint">
          Suggestions only ever land on days you pick. Changes apply from now on — nothing already
          planned moves.
        </p>

        <fieldset>
          <legend>Which days can you create?</legend>
          <div className="day-grid">
            {DAYS.map((day) => (
              <button
                type="button" key={day} className={form.days.includes(day) ? "selected" : ""}
                onClick={() => toggleDay(day)}
              >
                <span>{day[0]}</span><small>{day}</small>
              </button>
            ))}
          </div>
        </fieldset>
        {form.days.length === 0 && (
          <p className="goal-feedback warning"><AlertCircle size={14} /> Pick at least one day.</p>
        )}

        {form.days.length > 0 && <fieldset>
          <legend>Hours available on each creation day</legend>
          <div className="availability-grid">
            {DAYS.filter((day) => form.days.includes(day)).map((day) => <label key={day}>
              <span>{day}</span>
              <input type="number" min="0.5" max="16" step="0.5" value={form.hoursByDay?.[day] ?? 1}
                onChange={(event) => setDayHours(day, Number(event.target.value))} />
              <small>hours</small>
            </label>)}
          </div>
          <small className="field-note"><strong>{form.hoursPerWeek} hours total per week.</strong> Weekends and weekdays can be different.</small>
        </fieldset>}

        <label className="field">
          <span>Publishing feels…</span>
          <select value={form.confidence} onChange={(event) => set("confidence", event.target.value as Profile["confidence"])}>
            <option>Nervous, but ready</option>
            <option>Unsure where to start</option>
            <option>Comfortable, need consistency</option>
          </select>
        </label>

        <label className="field">
          <span className="field-label">Your goal for this month</span>
          <input value={form.goal} maxLength={180} onChange={(event) => set("goal", event.target.value)} />
        </label>
        <GoalFeedback quality={goalQuality(form.goal)} />
      </Card>
    </div>

    {directionChanged && (
      <Card className="impact-card">
        <span className="card-kicker">What saving will do</span>
        <ul className="impact-list">
          <li className="keep"><Check size={15} /> <span><strong>Kept</strong> — coins, rhythm, badges, published work, and everything in your Vault.</span></li>
          <li className="stale">
            <RefreshCw size={15} />
            <span>
              <strong>Rebuilt</strong> — your four weeks, so the plan describes {niche || "your new direction"} on{" "}
              {form.platform} instead of {profile.niche} on {profile.platform}. This starts cycle {(state.cycle?.number ?? 1) + 1}.
            </span>
          </li>
        </ul>
      </Card>
    )}

    <div className="settings-footer">
      <Button disabled={!canSave} onClick={save}>
        <Save size={16} /> {directionChanged ? "Save and rebuild my plan" : "Save changes"}
      </Button>
    </div>

    <Card className="cycle-card">
      <span className="card-kicker">Cycle {state.cycle?.number}</span>
      <div className="cycle-card__body">
        <div>
          <h3>{view.status?.needsReview ? "This cycle is finished" : `Day ${view.status?.dayOfCycle} of ${view.status?.cycleDays}`}</h3>
          <p>
            {view.status?.needsReview
              ? "The review shows what you did and sets next month's goal from it."
              : `${view.status?.daysRemaining} days left. Starting a new cycle now ends this one early and builds a fresh plan — everything you have earned stays.`}
          </p>
        </div>
        <Button
          variant={view.status?.needsReview ? "primary" : "ghost"}
          onClick={() => (view.status?.needsReview ? navigate(paths.review) : setConfirmDirection(true))}
        >
          <RotateCcw size={16} /> {view.status?.needsReview ? "See how it went" : "End this cycle early"}
        </Button>
      </div>
    </Card>

    <Card className="danger-card">
      <div>
        <span className="card-kicker">Start over</span>
        <p>Clears everything on this device — profile, plan, Vault, practice takes and rewards. There is no undo.</p>
      </div>
      <Button variant="danger" onClick={() => setConfirmReset(true)}><Trash2 size={15} /> Reset everything</Button>
    </Card>

    {confirmDirection && (
      <Modal title={`Start cycle ${(state.cycle?.number ?? 1) + 1}?`} onClose={() => setConfirmDirection(false)}>
        <p className="modal-lead">
          This closes the current four weeks and builds a fresh plan around{" "}
          <strong>{niche || profile.niche}</strong> on <strong>{form.platform}</strong>.
        </p>
        <p className="modal-lead">
          Your coins, rhythm, badges, published work and every idea in your Vault carry over untouched.
          The finished cycle is kept in your history.
        </p>
        <div className="modal-actions">
          <Button variant="ghost" onClick={() => setConfirmDirection(false)}>Cancel</Button>
          <Button onClick={saveAndRebuild}>Yes, start fresh</Button>
        </div>
      </Modal>
    )}

    {confirmReset && (
      <Modal title="Reset everything?" onClose={() => setConfirmReset(false)}>
        <p className="modal-lead">
          This wipes the whole prototype back to a blank slate: profile, plan, ideas, drafts, practice
          takes, coins and badges. Useful for a fresh demo, permanent for everything else.
        </p>
        <div className="modal-actions">
          <Button variant="ghost" onClick={() => setConfirmReset(false)}>Keep my work</Button>
          <Button variant="danger" onClick={() => { dispatch({ type: "reset" }); navigate(paths.welcome); }}>
            <Trash2 size={15} /> Erase and start over
          </Button>
        </div>
      </Modal>
    )}
  </>;
}
