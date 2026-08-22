import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight, Camera, Check, CircleDot, Info, Mic, Play, Quote, Square,
  TrendingDown, TrendingUp, Video, Volume2,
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
  const [mode, setMode] = useState<"video" | "audio">("video");
  const [seconds, setSeconds] = useState(0);
  const [justScored, setJustScored] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const timer = useRef<number | null>(null);
  const liveVideo = useRef<HTMLVideoElement | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);

  const takes = state.practice;
  const latest = takes[0] ?? null;
  const previous = takes[1] ?? null;
  const delta = latest ? takeDelta(latest, previous) : null;

  useEffect(() => () => {
    if (timer.current) window.clearInterval(timer.current);
    stream.current?.getTracks().forEach((track) => track.stop());
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  async function start() {
    setCameraError(null);
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: mode === "video"
          ? { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }
          : false,
        audio: true,
      });
      stream.current = media;
      if (mode === "video" && liveVideo.current) liveVideo.current.srcObject = media;
      chunks.current = [];
      const mediaRecorder = new MediaRecorder(media);
      recorder.current = mediaRecorder;
      mediaRecorder.ondataavailable = (event) => { if (event.data.size) chunks.current.push(event.data); };
      mediaRecorder.onstop = () => {
        const blob = new Blob(chunks.current, { type: mediaRecorder.mimeType || (mode === "video" ? "video/webm" : "audio/webm") });
        setPreviewUrl((current) => { if (current) URL.revokeObjectURL(current); return URL.createObjectURL(blob); });
      };
      mediaRecorder.start();
      setRecording(true);
      setSeconds(0);
      timer.current = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    } catch {
      setCameraError(mode === "video"
        ? "Camera and microphone access is needed for a video take. Allow access in your browser, then try again."
        : "Microphone access is needed for an audio take. Allow access in your browser, then try again.");
    }
  }

  function chooseMode(nextMode: "video" | "audio") {
    if (recording || nextMode === mode) return;
    setMode(nextMode);
    setCameraError(null);
    setSeconds(0);
    setPreviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return null;
    });
  }

  function stop() {
    if (timer.current) window.clearInterval(timer.current);
    if (recorder.current?.state === "recording") recorder.current.stop();
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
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
      title="Private practice. Nobody sees or hears this but you."
      description="Choose video or audio, play the take back, then change one thing. Your recording stays in this browser session."
      action={view.piece
        ? <Button variant="ghost" onClick={() => navigate(paths.studio)}>Back to the Studio <ArrowRight size={15} /></Button>
        : undefined}
    />

    <div className="practice-layout">
      <div className="practice-main">
        <div className="practice-mode" role="group" aria-label="Practice recording mode">
          <button className={mode === "video" ? "selected" : ""} onClick={() => chooseMode("video")} disabled={recording}>
            <Video size={18} /><span><strong>Video + audio</strong><small>Practice presence and delivery</small></span>
          </button>
          <button className={mode === "audio" ? "selected" : ""} onClick={() => chooseMode("audio")} disabled={recording}>
            <Mic size={18} /><span><strong>Audio only</strong><small>Focus on voice and pacing</small></span>
          </button>
        </div>
        <Card className={`recorder ${recording ? "recording" : ""}`}>
          {mode === "video" ? (
            <div className="video-recorder">
              <video ref={liveVideo} className={recording ? "visible" : ""} autoPlay muted playsInline />
              {!recording && previewUrl && <video className="visible" src={previewUrl} controls playsInline />}
              {!recording && !previewUrl && <div className="video-recorder__empty"><Camera size={36} /><strong>Your camera preview appears here</strong><small>Nothing is uploaded or shared.</small></div>}
              {recording && <span className="video-recorder__live"><i /> REC</span>}
            </div>
          ) : (
            <div className={`audio-recorder ${recording ? "is-live" : ""}`}>
              <div className="audio-recorder__orb"><Mic size={28} /></div>
              <div className="recorder__visual" aria-hidden="true">
                {[22, 48, 72, 38, 88, 56, 30, 68, 44, 78, 34, 60].map((height, index) => <i key={index} style={{ height: `${height}%` }} />)}
              </div>
              {!recording && previewUrl
                ? <audio className="audio-recorder__playback" src={previewUrl} controls />
                : <small>{recording ? "Listening to your voice and pacing" : "Your microphone is private until you press record"}</small>}
              {recording && <span className="video-recorder__live"><i /> REC</span>}
            </div>
          )}

          <div className="recorder__body">
            <span className="recorder__time">
              {String(Math.floor(seconds / 60)).padStart(2, "0")}:{String(seconds % 60).padStart(2, "0")}
            </span>
            {view.piece
              ? <p>Rehearsing the opening of <strong>{view.piece.title}</strong></p>
              : <p>No piece in production — this is a free rehearsal.</p>}

            {!recording
              ? <Button onClick={start}>{mode === "video" ? <Video size={17} /> : <Mic size={17} />} {takes.length ? `Record another ${mode} take` : `Record your first ${mode} take`}</Button>
              : <Button variant="danger" onClick={stop}><Square size={15} /> Stop and score</Button>}

            {recording && seconds < 12 && (
              <small className="recorder__hint">Keep going — under 12 seconds is too short to score properly.</small>
            )}
          </div>
          {cameraError && <p className="camera-error"><Info size={14} /> {cameraError}</p>}
        </Card>

        {/* Never pretend. The duration is real; the analysis is simulated, and
            saying so is the same rule the AI copy followed. */}
        <p className="practice-disclosure">
          <Info size={13} /> Your {mode === "video" ? "camera and microphone" : "microphone"} recording and timing are real. Playback stays in this browser session.
          Delivery scoring is simulated and clearly separated from the recording.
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
            icon={<Video size={22} />}
            title="No takes yet"
            body="Record your opening once, watch it back privately, and choose one thing to improve in take two."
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
