# Creator Compass — Consolidated Feature Checklist

This checklist consolidates and deduplicates the feature ideas found in the Team 21 Mural exports, Milestone 2 material, presentations, complete-flow prototype, ritual-dissent reports, repository documentation, and implemented product flow.

## Priority key

- **P0 — Core loop:** the smallest end-to-end value proposition.
- **P1 — Validated support:** repeatedly supported by research and retained in the final five-capability direction.
- **P2 — Product hardening:** needed to make the experience dependable, measurable, or deployable.
- **Later:** useful follow-up after the core roadmap and publishing loop are stable.
- **Not committed:** brainstormed in the Solve Mural but intentionally excluded from the focused product direction.

## P0 — Core creator loop

### 1. Creator profile and onboarding

- [ ] Collect the creator's niche, skill level, preferred platform, meaningful goal, available weekly time, working days, and publishing confidence.
- [ ] Generate an initial personalized roadmap from the onboarding profile.
- [ ] Let the creator edit profile fields later.
- [ ] When material profile details change, offer to regenerate the roadmap without silently erasing completed work.
- [ ] Lead the user from a vague ambition to one clear, achievable next action.

### 2. Personalized Creator Roadmap

- [ ] Generate a clear week-by-week path from learning and idea selection to publishing and reflection.
- [ ] Personalize roadmap content using profile data, Vault material, active project state, confidence, and past task outcomes.
- [ ] Organize the path into four stages: direction; research/drafting/private practice; creation/editing/refinement; check/publish/reflection.
- [ ] Represent every roadmap action as a persistent checkbox.
- [ ] Keep required tasks sequential and unlock the next required task only after the current task is complete.
- [ ] Unlock a later week only when the previous week's required tasks are complete.
- [ ] Keep locked weeks visible, including their expected outcome and unlock requirement.
- [ ] Allow a completed task to be reopened without deleting downstream progress; flag affected work for attention.
- [ ] Support explicit **complete**, **missed**, **skipped**, and **reopened** states; never count skipping as completion.
- [ ] Allow manual completion of offline actions.
- [ ] Complete product-native actions from real events, such as saving Vault observations or creating a project.
- [ ] Keep the Roadmap focused on **what to do next and why**, while the Planner owns **when project work happens**.

### 3. Idea Vault and AI Content Generator

- [ ] Provide a personal Vault for stories, questions, observations, notes, screenshots, photos, and visual references.
- [ ] Support text entry and real image/screenshot upload.
- [ ] Resize uploaded images in the browser before sending them for analysis.
- [ ] Analyze attached images and save the useful interpretation with the original observation.
- [ ] Keep the creator's authentic observation intact when generating content directions.
- [ ] Generate relevant content opportunities from the creator's niche, goal, skill level, platform, and active Vault items.
- [ ] Consider previously covered Vault items and recommend useful follow-ups instead of repeating ideas blindly.
- [ ] Never invent a personal story or experience for the creator.
- [ ] Let the creator select an opportunity and turn it into an active content project.

### 4. Flexible Content Planner

- [ ] Turn a selected idea into a concrete content project.
- [ ] Break production into small, manageable blocks such as research, hook/script, recording, editing, checking, and posting.
- [ ] Schedule blocks around the creator's available time and preferred working days.
- [ ] Show one clear next project task.
- [ ] Allow tasks to be rescheduled when real life changes.
- [ ] Support multiple projects, with one focus project and a sensible POC limit.
- [ ] Keep Planner/project tasks separate from roadmap milestones while linking them where useful.

### 5. Pre-Publish Content Check

- [ ] Accept a real pasted draft, script, caption, or post content for review.
- [ ] Check the hook, clarity, audience fit, caption, and important claims.
- [ ] Return concrete, actionable feedback rather than a generic score.
- [ ] Support a **needs revision → revise → check again** loop.
- [ ] Show a clear **ready to publish** state when the content passes the check.
- [ ] Avoid promising views, engagement, virality, or other performance outcomes.
- [ ] Remind creators to verify high-risk factual claims, especially financial, medical, and legal claims.
- [ ] Let the creator mark the project as published manually.

## P1 — Confidence, consistency, and adaptation

### Private Practice and Confidence Coach

