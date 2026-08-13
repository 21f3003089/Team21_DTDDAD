import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Check, Lightbulb, Mic, Rocket, ShieldCheck, Sparkles } from "lucide-react";
import { paths } from "../routes";

/**
 * The landing page.
 *
 * The hero is the product, not a picture of it. Creator Compass's one real
 * idea — that milestones complete themselves when the work exists — is
 * invisible in a screenshot, so the page performs it: scroll, and the week card
 * ticks its own milestones as their evidence arrives.
 *
 * Depth comes from elevation on the warm paper palette rather than a dark neon
 * hero. That is a deliberate call: a glowing black landing page reads as
 * hustle-grindset, which is the opposite of what this product argues for.
 *
 * All motion is scroll- or cursor-driven and every effect is disabled under
 * `prefers-reduced-motion`, where the page renders in its finished state.
 */

/** Scroll progress through an element, 0 → 1, on rAF. */
function useScrollProgress(ref: React.RefObject<HTMLElement | null>) {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setProgress(1);
      return;
    }
    let frame = 0;
    const measure = () => {
      frame = 0;
      const node = ref.current;
      if (!node) return;
      const rect = node.getBoundingClientRect();
      const travel = rect.height - window.innerHeight;
      setProgress(travel <= 0 ? 0 : Math.min(1, Math.max(0, -rect.top / travel)));
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(measure); };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [ref]);
  return progress;
}

/** Adds `is-in` once an element has been seen, so reveals never replay. */
function useReveal<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      node.classList.add("is-in");
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { node.classList.add("is-in"); observer.disconnect(); } },
      // threshold:0 with a bottom margin, not a percentage of the element: a
      // band taller than the viewport can never show 25% of itself at once,
      // so on a phone the loop and vanity sections stayed invisible.
      { threshold: 0, rootMargin: "0px 0px -12% 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return ref;
}

/** The milestones the hero card ticks, in the order the cycle actually runs. */
const HERO_MILESTONES = [
  { title: "Capture a real observation", evidence: "idea saved to your Vault" },
  { title: "Choose the angle to make", evidence: "angle chosen · 5-slide breakdown" },
  { title: "Draft it badly on purpose", evidence: "142 words written" },
  { title: "Run the pre-publish check", evidence: "scored 84/100" },
  { title: "Publish it", evidence: "published · 1 of 3 this cycle" },
];

const WEEKS = [
  { n: 1, title: "Break the seal", focus: "Shipping" },
  { n: 2, title: "Work on the craft", focus: "Practice" },
  { n: 3, title: "Find the rhythm", focus: "Repeatability" },
  { n: 4, title: "Close the loop", focus: "Consistency" },
];

