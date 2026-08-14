import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight, Award, CalendarRange, Check, Coins, Compass, Flame, Lightbulb,
  LifeBuoy, Mic, Quote, Search, ShieldCheck, Timer, UserX,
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
  { title: "Save the thing your friend asked you about", evidence: "“Why I stopped chasing meta builds” · in your Vault" },
  { title: "Pick an angle: the mistake, in 3 steps", evidence: "5-slide breakdown · ~35 min to make" },
  { title: "Draft it Tuesday, 20 minutes", evidence: "142 words · scheduled Tue 7:00pm" },
  { title: "Say the opening out loud, once", evidence: "take 3 · 72/100 · pace +9 on last week" },
  { title: "Check the hook, then post it", evidence: "84/100 · published Saturday · +40 coins" },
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

/** Ring geometry, shared by the SVG and the node placement. */
const RING_R = 150;
const RING_C = 2 * Math.PI * RING_R;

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
  const [hovered, setHovered] = useState<number | null>(null);
  // Hover wins over scroll, so the ring is explorable once you have reached it.
  const active = hovered ?? Math.max(0, Math.min(LOOP.length - 1, lit - 1));

  const problemRef = useReveal<HTMLElement>();
  const peopleRef = useReveal<HTMLElement>();
  const rhythmRef = useReveal<HTMLElement>();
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
                  <span className="deck__live">
                    <i /> watching
                  </span>
                </header>

                <ul className="deck__list">
                  {HERO_MILESTONES.map((item, index) => (
                    /* A checkbox invites a click, and these are never clicked —
                       people read an unticked box as something they forgot to do.
                       A status dot that fills reads as the app noticing instead. */
                    <li key={item.title} className={index < completed ? "done" : ""}>
                      <span className="deck__dot">{index < completed ? <Check size={11} strokeWidth={3.5} /> : null}</span>
                      <span className="deck__body">
                        <span className="deck__title">{item.title}</span>
                        {/* Mono: a fact the app observed, not a claim it made. */}
                        <span className="deck__evidence">{item.evidence}</span>
                      </span>
                    </li>
                  ))}
                </ul>

                <footer className="deck__foot">
                  <div className="deck__bar"><i style={{ width: `${(completed / HERO_MILESTONES.length) * 100}%` }} /></div>
                  <span>
                    {completed === HERO_MILESTONES.length
                      ? "Week 1 done — week 2 opens"
                      : `${completed} of ${HERO_MILESTONES.length} picked up automatically`}
                  </span>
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
          <h2>We interviewed a dozen creators. The same three stories kept coming back.</h2>
          <p>
            Different stages, different subjects — and underneath all of them, the same need for a
            clear, low-pressure next step.
          </p>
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
          <p>
            It is drawn as a ring because it is one. The sixth part hands back to the first, which
            is the only reason a missed week does not end the whole thing.
          </p>
        </header>

        <div className="ring">
          {/* The ring draws itself with scroll, and the centre reads out whichever
              part you have reached — so the shape carries the meaning rather than
              decorating six cards. */}
          <div className="ring__stage">
            <svg viewBox="0 0 400 400" className="ring__svg" aria-hidden="true">
              <circle className="ring__track" cx="200" cy="200" r={RING_R} />
              <circle
                className="ring__path" cx="200" cy="200" r={RING_R}
                strokeDasharray={RING_C}
                strokeDashoffset={RING_C * (1 - Math.min(1, loopProgress * 1.05))}
              />
            </svg>

            {LOOP.map((step, index) => {
              const angle = (-90 + index * 60) * (Math.PI / 180);
              const isLit = index < lit;
              return (
                <button
                  key={step.name}
                  type="button"
                  className={`ring__node ${isLit ? "is-lit" : ""} ${index === active ? "is-active" : ""}`}
                  // The label is pushed along the radius so it clears the ring
                  // stroke; sitting directly under the icon, it crossed the line.
                  style={{
                    left: `${50 + (RING_R / 4) * Math.cos(angle)}%`,
                    top: `${50 + (RING_R / 4) * Math.sin(angle)}%`,
                    "--ox": Math.cos(angle).toFixed(3),
                    "--oy": Math.sin(angle).toFixed(3),
                  } as React.CSSProperties}
                  onMouseEnter={() => setHovered(index)}
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() => setHovered(index)}
                  onBlur={() => setHovered(null)}
                >
                  <span className="ring__icon">{step.icon}</span>
                  <span className="ring__name">{step.name}</span>
                </button>
              );
            })}

            <div className="ring__centre">
              <span className="ring__step">Step {active + 1} of 6</span>
              <strong>{LOOP[active].name}</strong>
              <p>{LOOP[active].job}</p>
            </div>
          </div>

          <ol className="ring__legend">
            {LOOP.map((step, index) => (
              <li
                key={step.name}
                className={`${index < lit ? "is-lit" : ""} ${index === active ? "is-active" : ""}`}
                onMouseEnter={() => setHovered(index)}
                onMouseLeave={() => setHovered(null)}
              >
                <span className="ring__legendNo">{index + 1}</span>
                <div>
                  <strong>{step.name}</strong>
                  <p>{step.job}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------------------------------------------------------- rhythm -- */}
      <section className="band band--rhythm" ref={rhythmRef}>
        <div className="rhythm">
          <div className="rhythm__copy">
            <span className="band__eyebrow">Habit tracker</span>
            <h2>A streak you can miss a day of.</h2>
            <p>
              Every action you control earns coins and keeps the rhythm: capturing, drafting,
              rehearsing, checking, publishing. Miss a day and Recovery Mode forgives it, so one
              bad week costs you a day — not the whole run.
            </p>
            <ul className="rhythm__points">
              <li><Flame size={16} /> Streak counts days you did something real</li>
              <li><Coins size={16} /> Coins for the work, never for the views</li>
              <li><Award size={16} /> Badges for finishing, not for going viral</li>
            </ul>
          </div>

          <div className="rhythm__card">
            <div className="rhythm__head">
              <span><Flame size={17} /> <strong>11</strong> day rhythm</span>
              <em>this month</em>
            </div>
            <div className="rhythm__days">
              {[1, 1, 1, 2, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1].map((state, index) => (
                <i key={index} className={state === 2 ? "forgiven" : state ? "on" : "off"}>
                  {state === 1 ? <Check size={11} strokeWidth={3.5} /> : null}
                </i>
              ))}
            </div>
            <p className="rhythm__legend">
              <span className="is-on" /> worked
              <span className="is-forgiven" /> forgiven by Recovery Mode
              <span className="is-off" /> rest day
            </p>
            <div className="rhythm__stats">
              <div><strong>340</strong><small>coins</small></div>
              <div><strong>4</strong><small>badges</small></div>
              <div><strong>3</strong><small>published</small></div>
            </div>
          </div>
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
            <span>What you will never see here</span>
            No follower count, no view count, no chart of who ignored you. You get the days you
            showed up, the drafts you finished, and the work that went out — the parts that were
            actually yours to control.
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
