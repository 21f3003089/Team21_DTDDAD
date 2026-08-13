# Customer stories and flows

What a creator is actually trying to do, and the path the product gives them.

This describes the app **as built**, not as pitched. Where the implementation
falls short of the intent, that is stated rather than smoothed over. Where a
capability exists only as a screen, it says so.

Grounding: `docs/MURAL_PRODUCT_FINDINGS.md` (research), `FEATURE_CHECKLIST.md`
(scope), `design-reference/flow-screens/` (visual intent).

---

## The creator

From the research, not invented: someone early in their creating who has ideas
but not a system. They fit this around work or study. Their blockers are
practical and emotional at once — editing and publishing feel like one large
task, missed uploads break momentum, and progress gets judged by follower
counts they do not control.

The product's whole posture follows from one finding: **the emotional low point
is around recording, editing and publishing**, not around ideas. So support has
to appear inside the journey at that moment, not as a lesson beforehand.

---

## The loop

Five capabilities, one cycle. A creator should be able to go round it in a week
and come out with something published.

```
Roadmap ──── what should I do next, and why?
   │
Ideas ────── what is worth making?
   │
Planner ──── when does the work actually happen?
   │              │
   │         Practice / Pre-Publish  (support, at the hard part)
   │              │
Progress ─── what did I actually do?
   │
   └──────────► back to the Roadmap, one week further on
```

Recovery Mode sits across the whole loop rather than at a point in it: it
triggers whenever scheduled work slips, wherever the creator happens to be.

---

## Stories

Each story states the job, the path, and — honestly — where it currently stands.

### 1. "I don't know where to start"

**Job:** turn a vague intention into a first concrete step.

**Path:** Welcome → Onboarding (niche, level, platform, goal, weekly time,
working days, confidence) → a generated four-week roadmap → Roadmap screen.

**What the product does that matters:** it refuses a goal aimed at things the
creator cannot control. Typing "get 1000 followers" is flagged before
submission and the goal validator rejects it server-side. The suggestion
generator is explicitly forbidden from producing reach-based goals.

That is the single most opinionated moment in the product, and it is right. A
goal the creator cannot control is the mechanism by which they lose motivation
later.

**Status:** works end to end. Requires a live model for goal validation and
roadmap generation.

---

### 2. "I have ideas but they go nowhere"

**Job:** capture something real, and turn one into work.

**Path:** Ideas → capture text or an image → analysis names and themes it →
"Build directions" produces three angles → "Create project" turns one into a
production plan → lands on the Planner.

**Platform Pulse** sits beside the vault as contextual support: timely
opportunities generated *from the creator's own vault*, so it suggests
follow-ups rather than generic trends. Saving one puts it in the vault as an
idea like any other.

**What matters:** the creator's own observation stays in the output. The
direction generator is given the idea verbatim; it shapes it rather than
replacing it. This is the "authenticity vs trends" tension the research names,
handled by construction rather than by a setting.

**Status:** works. One rough edge: three active projects is the cap, and
hitting it returns a 409 the Ideas screen now surfaces — but the creator has to
go to the Planner to pause something before they can proceed. The path out is
visible but not one click.

---

### 3. "Production feels like one enormous task"

**Job:** make a piece of content without facing it as a single block of work.

**Path:** the plan arrives already broken into small blocks — research, draft,
practice, design, check, publish — each with a duration and a real date drawn
from the days the creator said they were free.

**What matters:** the split is the product. A "5-slide carousel" is not a task;
"research 3 essential points, 20 minutes, Tuesday 7pm" is. The model decides
what the blocks are, per niche; the application decides when they land.

**Status:** works. Blocks are draggable across a month/week/agenda calendar and
persist immediately.

---

### 4. "Real life happened and my week fell apart"

**Job:** move work without the plan — or the creator's sense of themselves —
breaking.

**Two paths, deliberately different:**

**Reschedule** (one block moved): open the block → the drawer offers concrete
slots that respect the creator's working days and avoid collisions → choose
"keep current scope" or **"make it lighter"** → a plain-language planner check
says what the change means → save.

**Recovery Mode** (the week slipped): triggered when blocks are past due and
unfinished, or requested manually. Offers a smaller single-day comeback —
at most three blocks, each shrunk, roughly half an hour total — and **excuses
the days that were missed so the streak spans the gap.**

**What matters most in the whole product:** recovery does not cost the creator
their streak. The research says missed uploads break momentum; the product's
answer is that consistency is the ability to recover, not an unbroken run. This
is enforced in code (excused days bridge the gap when the streak is derived)
and asserted in tests, including a check that no message uses guilt language.

**Status:** works. The lighter plan's dates and durations are computed; only
the encouraging wording comes from a model, and it degrades to a template
visibly rather than silently.

---

### 5. "I freeze when it's time to record"

**Job:** get past the moment the research identifies as the emotional low point.

**Path:** Confidence Coach sits on the Planner, next to the production blocks,
not in a separate learning section. Record one private take → get a score, what
worked, one thing to try, a next-take prompt, and the transcript.

**What matters:** it is private, it is one take, and it appears at the moment of
hesitation. Placement is the feature.

**Status:** works, and the feedback is now persisted so it survives navigation.
Requires a microphone and a live model.

---

### 6. "I'm scared to publish"

**Job:** publish without the gnawing sense that something is wrong with it.

**Path:** paste the draft (autosaved) → pre-publish check scores hook, clarity,
audience fit and caption, each with a specific critique → a suggested revision
that can be applied in one click → a safety note → publish.

**What matters:** the check is **advice, not a gate.** If it says the draft is
not ready, the creator gets "Revise the draft" *and* "Publish anyway". The
override is recorded, but it is always available.

