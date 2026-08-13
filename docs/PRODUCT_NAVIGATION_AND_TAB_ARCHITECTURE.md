# Navigation and tab architecture

Which surfaces exist, why they are tabs or not, and the rules that decide.

Describes the app **as built**. Routes, guards and endpoints below are the real
ones — `frontend/src/routes.tsx` and `backend/app/main.py`.

---

## The rule that decides everything

> **A tab is a place you go. Support is something that finds you.**

Five destinations, because five things are true of them: a creator returns to
each repeatedly, each answers a distinct question, and each is somewhere you
would think to go unprompted.

Everything else appears at the moment it is relevant. This is not a
minimalism preference — it comes from the research finding that creators
struggle *at* recording and publishing, not before. Help you have to remember
to visit is help that arrives after the moment has passed.

---

## The five destinations

| Tab | Answers | Owns |
|---|---|---|
| **Home** | What should I do right now? | Nothing. It is a projection. |
| **Roadmap** | What should I focus on next, and why? | Milestones, weeks, unlock order |
| **Ideas** | What is worth making? | The vault, directions, opportunities |
| **Planner** | When does the production work happen? | Projects, blocks, the calendar |
| **Progress** | What have I actually done? | Nothing. It is a projection. |

Two of the five own no data. That is deliberate and worth stating: **Home and
Progress are views over what the other three produced.** If either ever starts
storing something of its own, the architecture has drifted.

### The boundary that matters most

**Roadmap says *what and why*. Planner says *when*.**

Stated twice in `README.md` and once in `FEATURE_CHECKLIST.md`, and it is the
line most likely to erode. A roadmap milestone is "Draft the next carousel" —
an outcome for the week. A planner block is "Write the 5-slide outline, 20
minutes, Thursday 7pm" — an appointment.

They link in two directions without merging:

- A roadmap milestone can be **scheduled**, which puts it on the planner
  calendar (`PATCH /api/roadmap/tasks/{id}/schedule`).
- Finishing production work **completes the matching roadmap milestone**, when
  that milestone is marked `product_event`.

Neither store contains the other's records. The calendar reads a *projection*
over both (`backend/app/projection.py`), which is why it can show them together
without becoming a third task list.

---

## Routes

```
/login                     signed out only
/welcome                   first run, before onboarding
/onboarding                until a profile and roadmap exist

/home                      ┐
/roadmap                   │
/ideas                     ├─ the five tabs, inside the app shell
/planner                   │
/progress                  ┘

/settings                  reachable from Roadmap; not a tab
*                          → /home
```

### Guards

Three, applied in order:

1. **Not signed in** → `/login`, remembering the intended path so login returns
   you there rather than dumping you on Home.
2. **No profile or roadmap** → held on `/onboarding`, except `/welcome`, which
   stays reachable so the first-run introduction is not skipped.
3. **Unknown path** → `/home`.

The third guard is not defensive padding. Navigation used to be a `useState`
plus an unvalidated `localStorage` read, and a stale value rendered an empty
shell with no error and no way out. Any unknown path must land somewhere real.

---

## Support surfaces

Four capabilities from the product spec that are deliberately **not** tabs.

| Surface | Lives on | Appears when | Why not a tab |
|---|---|---|---|
| **Platform Pulse** | Ideas | On request | Only meaningful against the vault it reads from |
| **Confidence Coach** | Planner | On request, before recording | Belongs at the moment of hesitation |
| **Pre-Publish Check** | Planner | Once a draft exists | Belongs at the end of production, not in a review section |
| **Recovery Mode** | Planner banner · Progress · task drawer | Automatically when work slips | Must find the creator; they will not go looking |

Recovery Mode is the clearest case. A creator whose week fell apart does not
open a "Recovery" tab — they either avoid the app or open it and feel behind.
So it announces itself where they already are.

### Overlays

Two surfaces render over the Planner rather than replacing it:

- **Task drawer** — block details and the reschedule flow.
- **Recovery overlay** — missed work and the lighter plan.

Both keep the calendar visible behind them, because both are decisions *about*
the calendar. The design reference draws these as full mobile screens; on
desktop, taking the calendar away to reschedule one block loses the context the
decision needs.

Both use the same shape: header, scrolling body, pinned footer. The commit
action stays reachable no matter how long the content runs.

---

## How the tabs connect

Every arrow below is a real control, not a possibility.

```
Welcome ──► Onboarding ──► Roadmap
                              │
        ┌─────────────────────┼──────────────────────┐
        │                     │                      │
     Settings          "See today's action"    "Put this on my
   (adjust setup)      → resolved next action    calendar" → Planner
        │
        └──► back to Roadmap

Home ──► next action (Planner or Ideas) · any day → Planner · Ideas · Progress

Ideas ──► "Create project" ──► Planner

Planner ──► publish ──► Progress
       └──► empty state ──► Ideas

Progress ──► "Continue creating" ──► Planner
        └──► "Open Recovery Mode" ──► Planner
```

