# Creator Compass — Full-Stack Application

Team 21 DTDDAD project, under the leadership of Abhinav Ohri.

A mobile-first web application implementing the final five product capabilities from the team presentation:

1. Personalized Creator Roadmap
2. AI Content Generator and multimodal Idea Vault
3. Flexible Content Planner
4. Habit Tracker, Recovery Mode, and Confidence Coach
5. Pre-Publish Content Check

The app has a React frontend, a FastAPI backend, persistent application data, a decoupled AI provider layer, real image upload, and real browser microphone recording. The application uses Gemini through a Google AI Studio key for every AI-assisted step.

## Run locally

Docker is the simplest way to run the complete application:

```bash
cd Team21_DTDDAD
# backend/.env is already prepared; add your GEMINI_API_KEY there.
docker compose up --build
```

Then visit `http://localhost:4173`.

Stop it with:

```bash
docker compose down
```

For development with automatic frontend hot-module replacement and backend
reloads, run:

```bash
npm run docker:dev
```

Open `http://localhost:5173`. React updates appear immediately after frontend
edits, and Uvicorn restarts automatically after backend Python edits. The first
run builds the two development images; ordinary source changes do not require a
rebuild. Restart after changing `backend/.env`, and rebuild only when package or
requirements files change. Stop the development stack with
`npm run docker:dev:down`.

Application data is stored in the named Docker volume `creator-compass-data`, so rebuilding the image does not remove creator progress.

## Deploy to a Google Compute Engine VM

The repository includes a keyless GitHub Actions deployment using Google
Workload Identity Federation, plus one-time GCP and VM bootstrap scripts. It
supports deploys on pushes to `main` and manual redeployment after a stopped VM
is restarted. See [docs/VM_DEPLOYMENT.md](docs/VM_DEPLOYMENT.md).

### Local development

Run the backend:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
uvicorn app.main:app --app-dir backend --reload --port 4173
```

In another terminal, run the frontend:

```bash
npm --prefix frontend install
npm run frontend:dev
```

Vite runs at `http://localhost:5173` and proxies `/api` to FastAPI.

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `4173` | Local HTTP port |
| `AI_PROVIDER` | `gemini` | AI provider adapter — `gemini` or `groq` |
| `GEMINI_API_KEY` | required | Google AI Studio API key |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Model used for text, image, and audio understanding |
| `FAST_MODEL` | `gemini-3.5-flash-lite` | Lower-cost onboarding suggestions and semantic validation; falls back to `GEMINI_MODEL` when it cannot return valid JSON |
| `AUTH_USERNAME` | `creator` | Demo login username |
| `AUTH_PASSWORD` | `creator-compass` | Demo login password |
| `SESSION_SECRET` | development value | Signs HTTP-only login sessions; replace before deployment |
| `LOG_LEVEL` | `INFO` | Verbosity of the `app.*` loggers; use `DEBUG` for more AI call detail |
| `GROQ_API_KEY` | required for `groq` | Groq API key (free at console.groq.com, no card) |
| `GROQ_MODEL` | `openai/gpt-oss-120b` | Groq primary model; must be a `gpt-oss` model for strict JSON |
| `GROQ_FAST_MODEL` | `openai/gpt-oss-20b` | Groq low-cost model for onboarding calls |
| `GROQ_VISION_MODEL` | empty | Optional. Groq has no production vision model, so image analysis is disabled unless set |
| `GROQ_TRANSCRIPTION_MODEL` | `whisper-large-v3-turbo` | Transcribes practice audio, since Groq chat models take no audio |

Switch providers with `AI_PROVIDER=groq` in `backend/.env`; no code change is needed.

Configuration lives in `backend/.env`. The browser never receives the API key.

## Implemented application flows

