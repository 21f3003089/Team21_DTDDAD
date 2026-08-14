import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight, CalendarRange, Check, Compass, Lightbulb, LifeBuoy,
  Mic, Quote, Search, ShieldCheck, Timer, UserX,
} from "lucide-react";
import { paths } from "../routes";

/**
 * The landing page.
 *
 * Content is the team's own research, not invented marketing: the four
 * frictions and root cause from the problem slide, the three creators we
 * actually interviewed with their real quotes, the six-step support loop, and
 * the clear/safe/repeatable outcome. An earlier draft invented a five-step loop
 * and dropped Recovery, which is one of the six things the deck promises.
 *
 * The hero performs the product rather than describing it — Creator Compass's
 * one real idea, that milestones complete themselves when the work exists, is
 * invisible in a still image.
 *
 * Depth comes from elevation on the warm paper palette rather than a dark neon
 * hero: a glowing black landing page reads as hustle-grindset, which is the
 * opposite of what this product argues for. Every effect is scroll- or
 * cursor-driven and disabled under `prefers-reduced-motion`.
 */

const reduced = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Progress through a pinned section, 0 → 1. */
function usePinProgress(ref: React.RefObject<HTMLElement | null>) {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    if (reduced()) { setProgress(1); return; }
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

/** How far a normal section has travelled up the viewport, 0 → 1. */
function useSectionProgress(ref: React.RefObject<HTMLElement | null>) {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    if (reduced()) { setProgress(1); return; }
    let frame = 0;
    const measure = () => {
      frame = 0;
      const node = ref.current;
      if (!node) return;
      const rect = node.getBoundingClientRect();
      // 0 when the top edge reaches the lower third, 1 once it clears the middle.
      const start = window.innerHeight * 0.82;
      const end = window.innerHeight * 0.22;
      setProgress(Math.min(1, Math.max(0, (start - rect.top) / (start - end))));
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

/** Adds `is-in` once seen, so reveals never replay. */
function useReveal<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (reduced()) { node.classList.add("is-in"); return; }
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { node.classList.add("is-in"); observer.disconnect(); } },
      // threshold:0 with a bottom margin: a band taller than the viewport can
      // never show a fixed percentage of itself, so on a phone those sections
      // stayed invisible.
      { threshold: 0, rootMargin: "0px 0px -12% 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return ref;
}

const HERO_MILESTONES = [
  { title: "Capture a real observation", evidence: "idea saved to your Vault" },
  { title: "Turn it into a plan", evidence: "4 tasks scheduled on your days" },
  { title: "Rehearse it privately", evidence: "take 3 scored 72" },
  { title: "Check it before it goes out", evidence: "hook + clarity scored 84" },
  { title: "Publish it", evidence: "published · 1 of 3 this cycle" },
];

const WEEKS = [2, 3, 4];

/** Slide 3 — the four frictions, and the root cause underneath them. */
const FRICTIONS = [
  { icon: <UserX size={19} />, name: "Confidence", body: "Fear of judgment, camera anxiety, perfectionism." },
  { icon: <Lightbulb size={19} />, name: "Ideas", body: "Fresh ideas run out, and generic filler feels inauthentic." },
  { icon: <Timer size={19} />, name: "Consistency", body: "A busy week and one missed post break the whole routine." },
  { icon: <Search size={19} />, name: "Discovery", body: "Trends, formats and algorithm advice are fragmented." },
];

/** Slide 2 — the three creators the research was built on. */
const PEOPLE = [
  {
    name: "Koustav", role: "Aspiring creator",
    quote: "I've planned everything for months, but I still haven't uploaded my first video.",
    needs: "A simple starting point",
  },
  {
    name: "Riddhi", role: "Student · social media manager",
    quote: "I love creating for brands — I need the confidence to create for myself.",
    needs: "Safe practice before publishing",
  },
  {
    name: "Gaurav", role: "Finance professional",
    quote: "I have the knowledge; the hard part is making it entertaining and finding what's trending.",
    needs: "Relevant formats and discovery",
  },
];

/** Slide 4 — the six-step support loop, each with the job it does. */
const LOOP = [
  { icon: <Compass size={18} />, name: "Roadmap", job: "Choose a clear direction for the month." },
  { icon: <Lightbulb size={18} />, name: "Idea Vault", job: "Turn what you noticed into ideas worth making." },
  { icon: <CalendarRange size={18} />, name: "Planner", job: "Break one idea into tasks that fit your week." },
  { icon: <Mic size={18} />, name: "Practice", job: "Rehearse privately, scored on six dimensions." },
  { icon: <ShieldCheck size={18} />, name: "Check", job: "Improve the hook, clarity and fit before posting." },
  { icon: <LifeBuoy size={18} />, name: "Recover", job: "Restart gently after a missed post. No guilt." },
];

/** Slide 7 — what the loop adds up to. */
const OUTCOMES = [
  { label: "Clear", body: "You always know the next best action, and why it is that one." },
  { label: "Safe", body: "You practise and improve before anybody sees the work." },
  { label: "Repeatable", body: "A gap is something you recover from, not something you restart after." },
];

export function Welcome() {
  const navigate = useNavigate();
  const stageRef = useRef<HTMLElement | null>(null);
  const loopRef = useRef<HTMLElement | null>(null);
  const progress = usePinProgress(stageRef);
  const loopProgress = useSectionProgress(loopRef);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (reduced()) return;
    const onMove = (event: MouseEvent) => setTilt({
      x: ((event.clientY / window.innerHeight) - 0.5) * -6,
      y: ((event.clientX / window.innerWidth) - 0.5) * 8,
    });
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMove);
  }, []);

  const completed = Math.min(
    HERO_MILESTONES.length,
    Math.floor(Math.max(0, (progress - 0.06) / 0.8) * (HERO_MILESTONES.length + 0.4)),
  );
  const lit = Math.round(loopProgress * LOOP.length);

  const problemRef = useReveal<HTMLElement>();
  const peopleRef = useReveal<HTMLElement>();
  const outcomeRef = useReveal<HTMLElement>();
  const ctaRef = useReveal<HTMLElement>();

  return (
    <div className="landing">
      {/* ------------------------------------------------------------ hero -- */}
      <section className="stage" ref={stageRef}>
        <div className="stage__pin">
          <nav className="hero-nav">
            <span className="hero-nav__brand">
              <span className="hero-nav__mark"><Compass size={17} /></span>
              Creator Compass
            </span>
            <button className="hero-nav__cta" onClick={() => navigate(paths.onboarding)}>
              Start free <ArrowRight size={15} />
            </button>
          </nav>

          <div className="hero">
            <div className="hero__copy">
              <h1>From “I want to create” to “<em>I published.</em>”</h1>
              <p className="hero__lede">
                A four-week path that turns a vague intention into one scheduled, doable task —
                then the next one. Nothing to tick off by hand: do the work and the plan already knows.
              </p>
              <div className="hero__actions">
                <button className="cta" onClick={() => navigate(paths.onboarding)}>
                  Build my four weeks <ArrowRight size={18} />
                </button>
                <span className="hero__note">Four questions. No account, no server, nothing leaves this device.</span>
              </div>
            </div>

            <div
              className="deck"
              style={{ "--tilt-y": `${tilt.y}deg`, "--p": progress } as React.CSSProperties}
            >
              <div className="deck__stack" aria-hidden="true">
                {[...WEEKS].reverse().map((week, index) => (
                  <div className="deck__ghost" key={week} style={{ "--i": WEEKS.length - index } as React.CSSProperties}>
                    <span className="deck__ghostLabel">Week {week}</span>
                  </div>
                ))}
              </div>

              <article className="deck__card">
                <header className="deck__head">
                  <span className="deck__badge">1</span>
                  <div>
                    <span className="deck__kicker">Week 1 · Break the seal</span>
                    <h2>Publish one thing</h2>
                  </div>
                  <span className="deck__count">{completed}/{HERO_MILESTONES.length}</span>
                </header>

                <ul className="deck__list">
                  {HERO_MILESTONES.map((item, index) => (
                    <li key={item.title} className={index < completed ? "done" : ""}>
                      <span className="deck__tick">
                        {index < completed ? <Check size={13} strokeWidth={3} /> : null}
                      </span>
                      <span className="deck__body">
                        <span className="deck__title">{item.title}</span>
                        {/* Mono: this is a fact the app verified, not a claim it made. */}
                        <span className="deck__evidence">{item.evidence}</span>
                      </span>
                    </li>
                  ))}
                </ul>

                <footer className="deck__foot">
                  <div className="deck__bar"><i style={{ width: `${(completed / HERO_MILESTONES.length) * 100}%` }} /></div>
                  <span>{completed === HERO_MILESTONES.length ? "Week 1 done — week 2 opens" : "No checkboxes. It reads your work."}</span>
                </footer>
              </article>
            </div>
          </div>

          {/* The strip carries the four frictions the research named, so the
              bottom of the screen states the problem instead of trailing off. */}
          <div className="hero-strip">
            {FRICTIONS.map((item) => (
              <span key={item.name}>{item.icon}<em>{item.name}</em></span>
            ))}
            <span className="hero-strip__tail">
              <ArrowRight size={13} /> all four, handled
            </span>
          </div>

          <span className="stage__hint" style={{ opacity: Math.max(0, 1 - progress * 4) }}>Scroll</span>
        </div>
      </section>

      {/* --------------------------------------------------------- problem -- */}
      <section className="band band--problem" ref={problemRef}>
        <header className="band__head">
          <span className="band__eyebrow">What we found</span>
          <h2>Four things stop people publishing. None of them is laziness.</h2>
        </header>

        <div className="frictions">
          {FRICTIONS.map((item, index) => (
            <article className="friction" key={item.name} style={{ "--d": `${index * 90}ms` } as React.CSSProperties}>
              <span className="friction__icon">{item.icon}</span>
              <strong>{item.name}</strong>
              <p>{item.body}</p>
            </article>
          ))}
        </div>

        <p className="rootcause">
          <span>Root cause</span>
          Creators don't lack motivation. They lack a system that makes the next action feel
          safe and achievable.
        </p>
      </section>

      {/* ---------------------------------------------------------- people -- */}
      <section className="band band--people" ref={peopleRef}>
        <header className="band__head">
          <span className="band__eyebrow">Who we built it for</span>
          <h2>Three creators, three stages, one shared job.</h2>
          <p>Different contexts. The same need for a clear, low-pressure next step.</p>
        </header>

        <div className="people">
          {PEOPLE.map((person, index) => (
            <figure className="person" key={person.name} style={{ "--d": `${index * 110}ms` } as React.CSSProperties}>
              <Quote size={20} className="person__mark" />
              <blockquote>{person.quote}</blockquote>
              <figcaption>
                <strong>{person.name}</strong>
                <span>{person.role}</span>
              </figcaption>
              <span className="person__need">Needs · {person.needs}</span>
            </figure>
          ))}
        </div>

        <p className="shared-job">
          <em>Shared job:</em> move from intention to one confident action.
        </p>
      </section>

      {/* ------------------------------------------------------------ loop -- */}
      <section className="band band--loop" ref={loopRef}>
          <header className="band__head">
            <span className="band__eyebrow">The support loop</span>
            <h2>Six parts. One piece of content moving forward.</h2>
            <p>Each has a job, and each hands off to the next. The last one is the reason the loop keeps going.</p>
          </header>

          {/* The rail fills as you scroll, so the loop draws itself. */}
          <div className="loop" style={{ "--lit": lit, "--fill": `${(lit / LOOP.length) * 100}%` } as React.CSSProperties}>
            <div className="loop__rail" aria-hidden="true"><i /></div>
            {LOOP.map((step, index) => (
              <article className={`loop__step ${index < lit ? "is-lit" : ""}`} key={step.name}>
                <span className="loop__node">{step.icon}</span>
                <span className="loop__index">{index + 1}</span>
                <strong>{step.name}</strong>
                <p>{step.job}</p>
              </article>
            ))}
          </div>
      </section>

      {/* --------------------------------------------------------- outcome -- */}
      <section className="band band--outcome" ref={outcomeRef}>
        <div className="outcome">
          <header>
            <span className="band__eyebrow band__eyebrow--light">The outcome</span>
            <h2>Not one published post. A creator who knows how to publish the next one.</h2>
          </header>

          <div className="outcome__grid">
            {OUTCOMES.map((item, index) => (
              <div className="outcome__item" key={item.label} style={{ "--d": `${index * 120}ms` } as React.CSSProperties}>
                <strong>{item.label}</strong>
                <p>{item.body}</p>
              </div>
            ))}
          </div>

          <p className="principle">
            <span>Our design principle</span>
            Progress is measured through actions you control — not views, likes or followers.
          </p>
        </div>
      </section>

      {/* ------------------------------------------------------------- cta -- */}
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
