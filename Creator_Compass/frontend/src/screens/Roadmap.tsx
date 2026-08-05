import { Check, ChevronDown, Clock3, LockKeyhole } from "lucide-react";
import { useState } from "react";
import { Card, PageHeader } from "../components/ui";
import type { Profile, Roadmap as RoadmapType } from "../types";
import { api } from "../api/client";
import { useMutation } from "../hooks/useMutation";
import { ErrorBanner } from "../components/ui";

export function Roadmap({ roadmap, profile, onRoadmapChange }: {roadmap: RoadmapType | null; profile?: Profile | null; onRoadmapChange: (roadmap: RoadmapType) => void}) {
  const weeks = roadmap?.weeks || [];
  const [openWeek, setOpenWeek] = useState(weeks[0]?.week ?? 1);
  const update = useMutation(({ id, completed }: {id: string; completed: boolean}) => api.updateRoadmapTask(id, completed));
  async function toggle(id: string, completed: boolean) {
    try { onRoadmapChange(await update.mutate({ id, completed })); } catch {}
  }
  return <>
    <PageHeader eyebrow="Your creator roadmap" title={roadmap?.title || "Your path is being shaped"} description={roadmap?.summary} />
    {profile && <div className="personalization-bar"><span>Personalized for</span><strong>{profile.level}</strong><strong>{profile.niche}</strong><strong>{profile.platform}</strong><strong>{profile.time}</strong><strong>{profile.days.join(", ")}</strong></div>}
    <ErrorBanner message={update.error} onClose={update.clearError} />
    <div className="roadmap-list">{weeks.map((week) => {
      const expanded = openWeek === week.week;
      const complete = week.tasks.every((task) => !task.required || task.status === "completed");
      return <Card key={week.id} className={`roadmap-week ${week.unlocked ? "active" : "locked"} ${expanded ? "expanded" : ""}`}>
        <button className="roadmap-week__header" disabled={!week.unlocked} onClick={() => setOpenWeek(expanded ? 0 : week.week)} aria-expanded={expanded}>
          <div className="week-number">{complete ? <Check size={18} /> : week.unlocked ? week.week : <LockKeyhole size={17} />}</div>
          <div><span>Week {week.week}</span><h2>{week.title}</h2><p>{week.outcome}</p></div>
          <div className="week-summary"><small><Clock3 size={13} /> {week.tasks.reduce((sum, task) => sum + task.estimatedMinutes, 0)} min</small><small>{week.tasks.filter((task) => task.status === "completed").length}/{week.tasks.length} actions</small>{week.unlocked ? <ChevronDown size={18} /> : <small>Finish Week {week.week - 1} to unlock</small>}</div>
        </button>
        {expanded && <div className="week-actions">{week.tasks.map((task) => {
          const checked = task.status === "completed";
          return <label key={task.id} className={`roadmap-task ${task.status}`}>
            <input type="checkbox" checked={checked} disabled={task.status === "locked" || update.loading} onChange={() => toggle(task.id, !checked)} />
            <span className="roadmap-check">{checked && <Check size={14} />}</span>
            <span><strong>{task.title}</strong><small>{task.description}</small><em>{task.estimatedMinutes} min · {task.completionMode === "product_event" ? "Will be verified from app activity" : "Mark when done"}</em></span>
          </label>;
        })}</div>}
      </Card>;
    })}</div>
  </>;
}
