import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight, Check, CircleDot, Info, Mic, Play, Quote, Square,
  TrendingDown, TrendingUp, Volume2,
} from "lucide-react";
import { Button, Card, EmptyState, PageHeader, ScorePill, SectionTitle } from "../components/ui";
import { SCORE_LABELS, takeDelta } from "../data/practice";
import { useCompass } from "../store/store";
import { snapshot } from "../store/selectors";
import { paths } from "../routes";
import type { PracticeScores, PracticeTake } from "../types";

/**
 * The Practice Studio — private rehearsal with a delivery score.
 *
 * The research found camera confidence to be the single biggest blocker before
 * publishing, and asked for *concrete guidance* rather than encouragement. So a
 * take is scored on the six things creators actually worry about, and the
 * headline number is the least useful part: the dimension breakdown and the
 * change since last take are what tell you what to do next.
 *
 * "Private" is load-bearing. Nothing here is ever shown anywhere else, and the
 * page says so, because the value of a rehearsal is that it does not count.
 */
export function Practice() {
  const navigate = useNavigate();
  const { state, dispatch } = useCompass();
  const view = useMemo(() => snapshot(state), [state]);

  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [justScored, setJustScored] = useState<string | null>(null);
  const timer = useRef<number | null>(null);

  const takes = state.practice;
  const latest = takes[0] ?? null;
  const previous = takes[1] ?? null;
  const delta = latest ? takeDelta(latest, previous) : null;

  useEffect(() => () => { if (timer.current) window.clearInterval(timer.current); }, []);

  function start() {
    setRecording(true);
    setSeconds(0);
    timer.current = window.setInterval(() => setSeconds((value) => value + 1), 1000);
  }

  function stop() {
    if (timer.current) window.clearInterval(timer.current);
    setRecording(false);
    dispatch({ type: "recordTake", seconds, pieceId: view.piece?.id ?? null });
    setJustScored(new Date().toISOString());
    window.setTimeout(() => setJustScored(null), 3200);
  }

  const best = takes.length ? Math.max(...takes.map((take) => take.overall)) : 0;
  const trend = takes.length >= 2 ? takes[0].overall - takes[takes.length - 1].overall : 0;

  return <>
    <PageHeader
      eyebrow="Confidence Coach"
      title="Private practice. Nobody hears this but you."
      description="One take, one note, one change. That is the whole method — and it is the fastest way past a camera you are scared of."
      action={view.piece
        ? <Button variant="ghost" onClick={() => navigate(paths.studio)}>Back to the Studio <ArrowRight size={15} /></Button>
        : undefined}
    />

    <div className="practice-layout">
      <div className="practice-main">
        <Card className={`recorder ${recording ? "recording" : ""}`}>
          <div className="recorder__visual" aria-hidden="true">
            {Array.from({ length: 28 }, (_, index) => (
              <i
                key={index}
                style={{
                  height: recording ? `${18 + Math.abs(Math.sin((seconds + index) * 0.7)) * 62}%` : "16%",
                  animationDelay: `${index * 0.04}s`,
                }}
              />
            ))}
          </div>

          <div className="recorder__body">
            <span className="recorder__time">
              {String(Math.floor(seconds / 60)).padStart(2, "0")}:{String(seconds % 60).padStart(2, "0")}
            </span>
            {view.piece
              ? <p>Rehearsing the opening of <strong>{view.piece.title}</strong></p>
              : <p>No piece in production — this is a free rehearsal.</p>}

            {!recording
              ? <Button onClick={start}><Mic size={17} /> {takes.length ? "Start another take" : "Start your first take"}</Button>
              : <Button variant="danger" onClick={stop}><Square size={15} /> Stop and score</Button>}

            {recording && seconds < 12 && (
              <small className="recorder__hint">Keep going — under 12 seconds is too short to score properly.</small>
            )}
          </div>
        </Card>

        {/* Never pretend. The duration is real; the analysis is simulated, and
            saying so is the same rule the AI copy followed. */}
        <p className="practice-disclosure">
          <Info size={13} /> Timing is measured. The delivery analysis is simulated for this prototype —
          it models how scores move with practice rather than listening to your audio.
        </p>

        {latest && (
          <Card className={`take-result ${justScored ? "take-result--fresh" : ""}`}>
            <div className="take-result__head">
              <div>
                <span className="card-kicker">Take {takes.length} · {latest.seconds}s</span>
                <h3>{latest.overall >= 75 ? "That was a strong one." : latest.overall >= 55 ? "Solid, with one thing to fix." : "Rough — which is exactly what practice is for."}</h3>
              </div>
              <div className="take-result__score">
                <ScorePill score={latest.overall} size="lg" />
                {delta && delta.overall !== 0 && (
                  <span className={delta.overall > 0 ? "delta up" : "delta down"}>
                    {delta.overall > 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                    {delta.overall > 0 ? "+" : ""}{delta.overall} vs last take
                  </span>
                )}
              </div>
            </div>

            <div className="score-bars">
              {SCORE_LABELS.map(({ key, label, hint }) => {
                const value = latest.scores[key];
                const change = delta?.scores[key] ?? 0;
                return (
                  <div className="score-bar" key={key} title={hint}>
                    <div className="score-bar__label">
                      <span>{label}</span>
                      <strong>
                        {value}
                        {change !== 0 && <em className={change > 0 ? "up" : "down"}>{change > 0 ? "+" : ""}{change}</em>}
                      </strong>
                    </div>
                    <div className="score-bar__track">
                      <i className={value >= 75 ? "good" : value >= 55 ? "fair" : "poor"} style={{ width: `${value}%` }} />
                    </div>
                    <small>{hint}</small>
                  </div>
                );
              })}
            </div>

            <div className="take-detail">
              <div>
                <span className="card-kicker"><Volume2 size={13} /> Measured</span>
                <ul>
                  <li><strong>{latest.wordsPerMinute}</strong> words per minute <small>(130–160 is comfortable)</small></li>
                  <li><strong>{latest.fillerCount}</strong> filler word{latest.fillerCount === 1 ? "" : "s"}</li>
                  <li><strong>{latest.seconds}s</strong> total</li>
                </ul>
              </div>
              <div>
                <span className="card-kicker"><Quote size={13} /> What you said</span>
                <blockquote className="transcript">{latest.transcript}</blockquote>
              </div>
            </div>

            <div className="take-notes">
              <div className="take-notes__good">
                <span className="card-kicker">Working</span>
                <ul>{latest.strengths.map((item) => <li key={item}><Check size={13} /> {item}</li>)}</ul>
              </div>
              <div className="take-notes__fix">
                <span className="card-kicker">One thing to change</span>
                <ul>{latest.improvements.map((item) => <li key={item}><CircleDot size={13} /> {item}</li>)}</ul>
              </div>
            </div>

            <div className="next-take">
              <Play size={15} />
              <span><strong>Next take:</strong> {latest.nextPrompt}</span>
            </div>
          </Card>
        )}

        {!latest && (
          <EmptyState
            icon={<Mic size={22} />}
            title="No takes yet"
            body="Say your opening out loud once. It will be worse than you think and better than you fear, and only you will ever know."
          />
        )}
      </div>

      <aside className="practice-aside">
        <Card className="practice-stats">
          <span className="card-kicker">Your practice</span>
          <div className="practice-stats__grid">
            <div><strong>{takes.length}</strong><small>takes</small></div>
            <div><strong>{best || "—"}</strong><small>best score</small></div>
            <div><strong>{trend > 0 ? `+${trend}` : trend || "—"}</strong><small>since take 1</small></div>
          </div>
          {takes.length >= 2 && (
            <div className="practice-spark">
              {[...takes].reverse().map((take) => (
                <i key={take.id} style={{ height: `${Math.max(8, take.overall)}%` }} title={`Take: ${take.overall}`} />
              ))}
            </div>
          )}
        </Card>

        {takes.length > 1 && (
          <Card className="take-history">
            <SectionTitle title="Earlier takes" />
            {takes.slice(1, 6).map((take, index) => (
              <HistoryRow key={take.id} take={take} number={takes.length - index - 1} />
            ))}
          </Card>
        )}
      </aside>
    </div>
  </>;
}

function HistoryRow({ take, number }: { take: PracticeTake; number: number }) {
  const weakest = (Object.keys(take.scores) as (keyof PracticeScores)[])
    .sort((a, b) => take.scores[a] - take.scores[b])[0];
  const label = SCORE_LABELS.find((item) => item.key === weakest)?.label ?? "";
  return (
    <div className="history-row">
      <span className="history-row__number">{number}</span>
      <div>
        <strong>{take.seconds}s · {new Date(take.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</strong>
        <small>Weakest: {label}</small>
      </div>
      <ScorePill score={take.overall} size="sm" />
    </div>
  );
}
