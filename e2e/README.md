# End-to-end tests

These specs drive the whole stack. They assert against `GET /api/state` after
every interaction, so a passing test means a change was **persisted**, not
merely rendered — the previous version of this app was full of screens that
looked like they worked because the client had optimistically updated itself.

## Running

The stack must already be up:

```bash
npm run docker:dev          # from the repo root
npm run e2e:install         # once: installs Playwright and Chromium
npm run e2e
```

`ENABLE_DEV_SEED=true` is set for the dev compose stack only. Without it,
`POST /api/dev/seed` returns 404 and every spec fails at the first `seed()` call
with a message saying so.

## What the specs cover

| File | Covers |
|---|---|
| `planner.spec.ts` | The calendar, rescheduling with suggested slots and "make it lighter", draft persistence, the full pre-publish report, the publish lifecycle, and Recovery Mode |
| `connected.spec.ts` | That the tabs agree with each other: one shared next action, roadmap milestones reaching the calendar, production work advancing the roadmap, Progress showing real numbers, Settings actually being editable |
| `deadends.spec.ts` | The crawler: every enabled control on every route must do *something*, and no screen may be a one-way door |

## Why seeding rather than mocking

`docs/AI_SECURITY.md` forbids silently substituting mock content, so the app
itself is never stubbed. Instead the specs seed the *results* an AI call would
have produced (a finished `lastCheck`, an analysed idea) through the normal
store, and the handful of genuinely generative paths are exercised manually
rather than on every run. That keeps the suite fast, deterministic, and free of
API quota.

## The dead-end crawler

`deadends.spec.ts` clicks every control on every route and fails on any that
produced no navigation, no network request, no DOM change and no file picker.

That is exactly the bug this work started from: a Recovery Mode button rendered
enabled with no `onClick` at all, while the Progress screen advertised +20 coins
for pressing it. The crawler exists so that class of defect cannot come back
unnoticed.

State is reseeded before **every single click**, so one control's side effects
can never change what the next control sees. Without that the crawl is
order-dependent and its findings are noise.

Controls that are inert by design — the nav item for the page you are already
on, an already-selected option in a radio group — are recognised and skipped.