- [ ] Surface confidence support contextually near practice or recording, rather than as a detached permanent section.
- [ ] Offer a safe private attempt without forcing the creator to publish.
- [ ] Record a real microphone practice attempt with clear user permission.
- [ ] Transcribe the recording and return concrete delivery/speaking guidance.
- [ ] Suggest small exercises such as practising a hook or recording a short draft.
- [ ] Trigger support when confidence or behavioural signals suggest hesitation, repeated retakes, or an unfinished draft.
- [ ] Frame the tool as reducing journey friction, not as software that “solves” confidence or motivation.

### Habit Tracker, skill missions, and action-based progress

- [ ] Track completed creator actions rather than relying mainly on views, likes, followers, or streak pressure.
- [ ] Provide a practical daily creator checklist.
- [ ] Turn completed work and feedback into a relevant next skill mission.
- [ ] Show progress across roadmap actions and publishing projects.
- [ ] Award coins for meaningful in-product actions.
- [ ] Award badges for milestones such as finishing a roadmap week or publishing.
- [ ] Preserve task, project, reward, streak, and badge progress across sessions.

### Recovery Mode

- [ ] Detect or let the creator report missed work or a missed upload.
- [ ] Reschedule missed work instead of treating the routine as permanently broken.
- [ ] Offer a lighter restart plan, such as a smaller post or reduced workload.
- [ ] Preserve previous progress and avoid guilt- or punishment-based messaging.
- [ ] Treat consistency as the ability to recover, not an unbroken streak.

### Platform Pulse / trend and keyword discovery

- [ ] Surface formats, trends, keywords, and platform changes relevant to the creator's niche.
- [ ] Combine a relevant platform signal with an authentic Vault observation.
- [ ] Recommend a specific adjustment or opportunity instead of showing raw trend noise.
- [ ] Clearly label AI-assisted suggestions when they are not backed by live platform data.
- [ ] Avoid presenting trend predictions as guaranteed facts.

### Publish and reflect

- [ ] Provide a clear published-success state.
- [ ] Ask for a lightweight reflection after publishing.
- [ ] Feed useful learning, audience questions, and new observations back into the Idea Vault.
- [ ] Use the reflection to improve future roadmap or opportunity suggestions.
- [ ] Keep the loop moving toward the next sustainable publish rather than ending at one post.

## P1 — Navigation and complete journey

- [ ] Provide five permanent destinations: **Home, Roadmap, Ideas, Planner, and Progress**.
- [ ] Show the current focus, next action, and relevant progress on Home.
- [ ] Keep Confidence Coach, Platform Pulse, Recovery Mode, and Pre-Publish Check contextual to the journey instead of adding permanent navigation clutter.
- [ ] Support the complete path: onboarding → roadmap → Vault/opportunity → project → plan → practice → check/revise → publish → reflect.
- [ ] Support the missed-momentum branch: missed work → Recovery Mode → lighter plan → resumed progress.
- [ ] Make the primary mobile flow usable on a small screen.

## P2 — AI safety and dependable application behaviour

- [ ] Use a feature-specific typed request context and validated response model for every AI feature.
- [ ] Keep provider-specific prompts, transport, and schemas behind a replaceable AI-provider interface.
- [ ] Do not let model output own task IDs, ordering, status, timestamps, dependencies, rewards, or unlock rules.
- [ ] Validate AI output before persistence.
- [ ] Show provider failures clearly instead of silently substituting mock content.
- [ ] Keep AI credentials on the server and never expose API keys to the browser.
- [ ] Tell users when uploaded audio or images will be sent to the configured AI provider.
- [ ] Avoid using sensitive media in a shared/demo environment.
- [ ] Persist creator data and progress reliably.
- [ ] Protect the application with an authenticated session.
- [ ] Replace the single demo account/store with true multi-user storage before production use.

## Later — Experience enhancements

### Creator calendar

- [ ] Add a compact seven-day Home agenda with overdue, today, and upcoming work.
- [ ] Add a full week/month calendar in Planner with rescheduling controls.
- [ ] Build the calendar as a projection over roadmap and project tasks, not as a second task database.
- [ ] Use a typed scheduled-item model containing source, date, duration, status, and project linkage.

### Celebrations

