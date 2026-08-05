const initialState = {
  onboarded: false,
  screen: "welcome",
  previous: null,
  niche: "Personal finance",
  level: "Beginner",
  platform: "Instagram",
  goal: "Publish my first useful carousel",
  time: "3 hours / week",
  confidence: "Nervous, but ready",
  days: ["Tue", "Thu", "Sat"],
  ideas: [],
  selectedIdea: null,
  pendingIdeaImage: null,
  tasksDone: 1,
  checkReady: false,
  published: false,
  coins: 120,
  streak: 6,
  sheet: null,
  roadmap: null,
  pulse: null,
  directions: null,
  selectedDirection: null,
  project: null,
  practiceFeedback: null,
  precheck: null,
  busy: false,
  aiMode: "checking"
};

let state = loadState();
function loadState() {
  try { return { ...initialState, ...JSON.parse(localStorage.getItem("creatorCompassState")) }; }
  catch { return { ...initialState }; }
}
function saveState() { localStorage.setItem("creatorCompassState", JSON.stringify(state)); }
function setState(patch, renderNow = true) {
  state = { ...state, ...patch };
  saveState();
  if (renderNow) render();
}
function go(screen, patch = {}) {
  setState({ previous: state.screen, screen, sheet: null, ...patch });
}
function toast(message) {
  const el = document.getElementById("toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
}
function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, character => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#039;" }[character]));
}
async function api(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    method: options.method || "GET",
    headers: { "Content-Type":"application/json", ...(options.headers || {}) },
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || "Something went wrong");
  return payload;
}
async function withBusy(work, message = "Working…") {
  setState({ busy:true });
  toast(message);
  try { return await work(); }
  catch (error) { toast(error.message); throw error; }
  finally { setState({ busy:false }); }
}
function icon(name) {
  const icons = { home:"⌂", roadmap:"◇", ideas:"✦", planner:"☷", progress:"◉" };
  return icons[name] || "•";
}
function nav(active) {
  const destinations = [
    ["home","Home"], ["roadmap-ready","Roadmap"], ["ideas","Ideas"], ["planner","Planner"], ["progress","Progress"]
  ];
  return `<nav class="bottom-nav">${destinations.map(([screen,label]) =>
    `<button class="nav-button ${active === label.toLowerCase() ? "active":""}" data-go="${screen}"><b>${icon(label.toLowerCase())}</b>${label}</button>`
  ).join("")}</nav>`;
}
function topbar(title = "") {
  return `<div class="topbar">${title
    ? `<button class="icon-button" data-action="back">←</button><strong>${title}</strong>`
    : `<div class="brand-mini"><span class="brand-mark">C</span>Creator Compass</div>`}
    <div class="avatar">RI</div></div>`;
}
function screen(content, options = {}) {
  return `<section class="screen"><div class="screen-scroll ${options.nav ? "" : "no-nav"}">${content}</div>${options.nav ? nav(options.nav) : ""}</section>${state.busy ? `<div class="busy-layer"><div class="busy-card"><span class="spinner"></span><strong>Creator Compass is thinking…</strong><small>Shaping this around your profile</small></div></div>` : ""}${sheet()}`;
}
function progressBar(value, label = "") {
  return `${label ? `<div class="progress-copy"><span>${label}</span><span>${value}%</span></div>` : ""}<div class="progress-track"><div class="progress-fill" style="width:${value}%"></div></div>`;
}
function ideaCard(idea, index = 0) {
  const view = idea.analysis ? {
    image: idea.image, icon: idea.analysis.type === "Visual reference" ? "▧" : "💭",
    type: idea.analysis.type, title: idea.analysis.title, body: idea.analysis.summary,
    tag: idea.analysis.themes?.[0] || state.niche
  } : idea;
  return `<article class="card">
    ${view.image ? `<img class="idea-image" src="${view.image}" alt="Visual reference saved with this idea">` : ""}
    <div class="card-row"><div class="card-icon">${view.icon || "💭"}</div><div class="grow">
      <span class="card-label">${escapeHtml(view.type || "Observation")}</span>
      <h3>${escapeHtml(view.title)}</h3>
      <p>${escapeHtml(view.body || "Saved from a thought worth developing.")}</p>
      <div class="meta-row"><span class="chip">${escapeHtml(view.tag || state.niche)}</span><span class="chip chip-purple">Personal</span></div>
    </div></div>
    <div class="button-row"><button class="button button-secondary button-small" data-action="select-idea" data-index="${index}">Use this idea</button></div>
  </article>`;
}
function taskRow(name, meta, index, done = false) {
  return `<div class="task"><button class="check ${done ? "done":""}" data-action="task" data-index="${index}">${done ? "✓":""}</button>
    <div class="task-main"><strong>${name}</strong><small>${meta}</small></div><span class="task-time">${["20m","15m","30m","10m"][index] || "15m"}</span></div>`;
}
function welcome() {
  return screen(`
    <div style="padding-top:48px">
      <div class="brand"><span class="brand-mark">C</span><div><strong>Creator Compass</strong><small>Create · Grow · Inspire</small></div></div>
      <div style="margin:80px 0 42px">
        <span class="eyebrow">Your next step, made clear</span>
        <h1 class="hero-title">Create with less pressure. Publish with more confidence.</h1>
        <p class="page-subtitle">A practical route from a good intention to a repeatable creator habit.</p>
      </div>
      <div class="card card-mint"><div class="card-row"><div class="card-icon">✓</div><div><strong>Built around your real life</strong><p class="muted" style="margin-top:5px">Your niche, available time, confidence, and goals shape every recommendation.</p></div></div></div>
    </div>
    <div class="sticky-action" style="padding-left:0;padding-right:0"><button class="button" data-go="onboarding">Build my creator path →</button></div>
  `);
}
function onboarding() {
  return screen(`
    ${topbar("Set your direction")}
    <div class="stepper"><span class="done"></span><span class="done"></span><span></span></div>
    <span class="eyebrow">About 2 minutes</span>
    <h1 class="page-title">Make the plan fit you.</h1>
    <p class="page-subtitle">These answers shape your weekly roadmap and task sizes.</p>
    <div class="form-stack">
      <div class="field"><label>What do you create about?</label><input class="input" id="nicheInput" value="${state.niche}" placeholder="e.g. Personal finance"></div>
      <div class="field"><label>Where are you starting?</label><div class="choice-grid">
        ${["Beginner","Posted a few times"].map((x,i)=>`<button class="choice ${state.level===x?"selected":""}" data-set="level" data-value="${x}"><span>${i?"🌱":"✨"}</span><strong>${x}</strong><small>${i?"Building consistency":"Planning a first publish"}</small></button>`).join("")}
      </div></div>
      <div class="field"><label>Main platform</label><div class="choice-grid">
        ${["Instagram","YouTube"].map((x,i)=>`<button class="choice ${state.platform===x?"selected":""}" data-set="platform" data-value="${x}"><span>${i?"▶":"▣"}</span><strong>${x}</strong><small>${i?"Video & Shorts":"Posts & Reels"}</small></button>`).join("")}
      </div></div>
      <div class="field"><label>Your first meaningful goal</label><input class="input" id="goalInput" value="${state.goal}"></div>
      <div class="field"><label>Time available</label><select id="timeInput"><option>3 hours / week</option><option>5 hours / week</option><option>30 minutes / day</option></select></div>
      <div class="field"><label>Days that usually work</label><div class="day-row">${["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(d=>`<button class="day ${state.days.includes(d)?"selected":""}" data-action="day" data-value="${d}">${d[0]}</button>`).join("")}</div></div>
      <div class="field"><label>How does publishing feel right now?</label><select id="confidenceInput"><option>Nervous, but ready</option><option>Unsure where to start</option><option>Comfortable, need consistency</option></select></div>
      <button class="button" data-action="finish-onboarding">Create my roadmap →</button>
    </div>
  `);
}
function roadmapReady() {
  const roadmap = state.roadmap;
  const weeks = roadmap?.weeks || [
    {week:1,title:"Start small",outcome:"Capture an authentic idea and publish a useful carousel."},
    {week:2,title:"Practice your hook",outcome:"Record privately and learn one speaking skill."},
    {week:3,title:"Build a rhythm",outcome:"Repeat the workflow with less planning effort."},
    {week:4,title:"Review and adapt",outcome:"Notice what worked and choose the next skill mission."}
  ];
  return screen(`
    ${topbar()}
    <span class="eyebrow">Your 4-week path</span>
    <h1 class="page-title">${escapeHtml(roadmap?.title || "One confident publish, then repeat.")}</h1>
    <p class="page-subtitle">${escapeHtml(roadmap?.summary || `Built for ${state.time.toLowerCase()} on ${state.days.join(", ")}.`)}</p>
    <div class="card card-accent">
      <span class="card-label">This week · Find your voice</span>
      <h3>Turn one useful observation into a 5-slide carousel.</h3>
      ${progressBar(25,"1 of 4 actions")}
      <button class="button button-ghost" style="margin-top:15px" data-go="home">See today’s action</button>
    </div>
    <div class="timeline">${weeks.map((week,index)=>`<div class="timeline-item ${index===0?"active":""}"><span class="timeline-dot"></span><h4>Week ${week.week} · ${escapeHtml(week.title)}</h4><p>${escapeHtml(week.outcome)}</p></div>`).join("")}</div>
    <button class="button button-ghost" data-action="adjust-roadmap">Adjust workload or goal</button>
  `,{nav:"roadmap"});
}
function home() {
  const hasIdea = state.ideas.length > 0;
  return screen(`
    ${topbar()}
    <p class="muted" style="margin:0 0 3px">Good morning, Riddhi</p>
    <h1 class="page-title">A small step counts.</h1>
    <div class="week-strip">${[["M",27],["T",28],["W",29],["T",30],["F",31]].map((d,i)=>`<div class="date ${i===2?"active":""}">${d[0]}<strong>${d[1]}</strong></div>`).join("")}</div>
    <div class="card card-accent">
      <div class="card-row"><div class="grow"><span class="card-label">Today · 20 minutes</span><h3>${hasIdea ? "Outline your 5-slide carousel" : "Save one thing worth sharing"}</h3><p class="muted">${hasIdea ? "Turn your observation into a simple beginning, middle, and takeaway." : "Start with a story, question, or observation from your day."}</p></div><div class="card-icon">${hasIdea?"▤":"✦"}</div></div>
      <button class="button button-ghost" style="margin-top:15px" data-go="${hasIdea?"planner":"ideas-empty"}">${hasIdea?"Open project":"Add to Idea Vault"} →</button>
    </div>
    <div class="section-head"><h3>Your momentum</h3><button data-go="progress">View progress</button></div>
    <div class="card"><div class="card-row"><div class="card-icon">🔥</div><div class="grow"><strong>${state.streak}-day creator rhythm</strong><p class="muted" style="margin-top:3px">Based on actions you control—not views.</p></div><strong>${state.coins} ◈</strong></div>${progressBar(68,"Weekly actions")}</div>
    <div class="section-head"><h3>Coming up</h3><button data-go="roadmap-ready">Roadmap</button></div>
    <div class="card">${taskRow("Shape the carousel outline","Thursday · Research",0,state.tasksDone>0)}${taskRow("Practice the opening hook","Saturday · Confidence Coach",1,false)}</div>
    <div class="card card-peach" style="margin-top:12px"><div class="card-row"><div class="card-icon">↗</div><div class="grow"><span class="card-label">Platform Pulse</span><strong>“First ITR” searches are rising</strong><p class="muted" style="margin-top:4px">A useful angle for your finance niche.</p></div></div><button class="button button-secondary button-small" style="margin-top:12px" data-go="trends">Explore trend</button></div>
  `,{nav:"home"});
}
function ideas(empty = false) {
  const defaultIdeas = [
    { icon:"💭", type:"Observation", title:"Why my first tax return felt harder than it was", body:"Friends keep asking what documents they actually need.", tag:"First-time earners" },
    { icon:"❔", type:"Question", title:"ELSS or tax-saver FD?", body:"A simple comparison for someone filing their first ITR.", tag:"Tax basics" }
  ];
  const items = empty ? [] : (state.ideas.length ? state.ideas : defaultIdeas);
  return screen(`
    ${topbar()}
    <span class="eyebrow">Idea system</span>
    <h1 class="page-title">Ideas that sound like you.</h1>
    <p class="page-subtitle">Save real observations, then connect them with timely opportunities.</p>
    <div class="tabs"><button class="tab active" data-go="ideas">Idea Vault</button><button class="tab" data-go="trends">Platform Pulse</button></div>
    ${items.length ? items.map(ideaCard).join("") : `<div class="empty"><div class="empty-icon">✦</div><h3>Your Idea Vault is ready</h3><p>Capture a story, question, observation, or rough voice note. It does not need to be polished.</p><button class="button button-small" data-action="add-idea-sheet">Capture first idea</button></div>`}
    ${items.length ? `<button class="button" style="margin-top:14px" data-action="add-idea-sheet">＋ Capture a new thought</button>`:""}
  `,{nav:"ideas"});
}
function trends() {
  const signals = state.pulse?.signals;
  return screen(`
    ${topbar("Platform Pulse")}
    <span class="eyebrow">Relevant this week</span>
    <h1 class="page-title">Timely, without becoming generic.</h1>
    <p class="page-subtitle">Signals are filtered for ${state.niche.toLowerCase()} and your current roadmap.</p>
    ${signals?.length ? signals.map((signal,index)=>`<div class="card ${index===0?"card-mint":""}">
      <div class="card-row"><div class="card-icon">↗</div><div class="grow"><span class="card-label">${escapeHtml(signal.type)}</span><h3>${escapeHtml(signal.title)}</h3><p>${escapeHtml(signal.why)}</p></div><span class="trend-score">${Number(signal.fit)||0}% fit</span></div>
      <p class="muted" style="margin-top:12px">${escapeHtml(signal.recommendation)}</p>
      ${index===0?`<button class="button button-dark" style="margin-top:14px" data-action="combine-trend">Combine with my idea</button>`:""}
    </div>`).join("") : `<div class="card card-mint">
      <div class="card-row"><div class="card-icon">↗</div><div class="grow"><span class="card-label">Search signal</span><h3>“First ITR filing”</h3><p>Rising as first-time earners prepare their returns.</p></div><span class="trend-score">92% fit</span></div>
      <div class="trend-wave">${[10,17,12,22,18,25,21,29,26,30].map(h=>`<i style="height:${h}px"></i>`).join("")}</div>
      <div class="meta-row"><span class="chip chip-green">Rising now</span><span class="chip">Carousel</span><span class="chip">Beginner-friendly</span></div>
      <button class="button button-dark" style="margin-top:14px" data-action="combine-trend">Combine with my idea</button>
    </div>`}
    <button class="button button-secondary" style="margin:12px 0" data-action="refresh-pulse">${signals ? "Refresh opportunities" : "Generate opportunities for me"}</button>
    ${state.pulse?.disclaimer ? `<p class="muted" style="font-size:10px">${escapeHtml(state.pulse.disclaimer)}</p>` : ""}
    <div class="section-head"><h3>Also relevant</h3><button>See all</button></div>
    <div class="card"><div class="card-row"><div class="grow"><strong>Old vs new tax regime</strong><p class="muted" style="margin-top:4px">Format opportunity · simple decision tree</p></div><span class="trend-score">86% fit</span></div></div>
    <div class="card"><div class="card-row"><div class="grow"><strong>Finance myths I believed at 21</strong><p class="muted" style="margin-top:4px">Format opportunity · personal story</p></div><span class="trend-score">79% fit</span></div></div>
    <div class="card card-yellow" style="margin-top:14px"><span class="card-label">Platform update</span><h3>Instagram now favors saves on educational carousels.</h3><p>Make slide 5 a checklist people will want to return to.</p></div>
  `,{nav:"ideas"});
}
function combine() {
  const selected = state.directions?.[state.selectedDirection || 0];
  return screen(`
    ${topbar("Build a content direction")}
    <span class="eyebrow">AI Content Generator · Gemini</span>
    <h1 class="page-title">Personal insight × timely need</h1>
    <p class="page-subtitle">Keep what is genuinely yours and use the trend only as context.</p>
    <div class="card"><span class="card-label">Your observation</span><h3>“My first tax return felt harder than it was.”</h3><div class="meta-row"><span class="chip chip-purple">Personal</span></div></div>
    <div style="text-align:center;margin:10px;color:var(--muted);font-weight:800">＋</div>
    <div class="card card-mint"><span class="card-label">Timely signal</span><h3>First ITR filing searches are rising.</h3><div class="meta-row"><span class="chip chip-green">92% fit</span></div></div>
    <div class="section-head"><h3>Suggested directions</h3><button data-action="regenerate">${state.directions ? "Regenerate" : "Generate with AI"}</button></div>
    ${state.directions ? state.directions.map((direction,index)=>`<button class="card direction-card ${index===(state.selectedDirection||0)?"card-accent selected":""}" data-action="choose-direction" data-index="${index}"><span class="card-label">${escapeHtml(direction.format)} · ${escapeHtml(direction.audience)}</span><h3>${escapeHtml(direction.title)}</h3><p class="muted">${escapeHtml(direction.rationale)}</p><p class="hook-preview">“${escapeHtml(direction.hook)}”</p></button>`).join("") : `<div class="card card-accent"><span class="card-label">Example direction</span><h3>“Your first ITR: 5 things I wish someone had explained.”</h3><p class="muted">Generate personalized alternatives from your saved idea and profile.</p></div>`}
    <div class="button-row"><button class="button button-ghost" data-go="trends">Back</button><button class="button" data-action="create-project">Plan this idea →</button></div>
  `);
}
function planner() {
  const done = state.tasksDone;
  const project = state.project;
  const tasks = project?.tasks;
  return screen(`
    ${topbar()}
    <span class="eyebrow">Flexible Planner</span>
    <h1 class="page-title">${escapeHtml(project?.title || "Your first ITR carousel")}</h1>
    <p class="page-subtitle">${tasks?.length || 4} small blocks fitted around your ${state.time.toLowerCase()}.</p>
    <div class="card card-dark"><div class="progress-copy"><span>Project progress</span><span>${done}/${tasks?.length || 4} blocks</span></div>${progressBar(Math.min(100,done/(tasks?.length||4)*100))}<div class="meta-row"><span class="chip">${escapeHtml(state.platform)}</span><span class="chip">${project?.totalMinutes || 75} min total</span></div></div>
    <div class="section-head"><h3>Production blocks</h3><button data-go="reschedule">Edit schedule</button></div>
    <div class="card">
      ${tasks ? tasks.map((task,index)=>taskRow(escapeHtml(task.title),`${escapeHtml(task.day)} · ${escapeHtml(task.type)}`,index,done>index)).join("") : `${taskRow("Research 3 essential points","Today · Research",0,done>0)}
      ${taskRow("Write the 5-slide outline","Thu, 7:00 PM · Draft",1,done>1)}
      ${taskRow("Practice the opening hook","Sat, 10:00 AM · Record",2,done>2)}
      ${taskRow("Design, check, and post","Sat, 11:00 AM · Publish",3,done>3)}`}
    </div>
    <div class="card card-mint" style="margin-top:12px"><div class="card-row"><div class="card-icon">◉</div><div class="grow"><span class="card-label">Confidence Coach</span><strong>Practice privately before recording</strong><p class="muted" style="margin-top:4px">No one else will see the attempt.</p></div></div><button class="button button-dark button-small" style="margin-top:12px" data-go="practice">Start practice</button></div>
    <button class="button" style="margin-top:12px" data-go="precheck-needs-work">Run pre-publish check</button>
  `,{nav:"planner"});
}
function reschedule() {
  return screen(`
    ${topbar("Edit schedule")}
    <span class="eyebrow">Make it fit real life</span>
    <h1 class="page-title">Move a block, not the goal.</h1>
    <p class="page-subtitle">Your roadmap adapts when the week changes.</p>
    <div class="card"><span class="card-label">Selected block</span><h3>Write the 5-slide outline</h3><p class="muted">Currently Thursday at 7:00 PM · 15 minutes</p></div>
    <div class="form-stack">
      <div class="field"><label>Move to</label><select><option>Friday, 7:30 PM</option><option>Saturday, 9:30 AM</option><option>Sunday, 11:00 AM</option></select></div>
      <div class="field"><label>Task size</label><div class="choice-grid"><button class="choice selected"><span>◷</span><strong>15 minutes</strong><small>Keep current scope</small></button><button class="choice"><span>↘</span><strong>10 minutes</strong><small>Make it lighter</small></button></div></div>
    </div>
    <div class="card card-yellow" style="margin-top:20px"><span class="card-label">Planner check</span><h3>This still leaves enough time to practice before Saturday.</h3></div>
    <div class="button-row"><button class="button button-ghost" data-go="planner">Cancel</button><button class="button" data-action="save-reschedule">Save change</button></div>
    <button class="text-button" style="display:block;margin:22px auto" data-go="recovery">Open missed-task recovery</button>
  `);
}
function practice(feedback = false) {
  if (feedback) return practiceFeedback();
  return screen(`
    ${topbar("Confidence Coach")}
    <span class="eyebrow">Private practice</span>
    <h1 class="page-title">Try the opening once.</h1>
    <p class="page-subtitle">This is rehearsal—not a performance. Your attempt stays private.</p>
    <div class="recording"><span class="recording-label">● Private practice</span><div class="face-guide"></div><h3>Prompt</h3><p>“Filing your first ITR sounds complicated. These five things make it much simpler.”</p></div>
    <div class="card card-mint"><div class="card-row"><div class="card-icon">◎</div><div><strong>One focus: slow the first sentence</strong><p class="muted" style="margin-top:4px">Take a breath after “complicated.”</p></div></div></div>
    <button class="record-button" aria-label="Record practice" data-action="record"></button>
    <p class="muted" style="text-align:center;font-size:10px;margin-top:8px">Tap to record · tap again to finish · stays on this server only for analysis</p>
  `);
}
function practiceFeedback() {
  const feedback = state.practiceFeedback || {
    score:78, strengths:["A new viewer can understand the promise immediately.","Your middle section feels conversational."],
    improvements:["A one-second pause will make the hook land."], transcript:""
  };
  return screen(`
    ${topbar("Private feedback")}
    <span class="eyebrow">Attempt 1 · 18 seconds</span>
    <h1 class="page-title">You sounded clear and useful.</h1>
    <p class="page-subtitle">One small change can make the opening feel more confident.</p>
    <div class="score-ring"><strong>${Number(feedback.score)||0}</strong></div>
    <div class="card">
      ${(feedback.strengths || []).map(item=>`<div class="feedback-item"><span class="feedback-status good">✓</span><div><strong>What worked</strong><p>${escapeHtml(item)}</p></div></div>`).join("")}
      ${(feedback.improvements || []).map(item=>`<div class="feedback-item"><span class="feedback-status warn">!</span><div><strong>Try next</strong><p>${escapeHtml(item)}</p></div></div>`).join("")}
    </div>
    ${feedback.transcript ? `<div class="card card-mint" style="margin-top:12px"><span class="card-label">Transcript</span><p>${escapeHtml(feedback.transcript)}</p></div>` : ""}
    <div class="button-row"><button class="button button-ghost" data-go="practice">Try again</button><button class="button" data-action="finish-practice">Use this take →</button></div>
    <p class="muted" style="text-align:center;font-size:10px;margin-top:15px">AI feedback is private guidance, not an objective judgment of confidence.</p>
  `);
}
function precheck(ready = false) {
  const result = state.precheck;
  if (!result) return screen(`
    ${topbar("Pre-Publish Check")}
    <span class="eyebrow">Draft review · ${escapeHtml(state.platform)}</span>
    <h1 class="page-title">Check before you share.</h1>
    <p class="page-subtitle">Paste your post, script, carousel copy, or caption. You stay in control of every suggestion.</p>
    <div class="field"><label>Your complete draft</label><textarea id="draftInput" style="min-height:210px" placeholder="Paste the hook, main content, takeaway, and caption…">${escapeHtml(state.draft || "")}</textarea></div>
    <button class="button" style="margin-top:14px" data-action="run-precheck">Review my draft →</button>
    <p class="muted" style="text-align:center;font-size:10px;margin-top:15px">Always verify factual claims before publishing.</p>
  `);
  const checks = Object.entries(result.checks || {});
  return screen(`
    ${topbar("Pre-Publish Check")}
    <span class="eyebrow">${result.ready ? "Ready check" : "Draft review"} · ${escapeHtml(state.platform)}</span>
    <h1 class="page-title">${result.ready ? "Ready when you are." : "A few fixes before you share."}</h1>
    <p class="page-subtitle">${result.ready ? "Your content is clear, relevant, and easy to act on." : "The core idea works. Review the specific guidance below."}</p>
    <div class="score-ring" style="background:conic-gradient(${result.ready?"#3c9b6d":"var(--accent)"} 0 ${Number(result.score)||0}%,#e6e3dd ${Number(result.score)||0}%)"><strong>${Number(result.score)||0}</strong></div>
    <div class="card">
      ${checks.map(([name,check])=>`<div class="feedback-item"><span class="feedback-status ${check.score>=80?"good":"warn"}">${check.score>=80?"✓":"!"}</span><div><strong>${escapeHtml(name.replace(/([A-Z])/g," $1"))} · ${Number(check.score)||0}</strong><p>${escapeHtml(check.feedback)}</p></div></div>`).join("")}
    </div>
    ${result.ready
      ? `<button class="button" style="margin-top:14px" data-action="publish">Mark as published →</button><button class="button button-ghost" style="margin-top:9px" data-go="planner">Back to project</button>`
      : `<div class="card card-peach" style="margin-top:12px"><span class="card-label">Suggested revision</span><h3>${escapeHtml(result.suggestedRevision)}</h3><button class="button button-dark button-small" style="margin-top:12px" data-action="edit-draft">Revise draft</button></div>`
    }
    <p class="muted" style="text-align:center;font-size:10px;margin-top:15px">${escapeHtml(result.safetyNote || "Guidance can always be ignored.")}</p>
  `);
}
function published() {
  return screen(`
    ${topbar()}
    <div class="celebration">
      <div class="celebration-burst">🎉</div>
      <span class="eyebrow">Action completed</span>
      <h1>You published.</h1>
      <p>Your first useful carousel is live. The win is the repeatable process you completed.</p>
    </div>
    <div class="stat-grid"><div class="stat"><strong>+40</strong><small>coins</small></div><div class="stat"><strong>7</strong><small>day rhythm</small></div><div class="stat"><strong>4/4</strong><small>actions</small></div></div>
    <div class="card card-mint" style="margin-top:16px"><div class="card-row"><div class="card-icon">🏅</div><div><span class="card-label">Badge unlocked</span><h3 style="margin-top:5px">First Publish</h3><p>You moved from planning to sharing.</p></div></div></div>
    <div class="section-head"><h3>Your next small step</h3></div>
    <div class="card"><div class="card-row"><div class="card-icon">↻</div><div class="grow"><strong>Save one observation from the comments</strong><p class="muted" style="margin-top:4px">10 minutes · tomorrow</p></div></div></div>
    <button class="button" style="margin-top:16px" data-action="continue-progress">See my progress →</button>
  `);
}
function recovery() {
  return screen(`
    ${topbar("Recovery Mode")}
    <span class="eyebrow">A plan changed—not your potential</span>
    <h1 class="page-title">Let’s make the restart lighter.</h1>
    <p class="page-subtitle">You missed two planned blocks. Your creator rhythm is protected while you choose a realistic comeback.</p>
    <div class="card card-peach"><div class="card-row"><div class="card-icon">↻</div><div><span class="card-label">Suggested comeback</span><h3>Publish a simpler 3-slide version</h3><p>Keep the core insight, skip video practice, and finish in 30 minutes on Saturday.</p></div></div></div>
    <div class="section-head"><h3>Adjusted blocks</h3><button data-action="edit-recovery">Edit</button></div>
    <div class="card">${taskRow("Choose 3 essential points","Saturday · 10 minutes",0,false)}${taskRow("Write and design 3 slides","Saturday · 15 minutes",1,false)}${taskRow("Run quick check and post","Saturday · 5 minutes",2,false)}</div>
    <div class="card card-mint" style="margin-top:12px"><div class="card-row"><div class="card-icon">🔥</div><div><strong>Your ${state.streak}-day rhythm remains intact</strong><p class="muted" style="margin-top:4px">Recovery is part of consistency—not a failure.</p></div></div></div>
    <button class="button" style="margin-top:14px" data-action="accept-recovery">Use lighter plan</button>
    <button class="button button-ghost" style="margin-top:9px" data-go="reschedule">Reschedule original plan</button>
  `);
}
function progress() {
  return screen(`
    ${topbar()}
    <span class="eyebrow">Creator progress</span>
    <h1 class="page-title">Actions build the habit.</h1>
    <p class="page-subtitle">Views fluctuate. Your practice and publishing rhythm are yours to grow.</p>
    <div class="stat-grid"><div class="stat"><strong>${state.published?7:6}</strong><small>day rhythm</small></div><div class="stat"><strong>${state.published?160:120}</strong><small>coins</small></div><div class="stat"><strong>${state.published?8:4}</strong><small>actions</small></div></div>
    <div class="card" style="margin-top:14px"><div class="card-row"><div class="grow"><span class="card-label">Last 4 weeks</span><h3>Creator actions</h3></div><span class="chip chip-green">+32%</span></div><div class="heatmap">${Array.from({length:28},(_,i)=>`<i class="${i%7===1?"l3":i%4===0?"l2":i%3===0?"l1":""}"></i>`).join("")}</div></div>
    <div class="section-head"><h3>Badges</h3><button>View all</button></div>
    <div class="badge-row"><div class="badge"><span>🏅</span><strong>First Publish</strong></div><div class="badge"><span>🔥</span><strong>Week in Motion</strong></div><div class="badge"><span>🎙</span><strong>Brave Practice</strong></div></div>
    <div class="section-head"><h3>Next skill mission</h3></div>
    <div class="card card-accent"><span class="card-label">Week 2 · 10 minutes</span><h3>Write three hooks for the same idea.</h3><p class="muted">Build confidence choosing a strong opening.</p><button class="button button-ghost button-small" style="margin-top:13px" data-action="start-mission">Add to roadmap</button></div>
    <div class="card card-yellow" style="margin-top:12px"><span class="card-label">Need a restart?</span><h3>Recovery Mode can make your next step lighter.</h3><button class="button button-dark button-small" style="margin-top:12px" data-go="recovery">Open Recovery Mode</button></div>
  `,{nav:"progress"});
}

