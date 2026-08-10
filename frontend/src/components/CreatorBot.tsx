import { CalendarDays, Check, Sparkles } from "lucide-react";

export function CreatorBot({ mood = "idle", label = "Creator Compass robot companion" }: { mood?: "idle" | "planning" | "empty" | "celebrate"; label?: string }) {
  return <div className={`creator-bot creator-bot--${mood}`} role="img" aria-label={label}>
    <span className="creator-bot__antenna"><i /></span>
    <span className="creator-bot__ear creator-bot__ear--left" /><span className="creator-bot__ear creator-bot__ear--right" />
    <span className="creator-bot__head"><i className="creator-bot__eye" /><i className="creator-bot__eye" /><b /><em /></span>
    <span className="creator-bot__body"><i /><b><Sparkles /></b></span>
    <span className="creator-bot__arm creator-bot__arm--left" /><span className="creator-bot__arm creator-bot__arm--right" />
    <span className="creator-bot__calendar">{mood === "celebrate" ? <Check /> : <CalendarDays />}<i /><i /><i /></span>
    <span className="creator-bot__shadow" />
  </div>;
}
