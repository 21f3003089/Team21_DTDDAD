import { useMemo, useState } from "react";
import { BookOpen, CheckCircle2, Sparkles } from "lucide-react";
import { Button, Card, PageHeader } from "../components/ui";
import { useCompass } from "../store/store";
import { snapshot } from "../store/selectors";

const PROMPTS = [
  "What felt different this week?",
  "What did you avoid, and why?",
  "What would you do the same again?",
  "What took longer than you expected?",
  "What are you glad you published?",
];

export function Reflect() {
  const { state, dispatch } = useCompass();
  const view = useMemo(() => snapshot(state), [state]);
  const currentWeek = view.next?.milestone.week ?? 4;
  const [prompt, setPrompt] = useState(PROMPTS[0]);
  const [body, setBody] = useState("");

  function save() {
    if (body.trim().length < 10) return;
    dispatch({ type: "writeReflection", week: currentWeek, prompt, body: body.trim() });
    setBody("");
  }

  return <div className="reflect-page">
    <PageHeader
      eyebrow={`Week ${currentWeek} reflection`}
      title="Pause long enough to notice what worked."
      description="A short reflection closes the learning loop and improves what you make next."
      action={<span className="reflection-count"><BookOpen size={15}/>{state.reflections.length} saved</span>}
    />

    <div className="reflect-page__layout">
      <Card className="reflect-compose">
        <span className="card-kicker">Choose one prompt</span>
        <div className="reflect-prompts reflect-prompts--large">
          {PROMPTS.map((item) => <button key={item} className={prompt === item ? "selected" : ""} onClick={() => setPrompt(item)}>{item}</button>)}
        </div>
        <label htmlFor="reflection-body">Your reflection</label>
        <textarea id="reflection-body" value={body} onChange={(event) => setBody(event.target.value)} placeholder={prompt}/>
        <div className="reflect-foot">
          <small>{body.trim().length < 10 ? "A sentence or two is enough" : "Ready to save"}</small>
          <Button disabled={body.trim().length < 10} onClick={save}><Sparkles size={15}/> Save reflection</Button>
        </div>
      </Card>

      <aside className="reflection-history">
        <span className="card-kicker">Previous reflections</span>
        {state.reflections.length ? state.reflections.map((item) => <Card key={item.id} className="reflection-history__item">
          <span><CheckCircle2 size={14}/> Week {item.week} · {new Date(item.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
          <strong>{item.prompt}</strong>
          <p>{item.body}</p>
        </Card>) : <Card className="reflection-history__empty"><BookOpen size={20}/><strong>Your learning log starts here.</strong><p>Saved reflections will stay visible beside the next one.</p></Card>}
      </aside>
    </div>
  </div>;
}
