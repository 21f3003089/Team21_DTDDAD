# Creator Compass — Mural research synthesis

This document consolidates the product information found across the Empathize,
Analyze, and Solve Mural exports. It is the working source of truth for product
flows; the presentation deck is a concise summary, not the complete journey.

## Core user problem

Beginner creators have broad ambitions but struggle to turn them into a clear,
achievable sequence of publishing actions. The recurring barriers are:

- fear of judgment and low camera confidence;
- excessive research and uncertainty about what to create;
- ideas scattered across notes, screenshots, questions, and observations;
- editing and publishing feeling like one large task;
- inconsistent guidance and difficulty balancing creation with work or study;
- tension between authenticity and trends, and between quality and frequency;
- missed uploads breaking momentum;
- progress being judged through followers rather than controllable actions.

## Journey observed in the research

The persona journeys use different labels, but consistently follow this path:

1. Establish direction and creator identity.
2. Find a topic from interests, expertise, audience needs, and observations.
3. Research and shape the idea.
4. Practice or draft.
5. Record/create and edit.
6. Check, caption, and publish.
7. Reflect on the result and continue.

The emotional low point commonly occurs around recording, editing, and
publishing. Confidence support and pre-publish guidance should therefore appear
inside the journey when relevant, rather than as detached lessons.

## Product principles

- Give creators safe, gradual practice; do not force publishing.
- Prefer sustainable quality over rigid output frequency.
- Provide flexible structure while preserving room for spontaneous ideas.
- Recommend the overlap between creator authenticity and audience relevance.
- Break work into small actions that fit the creator's actual schedule.
- Reschedule missed work instead of treating it as a broken streak.
- Measure completed creator actions, not follower count.
- Preserve a personal collection of stories, questions, and observations.
- Keep the next action clear while allowing recovery and revision.

## Canonical product flow

```text
Account
  → onboarding/profile and meaningful goal
  → personalized roadmap
  → capture observations in the Idea Vault
  → generate or select an opportunity
  → create an active content project
  → schedule production tasks in the Planner
  → contextual confidence practice
  → pre-publish check
  → publish
  → reflect and feed learning back into the Vault
```

## Personalized roadmap

The roadmap is the creator's progression and answers “what should I focus on
next, and why?” The Planner answers “when will I do the production work for this
specific project?” They may link to each other, but must not duplicate the same
task list.

The roadmap has a stable researched journey skeleton:

1. Direction and authentic idea selection.
2. Research, drafting, and private practice.
3. Creation, editing, and refinement.
4. Pre-publish check, publishing, and reflection.

Gemini personalizes the content within that skeleton using:

- niche, level, platform, meaningful goal;
- available time and working days;
- publishing confidence;
- active and previously covered Vault material;
- selected opportunity and active-project state;
- completed, missed, skipped, or reopened actions.

Gemini returns only validated roadmap content. The application owns task IDs,
ordering, status, timestamps, dependencies, rewards, and unlock rules.

### Progression rules

- Every roadmap action is a persistent checkbox.
- Tasks are sequential within a week.
- The next required task unlocks after the current required task is complete.
- A later week unlocks only when the previous week's required tasks are complete.
- Locked weeks remain visible with their outcome and unlock requirement.
- Completed work can be reopened; downstream progress is preserved and marked as
  needing attention rather than silently deleted.
- Offline actions can be completed manually. Product-native actions should be
  completed from real events, such as saving three Vault observations or
  creating a project.
- Skipping is explicit and recorded; it is never equivalent to completion.

## Feature responsibilities

### Onboarding

Collects the creator context and creates the initial personalized roadmap.
Profile fields remain editable, and material changes should offer roadmap
regeneration without silently erasing progress.

### Idea Vault and opportunities

Stores authentic source material. Opportunity generation considers active Vault
items and previously covered items, suggests relevant follow-ups, and never
invents a personal story.

### Planner

Owns content projects, schedules, production blocks, and rescheduling. Multiple
projects may exist, with one focus project and a sensible cap for a POC.

### Confidence support

Appears around practice/recording when confidence or behavior signals indicate
it is useful. It offers private attempts and concrete speaking guidance.

### Pre-publish check

Checks hook, clarity, audience fit, caption, and claims. It supports a revision
loop and never promises performance.

### Progress and recovery

Rewards controllable actions. Missed work creates a lighter recovery path rather
than punishment or lost progress.

## AI and application boundary

Every AI feature must have a feature-specific request context, response model,
and provider interface method. No endpoint accepts an untyped AI dictionary and
no workflow state is trusted to model output. Responses are validated before
persistence. Provider-specific prompts, transport, and schemas stay behind the
AI provider interface so another provider can be substituted without changing
routes or UI components.