- Roadmaps are generated from niche, goal, skill level, time, days, platform, and confidence.
- Images and screenshots are resized in-browser, analyzed multimodally, and saved with the idea.
- Content directions preserve the creator’s observation and can include a Platform Pulse signal.
- Production plans are split into small blocks around the creator’s available days.
- Confidence Coach records real microphone audio and returns transcription/delivery guidance.
- Pre-Publish Check evaluates a real pasted draft for hook, clarity, audience fit, and caption.
- Production blocks are rescheduled from suggested slots that respect the creator's available days, with an option to shrink a block instead of moving it.
- Missed blocks open Recovery Mode: a smaller single-day comeback plan that excuses the days that slipped, so the rhythm survives the gap.
- Drafts, pre-publish results, and practice feedback persist, so leaving a screen no longer discards them.
- Publishing is a one-way state transition that awards exactly once, with an explicit override when the check is not satisfied.
- Doing production work advances the roadmap on its own, which is what `completionMode: "product_event"` means.
- Creator actions, projects, rewards, streaks, and badges persist in `data/db.json`.
- Gemini failures are shown to the presenter instead of being silently replaced with mock output.

## Architecture

```text
Browser UI
   │ JSON API
React frontend (react-router)
   ├── screens and reusable UI components
   ├── data/mutation/recorder hooks
   └── typed API boundary
FastAPI backend
   ├── API routes and validation models
   ├── CreatorService orchestration
   ├── events.py      — domain event log; the only source of coins/streak/badges
   ├── scheduling.py  — pure calendar arithmetic (slots, capacity, recovery)
   ├── projection.py  — ScheduledItem feed and the shared "next action"
   ├── JSON store (replaceable with a database)
   └── AIProvider interface
        └── GeminiProvider
```

### Where the AI boundary sits

Gemini decides **what** the work is and **how it is phrased** — a gaming creator
and a fashion creator get entirely different production blocks, ideas, and
critiques. The application decides **when** work lands and **what it is worth**:
dates, collision detection, task ids, ordering, status, coins, streak, badges,
and unlock rules are all computed in Python.

That split is what `docs/AI_SECURITY.md` requires, and it is also why the
Planner feels instant: suggested slots and the "Planner check" sentence are
arithmetic, not a model call, so they cannot be slow, cannot 502, and cannot
assert something about your schedule that is untrue.

The one place a model writes user-facing copy about a computed result is the
Recovery Mode headline. If it is unavailable, a template ships and the UI says
so rather than pretending.

AI-specific prompts, schemas, and transport live under `backend/app/ai/`; product routes do not depend on Gemini details. Add another provider by implementing `AIProvider` and selecting it in `factory.py`.

No background worker is used. All generation happens in the request/response cycle, which keeps the POC simple. For production, long media uploads, platform data ingestion, retries, and notifications should move to queued jobs.

## Validation

```bash
npm run frontend:typecheck   # tsc --noEmit; also runs as part of frontend:build
npm run backend:test         # unit tests: scheduling, rewards, publish, recovery, store
npm run e2e                  # end-to-end, against a running dev stack
docker compose config --quiet
```

`npm run e2e` needs the dev stack up (`npm run docker:dev`) and Playwright
installed once via `npm run e2e:install`. See `e2e/README.md` — it includes a
dead-end crawler that clicks every control on every route and fails on any that
does nothing at all.

## Current launch boundaries

- The POC uses one environment-configured username/password and an HTTP-only signed session. It is an authentication boundary, not a multi-user database.
- Platform Pulse suggestions are AI-assisted opportunities, not guaranteed live trend data. The UI labels this uncertainty.
- Publishing is marked manually; there is no Instagram or YouTube OAuth integration.
- Audio/image data is sent to the configured Gemini API for analysis when live AI is enabled. Do not use sensitive media in a shared POC.
- AI feedback is guidance. Creators must verify factual claims, especially financial, medical, and legal content.

## Demo data

A new account starts genuinely empty — zero coins, no streak, no badges — so
every number on the Progress screen means something. To fill the app with a
believable creator for a demo or a walkthrough:

```bash
npm run docker:dev     # if the stack is not already running
npm run seed:demo
```

That writes a personal-finance creator with roughly a fortnight of history: one
published project, one in progress, one paused, a partly-finished roadmap, a
practice take with feedback, and a 12-day rhythm that survives a gap because
Recovery Mode excused it.