function sheet() {
  if (!state.sheet) return "";
  if (state.sheet === "add-idea") return `<div class="modal-layer"><div class="sheet"><div class="sheet-handle"></div><h2>Capture a thought</h2><p>Rough is useful. You can shape it later.</p>
    <div class="field"><label>Type</label><div class="choice-grid"><button class="choice selected"><span>💭</span><strong>Observation</strong></button><button class="choice"><span>❔</span><strong>Question</strong></button></div></div>
    <div class="field" style="margin-top:13px"><label>What did you notice?</label><textarea id="ideaInput">My friends find their first tax return more confusing than it needs to be.</textarea></div>
    <div class="field" style="margin-top:13px"><label>Visual reference <span class="muted" style="font-weight:500">(optional)</span></label>
      <label class="upload-zone" for="ideaImageInput">
        ${state.pendingIdeaImage
          ? `<img src="${state.pendingIdeaImage}" alt="Selected visual reference"><span><strong>Image ready</strong><small>Tap to replace</small></span>`
          : `<span class="upload-icon">▧</span><span><strong>Add a photo or screenshot</strong><small>JPG, PNG, WebP · saved to your Idea Vault</small></span>`}
      </label>
      <input id="ideaImageInput" class="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp">
      ${state.pendingIdeaImage ? `<button class="text-button remove-image" data-action="remove-idea-image">Remove image</button>` : ""}
    </div>
    <div class="button-row"><button class="button button-ghost" data-action="close-sheet">Cancel</button><button class="button" data-action="save-idea">Save to Vault</button></div>
    <button class="text-button" style="display:block;margin:18px auto 0">🎙 Save a voice note instead</button></div></div>`;
  if (state.sheet === "roadmap") return `<div class="modal-layer"><div class="sheet"><div class="sheet-handle"></div><h2>Adjust this roadmap</h2><p>Changing the workload will resize future tasks without losing progress.</p>
    <div class="field"><label>Weekly pace</label><select><option>Gentle · 3 hours / week</option><option>Steady · 5 hours / week</option><option>Focused · 7 hours / week</option></select></div>
    <div class="field" style="margin-top:13px"><label>Priority</label><select><option>Publish with confidence</option><option>Build a consistent rhythm</option><option>Improve content quality</option></select></div>
    <div class="button-row"><button class="button button-ghost" data-action="close-sheet">Cancel</button><button class="button" data-action="save-roadmap">Update path</button></div></div></div>`;
  return "";
}

