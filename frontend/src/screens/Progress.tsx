import { ArrowRight, Award, CheckCircle2, Flame, Lightbulb, Mic, RotateCcw, Sparkles, Target } from "lucide-react";
import { Button, Card, PageHeader } from "../components/ui";
import type { CreatorState, View } from "../types";

const coinRules = [
  { icon: Lightbulb, label: "Save an authentic idea", amount: 5 },
  { icon: CheckCircle2, label: "Complete a planned block", amount: 10 },
  { icon: Mic, label: "Finish private practice", amount: 15 },
  { icon: Sparkles, label: "Publish a project", amount: 40 },
  { icon: RotateCcw, label: "Use Recovery Mode", amount: 20 },
];

export function Progress({ data, setView }: {data: CreatorState; setView: (view: View) => void}) {
  const { rewards } = data;
  const nextBadgeTarget = 200;
  const badgeProgress = Math.min(100, rewards.coins / nextBadgeTarget * 100);
  const activity = [2, 4, 1, 5, 3, 6, 4];
  return <><PageHeader eyebrow="Creator progress" title="Actions build the habit." description="Views fluctuate. Practice and publishing rhythm are yours to grow." action={<Button onClick={() => setView("planner")}>Continue creating <ArrowRight size={16} /></Button>} />
    <div className="stats-grid"><Card><Flame /><strong>{rewards.streak}</strong><span>day creator rhythm</span></Card><Card><Target /><strong>{rewards.coins}</strong><span>creator coins</span></Card><Card><Award /><strong>{rewards.badges.length}</strong><span>badges earned</span></Card></div>
    <div className="progress-layout">
      <div>
        <Card className="activity-card"><div className="card-heading"><div><span className="card-kicker">This week</span><h2>Creator actions</h2></div><strong>25 <small>actions</small></strong></div><div className="activity-chart">{activity.map((value, index) => <div key={index}><i style={{ height: `${value / 6 * 100}%` }} /><span>{["M","T","W","T","F","S","S"][index]}</span></div>)}</div></Card>
        <Card className="badges-card"><div className="card-heading"><div><span className="card-kicker">Achievements</span><h2>Your badges</h2></div></div><div>{rewards.badges.map((badge) => <span key={badge}>🏅 <strong>{badge}</strong></span>)}</div>
          <div className="next-badge"><div><strong>Next: Creator in Motion</strong><small>{Math.max(0, nextBadgeTarget - rewards.coins)} coins to unlock</small></div><span>{rewards.coins}/{nextBadgeTarget}</span><div><i style={{ width: `${badgeProgress}%` }} /></div></div>
        </Card>
      </div>
      <aside>
        <Card className="coin-guide"><span className="card-kicker">Creator coins</span><h2>How to earn coins</h2><p>Coins reward actions you control—not views or follower counts.</p><div>{coinRules.map(({ icon: Icon, label, amount }) => <div key={label}><span><Icon size={16} /></span><strong>{label}</strong><em>+{amount}</em></div>)}</div></Card>
        <Card className="coin-history"><span className="card-kicker">Recent activity</span><h2>Coin history</h2>{rewards.coinHistory?.slice(0, 5).map((item, index) => <div key={`${item.label}-${index}`}><span className={item.amount > 0 ? "positive" : "negative"}>{item.amount > 0 ? "+" : ""}{item.amount}</span><div><strong>{item.label}</strong><small>{item.amount > 0 ? "Earned" : "Reversed"}</small></div></div>)}</Card>
      </aside>
    </div>
  </>;
}
