import { ArrowRight, CalendarDays, Check, Clock3, Flame, LifeBuoy, PartyPopper, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { addDays, formatLongDate, fromIsoDate, isoDate, projectColor, sameDay } from "../calendar";
import { Button, Card, PageHeader } from "../components/ui";
import { CreatorBot } from "../components/CreatorBot";
import { paths } from "../routes";
import type { CreatorState, ScheduledItem } from "../types";

export function Home({ data }: { data: CreatorState }) {
  const navigate = useNavigate();
  const today = new Date();
  const todayIso = isoDate(today);
  const days = Array.from({ length: 7 }, (_, index) => addDays(today, index));

  // One shared projection over roadmap milestones AND production blocks, so
  // Home, the Planner and Progress can no longer disagree about what is next.
  const schedule = data.schedule.filter((item) => item.status !== "locked");
  const nextAction = data.nextAction;
  const todayItems = schedule.filter((item) => item.scheduledDate === todayIso);
  const overdue = schedule.filter((item) => item.status !== "completed" && item.scheduledDate && item.scheduledDate < todayIso);

  const focus = data.projects.find((project) => project.id === data.focusProjectId)
    || data.projects.find((project) => project.status === "active");
  const deadlines = data.projects
    .filter((project) => project.status === "active" && project.publishTarget && project.publishTarget >= todayIso)
    .sort((a, b) => (a.publishTarget || "").localeCompare(b.publishTarget || ""));
  const nearestDeadline = deadlines[0];
  const done = focus?.tasks.filter((task) => task.done).length || 0;
  const total = focus?.tasks.length || 0;

  function openPlanner(date?: Date) {
    if (date) localStorage.setItem("planner-selected-date", isoDate(date));
    navigate(paths.planner);
  }

  function goToNextAction() {
    if (!nextAction) return openPlanner();
    if (nextAction.scheduledDate) localStorage.setItem("planner-selected-date", nextAction.scheduledDate);
    navigate(nextAction.route);
  }

  return <div className="home-studio">
    <PageHeader
      eyebrow={new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(today)}
      title="Your creative week, at a glance."
      description="One well-placed block is enough to keep the work moving."
      action={<div className="reward-pill"><Flame size={17} /> {data.rewards.streak} day rhythm</div>}
    />

    {/* The end of four weeks outranks everything else on this screen, including
        slipped blocks — there is no point nudging someone back into a cycle
        that is already over. */}
    {data.cycleReview && <button className="cycle-done-banner" onClick={() => navigate(paths.review)}>
      <PartyPopper size={18} />
      <span>
        <strong>{data.cycleReview.reason === "finished"
          ? `You finished all four weeks of cycle ${data.cycleReview.cycleNumber}`
          : `Cycle ${data.cycleReview.cycleNumber} is over`}</strong>
        <small>
          {data.cycleReview.published} published · {data.cycleReview.milestones.done}/{data.cycleReview.milestones.total} milestones
          · See how it went and set next month's goal.
        </small>
      </span>
      <ArrowRight size={16} />
    </button>}

    {overdue.length > 0 && !data.cycleReview && <button className="recovery-banner" onClick={() => openPlanner()}>
      <LifeBuoy size={17} />
      <span>
        <strong>{overdue.length} block{overdue.length === 1 ? "" : "s"} slipped past</strong>
        <small>A plan changed—not your potential. Recovery Mode can make the way back lighter.</small>
      </span>
      <ArrowRight size={16} />
    </button>}

    <section className="studio-hero">
      <div className="studio-copy">
        <span className="card-kicker">Today in your studio</span>
        <h2>{nextAction?.title ?? "Start with something worth making."}</h2>
        <p>{nextAction ? `${nextAction.detail} · ${nextAction.reason}` : "Choose an idea and Creator Compass will turn it into a workable production plan."}</p>
        <Button variant="light" onClick={goToNextAction}>
          {nextAction?.actionLabel ?? "Open next step"}<ArrowRight />
        </Button>
      </div>
      <div className="studio-scene">
        <span className="orbit orbit-one" /><span className="orbit orbit-two" />
        <CreatorBot mood={todayItems.length ? "planning" : "idle"} label="Creator Compass robot planning the week" />
        <div className="floating-note note-one">{todayItems.length}<small>today</small></div>
        <div className="floating-note note-two">
          {nearestDeadline ? new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(fromIsoDate(nearestDeadline.publishTarget!)) : "Clear"}
          <small>deadline</small>
        </div>
      </div>
    </section>

    <section className="home-week-card">
      <div className="home-week-head">
        <div><span className="card-kicker">Seven-day runway</span><h2>Coming into focus</h2></div>
        <button onClick={() => openPlanner()}>Full calendar <ArrowRight /></button>
      </div>
      <div className="home-week-strip">{days.map((day) => {
        const dayItems = schedule.filter((item) => item.scheduledDate === isoDate(day));
        return <button key={isoDate(day)} className={sameDay(day, today) ? "today" : ""} onClick={() => openPlanner(day)}>
          <small>{new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(day)}</small>
          <strong>{day.getDate()}</strong>
          <div>{dayItems.slice(0, 3).map((item) => <i key={item.id} style={{ background: item.color }} />)}</div>
          <span>{dayItems.length ? `${dayItems.length} block${dayItems.length > 1 ? "s" : ""}` : "Open"}</span>
        </button>;
      })}</div>
    </section>

    <div className="home-planner-grid">
      <Card className="today-agenda">
        <div className="card-heading">
          <div><span className="card-kicker">Today</span><h3>{formatLongDate(today)}</h3></div>
          <CalendarDays />
        </div>
        {todayItems.length
          ? todayItems.map((item) => <AgendaRow key={item.id} item={item} onClick={() => openPlanner(today)} />)
          : <div className="mini-empty"><Sparkles /><span>No blocks today. Your next move is ready when you are.</span></div>}
      </Card>

      <Card className="deadline-card">
        <span className="card-kicker">Nearest deadline</span>
        {nearestDeadline ? <>
          <div className="deadline-date">
            <strong>{fromIsoDate(nearestDeadline.publishTarget!).getDate()}</strong>
            <span>{new Intl.DateTimeFormat(undefined, { month: "short" }).format(fromIsoDate(nearestDeadline.publishTarget!))}</span>
          </div>
          <h3>{nearestDeadline.title}</h3>
          <p>{nearestDeadline.tasks.filter((task) => !task.done).length} blocks left before publish.</p>
          <div className="deadline-progress">
            <i style={{
              width: `${nearestDeadline.tasks.length ? (nearestDeadline.tasks.filter((task) => task.done).length / nearestDeadline.tasks.length) * 100 : 0}%`,
              background: projectColor(nearestDeadline),
            }} />
          </div>
        </> : (
          /* A date badge with no date is just a coloured square. An empty state
             needs its own shape, not the filled state's shape emptied out. */
          <div className="deadline-empty">
            <Check size={18} />
            <div>
              <h3>No deadline pressure</h3>
              <p>Your active projects have room to move.</p>
            </div>
          </div>
        )}
      </Card>

      <Card className="focus-progress">
        <span className="card-kicker">Focus project</span>
        <h3>{focus?.title || "No project yet"}</h3>
        <div
          className="focus-ring"
          style={{
            "--progress": `${total ? (done / total) * 360 : 0}deg`,
            "--project": focus ? projectColor(focus) : "#7c5cff",
          } as React.CSSProperties}
        >
          <strong>{done}/{total}</strong><small>blocks</small>
        </div>
        <Button variant="ghost" onClick={() => (focus ? openPlanner() : navigate(paths.ideas))}>
          {focus ? "View project" : "Find an idea"}<ArrowRight />
        </Button>
      </Card>
    </div>
  </div>;
}

function AgendaRow({ item, onClick }: { item: ScheduledItem; onClick: () => void }) {
  return <button onClick={onClick}>
    <i style={{ background: item.color }} />
    <div><strong>{item.title}</strong><small>{item.projectTitle} · {item.durationMinutes}m</small></div>
    <span>{item.status === "completed" ? <Check /> : item.scheduledTime ? <><Clock3 />{item.scheduledTime}</> : "Flexible"}</span>
  </button>;
}