This is a real product decision and worth defending: a tool that can refuse to
let you publish your own work is not a coach, it is a censor. It would also
have made the Progress screen unreachable for anyone whose draft the model
disliked.

**Status:** works. Publishing is a one-way transition that awards once, marks
the source idea covered, and advances the roadmap.

---

### 7. "I can't tell if I'm getting anywhere"

**Job:** see progress in something other than follower count.

**Path:** Progress shows a streak, coins, badges, a seven-day action chart, and
coin history — all derived from what the creator actually did.

**What matters:** every number is falsifiable. The activity chart is built from
the event log; the coin rules shown are the rules the backend applies; the
streak is derived from active and excused days rather than incremented. Nothing
on this screen can drift from reality, because nothing on it is stored
independently of the events that caused it.

**Status:** works.

---

### 8. "What I set up at the start no longer fits"

**Job:** change working days, weekly pace, platform or goal after starting.

**Path:** Roadmap → "Adjust workload or goal" → Settings → save.

**What matters:** saving does **not** regenerate the roadmap. Changing which
days you are free must not cost progress already made; it changes where future
work is suggested. The scheduler picks the new availability up on the next
reschedule or plan.

**Status:** works.

---

## Where support appears

Four capabilities are deliberately *not* navigation destinations. They appear
inside the journey at the moment they are relevant:

| Support | Appears | Trigger |
|---|---|---|
| Platform Pulse | Ideas, beside the vault | On request |
| Confidence Coach | Planner, beside the blocks | On request, before recording |
| Pre-Publish Check | Planner, at the end of production | When a draft exists |
| Recovery Mode | Planner banner, Progress, task drawer | Automatically when work slips |

This follows directly from the research finding about *when* creators struggle.
Promoting any of them to a tab would turn help-at-the-hard-moment into a place
you have to remember to visit.

---

## Assessment: correct, overthought, or wrong?

Asked plainly, here is where each part sits.

### Correct, and worth keeping

- **The five-capability loop.** It maps onto the research findings one-for-one
  and closes properly — publishing feeds Progress, Progress feeds back to the
  Roadmap.
- **Recovery Mode preserving the streak.** The strongest idea in the product.
  It inverts the punishment model every habit app defaults to, and it is
  implemented rather than merely stated.
- **Goal validation rejecting reach targets.** Opinionated in the right place.
- **Contextual support rather than tabs.** Correct, and the reasoning is
  evidence-based rather than aesthetic.
- **Publish override.** Prevents the model from becoming a gatekeeper over the
  creator's own work.
- **AI writes content, the app owns schedule and rewards.** This is what keeps
  the planner instant and its claims truthful.

### Overthought

- **Three active projects.** A creator who cannot reliably publish one thing
  does not need a portfolio. The cap exists to stop overcommitment, which is
  right, but the multi-project machinery — selector, focus project, pause,
  archive, undo — is a lot of surface for a stage where the honest answer is
  "finish this one first". Not wrong, but heavier than the user it serves.
- **Month / week / agenda as three peer views.** Agenda answers "what am I
  doing today", which is the question this creator actually asks. Month is a
  planning view for someone with far more scheduled work than a four-block
  carousel. Two views would carry the same weight.
- **The four-week roadmap being exactly four weeks.** Four is a defensible
  default, but it is hard-validated end to end — the model must return exactly
  four weeks, and the badge ladder assumes it. That rigidity buys little.

### Wrong, or at least unresolved

- **Roadmap tasks and project tasks remain two concepts the creator must hold
  in their head.** The projection now shows both on one calendar and finishing
  production work advances the roadmap, which helps. But a creator still sees
  "Week 2 · Draft the next carousel" in one place and "Write the 5-slide
  outline" in another, and nothing tells them these are the same intent at two
  altitudes. This is the least resolved idea in the product.
- **Confidence shapes the roadmap but nothing after it.** It is passed to the
  roadmap prompt, which is told to personalise tasks to it — so it does real
  work once, at generation. After that it is inert: it does not change task
  size, the tone of feedback, or when the Confidence Coach offers itself. A
  creator who said "unsure where to start" gets the same pre-publish critique
  as one who said "comfortable". That is the obvious place to use it, and the
  cheapest thing on this list to fix.
- **"Covered" ideas.** The vault marks an idea covered when its project
  publishes, but a covered idea still sits in the list looking like an option.
  The lifecycle is half-built.
- **Server-side dates are UTC while the browser renders local time.** For
  IST that means "today" on the server is the previous local day for roughly
  five hours each night. Nothing is broken, but overdue detection and "today"
  can disagree with what the creator sees. Unresolved by design decision, not
  by oversight — whose timezone owns a deadline is a real question.

### Not overthought, despite looking it

- **The event log.** It looks like architecture for its own sake until you
  notice it is the only reason the numbers on Progress cannot lie, and the only
  reason publishing five times does not award five streak days.
- **The planner-check sentence.** A single line of text with a whole module
  behind it. But it asserts something about the creator's schedule, and a
  sentence that is confidently wrong about your week is worse than no sentence.

---

## The shortest honest demo

1. **Home** — one next action, a real streak, a banner if work slipped.
2. **Planner** — the calendar, then open a block: suggested slots, "make it
   lighter", the planner check.
3. **Recovery Mode** — take the lighter plan; watch the streak survive.
4. **Pre-publish** — the four critiques, the suggested revision, "Publish
   anyway".
5. **Progress** — the coins and the badge that just moved, and Recovery Mode
   showing as a protected day.

That is the loop, and it takes about three minutes.
