import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle, ArrowRight, Check, CheckCircle2, Eye, Heart, Lightbulb, MessageCircle, Mic, PenSquare,
  ExternalLink, Rocket, ShieldCheck, Sparkles, Wand2,
} from "lucide-react";
import { Button, Card, EmptyState, Modal, PageHeader, ScorePill, Toast } from "../components/ui";
import { useCompass } from "../store/store";
import { snapshot } from "../store/selectors";
import { paths } from "../routes";
import { detectPlatform, looksLikeUrl, readPublished } from "../data/published";
import type { CheckDimension, Piece } from "../types";

/**
 * The Studio: where a chosen angle becomes something published.
 *
 * A pipeline, not a set of sibling cards. Script → check → publish are stages of
 * one job, and an earlier build laid them out as three equal panels, which made
 * them look like alternatives you chose between. Here the stage you are on is
 * the one that is open, and the others collapse to a summary.
 *
 * The draft saves as you type. Losing a draft to a stray navigation is the
 * single most expensive failure this screen could have.
 */

const STAGES = ["Script", "Check", "Publish"] as const;
type Stage = (typeof STAGES)[number];
function resumeStage(piece: Piece | null | undefined): Stage {
  if (!piece) return "Script";
  if (piece.check) return "Publish";
  if (piece.draft.trim().split(/\s+/).filter(Boolean).length >= 40) return "Check";
  return "Script";
}