Everything is anchored to *today*, so the seed never goes stale, and the rewards
are replayed through `app/events.py` rather than written by hand — the coins,
streak and badges are produced by the same code that runs in production.

It also leaves every feature ready to show: an overdue block waiting for
Recovery Mode, a loose block for the unscheduled tray, four blocks on one day
for the month-cell overflow, a 21:00 block for the week grid, and an active
project whose pre-publish check is deliberately *not* ready so "Publish anyway"
is on screen.

`npm run seed:demo` needs `ENABLE_DEV_SEED=true`, which the dev compose stack
sets and production never does. Note that running `npm run e2e` reseeds the
store, so re-run the demo seed afterwards.

## Recommended demo sequence

1. Build the creator profile in **Onboarding**.
2. Review the generated **4-week Roadmap** and open today’s action.
3. Capture an observation in the empty **Idea Vault**, optionally attaching a photo or screenshot.
4. Explore **Platform Pulse** and combine the observation with the rising first-ITR trend.
5. Accept the suggested content direction and inspect the **Flexible Planner**.
6. Enter **Confidence Coach**, record a real private attempt, and review Gemini feedback.
7. Run **Pre-Publish Check**, apply its concrete revision, and publish.
8. Review action-based progress, coins, badges, and the next skill mission.
9. Use **Recovery Mode** to demonstrate a lighter restart.

## Feature traceability

| Research problem | Product capability | Supporting behavior | Prototype state |
|---|---|---|---|
| No clear path from intention to action | Personalized Creator Roadmap | Week-by-week path from learning to publishing | Onboarding, Roadmap, Home |
| Authentic ideas run out | AI Content Generator | Personal collection of stories, questions, observations, screenshots, and visual references | Empty/Populated Idea Vault |
| Relevant formats and signals are scattered | AI Content Generator | Trends and keywords relevant to the creator’s niche | Platform Pulse, Combine |
| Creation does not fit real schedules | Flexible Content Planner | Break an idea into manageable tasks | Production Plan |
| Production feels like one overwhelming job | Flexible Content Planner | Separate research, recording, editing, and posting blocks | Production Plan, Reschedule |
| Camera fear delays publishing | Habit Tracker / Confidence intervention | Private practice and confidence guidance | Confidence Practice, Private Feedback |
| Feedback comes only after publishing | Pre-Publish Content Check | Hook, clarity, audience-fit, caption, and readiness review | Needs Revision, Ready |
| Follower metrics hide meaningful progress | Habit Tracker | Progress through completed creator actions | Home, Progress |
| Motivation needs visible reinforcement | Habit Tracker | Coins and badges for app activity | Published, Progress |
| Missed uploads break momentum | Habit Tracker | Reschedule missed work without breaking the streak | Recovery Mode |

## Product navigation

The five permanent destinations are **Home, Roadmap, Ideas, Planner, and Progress**. Confidence Coach, Platform Pulse, Recovery Mode, and Pre-Publish Check appear contextually within the publishing journey instead of becoming extra navigation sections.

The product is organized around five connected capabilities:

1. Personalized Creator Roadmap
2. AI Content Generator
3. Flexible Content Planner
4. Habit Tracker
5. Pre-Publish Content Check

Individual speculative ideas such as Creator Twin, Audience Simulator, Health Guardian, and Collaboration Finder remain intentionally excluded, matching the final presentation.

## Representative exports

The `exports/` directory contains shareable captures of:

- Onboarding
- Personalized roadmap
- Idea generation
- Flexible planner
- Confidence practice
- Pre-publish feedback
- Recovery Mode
- Published success
- Progress and rewards

## Complete static flow board

Open `flow-overview.html` to view every major screen connected in journey order on one proportional canvas. The board includes the main creator path, image capture, success states, the pre-publish revision loop, and the missed-momentum recovery branch.

For sharing without a server, use `exports/creator-compass-complete-flow.pdf` or `exports/creator-compass-complete-flow.png`. Both contain the same single-canvas flow.
