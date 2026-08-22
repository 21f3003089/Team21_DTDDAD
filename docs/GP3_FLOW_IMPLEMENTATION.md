# GP3 end-to-end flow implementation

## Flow model

Creator Compass now has one primary loop:

`Onboarding → Today → Create → Practice/Check → Publish → Reflect → Review → Today`

The Plan remains inspectable and editable, but it is not the default destination or a competing starting point.

## Direct fixes

- Measurable goals are required; niche/platform-specific suggestions provide one-click alternatives.
- Selecting both platforms requires an explicit Instagram-first, YouTube-first, or Adapt-for-both strategy.
- Future weeks say “preview” rather than implying their contents are unavailable.
- Studio retains the source idea and explains the difference between an idea note and a real draft.
- Creation-day wording is consistent across onboarding, Plan, Settings, Home, and Review.

## Architectural flow changes

### Onboarding

- A live animated plan preview responds to name, subject, availability, and goal choices.
- Per-day hours produce an explicit weekly capacity.
- Platform strategy becomes part of the saved profile and generated plan.
- Completion opens Today.

### Today

- The primary action includes a “Why this is next” explanation.
- Angle actions target the exact captured idea.
- Draft, Check, and Publish actions enter the current production piece.
- Daily cards show planned minutes, available minutes, remaining capacity, and overload.

### Create

- Create is the only top-level production destination.
- Saving an idea automatically expands and scrolls to its angles.
- Opening Create resumes the active production piece unless the creator explicitly asks for the Vault.
- Studio resumes Draft, Check, or Publish from stored evidence.

### Scheduling

- Capacity is derived from the creator’s hours for each weekday.
- Overloaded days are visible instead of silently appearing valid.
- Optional work can be removed from the active schedule.
- Availability edits offer two explicit outcomes: rebuild unfinished work or keep existing dates.
- Completed work is preserved during rebuilding.

### Cycle renewal

- The creator updates their measurable goal and per-day availability.
- A confirmation summarizes goal, platforms/strategy, creation week, and weekly capacity.
- Starting the next cycle returns to Today.

## Verification

- `npm run typecheck`
- Clean Vite production build
- `git diff --check`
