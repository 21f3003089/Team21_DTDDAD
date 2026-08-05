import { ArrowRight, CalendarDays, Flame, Lightbulb, Sparkles, TrendingUp } from "lucide-react";
import { Button, Card, PageHeader } from "../components/ui";
import type { CreatorState, View } from "../types";
import type { ReactNode } from "react";

export function Home({ data, setView }: {data: CreatorState; setView: (view: View) => void}) {
  const hasIdea = data.ideas.length > 0;
  return <>
    <PageHeader eyebrow="Wednesday, 5 August" title="Good morning, Riddhi." description="A small creator action is enough to keep moving." action={<div className="reward-pill"><Flame size={17} /> {data.rewards.streak} day rhythm</div>} />
    <div className="dashboard-grid">
      <Card className="focus-card">
        <div className="focus-card__top"><span>Today · 20 minutes</span><Sparkles /></div>
        <h2>{hasIdea ? "Shape your saved idea into an outline" : "Save one thing worth sharing"}</h2>
        <p>{hasIdea ? "Turn the observation into a beginning, middle, and useful takeaway." : "Start with a story, question, screenshot, or observation from your day."}</p>
        <Button variant="light" onClick={() => setView(hasIdea ? "planner" : "ideas")}>{hasIdea ? "Open project" : "Capture an idea"} <ArrowRight size={17} /></Button>
      </Card>
      <Card className="momentum-card">
        <span className="card-kicker">Your momentum</span><strong>{data.rewards.coins}</strong><small>creator coins</small>
        <div className="mini-progress"><i style={{ width: "68%" }} /></div><p>4 of 6 weekly actions</p>
      </Card>
    </div>
    <div className="section-title"><div><h2>Coming up</h2><p>Your next controllable actions</p></div><button onClick={() => setView("roadmap")}>View roadmap <ArrowRight size={15} /></button></div>
    <div className="task-list">
      <Task icon={<Lightbulb />} title="Shape the content outline" meta="Thursday · 20 minutes" done />
      <Task icon={<CalendarDays />} title="Practice the opening hook" meta="Saturday · 15 minutes" />
      <Task icon={<TrendingUp />} title="Check a relevant platform opportunity" meta="When you are ready" />
    </div>
  </>;
}
function Task({ icon, title, meta, done = false }: {icon: ReactNode; title: string; meta: string; done?: boolean}) { return <div className="task-row"><span className={`task-icon ${done ? "done" : ""}`}>{done ? "✓" : icon}</span><div><strong>{title}</strong><small>{meta}</small></div><ArrowRight size={17} /></div>; }