Plus the shell: sidebar and mobile tab bar reach all five from anywhere.

**No screen is a one-way door.** Every tab offers at least one route onward in
its own content, not just via the shell. This is asserted by a test
(`e2e/tests/deadends.spec.ts`), because the Roadmap — the screen you land on
immediately after onboarding — previously had no outbound navigation at all.

---

## One next action, resolved once

Home's hero, the Roadmap's "See today's action" and the Planner all point at
the same target, resolved server-side (`projection.next_action`).

Precedence:

1. Work whose day has passed and is unfinished
2. Work scheduled for today
3. The next scheduled block ahead
4. The available roadmap action
5. Capture an idea

Resolving it in one place is the point. Three screens each deriving "the next
thing" from different data is three chances to disagree, and they did.

---

## Layers

```
Screens          presentational only — no API imports
  │
Feature hooks    usePlannerBoard, useIdeaVault, useProjectDraft, …
  │              own fetching, timers, optimistic state
Creator state    useCreatorData — the single owner; applyMutation folds
  │              every mutation envelope
API client       one typed boundary, one request helper
  │
FastAPI          routes → CreatorService → JsonStore
                 events.py · scheduling.py · projection.py
```

Two rules hold this together:

- **Hooks return envelopes; they do not merge state.** `applyMutation` is the
  only thing that knows how a server response becomes new state.
- **Every mutation returns the same envelope**, carrying the derived values
  (rewards, schedule, next action, activity). No screen has to refetch to stay
  honest, and none can quietly show yesterday's numbers.

---

## Endpoints by tab

| Tab | Endpoints |
|---|---|
| all | `GET /api/state` — state plus schedule, next action, activity, coin rules |
| Onboarding | `POST /api/onboarding/goal-suggestions`, `PUT /api/profile` |
| Settings | `PATCH /api/profile` — never regenerates the roadmap |
| Roadmap | `PATCH /api/roadmap/tasks/{id}`, `PATCH …/{id}/schedule` |
| Ideas | `POST /api/ideas`, `PATCH /api/ideas/{id}`, `POST /api/content/generate`, `POST /api/pulse`, `POST /api/opportunities/save`, `POST /api/plans` |
| Planner | `PATCH /api/projects/{id}`, `PATCH …/tasks/{id}`, `GET /api/planner/reschedule-options`, `GET /api/planner/recovery`, `POST /api/planner/recovery/accept`, `POST /api/practice`, `PUT …/draft`, `POST /api/prepublish`, `POST …/publish` |
| dev only | `POST /api/dev/seed` — 404 unless `ENABLE_DEV_SEED` |

Note `PUT /api/profile` and `PATCH /api/profile` are different verbs on purpose:
PUT is onboarding and builds a roadmap; PATCH is Settings and must not.

---

## Assessment: correct, overthought, or wrong?

### Correct

- **Five tabs.** Each answers a distinct question a creator actually asks. None
  is a container for the others.
- **Home and Progress owning no data.** Keeps them honest and makes the
  projection the single source of truth.
- **Support as contextual surfaces.** Evidence-based, not stylistic.
- **Guards, especially the catch-all.** A stale path landing on a blank screen
  was a real failure this prevents structurally.
- **Screens holding no data access.** Makes the awkward parts — undo windows,
  selection fallbacks, debounce flushes — findable in one place.

### Overthought

- **Nine routes for five destinations.** `/welcome` is seen once and then
  unreachable in practice. It could be the unauthenticated state of `/home`
  without losing anything.
- **`/settings` as a full route** for one form reached from one place. A sheet
  over the Roadmap would match the design reference's "Adjust workload" pattern
  and cost less.
- **Addressable planner sub-surfaces.** The drawer and recovery overlay are
  state, not routes, despite the plan calling for `/planner/task/:id`. That was
  the right call — but it means the routing table promises a granularity the
  app does not use. Worth deleting the aspiration rather than building it.

### Wrong, or unresolved

- **The Roadmap/Planner boundary is correct in the code and unexplained in the
  UI.** Nothing on either screen tells the creator why "Draft the next
  carousel" and "Write the 5-slide outline" are different things. The link
  exists; the explanation does not.
- **Mobile has no home for overlays.** Both panels are right-hand drawers that
  become bottom sheets under 760px. Workable, but the design reference draws
  them as full screens with a back arrow, and that is probably right on a phone.
- **`/api/reset` has no caller and no gate.** Unlike `/api/dev/seed` it is not
  behind a flag. It is authenticated, but it wipes everything and nothing in the
  product uses it.

### The thing most likely to erode

The Roadmap/Planner boundary. It is stated three times across the docs
precisely because it is the natural thing to collapse — someone will
reasonably ask "why can't I just tick the roadmap task from the planner?" and
the answer is a paragraph, not a sentence.

If it does collapse, the symptom will be a roadmap milestone gaining a
duration and a time, or a planner block gaining an unlock rule. Either is the
signal that the two altitudes have merged into one confused list.
