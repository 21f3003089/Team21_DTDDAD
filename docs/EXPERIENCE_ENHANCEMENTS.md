# Planned experience enhancements

These enhancements should be implemented after the personalized roadmap flow is
stable. They are deliberately separated from roadmap generation and rendering.

## Creator calendar

The calendar should be a view over persisted scheduled work, not a second task
store. Roadmap milestones and Planner tasks remain the source of truth.

### Suggested placement

- Home: compact seven-day agenda showing overdue, today, and upcoming work.
- Planner: full month/week calendar with rescheduling controls.

### Data contract

Introduce a typed `ScheduledItem` projection:

- `id`
- `sourceType` (`roadmap_task` or `project_task`)
- `sourceId`
- `title`
- `scheduledFor`
- `durationMinutes`
- `status`
- `projectId` when applicable

The backend builds this projection from roadmap and project records. UI calendar
components never infer dates from task text.

## Celebrations and coins

Celebrations should react to domain events returned by mutations, not inspect
rendered UI state.

Example events:

- `roadmap_task_completed`
- `roadmap_week_completed`
- `project_published`
- `badge_earned`

Mutation responses can include a typed `CelebrationEvent` with event type,
message, and coins awarded. A single application-level `CelebrationHost`
displays short-lived effects. The roadmap checkbox remains unaware of animation
implementation.

Implementation constraints:

- use a small isolated canvas or CSS animation component;
- lazy-load confetti code;
- never block navigation or mutation completion;
- prevent duplicate celebrations on refetch/re-render;
- respect `prefers-reduced-motion`;
- use a subtle coin toast for tasks and reserve confetti for week completion,
  publishing, and badges.
