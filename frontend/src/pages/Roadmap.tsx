import { ArrowRight, CalendarPlus, Check, ChevronDown, Clock3, LockKeyhole, PartyPopper, Settings2 } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { formatTime, fromIsoDate, isoDate } from "../calendar";
import { Button, Card, ErrorBanner, PageHeader } from "../components/ui";
import { useRoadmapActions } from "../hooks/useRoadmapActions";
import { paths } from "../routes";
import type { CreatorState, MutationEnvelope } from "../types";

function scheduledLabel(day: string, time?: string | null) {
  const date = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(fromIsoDate(day));
  return time ? `${date} · ${formatTime(time)}` : date;
}

export function Roadmap({ data, applyMutation }: { data: CreatorState; applyMutation: (envelope: MutationEnvelope) => void }) {
  const navigate = useNavigate();
  const { roadmap, profile, nextAction, cycleReview: review } = data;
  const weeks = roadmap?.weeks || [];
  const currentWeek = weeks.find((week) => week.unlocked && week.tasks.some((task) => task.status !== "completed")) || weeks[0];
  const [openWeek, setOpenWeek] = useState(currentWeek?.week ?? 1);
  const actions = useRoadmapActions(applyMutation);

  const doneCount = currentWeek?.tasks.filter((task) => task.status === "completed").length ?? 0;
  const totalCount = currentWeek?.tasks.length ?? 0;

  return <>
    <PageHeader
      eyebrow="Your creator roadmap"
      title={roadmap?.title || "Your path is being shaped"}
      description={roadmap?.summary}
      action={<Button variant="ghost" onClick={() => navigate(paths.settings)}><Settings2 size={16} /> Adjust workload or goal</Button>}
    />
    {profile && <div className="personalization-bar">
      <span>Personalized for</span>
      <strong>{profile.level}</strong><strong>{profile.niche}</strong><strong>{profile.platform}</strong>
      <strong>{profile.time}</strong><strong>{profile.days.join(", ")}</strong>
    </div>}
    {profile?.goal && <p className="roadmap-goal"><Clock3 size={14} /> Working towards: <strong>{profile.goal}</strong></p>}
    <ErrorBanner message={actions.error} onClose={actions.clearError} />

    {/* Ticking the last box happens on this page, so this is where the ending
        has to be announced. Without it the week cards simply all turned green
        and the roadmap sat there looking finished but saying nothing. */}
    {review && <Card className="roadmap-complete">
      <span className="card-kicker">Cycle {review.cycleNumber} · complete</span>
      <h2>{review.reason === "finished" ? "That's all four weeks." : "Your four weeks are up."}</h2>
      <p>
        {review.milestones.done} of {review.milestones.total} milestones finished
        and {review.published} {review.published === 1 ? "piece" : "pieces"} published.
        Take a look at how it went, then set next month's goal.
      </p>
      <Button variant="light" onClick={() => navigate(paths.review)}>
        <PartyPopper size={16} /> See how it went
      </Button>
    </Card>}

    {/* The roadmap used to be the screen you were dropped on after onboarding
        with no outbound navigation of its own. */}
    {!review && currentWeek && nextAction && <Card className="roadmap-focus">
      <span className="card-kicker">This week · {currentWeek.title}</span>
      <h2>{currentWeek.outcome}</h2>
      <div className="roadmap-focus__progress">
        <span>{doneCount} of {totalCount} actions</span>
        <i><b style={{ width: `${totalCount ? (doneCount / totalCount) * 100 : 0}%` }} /></i>
      </div>
      <p className="roadmap-focus__next"><strong>Next:</strong> {nextAction.title} — {nextAction.reason}</p>
      <Button variant="light" onClick={() => navigate(nextAction.route)}>{nextAction.actionLabel} <ArrowRight size={16} /></Button>
    </Card>}

    <div className="roadmap-list">{weeks.map((week) => {
      const expanded = openWeek === week.week;
      const complete = week.tasks.every((task) => !task.required || task.status === "completed");
      return <Card key={week.id} className={`roadmap-week ${week.unlocked ? "active" : "locked"} ${expanded ? "expanded" : ""}`}>
        <button className="roadmap-week__header" disabled={!week.unlocked} onClick={() => setOpenWeek(expanded ? 0 : week.week)} aria-expanded={expanded}>
          <div className="week-number">{complete ? <Check size={18} /> : week.unlocked ? week.week : <LockKeyhole size={17} />}</div>
          <div><span>Week {week.week}</span><h2>{week.title}</h2><p>{week.outcome}</p></div>
          <div className="week-summary">
            <small><Clock3 size={13} /> {week.tasks.reduce((sum, task) => sum + task.estimatedMinutes, 0)} min</small>
            <small>{week.tasks.filter((task) => task.status === "completed").length}/{week.tasks.length} actions</small>
            {week.unlocked ? <ChevronDown size={18} /> : <small>Finish Week {week.week - 1} to unlock</small>}
          </div>
        </button>
        {expanded && <div className="week-actions">{week.tasks.map((task) => {
          const checked = task.status === "completed";
          // These tick themselves when the app sees the work. They stay
          // hand-tickable too: publishing straight to YouTube is still
          // publishing, and refusing the checkbox left those creators unable to
          // finish a week the app simply hadn't witnessed.
          const automatic = task.completionMode === "product_event";
          return <div key={task.id} className={`roadmap-task-row ${task.status}`}>
            <label className={`roadmap-task ${task.status} ${automatic ? "roadmap-task--auto" : ""}`}>
              <input type="checkbox" checked={checked} disabled={task.status === "locked" || actions.completing} onChange={() => actions.toggleTask(task.id, !checked)} />
              <span className="roadmap-check">{checked && <Check size={14} />}</span>
              <span>
                <strong>{task.title}</strong><small>{task.description}</small>
                <em>
                  {task.estimatedMinutes} min · {automatic
                    ? (checked && task.completedVia === "self"
                        ? "You marked this done"
                        : "Ticks itself when you do this here — or tick it yourself")
                    : "Mark when done"}
                </em>
              </span>
            </label>
            {task.status !== "locked" && !checked && <div className="roadmap-task-schedule">
              {task.scheduledFor
                ? <>
                  <span><CalendarPlus size={13} /> {scheduledLabel(task.scheduledFor, task.scheduledTime)}</span>
                  <button onClick={() => navigate(paths.planner)}>Open in Planner</button>
                  <button onClick={() => actions.scheduleTask(task.id, null)}>Clear</button>
                </>
                : <button disabled={actions.scheduling} onClick={() => actions.scheduleTask(task.id, isoDate(new Date()))}>
                  <CalendarPlus size={13} /> Put this on my calendar
                </button>}
            </div>}
          </div>;
        })}</div>}
      </Card>;
    })}</div>
  </>;
}
