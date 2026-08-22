import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Award, BookOpen, Check, Coins, Flame, Gift, LifeBuoy, Lightbulb, Mic,
  PenSquare, Rocket, ShieldCheck, Sparkles, Target, UserCheck,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button, Card, EmptyState, Meter, PageHeader, SectionTitle } from "../components/ui";
import {
  badges, coinHistory, coins, COIN_RULES, nextBadge, REWARD_CATALOG, streak, totalActions, weeklyActivity,
} from "../store/rewards";
import { useCompass } from "../store/store";
import { snapshot } from "../store/selectors";
import { paths } from "../routes";

/**
 * Progress: the habit tracker, and the only place reflections live.
 *
 * Every number is derived from the event log rather than stored, which is what
 * makes the chart trustworthy — it used to be a hardcoded array of seven
 * numbers that never changed no matter what the creator did.
 *
 * The framing is deliberate too: actions you control, never reach. There is no
 * follower count anywhere in this app, and this is the screen where its absence
 * is most conspicuous and most on purpose.
 */

const RULE_ICON: Record<string, LucideIcon> = {
  idea: Lightbulb, angle: Sparkles, draft: PenSquare, practice: Mic,
  check: ShieldCheck, publish: Rocket, reflect: BookOpen, recovery: LifeBuoy, profile: UserCheck,
};

const PROMPTS = [
  "What felt different this week?",
  "What did you avoid, and why?",
  "What would you do the same again?",
  "What took longer than you expected?",
  "What are you glad you published?",
];

