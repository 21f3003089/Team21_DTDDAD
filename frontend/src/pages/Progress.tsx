import { ArrowRight, Award, CheckCircle2, Flame, Lightbulb, LifeBuoy, Mic, RotateCcw, Sparkles, Target, UserCheck } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button, Card, PageHeader } from "../components/ui";
import { paths } from "../routes";
import type { CreatorState } from "../types";

/** Icons for the reward rules the server publishes. */
const RULE_ICONS: Record<string, LucideIcon> = {
  idea: Lightbulb,
  task: CheckCircle2,
  practice: Mic,
  recovery: RotateCcw,
  publish: Sparkles,
  profile: UserCheck,
};

export function Progress({ data }: { data: CreatorState }) {
  const navigate = useNavigate();
  const { rewards, activity, coinRules, nextBadge, totalActions } = data;
  // Every number below now comes from the persisted event log. The chart used to
  // be `[2, 4, 1, 5, 3, 6, 4]` and the action count a hardcoded "25", regardless
  // of what the creator had actually done.
  const peak = Math.max(1, ...activity.map((day) => day.count));
  const badgeProgress = nextBadge?.target ? Math.min(100, ((nextBadge.current ?? 0) / nextBadge.target) * 100) : 0;
  const excused = rewards.excusedDays?.length ?? 0;

  return <>
    <PageHeader
      eyebrow="Creator progress"
      title="Actions build the habit."
      description="Views fluctuate. Practice and publishing rhythm are yours to grow."
      action={<Button onClick={() => navigate(paths.planner)}>Continue creating <ArrowRight size={16} /></Button>}
    />
    <div className="stats-grid">
      <Card><Flame /><strong>{rewards.streak}</strong><span>day creator rhythm</span></Card>
      <Card><Target /><strong>{rewards.coins}</strong><span>creator coins</span></Card>
      <Card><Award /><strong>{rewards.badges.length}</strong><span>badges earned</span></Card>
    </div>
    <div className="progress-layout">
      <div>
        <Card className="activity-card">
          <div className="card-heading">
            <div><span className="card-kicker">Last seven days</span><h2>Creator actions</h2></div>
            <strong>{totalActions} <small>total</small></strong>
          </div>
          <div className="activity-chart">{activity.map((day) => <div key={day.date} title={`${day.count} on ${day.date}`}>
            <i style={{ height: `${(day.count / peak) * 100}%` }} />
            <span>{day.weekday.slice(0, 1)}</span>
          </div>)}</div>
          {activity.every((day) => day.count === 0) && <p className="activity-empty">
            No actions logged yet. Completing a block, saving an idea or publishing all show up here.
          </p>}
          {excused > 0 && <p className="activity-excused">
            <LifeBuoy size={14} /> {excused} day{excused === 1 ? "" : "s"} protected by Recovery Mode.
          </p>}
        </Card>

        <Card className="badges-card">
          <div className="card-heading"><div><span className="card-kicker">Achievements</span><h2>Your badges</h2></div></div>
          <div>{rewards.badges.length
            ? rewards.badges.map((badge) => <span key={badge}>🏅 <strong>{badge}</strong></span>)
            : <span className="badges-empty">No badges yet — finishing a roadmap week earns the first one.</span>}
          </div>
          {nextBadge && <div className="next-badge">
            <div className="next-badge__meta"><strong>Next: {nextBadge.name}</strong><small>{nextBadge.requirement}</small></div>
            {/* Only coin-threshold badges have a measurable bar; the rest are
                simply "do this thing". */}
            {nextBadge.target !== undefined && <>
              <span>{nextBadge.current}/{nextBadge.target}</span>
              <div className="next-badge__bar"><i style={{ width: `${badgeProgress}%` }} /></div>
            </>}
          </div>}
        </Card>

        {/* Lives in the main column rather than the sidebar so the two columns
            carry comparable weight; stacked in the aside it left the left half
            of a wide screen empty below the badges. */}
        <Card className="recovery-nudge">
          <span className="card-kicker">Need a restart?</span>
          <div className="recovery-nudge__body">
            <div>
              <h2>Recovery Mode</h2>
              <p>If the week got away from you, Recovery Mode can make the next step lighter without costing your rhythm.</p>
            </div>
            <Button variant="ghost" onClick={() => navigate(paths.planner)}><LifeBuoy size={15} /> Open Recovery Mode</Button>
          </div>
        </Card>
      </div>
      <aside>
        <Card className="coin-guide">
          <span className="card-kicker">Creator coins</span>
          <h2>How to earn coins</h2>
          <p>Coins reward actions you control—not views or follower counts.</p>
          {/* Rendered from the server's reward table, so the screen cannot
              advertise a reward the backend does not actually grant. */}
          <div>{coinRules.map((rule) => {
            const Icon = RULE_ICONS[rule.icon] ?? Sparkles;
            return <div key={rule.event}><span><Icon size={16} /></span><strong>{rule.label}</strong><em>+{rule.amount}</em></div>;
          })}</div>
        </Card>

        <Card className="coin-history">
          <span className="card-kicker">Recent activity</span>
          <h2>Coin history</h2>
          {rewards.coinHistory?.length
            ? rewards.coinHistory.slice(0, 6).map((item, index) => <div key={`${item.label}-${index}`}>
              <span className={item.amount > 0 ? "positive" : "negative"}>{item.amount > 0 ? "+" : ""}{item.amount}</span>
              <div><strong>{item.label}</strong><small>{item.amount > 0 ? "Earned" : "Reversed"}</small></div>
            </div>)
            : <p className="history-empty">Your earned coins will appear here as you work.</p>}
        </Card>
      </aside>
    </div>
  </>;
}
