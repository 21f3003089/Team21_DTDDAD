import { ArrowRight, CalendarDays, Check, Clock3, Flame, Sparkles } from "lucide-react";
import { addDays, calendarItems, formatLongDate, fromIsoDate, isoDate, projectColor, sameDay, taskDateLabel } from "../calendar";
import { Button, Card, PageHeader } from "../components/ui";
import { CreatorBot } from "../components/CreatorBot";
import type { CreatorState, View } from "../types";

export function Home({ data, setView }: {data: CreatorState; setView: (view: View) => void}) {
  const today = new Date();
  const days = Array.from({ length: 7 }, (_, index) => addDays(today, index));
  const items = calendarItems(data.projects);
  const focus = data.projects.find((project) => project.id === data.focusProjectId) || data.projects.find((project) => project.status === "active");
  const todayItems = items.filter((item) => item.task.scheduledDate === isoDate(today));
  const nextItem = [...items].filter((item) => !item.task.done && item.task.scheduledDate && item.task.scheduledDate >= isoDate(today)).sort((a, b) => `${a.task.scheduledDate}${a.task.scheduledTime || "99:00"}`.localeCompare(`${b.task.scheduledDate}${b.task.scheduledTime || "99:00"}`))[0];
  const deadlines = data.projects.filter((project) => project.status === "active" && project.publishTarget && project.publishTarget >= isoDate(today)).sort((a, b) => (a.publishTarget || "").localeCompare(b.publishTarget || ""));
  const nearestDeadline = deadlines[0];
  const done = focus?.tasks.filter((task) => task.done).length || 0;
  const total = focus?.tasks.length || 0;

  function openPlanner(date?: Date) { if (date) localStorage.setItem("planner-selected-date", isoDate(date)); setView("planner"); }

  return <div className="home-studio">
    <PageHeader eyebrow={new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(today)} title="Your creative week, at a glance." description="One well-placed block is enough to keep the work moving." action={<div className="reward-pill"><Flame size={17} /> {data.rewards.streak} day rhythm</div>} />
    <section className="studio-hero">
      <div className="studio-copy"><span className="card-kicker">Today in your studio</span><h2>{nextItem ? nextItem.task.title : focus ? "Your plan has room to breathe." : "Start with something worth making."}</h2><p>{nextItem ? `${nextItem.project.title} · ${taskDateLabel(nextItem.task)} · ${nextItem.task.minutes} minutes` : focus ? "Everything scheduled for now is complete. Look ahead or enjoy the space." : "Choose an idea and Creator Compass will turn it into a workable production plan."}</p><Button variant="light" onClick={() => nextItem ? openPlanner(fromIsoDate(nextItem.task.scheduledDate!)) : setView(focus ? "planner" : "ideas")}>{nextItem ? "Open next block" : focus ? "Open planner" : "Explore ideas"}<ArrowRight /></Button></div>
      <div className="studio-scene"><span className="orbit orbit-one" /><span className="orbit orbit-two" /><CreatorBot mood={todayItems.length ? "planning" : "idle"} label="Creator Compass robot planning the week" /><div className="floating-note note-one">{todayItems.length}<small>today</small></div><div className="floating-note note-two">{nearestDeadline ? new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(fromIsoDate(nearestDeadline.publishTarget!)) : "Clear"}<small>deadline</small></div></div>
    </section>
    <section className="home-week-card">
      <div className="home-week-head"><div><span className="card-kicker">Seven-day runway</span><h2>Coming into focus</h2></div><button onClick={() => openPlanner()}>Full calendar <ArrowRight /></button></div>
      <div className="home-week-strip">{days.map((day) => { const dayItems = items.filter((item) => item.task.scheduledDate === isoDate(day)); return <button key={isoDate(day)} className={sameDay(day, today) ? "today" : ""} onClick={() => openPlanner(day)}><small>{new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(day)}</small><strong>{day.getDate()}</strong><div>{dayItems.slice(0, 3).map((item) => <i key={item.task.id} style={{ background: projectColor(item.project) }} />)}</div><span>{dayItems.length ? `${dayItems.length} block${dayItems.length > 1 ? "s" : ""}` : "Open"}</span></button>; })}</div>
    </section>
    <div className="home-planner-grid">
      <Card className="today-agenda"><div className="card-heading"><div><span className="card-kicker">Today</span><h3>{formatLongDate(today)}</h3></div><CalendarDays /></div>{todayItems.length ? todayItems.map((item) => <button key={item.task.id} onClick={() => openPlanner(today)}><i style={{ background: item.color }} /><div><strong>{item.task.title}</strong><small>{item.project.title} · {item.task.minutes}m</small></div><span>{item.task.done ? <Check /> : item.task.scheduledTime ? <><Clock3 />{item.task.scheduledTime}</> : "Flexible"}</span></button>) : <div className="mini-empty"><Sparkles /><span>No blocks today. Your next move is ready when you are.</span></div>}</Card>
      <Card className="deadline-card"><span className="card-kicker">Nearest deadline</span>{nearestDeadline ? <><div className="deadline-date"><strong>{fromIsoDate(nearestDeadline.publishTarget!).getDate()}</strong><span>{new Intl.DateTimeFormat(undefined, { month: "short" }).format(fromIsoDate(nearestDeadline.publishTarget!))}</span></div><h3>{nearestDeadline.title}</h3><p>{nearestDeadline.tasks.filter((task) => !task.done).length} blocks left before publish.</p><div className="deadline-progress"><i style={{ width: `${nearestDeadline.tasks.length ? nearestDeadline.tasks.filter((task) => task.done).length / nearestDeadline.tasks.length * 100 : 0}%`, background: projectColor(nearestDeadline) }} /></div></> : <><div className="deadline-date clear"><Check /></div><h3>No deadline pressure</h3><p>Your active projects have room to move.</p></>}</Card>
      <Card className="focus-progress"><span className="card-kicker">Focus project</span><h3>{focus?.title || "No project yet"}</h3><div className="focus-ring" style={{ "--progress": `${total ? done / total * 360 : 0}deg`, "--project": focus ? projectColor(focus) : "#7c5cff" } as React.CSSProperties}><strong>{done}/{total}</strong><small>blocks</small></div><Button variant="ghost" onClick={() => focus ? openPlanner() : setView("ideas")}>{focus ? "View project" : "Find an idea"}<ArrowRight /></Button></Card>
    </div>
  </div>;
}