function render() {
  const renderers = {
    welcome, onboarding,
    "roadmap-ready": roadmapReady,
    home,
    "ideas-empty": () => ideas(true),
    ideas: () => ideas(false),
    trends, combine, planner, reschedule, practice,
    "practice-feedback": () => practice(true),
    "precheck-needs-work": () => precheck(false),
    "precheck-ready": () => precheck(true),
    published, recovery, progress
  };
  document.getElementById("app").innerHTML = (renderers[state.screen] || welcome)();
}

document.addEventListener("click", async e => {
  const goTarget = e.target.closest("[data-go]");
  if (goTarget) return go(goTarget.dataset.go);
  const actionTarget = e.target.closest("[data-action]");
  if (!actionTarget) {
    const setTarget = e.target.closest("[data-set]");
    if (setTarget) setState({ [setTarget.dataset.set]: setTarget.dataset.value });
    return;
  }
  const action = actionTarget.dataset.action;
  if (action === "back") return go(state.previous || "home");
  if (action === "reset") {
    localStorage.removeItem("creatorCompassState");
    api("/reset",{method:"POST"}).catch(()=>{});
    state = { ...initialState };
    render();
    return toast("Creator Compass reset");
  }
  if (action === "day") {
    const d = actionTarget.dataset.value;
    const days = state.days.includes(d) ? state.days.filter(x=>x!==d) : [...state.days,d];
    return setState({ days });
  }
  if (action === "finish-onboarding") {
    const niche = document.getElementById("nicheInput").value || state.niche;
    const goal = document.getElementById("goalInput").value || state.goal;
    const profile = { niche, goal, level:state.level, platform:state.platform, time:state.time, confidence:state.confidence, days:state.days };
    try {
      const result = await withBusy(() => api("/profile",{method:"PUT",body:profile}),"Building your four-week path…");
      return go("roadmap-ready",{ onboarded:true,niche,goal,roadmap:result.roadmap });
    } catch { return; }
  }
  if (action === "adjust-roadmap") return setState({ sheet:"roadmap" });
  if (action === "close-sheet") return setState({ sheet:null });
  if (action === "save-roadmap") { setState({ sheet:null }); return toast("Roadmap updated"); }
  if (action === "add-idea-sheet") return setState({ sheet:"add-idea", pendingIdeaImage:null });
  if (action === "remove-idea-image") return setState({ pendingIdeaImage:null });
  if (action === "save-idea") {
    const text = document.getElementById("ideaInput").value.trim();
    if (!text && !state.pendingIdeaImage) return toast("Add a note, photo, or screenshot first");
    try {
      const newIdea = await withBusy(() => api("/ideas",{method:"POST",body:{text,media:state.pendingIdeaImage?{data:state.pendingIdeaImage}:null}}),"Reading your idea…");
      setState({ ideas:[newIdea,...state.ideas], pendingIdeaImage:null, sheet:null, screen:"ideas" });
      return toast("Analyzed and saved to your Idea Vault");
    } catch { return; }
  }
  if (action === "select-idea") return go("combine",{ selectedIdea:Number(actionTarget.dataset.index), directions:null });
  if (action === "combine-trend") return go("combine",{ selectedIdea:state.selectedIdea || 0, directions:null });
  if (action === "refresh-pulse") {
    try {
      const pulse = await withBusy(() => api("/pulse",{method:"POST"}),"Finding relevant opportunities…");
      return setState({pulse});
    } catch { return; }
  }
  if (action === "regenerate") {
    const idea = state.ideas[state.selectedIdea || 0] || {title:"My first useful creator post"};
    try {
      const result = await withBusy(() => api("/content/generate",{method:"POST",body:{idea,signal:state.pulse?.signals?.[0]}}),"Generating authentic directions…");
      return setState({directions:result.directions,selectedDirection:0});
    } catch { return; }
  }
  if (action === "choose-direction") return setState({selectedDirection:Number(actionTarget.dataset.index)});
  if (action === "create-project") {
    const direction = state.directions?.[state.selectedDirection || 0] || {title:"Your first useful post",format:state.platform};
    try {
      const project = await withBusy(() => api("/plans",{method:"POST",body:{direction}}),"Fitting tasks around your week…");
      setState({tasksDone:1,project});
      return go("planner");
    } catch { return; }
  }
  if (action === "task") {
    const index = Number(actionTarget.dataset.index);
    const next = Math.max(state.tasksDone, index+1);
    setState({tasksDone:next});
    return toast("Creator action completed");
  }
  if (action === "save-reschedule") { toast("Task moved to Friday, 7:30 PM"); return go("planner"); }
  if (action === "record") return toggleRecording(actionTarget);
  if (action === "finish-practice") { setState({tasksDone:Math.max(3,state.tasksDone)}); toast("Practice complete"); return go("planner"); }
  if (action === "run-precheck") {
    const draft = document.getElementById("draftInput").value.trim();
    if (!draft) return toast("Paste or write your draft first");
    try {
      const result = await withBusy(() => api("/prepublish",{method:"POST",body:{text:draft,direction:state.directions?.[state.selectedDirection||0]}}),"Reviewing hook, clarity, fit, and caption…");
      return go(result.ready?"precheck-ready":"precheck-needs-work",{precheck:result,draft});
    } catch { return; }
  }
  if (action === "edit-draft") return go("precheck-needs-work",{precheck:null});
  if (action === "apply-revision") return go("precheck-needs-work",{precheck:null});
  if (action === "publish") {
    api("/actions",{method:"POST",body:{type:"published",projectId:state.project?.id}}).catch(()=>{});
    return go("published",{published:true,tasksDone:state.project?.tasks?.length||4,coins:state.coins+40,streak:state.streak+1});
  }
  if (action === "continue-progress") return go("progress");
  if (action === "accept-recovery") { toast("Lighter comeback plan scheduled"); return go("planner",{streak:state.streak}); }
  if (action === "edit-recovery") return toast("Choose any task to adjust its time");
  if (action === "start-mission") return toast("Skill mission added to Week 2");
});

