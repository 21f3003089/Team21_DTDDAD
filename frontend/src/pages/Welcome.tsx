import { useEffect, useRef } from "react";
import type { MouseEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, CalendarDays, Camera, Check, Coins, Compass, Gift, Lightbulb, Mic, PenSquare, Play, ShieldCheck, Sparkles } from "lucide-react";
import { paths } from "../routes";

const STEPS = [
  { icon: CalendarDays, no: "01", title: "Get today’s next move", body: "Your niche, goal, platforms, and real availability become a scheduled four-week plan.", color: "violet" },
  { icon: Lightbulb, no: "02", title: "Turn observations into ideas", body: "Capture a thought or image, see three usable angles, and choose the one you would watch.", color: "amber" },
  { icon: PenSquare, no: "03", title: "Draft and check it", body: "Write in Studio and check the hook, clarity, audience fit, caption, and claims.", color: "mint" },
  { icon: Camera, no: "04", title: "Practise privately on video", body: "Record with your camera, watch the take back, and improve one dimension at a time.", color: "blue" },
];

const QUOTES = [
  { quote: "The front end is very clean.", name: "Ojas", role: "Aspiring gaming creator" },
  { quote: "It keeps the progress of my plan day by day.", name: "Arul", role: "Video creator starting a second channel" },
  { quote: "It gives ideas about what you can do to make it better.", name: "Aakanksha", role: "Travel and photography creator" },
];