export function Studio() {
  const navigate = useNavigate();
  const { state, dispatch } = useCompass();
  const view = useMemo(() => snapshot(state), [state]);
  const piece = view.piece;
  const sourceIdea = state.ideas.find((idea) => idea.pieceId === piece?.id) ?? null;

  const [draft, setDraft] = useState(piece?.draft ?? "");
  const [stage, setStage] = useState<Stage>(() => resumeStage(piece));
  const [confirming, setConfirming] = useState(false);
  const [link, setLink] = useState("");
  const [fetching, setFetching] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Switching pieces (publishing one, starting the next) must load the new text.
  useEffect(() => { setDraft(piece?.draft ?? ""); setStage(resumeStage(piece)); }, [piece?.id]);

  // Autosave, debounced. The check is cleared by the reducer on every edit,
  // because a score that describes an older draft is worse than no score.
  useEffect(() => {
    if (!piece || draft === piece.draft) return;
    const timer = window.setTimeout(() => dispatch({ type: "saveDraft", pieceId: piece.id, draft }), 600);
    return () => window.clearTimeout(timer);
  }, [draft, piece, dispatch]);

  function flash(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(null), 2600);
  }

  if (!piece) {
    return <>
      <PageHeader eyebrow="Create" title="Nothing is ready to draft yet." />
      <EmptyState
        icon={<Lightbulb size={22} />}
        title="Pick an angle first"
        body="Capture a thought and choose one angle. Drafting opens as the next step in the same Create flow."
        action={<Button onClick={() => navigate(paths.ideas)}>Start creating <ArrowRight size={15} /></Button>}
      />
    </>;
  }

  const wordCount = draft.trim().split(/\s+/).filter(Boolean).length;
  const draftReady = wordCount >= 40;
  const check = piece.check;
  const published = Boolean(piece.publishedAt);

  return <>
    {toast && <Toast message={toast} />}

    <div className="create-journey" aria-label="Create flow">
      <button onClick={() => navigate(paths.ideas)}><i><Check size={12}/></i><strong>Capture</strong></button><b className="done"/><button onClick={() => navigate(paths.ideas)}><i><Check size={12}/></i><strong>Choose angle</strong></button><b className="done"/>{STAGES.map((name, index) => <span key={name} className={stage === name ? "active" : (index === 0 && draftReady) || (index === 1 && check) || (index === 2 && published) ? "done" : ""}><i>{((index === 0 && draftReady) || (index === 1 && check) || (index === 2 && published)) ? <Check size={12}/> : index + 3}</i><strong>{name}</strong></span>)}</div>

    <PageHeader
      eyebrow={`Create · ${piece.format}`}
      title={piece.title}
      description={`“${piece.hook}”`}
      action={
        <div className="create-actions"><Button variant="ghost" onClick={() => navigate(`${paths.ideas}?vault=1`)}>All ideas</Button><Button variant="ghost" onClick={() => navigate(paths.practice)}><Mic size={16} /> Rehearse it</Button></div>
      }
    />

    {sourceIdea && <Card className="source-context"><span><Lightbulb size={16}/><strong>From your idea</strong></span><p>{sourceIdea.text}</p><small>Chosen angle · {piece.hook}</small></Card>}

    {/* The pipeline. Each stage shows its own state, so you can see where you
        are without opening anything. */}
    <div className="pipeline">
      {STAGES.map((name, index) => {
        const done = index === 0 ? draftReady : index === 1 ? Boolean(check) : published;
        const active = stage === name;
        return (
          <button
            key={name}
            className={`pipeline__stage ${active ? "active" : ""} ${done ? "done" : ""}`}
            onClick={() => setStage(name)}
          >
            <span className="pipeline__mark">{done ? <Check size={14} /> : index + 1}</span>
            <span className="pipeline__label">
              <strong>{name}</strong>
              <small>
                {index === 0 && `${wordCount} words`}
                {index === 1 && (check ? `${check.overall}/100` : "not run")}
                {index === 2 && (published ? "published" : "not yet")}
              </small>
            </span>
          </button>
        );
      })}
    </div>

    {stage === "Script" && (
      <Card className="studio-draft">
        <div className="studio-draft__head">
          <div>
            <span className="card-kicker">Draft the actual script or caption</span>
            <p>Write the words you will say in the video or publish as the caption—not another idea note. Add at least 40 words so the check has enough context. It saves as you type.</p>
          </div>
          <span className={`word-count ${draftReady ? "ok" : ""}`}>{wordCount} / 40 words</span>
        </div>
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={`Open on the most surprising thing you know about this.\n\nThen: what you did, what changed, what you would tell someone starting.`}
        />
        <div className="studio-draft__foot">
          <small>{piece.draftUpdatedAt ? "Saved" : "Not saved yet"}</small>
          <Button disabled={!draftReady} onClick={() => {
            dispatch({ type: "saveDraft", pieceId: piece.id, draft });
            dispatch({ type: "runCheck", pieceId: piece.id });
            setStage("Check");
            flash("Script checked");
          }}>
            Check my script <Wand2 size={15} />
          </Button>
        </div>
      </Card>
    )}

    {stage === "Check" && (
      <div className="studio-check">
        {!draftReady && (
          <Card className="studio-blocked">
            <AlertTriangle size={18} />
            <div>
              <strong>There is not enough draft to check yet.</strong>
              <p>Write at least 40 words and the check will have something to work with.</p>
            </div>
            <Button variant="secondary" onClick={() => setStage("Script")}>Back to the script</Button>
          </Card>
        )}

        {draftReady && !check && (
          <Card className="studio-runcheck">
            <ShieldCheck size={22} />
            <h3>Run the pre-publish check</h3>
            <p>
              Hook, clarity, audience fit, caption and claims — measured from what you actually wrote.
              It never predicts how the piece will perform.
            </p>
            <Button onClick={() => { dispatch({ type: "runCheck", pieceId: piece.id }); flash("Checked"); }}>
              <Wand2 size={16} /> Check my script
            </Button>
          </Card>
        )}

        {check && <>
          <Card className={`check-summary ${check.ready ? "ready" : "not-ready"}`}>
            <div>
              <span className="card-kicker">Pre-publish check</span>
              <h3>{check.ready ? "Ready to publish." : "Worth one more pass."}</h3>
              <p>{check.safetyNote}</p>
            </div>
            <ScorePill score={check.overall} size="lg" />
          </Card>

          <div className="check-grid">
            <Dimension label="Hook" item={check.hook} />
            <Dimension label="Clarity" item={check.clarity} />
            <Dimension label="Audience fit" item={check.audienceFit} />
            <Dimension label="Caption" item={check.caption} />
            <Dimension label="Claims" item={check.claims} />
          </div>

          {check.suggestedOpening && (
            <Card className="check-suggestion">
              <span className="card-kicker">Try opening on</span>
              <blockquote>{check.suggestedOpening}</blockquote>
            </Card>
          )}

          <div className="studio-actions">
            <Button variant="secondary" onClick={() => setStage("Script")}><PenSquare size={15} /> Revise the script</Button>
            <Button onClick={() => setStage("Publish")}>Go to publish <ArrowRight size={15} /></Button>
          </div>
        </>}
      </div>
    )}

    {stage === "Publish" && (
      <Card className="studio-publish">
        {published ? <>
          <span className="publish-done"><CheckCircle2 size={26} /></span>
          <h3>This one is out.</h3>
          <p>
            Published {new Date(piece.publishedAt!).toLocaleDateString(undefined, { month: "long", day: "numeric" })}.
            {piece.selfReported && " You posted it and told us — that counts the same."}
          </p>

          {piece.publishedUrl && (
            <a className="published-link" href={piece.publishedUrl} target="_blank" rel="noreferrer noopener">
              {piece.publishedThumb && <img src={piece.publishedThumb} alt="" />}
              <span>
                <strong>{piece.publishedTitle ?? piece.publishedUrl}</strong>
                <small>{new URL(piece.publishedUrl).hostname.replace("www.", "")} · opens in a new tab</small>
              </span>
              <ExternalLink size={15} />
            </a>
          )}
          {piece.publishedMetrics && (
            <div className="published-snapshot">
              <div><span className="card-kicker">Demo engagement snapshot</span><small>Mock values for this frontend prototype</small></div>
              <span><Eye size={15}/><strong>{compactNumber(piece.publishedMetrics.views)}</strong><small>views</small></span>
              <span><Heart size={15}/><strong>{compactNumber(piece.publishedMetrics.likes)}</strong><small>likes</small></span>
              <span><MessageCircle size={15}/><strong>{compactNumber(piece.publishedMetrics.comments)}</strong><small>comments</small></span>
            </div>
          )}
          <div className="studio-actions">
            <Button onClick={() => navigate(paths.plan)}>Back to the plan <ArrowRight size={15} /></Button>
            <Button variant="ghost" onClick={() => dispatch({ type: "unpublish", pieceId: piece.id })}>
              Undo publish
            </Button>
          </div>
        </> : <>
          <span className="card-kicker">The last step</span>
          <h3>Publish “{piece.title}”</h3>
          <p>
            Done beats perfect. Post it on {(state.profile!.platforms ?? [state.profile!.platform]).join(" and ")}, then mark it here so your plan and
            your rhythm stay honest.
          </p>

          {check && !check.ready && (
            <div className="publish-warning">
              <AlertTriangle size={15} />
              <span>The check scored {check.overall}. You can publish anyway — it is your call, not the app's.</span>
            </div>
          )}
          {!check && (
            <div className="publish-warning">
              <AlertTriangle size={15} />
              <span>You have not run the check. Publishing without it is allowed, just not advised.</span>
            </div>
          )}

          <div className="studio-actions">
            <Button onClick={() => setConfirming(true)}><Rocket size={16} /> Add published post</Button>
            {!check && draftReady && (
              <Button variant="secondary" onClick={() => setStage("Check")}>Run the check first</Button>
            )}
          </div>
        </>}
      </Card>
    )}

    {confirming && (
      <Modal title="Add your published post" onClose={() => setConfirming(false)}>
        <p className="modal-lead">
          Paste the YouTube or Instagram URL. We will save it with the piece and create a sample engagement snapshot for this prototype.
        </p>

        <label className="field">
          <span className="field-label">YouTube or Instagram URL</span>
          <input
            autoFocus
            value={link}
            placeholder={state.profile!.platform === "YouTube"
              ? "https://youtube.com/watch?v=…"
              : "https://instagram.com/p/…"}
            onChange={(event) => setLink(event.target.value)}
          />
          <small className="field-note">
            {link && looksLikeUrl(link) && !["YouTube", "Instagram"].includes(detectPlatform(link))
              ? "Use a YouTube or Instagram post URL."
              : "Prototype mode: the engagement values shown after saving are mock data, not live platform analytics."}
          </small>
        </label>

        <div className="modal-actions">
          <Button variant="ghost" onClick={() => setConfirming(false)}>Not yet</Button>
          <Button
            loading={fetching}
            disabled={!looksLikeUrl(link) || !["YouTube", "Instagram"].includes(detectPlatform(link))}
            onClick={async () => {
              let meta = null;
              if (looksLikeUrl(link)) {
                setFetching(true);
                meta = await readPublished(link);
                setFetching(false);
              }
              dispatch({
                type: "publish",
                pieceId: piece.id,
                selfReported: true,
                url: meta?.url ?? null,
                title: meta?.title ?? null,
                thumb: meta?.thumbnail ?? null,
                metrics: meta?.metrics ?? null,
              });
              setConfirming(false);
              setLink("");
              flash("Published — that's one out");
            }}
          >
            <Sparkles size={16} /> Yes, it's live
          </Button>
        </div>
      </Modal>
    )}

  </>;
}

function compactNumber(value: number) {
  return new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

function Dimension({ label, item }: { label: string; item: CheckDimension }) {
  const tone = item.score >= 75 ? "good" : item.score >= 55 ? "fair" : "poor";
  return (
    <Card className={`check-dimension check-dimension--${tone}`}>
      <div className="check-dimension__head">
        <strong>{label}</strong>
        <ScorePill score={item.score} size="sm" />
      </div>
      <p>{item.verdict}</p>
      {item.fix && <span className="check-dimension__fix"><Wand2 size={12} /> {item.fix}</span>}
    </Card>
  );
}