document.addEventListener("change", e => {
  if (e.target.id === "timeInput") setState({time:e.target.value},false);
  if (e.target.id === "confidenceInput") setState({confidence:e.target.value},false);
  if (e.target.id === "ideaImageInput" && e.target.files?.[0]) prepareIdeaImage(e.target.files[0]);
});

function prepareIdeaImage(file) {
  if (!file.type.startsWith("image/")) return toast("Choose an image file");
  if (file.size > 10 * 1024 * 1024) return toast("Choose an image smaller than 10 MB");
  const reader = new FileReader();
  reader.onload = () => {
    const image = new Image();
    image.onload = () => {
      const max = 1000;
      const scale = Math.min(1, max / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
      setState({ pendingIdeaImage: canvas.toDataURL("image/jpeg", .76) });
      toast("Visual reference added");
    };
    image.onerror = () => toast("That image could not be read");
    image.src = reader.result;
  };
  reader.onerror = () => toast("That image could not be read");
  reader.readAsDataURL(file);
}

let activeRecorder = null;
let recorderChunks = [];

async function toggleRecording(button) {
  if (activeRecorder?.state === "recording") {
    activeRecorder.stop();
    button.classList.remove("recording-active");
    return toast("Analyzing your private practice…");
  }
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return toast("Audio recording is not supported in this browser");
  try {
    const stream = await navigator.mediaDevices.getUserMedia({audio:true});
    recorderChunks = [];
    activeRecorder = new MediaRecorder(stream);
    activeRecorder.ondataavailable = event => { if (event.data.size) recorderChunks.push(event.data); };
    activeRecorder.onstop = async () => {
      stream.getTracks().forEach(track=>track.stop());
      const blob = new Blob(recorderChunks,{type:activeRecorder.mimeType || "audio/webm"});
      if (blob.size > 10*1024*1024) return toast("Keep the practice under a few minutes");
      try {
        const data = await blobToDataUrl(blob);
        const practice = await withBusy(() => api("/practice",{method:"POST",body:{media:{data}}}),"Listening for pace and clarity…");
        go("practice-feedback",{practiceFeedback:practice.feedback});
      } catch {}
    };
    activeRecorder.start();
    button.classList.add("recording-active");
    toast("Recording… tap again when you finish");
  } catch { toast("Microphone permission is needed for private practice"); }
}

function blobToDataUrl(blob) {
  return new Promise((resolve,reject)=>{
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

async function hydrate() {
  try {
    const [health,remote] = await Promise.all([api("/health"),api("/state")]);
    const patch = { aiMode:health.demoMode?"demo":health.ai };
    if (remote.profile) Object.assign(patch,remote.profile,{onboarded:true});
    if (remote.roadmap) patch.roadmap=remote.roadmap;
    if (remote.ideas?.length && !state.ideas.length) patch.ideas=remote.ideas;
    if (remote.projects?.length && !state.project) patch.project=remote.projects[0];
    setState(patch);
    if (health.liveAI) toast(`Live AI connected · ${health.model}`);
    else toast("Mock AI is explicitly enabled for development");
  } catch {
    setState({aiMode:"offline"});
    toast("Server unavailable — start with npm start");
  }
}

render();
hydrate();