- [ ] Trigger celebrations from persisted domain events, not from rendered UI state.
- [ ] Use a subtle coin toast for routine task completion.
- [ ] Reserve confetti for week completion, publishing, and badges.
- [ ] Prevent duplicate celebrations after refetch or re-render.
- [ ] Keep celebrations non-blocking and respect reduced-motion preferences.

### Production readiness and validation

- [ ] Define success metrics such as weekly active creators, posts published per creator, first-publish conversion, and four-week retention.
- [ ] Instrument the end-to-end funnel and recovery-path usage.
- [ ] Validate which confidence intervention helps creators publish sooner.
- [ ] Validate which idea/planning prompts feel personal rather than generic.
- [ ] Validate which platform changes deserve an immediate recommendation.
- [ ] Document AI inputs, processing method, outputs, costs, and fallback behaviour for each AI feature.
- [ ] Compare Creator Compass with existing planning, habit, and creator tools and state its creator-specific wedge clearly.
- [ ] Define a sustainable business model, such as free-tier boundaries and subscription pricing.
- [ ] Move long-running media analysis, retries, notifications, and live platform ingestion to background jobs when scaling beyond the POC.
- [ ] Add direct publishing integrations only after validating the manual publishing loop.

## Not committed — Solve Mural brainstorm / future candidates

These ideas appeared during divergent brainstorming but were not retained in the focused five-capability product direction. They should remain out of MVP scope unless new research validates them.

- [ ] AI Creator Twin that learns the creator's tone, beliefs, and style.
- [ ] Content Universe Builder for a long-range or year-long content system.
- [ ] Future Trend Predictor for forecasting topics weeks ahead.
- [ ] Audience Simulator for predicting or testing audience reactions.
- [ ] Creator Health Guardian for burnout, stress, sleep, productivity, or motivation monitoring.
- [ ] Collaboration Finder for matching creators with complementary audiences.
- [ ] Personal Knowledge Graph connecting everything the creator has learned, read, watched, or made.
- [ ] Business analytics, revenue tracking, monetization insights, or a brand marketplace.

## Research and presentation deliverables raised by feedback

These are project deliverables rather than user-facing product features, but they were explicitly requested in ritual-dissent feedback.

- [ ] State one headline promise for Creator Compass.
- [ ] Identify the one- or two-feature MVP wedge instead of presenting every capability as equally primary.
- [ ] Map every retained feature to a specific research insight, behaviour, or interview quote.
- [ ] Defer any feature without research support.
- [ ] Present a short competitive comparison with existing creator and habit tools.
- [ ] Demonstrate the concrete workflow: write hook → record privately → get feedback → revise → publish.
- [ ] Include representative prototype screens for the core flow.
- [ ] Present technical feasibility, expected AI/model costs, success measures, and business model.

## Source index

- **Empathize Mural:** `../DTDDAD Team 21 Creator Compass_2026-07-06_18-26-36 copy 2.pdf`
- **Milestone 2 / Analyze Mural:** `../Milestone 2 Team 21 DTDDAD_2026-07-20_17-46-02.pdf`
- **Solve Mural:** `../DTD-DAD Solve phase_2026-07-29_16-15-26.pdf`
- **Round 2 presentation:** `../Creator_Compass_Team_Presentation_rd2.pptx`
- **Mid-review presentation:** `../Creator_Compass_Mid_Review_3min.pptx`
- **Complete flow:** `../Creator Compass Complete Flow.pdf` and `design-reference/flow-overview.html`
- **Ritual-dissent feedback:** `../rd1_report.pdf`, `../Ritual Dissent Report Card Team 21.pdf`, and Team 19/22 DOCX/PDF variants
- **Repository synthesis:** `docs/MURAL_PRODUCT_FINDINGS.md`, `docs/EXPERIENCE_ENHANCEMENTS.md`, and `README.md`

## Scope note

The final presentation names five top-level capabilities: **Personalized Creator Roadmap, AI Content Generator, Flexible Content Planner, Habit Tracker, and Pre-Publish Content Check**. Idea Vault, Platform Pulse, Confidence Coach, Recovery Mode, skill missions, rewards, and reflection are treated here as supporting parts of those capabilities—not as additional competing headline products. This follows the dissent feedback to keep a focused promise while preserving the researched end-to-end journey.