export function Progress() {
  const navigate = useNavigate();
  const { state, dispatch } = useCompass();
  const view = useMemo(() => snapshot(state), [state]);

  const [body, setBody] = useState("");
  const [prompt, setPrompt] = useState(PROMPTS[0]);
  const [rewardMessage, setRewardMessage] = useState<string | null>(null);

  const activity = weeklyActivity(state);
  const peak = Math.max(1, ...activity.map((day) => day.count));
  const earned = badges(state);
  const upcoming = nextBadge(state);
  const history = coinHistory(state);
  const currentWeek = view.next?.milestone.week ?? 4;
  const balance = coins(state);
  const redemptions = state.events.filter((event) => event.type === "reward_redeemed").reverse();

  function redeem(reward: (typeof REWARD_CATALOG)[number]) {
    if (balance < reward.cost) return;
    dispatch({ type: "redeemReward", rewardId: reward.id, rewardName: `${reward.brand} ${reward.title}`, cost: reward.cost });
    setRewardMessage(`${reward.brand} voucher redeemed — your code is ready below.`);
    window.setTimeout(() => setRewardMessage(null), 3200);
  }

  function writeReflection() {
    if (body.trim().length < 10) return;
    dispatch({ type: "writeReflection", week: currentWeek, prompt, body: body.trim() });
    setBody("");
  }

  return <>
    <PageHeader
      eyebrow="Habit tracker"
      title="Actions build the habit."
      description="Views fluctuate and none of them are yours to control. Everything counted here is."
      action={<Button onClick={() => navigate(paths.plan)}>Back to the plan</Button>}
    />

    <div className="stats-grid">
      <Card><Flame /><strong>{streak(state)}</strong><span>day rhythm</span></Card>
      <Card><Coins /><strong>{coins(state)}</strong><span>creator coins</span></Card>
      <Card><Award /><strong>{earned.length}</strong><span>badges earned</span></Card>
      <Card><Rocket /><strong>{view.published}</strong><span>{view.published === 1 ? "piece published" : "pieces published"}</span></Card>
    </div>

    <Card className="rewards-market">
      <div className="rewards-market__head">
        <div><span className="card-kicker">Rewards store</span><h2>Spend your creator coins.</h2><p>Choose a reward and redeem it here. This frontend prototype generates a demo voucher code instantly.</p></div>
        <div className="reward-balance"><Coins size={17} /><strong>{balance}</strong><span>available</span></div>
      </div>
      {rewardMessage && <p className="reward-success"><Check size={14} /> {rewardMessage}</p>}
      <div className="reward-grid">
        {REWARD_CATALOG.map((reward) => <article key={reward.id} className="reward-card">
          <span className="reward-brand" style={{ background: reward.color }}>{reward.brand.slice(0, 1)}</span>
          <small>{reward.category}</small>
          <strong>{reward.brand}</strong>
          <p>{reward.title}</p>
          <button disabled={balance < reward.cost} onClick={() => redeem(reward)}>
            <Gift size={14} /> {balance >= reward.cost ? `Redeem · ${reward.cost} coins` : `${reward.cost - balance} more coins`}
          </button>
        </article>)}
      </div>
      {redemptions.length > 0 && <div className="voucher-list">
        <span className="card-kicker">Your vouchers</span>
        {redemptions.map((event) => <div key={event.id}><span><Gift size={14} /><strong>{event.label.replace("Redeemed ", "")}</strong></span><code>{String(event.meta.code)}</code></div>)}
      </div>}
    </Card>

    <div className="progress-layout">
      <div className="progress-main">
        <Card className="activity-card">
          <div className="card-heading">
            <div><span className="card-kicker">Last seven days</span><h2>What you actually did</h2></div>
            <strong>{totalActions(state)} <small>total</small></strong>
          </div>
          <div className="activity-chart">
            {activity.map((day) => (
              <div key={day.date} title={`${day.count} on ${day.date}`}>
                <i
                  className={day.excused ? "excused" : ""}
                  style={{ height: `${Math.max(4, (day.count / peak) * 100)}%` }}
                />
                <span>{day.weekday.slice(0, 1)}</span>
              </div>
            ))}
          </div>
          {activity.every((day) => day.count === 0) && (
            <p className="activity-empty">
              Nothing logged yet. Capturing an idea, drafting, practising or publishing all show up here.
            </p>
          )}
          {state.excusedDays.length > 0 && (
            <p className="activity-excused">
              <LifeBuoy size={14} /> {state.excusedDays.length} day
              {state.excusedDays.length === 1 ? "" : "s"} protected by Recovery Mode — they do not break your rhythm.
            </p>
          )}
        </Card>

        <Card className="reflect-card">
          <SectionTitle title="Reflection" sub="Two lines is enough. Nobody else reads this." />
          <div className="reflect-prompts">
            {PROMPTS.slice(0, 3).map((item) => (
              <button key={item} className={prompt === item ? "selected" : ""} onClick={() => setPrompt(item)}>
                {item}
              </button>
            ))}
          </div>
          <textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder={prompt}
          />
          <div className="reflect-foot">
            <small>{body.trim().length < 10 ? "A sentence or two" : "Ready"}</small>
            <Button disabled={body.trim().length < 10} onClick={writeReflection}>Save reflection</Button>
          </div>

          {state.reflections.length > 0 && (
            <div className="reflection-list">
              {state.reflections.slice(0, 4).map((item) => (
                <div key={item.id} className="reflection">
                  <span className="card-kicker">Week {item.week} · {new Date(item.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
                  <strong>{item.prompt}</strong>
                  <p>{item.body}</p>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="badges-card">
          <SectionTitle title="Badges" />
          {earned.length ? (
            <div className="badge-row">
              {earned.map((badge) => (
                <span key={badge.name} className="badge">
                  <Award size={15} />
                  <strong>{badge.name}</strong>
                  <small>{badge.blurb}</small>
                </span>
              ))}
            </div>
          ) : (
            <EmptyState title="None yet" body="Capturing your first idea earns the first one — it is not a high bar on purpose." />
          )}

          {upcoming && (
            <div className="next-badge">
              <div><strong>Next: {upcoming.name}</strong><small>{upcoming.blurb}</small></div>
              {upcoming.target > 0 && <Meter value={upcoming.current} total={upcoming.target} tone="amber" />}
            </div>
          )}
        </Card>
      </div>

      <aside className="progress-aside">
        <Card className="coin-guide">
          <span className="card-kicker">Creator coins</span>
          <h2>How you earn them</h2>
          <p>Coins reward actions you control. Spend them in the rewards store above on shopping, creator-tool, gaming, and everyday vouchers.</p>
          <div className="coin-rules">
            {COIN_RULES.map((rule) => {
              const Icon = RULE_ICON[rule.icon] ?? Sparkles;
              return (
                <div key={rule.event}>
                  <span><Icon size={15} /></span>
                  <strong>{rule.label}</strong>
                  <em>+{rule.amount}</em>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="coin-history">
          <span className="card-kicker">Recent</span>
          <h2>Coin history</h2>
          {history.length ? history.slice(0, 8).map((item, index) => (
            <div key={`${item.at}-${index}`} className="coin-row">
              <span className={item.amount >= 0 ? "positive" : "negative"}>{item.amount >= 0 ? "+" : ""}{item.amount}</span>
              <div>
                <strong>{item.label}</strong>
                <small>{new Date(item.at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</small>
              </div>
            </div>
          )) : <p className="history-empty">Coins you earn will appear here.</p>}
        </Card>

        <Card className="rhythm-card">
          <span className="card-kicker">Your rhythm</span>
          <p>
            A streak counts days you did something real. Days forgiven by Recovery Mode count too —
            a gap you owned is not a gap you failed.
          </p>
          <div className="rhythm-days">
            {activity.map((day) => (
              <i key={day.date} className={day.count > 0 ? "on" : day.excused ? "excused" : ""} title={day.date}>
                {day.count > 0 ? <Check size={11} /> : null}
              </i>
            ))}
          </div>
        </Card>
      </aside>
    </div>
  </>;
}