export function Welcome() {
  const navigate = useNavigate();
  const heroRef = useRef<HTMLElement | null>(null);
  const start = () => navigate(paths.onboarding);
  useEffect(() => {
    const nodes = document.querySelectorAll<HTMLElement>(".product-proofbar, .product-section, .product-final");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { nodes.forEach((node) => node.classList.add("is-visible")); return; }
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (entry.isIntersecting) { entry.target.classList.add("is-visible"); observer.unobserve(entry.target); }
    }), { threshold: .12, rootMargin: "0px 0px -8% 0px" });
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);
  function moveHero(event: MouseEvent<HTMLElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--mx", ((((event.clientX - rect.left) / rect.width) - .5) * 2).toFixed(3));
    event.currentTarget.style.setProperty("--my", ((((event.clientY - rect.top) / rect.height) - .5) * 2).toFixed(3));
  }
  return <div className="product-landing">
    <nav className="product-nav">
      <button className="product-brand" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}><img src="/creator-compass-logo.svg" alt=""/><span><strong>Creator Compass</strong><small>Create · Grow · Inspire</small></span></button>
      <div className="product-nav__links"><a href="#how-it-works">How it works</a><a href="#features">Features</a><a href="#creators">Creator feedback</a></div>
      <button className="product-nav__cta" onClick={start}>Build my plan <ArrowRight size={15}/></button>
    </nav>

    <main>
      <section className="product-hero" ref={heroRef} onMouseMove={moveHero} onMouseLeave={() => { heroRef.current?.style.setProperty("--mx", "0"); heroRef.current?.style.setProperty("--my", "0"); }}>
        <div className="product-hero__copy">
          <span className="product-pill"><Sparkles size={14}/> A creator workspace built around your actual week</span>
          <h1>Know what to create.<br/><em>Practise it. Publish it.</em></h1>
          <p>Creator Compass takes your subject, platforms, monthly goal, and available hours, then guides each piece from a raw idea to a checked draft and a confident publish.</p>
          <div className="product-hero__actions"><button onClick={start}>Build my four-week plan <ArrowRight size={18}/></button><a href="#how-it-works"><Play size={15}/> See the product flow</a></div>
          <ul><li><Check size={14}/> No account required</li><li><Check size={14}/> Instagram + YouTube</li><li><Check size={14}/> Work stays on this device</li></ul>
        </div>
        <div className="product-preview" aria-label="Preview of the Today page">
          <div className="product-preview__rail"><img src="/creator-compass-logo.svg" alt="Creator Compass"/>{[CalendarDays,Lightbulb,PenSquare,Mic].map((Icon,i)=><span key={i} className={i===0?"active":""}><Icon size={17}/></span>)}</div>
          <div className="product-preview__main"><small>TODAY · SATURDAY</small><h2>Good morning, creator.</h2><p>Here is the one move that keeps your week going.</p><article className="next-move"><div><span>UP NEXT · 15 MINUTES</span><h3>Pick the angle you would actually watch</h3><p>Three directions, one idea. Choose the version worth making.</p><button>Choose an angle <ArrowRight size={13}/></button></div><b>Week 1<br/><em>2 of 5</em></b></article><div className="preview-week">{[{d:"Sat",n:"22",t:"Pick an angle",m:"15m"},{d:"Sun",n:"23",t:"Draft the opening",m:"35m"},{d:"Mon",n:"24",t:"Rest day",m:""},{d:"Tue",n:"25",t:"Run the check",m:"10m"}].map((day,i)=><div key={day.d} className={i===0?"today":""}><small>{day.d}</small><strong>{day.n}</strong><span>{day.t}</span><em>{day.m}</em></div>)}</div></div>
        </div>
      </section>

      <section className="product-proofbar"><span><Compass/><strong>Personal four-week plan</strong></span><span><Camera/><strong>Private video practice</strong></span><span><ShieldCheck/><strong>Pre-publish feedback</strong></span><span><Gift/><strong>Redeemable rewards</strong></span></section>

      <section className="product-section product-how" id="how-it-works"><header><span>HOW CREATOR COMPASS WORKS</span><h2>One connected flow from “maybe” to “published.”</h2><p>Every tab advances the same piece. You return to Today to see what comes next.</p></header><div className="product-step-grid">{STEPS.map(({icon:Icon,...step})=><article key={step.no} className={`product-step ${step.color}`}><span className="product-step__no">{step.no}</span><i><Icon size={22}/></i><h3>{step.title}</h3><p>{step.body}</p></article>)}</div></section>

      <section className="product-section product-features" id="features"><div className="feature-copy"><span>BUILT FOR REAL CREATOR SCHEDULES</span><h2>Your plan fits your available hours—not an imaginary perfect week.</h2><p>Select every platform, choose the days you can create, and enter different hours for each day. Creator Compass schedules the work and makes Today your starting point.</p><ul><li><Check/> Different weekday and weekend hours</li><li><Check/> Task titles and durations on Home</li><li><Check/> Direct links to the next action</li><li><Check/> Recovery after a missed day</li></ul></div><div className="feature-schedule"><div className="feature-schedule__head"><span>YOUR CREATION WEEK</span><strong>6.5 hours available</strong></div>{[{d:"Tuesday",h:"1.5h",task:"Capture + choose an angle"},{d:"Thursday",h:"2h",task:"Draft and practise"},{d:"Saturday",h:"3h",task:"Check, publish, and reflect"}].map(row=><div key={row.d}><span><strong>{row.d}</strong><small>{row.task}</small></span><b>{row.h}</b></div>)}</div></section>

      <section className="product-section product-tools"><header><span>MORE THAN A PLANNER</span><h2>The tools to finish the work are already inside.</h2></header><div><article><Lightbulb/><h3>Idea Vault</h3><p>Capture thoughts and visuals, generate angles, and track every idea.</p></article><article><Camera/><h3>Video Confidence Coach</h3><p>Record private camera takes, replay them, and compare attempts.</p></article><article><ShieldCheck/><h3>Constructive Check</h3><p>See what needs work and exactly how to improve it.</p></article><article><Coins/><h3>Coins and rewards</h3><p>Earn coins and redeem Amazon, Flipkart, Canva, Xbox, and more.</p></article></div></section>

      <section className="product-section product-voices" id="creators"><header><span>TESTED WITH CREATORS</span><h2>Built from genuine usability feedback.</h2></header><div>{QUOTES.map(item=><blockquote key={item.name}><p>“{item.quote}”</p><footer><strong>{item.name}</strong><span>{item.role}</span></footer></blockquote>)}</div></section>
      <section className="product-final"><img src="/creator-compass-logo.svg" alt=""/><span>YOUR NEXT FOUR WEEKS</span><h2>Stop carrying the whole content plan in your head.</h2><p>Answer four short questions. Start on Today with one clear action.</p><button onClick={start}>Build my Creator Compass <ArrowRight size={18}/></button></section>
    </main>
  </div>;
}