export function Welcome() {
  const navigate = useNavigate();
  const stageRef = useRef<HTMLElement | null>(null);
  const progress = useScrollProgress(stageRef);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  // Cursor parallax, clamped hard. Enough to feel like a solid object in space,
  // not enough to become a toy that distracts from the copy.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const onMove = (event: MouseEvent) => {
      setTilt({
        x: ((event.clientY / window.innerHeight) - 0.5) * -7,
        y: ((event.clientX / window.innerWidth) - 0.5) * 9,
      });
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMove);
  }, []);

  // Milestones complete one at a time across the pinned hero.
  // Spread the ticking across most of the pin, so the card is not finished
  // with a third of the scroll still to go.
  const completed = Math.min(
    HERO_MILESTONES.length,
    Math.floor(Math.max(0, (progress - 0.08) / 0.78) * (HERO_MILESTONES.length + 0.35)),
  );

  const howRef = useReveal<HTMLElement>();
  const vanityRef = useReveal<HTMLElement>();
  const practiceRef = useReveal<HTMLElement>();
  const ctaRef = useReveal<HTMLElement>();

  return (
    <div className="landing">
      {/* ---------------------------------------------------------- hero --- */}
      <section className="stage" ref={stageRef}>
        <div className="stage__pin">
          <div className="hero">
            <div className="hero__copy">
              <span className="hero__eyebrow">Creator Compass</span>
              {/* No hard break: the line count changes with viewport, and a
                  forced one orphaned "ticks" on its own line. text-wrap:balance
                  does the job at every width. */}
              <h1>Your plan ticks <em>itself</em> off.</h1>
              <p className="hero__lede">
                Four weeks. Three pieces published. Nothing to check off by hand — do the work
                and the plan already knows.
              </p>
              <div className="hero__actions">
                <button className="cta" onClick={() => navigate(paths.onboarding)}>
                  Build my four weeks <ArrowRight size={18} />
                </button>
                <span className="hero__note">No account. No server. Everything stays on this device.</span>
              </div>
            </div>

            {/* The signature: a real week card, completing itself as you scroll. */}
            <div
              className="deck"
              style={{ "--tilt-x": `${tilt.x}deg`, "--tilt-y": `${tilt.y}deg`, "--p": progress } as React.CSSProperties}
            >
              <div className="deck__stack" aria-hidden="true">
                {WEEKS.slice(1).reverse().map((week, index) => (
                  <div className="deck__ghost" key={week.n} style={{ "--i": WEEKS.length - 1 - index } as React.CSSProperties}>
                    <span className="deck__ghostLabel">Week {week.n}</span>
                    <strong>{week.title}</strong>
                    <em>{week.focus}</em>
                  </div>
                ))}
              </div>

              <article className="deck__card">
                <header className="deck__head">
                  <span className="deck__badge">1</span>
                  <div>
                    <span className="deck__kicker">Week 1 · Shipping</span>
                    <h2>Break the seal</h2>
                  </div>
                  <span className="deck__count">{completed}/{HERO_MILESTONES.length}</span>
                </header>

                <ul className="deck__list">
                  {HERO_MILESTONES.map((item, index) => {
                    const done = index < completed;
                    return (
                      <li key={item.title} className={done ? "done" : ""}>
                        <span className="deck__tick">{done ? <Check size={13} strokeWidth={3} /> : null}</span>
                        <span className="deck__body">
                          <span className="deck__title">{item.title}</span>
                          {/* Mono, because this is a fact the app verified rather
                              than a claim it is making. */}
                          <span className="deck__evidence">{item.evidence}</span>
                        </span>
                      </li>
                    );
                  })}
                </ul>

                <footer className="deck__foot">
                  <div className="deck__bar"><i style={{ width: `${(completed / HERO_MILESTONES.length) * 100}%` }} /></div>
                  <span>{completed === HERO_MILESTONES.length ? "Week 1 complete — week 2 opens" : "No checkboxes. It reads your work."}</span>
                </footer>
              </article>
            </div>
          </div>

          <span className="stage__hint" style={{ opacity: 1 - progress * 3 }}>Scroll</span>
        </div>
      </section>

      {/* --------------------------------------------------------- how it --- */}
      <section className="band band--how" ref={howRef}>
        <header className="band__head">
          <span className="band__eyebrow">The loop</span>
          <h2>Five moves, and the plan keeps score.</h2>
          <p>
            Each milestone names the evidence that finishes it. There is no way to mark something
            done without doing it, and no way to do it without the plan noticing.
          </p>
        </header>

        <ol className="loop">
          {[
            { icon: <Lightbulb size={18} />, name: "Capture", said: "Something you were asked about.", proof: "an idea with substance" },
            { icon: <Sparkles size={18} />, name: "Choose", said: "Three angles. Pick one.", proof: "an angle selected" },
            { icon: <Mic size={18} />, name: "Rehearse", said: "Privately, before anyone sees.", proof: "a scored take" },
            { icon: <ShieldCheck size={18} />, name: "Check", said: "It reads the draft you wrote.", proof: "a check that ran" },
            { icon: <Rocket size={18} />, name: "Publish", said: "Done beats perfect.", proof: "a piece that went out" },
          ].map((step, index) => (
            <li key={step.name} style={{ "--d": `${index * 70}ms` } as React.CSSProperties}>
              <span className="loop__icon">{step.icon}</span>
              <strong>{step.name}</strong>
              <p>{step.said}</p>
              <span className="loop__proof">finishes on {step.proof}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* --------------------------------------------------------- vanity --- */}
      <section className="band band--vanity" ref={vanityRef}>
        <div className="vanity">
          <p className="vanity__lead">There is no follower count in this app.</p>
          <p className="vanity__body">
            Not hidden in a settings menu — <em>absent</em>. You cannot control who watches, so
            counting them only teaches you to feel bad on a schedule. Creator Compass counts days
            you worked, drafts you finished, and pieces you published. All yours.
          </p>
        </div>
      </section>

      {/* ------------------------------------------------------- practice --- */}
      <section className="band band--practice" ref={practiceRef}>
        <div className="practice-split">
          <div className="practice-split__copy">
            <span className="band__eyebrow">Confidence Coach</span>
            <h2>Be bad at it in private first.</h2>
            <p>
              Camera nerves stop more people than bad ideas do. Record a take nobody will ever see
              and get six specific notes back — then run it again and change one of them.
            </p>
          </div>

          <div className="scorecard">
            <div className="scorecard__head">
              <span>Take 3 · 41s</span>
              <strong>72<small>/100</small></strong>
            </div>
            {[
              ["Pace", 78, "+6"], ["Clarity", 81, "+4"], ["Energy", 66, "+11"],
              ["Filler words", 58, "+13"], ["Steadiness", 74, "+2"], ["Opening", 75, "+9"],
            ].map(([label, value, delta], index) => (
              <div
                className="scorecard__row"
                key={label as string}
                // Width travels as a custom property, not an inline width: an
                // inline width would beat the stylesheet and kill the fill.
                style={{ "--d": `${index * 60}ms`, "--w": `${value}%` } as React.CSSProperties}
              >
                <span>{label}</span>
                <div className="scorecard__track"><i /></div>
                <em>{delta}</em>
              </div>
            ))}
            <p className="scorecard__note">Six dimensions, and the change since your last take.</p>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ cta --- */}
      <section className="band band--cta" ref={ctaRef}>
        <h2>Four weeks from now, three things exist that don't today.</h2>
        <button className="cta cta--large" onClick={() => navigate(paths.onboarding)}>
          Build my four weeks <ArrowRight size={19} />
        </button>
        <span className="hero__note">Takes four questions. You can change any of them later.</span>
      </section>
    </div>
  );
}
