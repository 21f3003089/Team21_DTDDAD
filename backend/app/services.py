import logging
from datetime import UTC, date, datetime, timedelta
from typing import Any
from uuid import uuid4

from .ai.base import AIProvider
from .ai.gemini import parse_data_url
from .ai.security import ensure_safe_user_text
from .config import get_settings
from .events import EventType, next_badge, record_event, total_actions, weekly_activity
from .projection import idea_outcomes, next_action, scheduled_items
from .review import carried_forward, cycle_review, roadmap_complete, week_is_complete
from .scheduling import (
    build_recovery_plan,
    missed_blocks,
    schedule_generated_tasks,
    size_options,
    suggest_slots,
)
from .models import (
    ContentContext,
    CreatorContext,
    Direction,
    IdeaAnalysis,
    IdeaRecord,
    PlanContext,
    PrePublishContext,
    Profile,
    PulseSignal,
    RecoveryCopyContext,
    Roadmap,
    RoadmapTaskStatus,
)
from .store import JsonStore

logger = logging.getLogger("app.services")


def new_id(prefix: str) -> str:
    return f"{prefix}_{uuid4().hex[:12]}"


# Production blocks carry a free-text `type` from the model ("Draft", "Record",
# …). This maps them onto the roadmap's fixed action vocabulary so finishing a
# block can advance the roadmap. Unknown types fall back to "create".
ROADMAP_ACTION_BY_TASK_TYPE = {
    "research": "research",
    "draft": "create",
    "script": "create",
    "write": "create",
    "design": "create",
    "create": "create",
    "edit": "create",
    "record": "practice",
    "practice": "practice",
    "rehearse": "practice",
    "review": "review",
    "check": "review",
    "publish": "publish",
    "post": "publish",
    "reflect": "reflect",
}


def apply_unlock_rules(roadmap: dict[str, Any]) -> None:
    """Expose exactly one available task per unlocked week, in order.

    A week unlocks only once every required task in the previous week is complete,
    and within an unlocked week only the first incomplete required task is available.
    Mutates the roadmap in place. Module level so both manual completion and
    product-event completion enforce the identical rule.
    """
    previous_week_complete = True
    for week in roadmap["weeks"]:
        week["unlocked"] = previous_week_complete
        first_incomplete_id = next(
            (
                task["id"]
                for task in week["tasks"]
                if task.get("required", True)
                and task["status"] != RoadmapTaskStatus.COMPLETED
            ),
            None,
        )
        for task in week["tasks"]:
            if task["status"] != RoadmapTaskStatus.COMPLETED:
                task["status"] = (
                    RoadmapTaskStatus.AVAILABLE
                    if previous_week_complete and task["id"] == first_incomplete_id
                    else RoadmapTaskStatus.LOCKED
                )
        previous_week_complete = previous_week_complete and first_incomplete_id is None


class PublishError(ValueError):
    """Base for publish transitions the domain refuses."""


class AlreadyPublishedError(PublishError):
    """Publishing twice would award the reward twice."""


class NeedsCheckError(PublishError):
    """No pre-publish check has been run, and no override was given."""


class NotReadyError(PublishError):
    """The check found problems. Recoverable: retry with override=True."""


class DirectionSettledError(ValueError):
    """The grace window has passed, so direction is fixed for this cycle.

    Recoverable, and deliberately so: the creator can always end the cycle and
    start a new one. A four-week plan you cannot escape would be the most
    punitive mechanic in a product whose principles rule out punishment.
    """


class AlreadyAcceptedError(ValueError):
    """This recovery plan has already been taken; the +20 is not repeatable."""


def _plan_already_accepted(state: dict[str, Any], plan_id: str) -> bool:
    return any(
        event.get("type") == EventType.RECOVERY_ACCEPTED and event.get("payload", {}).get("planId") == plan_id
        for event in state.get("events", [])
    )


def _find_project(state: dict[str, Any], project_id: str) -> dict[str, Any]:
    project = next((item for item in state["projects"] if item["id"] == project_id), None)
    if not project:
        raise LookupError("Project not found")
    return project


def _mark_source_idea_covered(state: dict[str, Any], project: dict[str, Any]) -> None:
    """Close the loop from a published project back to the idea that started it.

    This used to compare `direction.title` against `analysis.title` and nothing
    else. That only ever worked for the one generated direction that reuses the
    idea's title verbatim — pick either of the other two and the idea stayed
    `active` forever: still offered as unused material, still counted as
    uncovered, with no record that it had already become a published piece.

    The id is now authoritative. The title match is kept only as a fallback for
    projects created before the id existed.
    """
    source_id = project.get("sourceIdeaId")
    if source_id:
        for idea in state.get("ideas", []):
            if idea.get("id") == source_id:
                idea["status"] = "covered"
                return
    title = project.get("direction", {}).get("title")
    if not title:
        return
    for idea in state.get("ideas", []):
        if idea.get("analysis", {}).get("title") == title and idea.get("status") == "active":
            idea["status"] = "covered"
            return


def complete_product_events(state: dict[str, Any], action_type: str) -> list[str]:
    """Advance the roadmap from something the creator actually did.

    The Roadmap screen tells the creator a `product_event` task "will be verified
    from app activity". Nothing verified anything until this existed. Saving an
    idea, publishing a project or finishing a practice take now complete the
    matching roadmap action on their own.

    Two guardrails:

    * Only tasks that are already ``available`` are completed, so this can never
      jump the queue that :func:`apply_unlock_rules` enforces.
    * Only ``product_event`` tasks. A manual task always stays the creator's to
      tick, however suggestive the activity is.

    Returns the ids of the tasks it completed. Must run inside a store mutation.
    """
    roadmap = state.get("roadmap")
    if not roadmap:
        return []

    completed: list[str] = []
    for week in roadmap["weeks"]:
        if not week.get("unlocked"):
            continue
        for task in week["tasks"]:
            if task.get("completionMode") != "product_event":
                continue
            if task["status"] != RoadmapTaskStatus.AVAILABLE:
                continue
            if task.get("actionType") != action_type:
                continue
            was_complete = week_is_complete(week)
            task["status"] = RoadmapTaskStatus.COMPLETED
            task["completedAt"] = datetime.now(UTC).isoformat()
            task["completedVia"] = "app"
            completed.append(task["id"])
            apply_unlock_rules(roadmap)
            record_event(
                state,
                EventType.ROADMAP_TASK_COMPLETED,
                taskId=task["id"],
                label=task["title"],
                automatic=True,
            )
            if not was_complete and week_is_complete(week):
                record_event(
                    state,
                    EventType.ROADMAP_WEEK_COMPLETED,
                    weekId=week["id"],
                    week=week["week"],
                    label=f"Finished week {week['week']}",
                )
            # One product event completes at most one roadmap action, so a single
            # publish cannot cascade through a whole week of publish tasks.
            return completed
    return completed


def derived_state(state: dict[str, Any]) -> dict[str, Any]:
    """Fields every mutation response carries alongside the record it changed.

    Rewards, the schedule projection, the next action and the Progress figures
    are all functions of the state that just changed, so they travel with the
    response. Without this the client would have to refetch after every single
    mutation to keep Home and Progress honest — and if it forgot, those screens
    would quietly show yesterday's numbers.
    """
    return {
        "rewards": state["rewards"],
        "schedule": scheduled_items(state),
        "nextAction": next_action(state),
        "activity": weekly_activity(state),
        "totalActions": total_actions(state),
        "nextBadge": next_badge(state),
        # So the Vault reflects a project being published or paused right away.
        "ideaOutcomes": idea_outcomes(state),
        # Ticking the last milestone ends the cycle. If the cycle did not travel
        # with the mutation, the creator would finish their four weeks and the
        # review would stay invisible until they happened to reload.
        "cycle": cycle_status(state),
        "cycleReview": cycle_review(state, cycle_status(state)),
        "carriedForward": carried_forward(state),
    }


def cycle_status(
    state: dict[str, Any], grace_hours: int | None = None, cycle_days: int | None = None
) -> dict[str, Any] | None:
    """Where the creator is in their four-week cycle.

    Direction is freely editable during a short grace window, then settled for
    the rest of the cycle. Settled is never a trap — `canStartNew` is always
    true, because ending a cycle deliberately is a legitimate act and the only
    honest alternative to letting someone quietly churn.

    Module level rather than a method so `derived_state` can call it; the
    service passes its own configured windows, everyone else gets the settings.
    """
    settings = get_settings()
    grace_hours = settings.direction_grace_hours if grace_hours is None else grace_hours
    cycle_days = settings.cycle_days if cycle_days is None else cycle_days

    roadmap = state.get("roadmap")
    if not roadmap or not roadmap.get("createdAt"):
        return None
    started = datetime.fromisoformat(str(roadmap["createdAt"]))
    if started.tzinfo is None:
        started = started.replace(tzinfo=UTC)
    now = datetime.now(UTC)
    grace_until = started + timedelta(hours=grace_hours)
    ends_at = started + timedelta(days=cycle_days)
    elapsed = (now - started).days
    # Finishing the roadmap ends the cycle just as surely as the calendar does —
    # earlier, if the creator was quick — so both open the review.
    finished = roadmap_complete(roadmap)
    return {
        "startedAt": started.isoformat(),
        "endsAt": ends_at.isoformat(),
        "graceUntil": grace_until.isoformat(),
        "inGrace": now < grace_until,
        # A finished roadmap reopens the direction: the commitment was to the
        # work, and the work is done.
        "directionSettled": now >= grace_until and now < ends_at and not finished,
        "complete": now >= ends_at,
        "roadmapComplete": finished,
        "needsReview": finished or now >= ends_at,
        "dayOfCycle": max(1, min(cycle_days, elapsed + 1)),
        "daysRemaining": max(0, (ends_at - now).days),
        "cycleDays": cycle_days,
        "cycleNumber": len(state.get("pastCycles", [])) + 1,
        "canStartNew": True,
    }


def _archive_cycle(state: dict[str, Any], roadmap: dict[str, Any], status: dict[str, Any] | None) -> dict[str, Any]:
    """A finished cycle, summarised from what actually happened in it."""
    started = str(roadmap.get("createdAt", ""))
    published = sum(
        1
        for event in state.get("events", [])
        if event.get("type") == EventType.PROJECT_PUBLISHED and event.get("at", "") >= started
    )
    weeks_done = sum(1 for week in roadmap.get("weeks", []) if week_is_complete(week))
    profile = state.get("profile") or {}
    return {
        "id": roadmap.get("id"),
        "title": roadmap.get("title"),
        "niche": profile.get("niche", ""),
        "platform": profile.get("platform", ""),
        "goal": profile.get("goal", ""),
        "startedAt": started,
        "endedAt": datetime.now(UTC).isoformat(),
        "weeksCompleted": weeks_done,
        "published": published,
        # Three distinct endings, and they are not interchangeable. Finishing
        # the roadmap early used to be filed as "ended early" — the same label
        # as walking away — because the only thing checked was the calendar.
        "outcome": _cycle_outcome(roadmap, status),
    }


def _cycle_outcome(roadmap: dict[str, Any], status: dict[str, Any] | None) -> str:
    if roadmap_complete(roadmap):
        return "completed"
    if (status or {}).get("complete"):
        return "time ran out"
    return "ended early"


def _build_roadmap(draft) -> Roadmap:
    """Turn a validated AI draft into a stored roadmap.

    The application owns ids, ordering, status and unlock state — the model only
    supplies content — so this is the single place those are assigned.
    """
    now = datetime.now(UTC)
    return Roadmap.model_validate(
        {
            "id": new_id("roadmap"),
            "title": draft.title,
            "summary": draft.summary,
            "createdAt": now,
            "weeks": [
                {
                    "id": new_id("week"),
                    "week": week.week,
                    "title": week.title,
                    "outcome": week.outcome,
                    "unlocked": week_index == 0,
                    "tasks": [
                        {
                            **task.model_dump(),
                            "id": new_id("roadmap_task"),
                            "order": task_index + 1,
                            "status": (
                                RoadmapTaskStatus.AVAILABLE
                                if week_index == 0 and task_index == 0
                                else RoadmapTaskStatus.LOCKED
                            ),
                            "completedAt": None,
                        }
                        for task_index, task in enumerate(week.tasks)
                    ],
                }
                for week_index, week in enumerate(draft.weeks)
            ],
        }
    )


class CreatorService:
    def __init__(self, store: JsonStore, ai: AIProvider, grace_hours: int = 48, cycle_days: int = 28):
        # Recovery copy keyed by plan id. The plan id is deterministic for a
        # given situation, so merely looking at Recovery Mode twice costs one
        # model call rather than one per glance.
        self._recovery_copy_cache: dict[str, dict[str, Any]] = {}
        self.grace_hours = grace_hours
        self.cycle_days = cycle_days
        self.store = store
        self.ai = ai

    async def save_profile(self, profile: Profile):
        ensure_safe_user_text(
            profile.niche,
            profile.level,
            profile.platform,
            profile.goal,
            profile.time,
            profile.confidence,
            *profile.days,
        )
        validation = await self.ai.validate_goal(profile)
        if not validation.valid:
            suggestion = (
                f" Try: {validation.normalizedGoal}" if validation.normalizedGoal else ""
            )
            raise ValueError(validation.reason + suggestion)
        draft = await self.ai.generate_roadmap(profile)
        roadmap = _build_roadmap(draft)

        def mutation(state):
            # mode="json" turns createdAt/completedAt into ISO strings, matching
            # how every other record in the store is persisted.
            state.update(
                {"profile": profile.model_dump(), "roadmap": roadmap.model_dump(mode="json")}
            )
            first_run = not any(
                event.get("type") == EventType.PROFILE_COMPLETED
                for event in state.get("events", [])
            )
            if first_run:
                record_event(state, EventType.PROFILE_COMPLETED, label="Creator profile completed")
            # Setting up the profile is itself the first roadmap action for
            # roadmaps that open with a `profile` step.
            complete_product_events(state, "profile")
            return {**derived_state(state), "roadmap": state["roadmap"]}

        result = await self.store.update(mutation)
        return {
            "profile": profile,
            "roadmap": Roadmap.model_validate(result["roadmap"]),
            "rewards": result["rewards"],
        }

    async def update_roadmap_task(self, task_id: str, completed: bool) -> Roadmap:
        def mutation(state):
            roadmap = state.get("roadmap")
            if not roadmap:
                raise LookupError("Roadmap not found")
            flat = [
                (week_index, task_index, task)
                for week_index, week in enumerate(roadmap["weeks"])
                for task_index, task in enumerate(week["tasks"])
            ]
            position = next((item for item in flat if item[2]["id"] == task_id), None)
            if not position:
                raise LookupError("Roadmap task not found")
            week_index, task_index, task = position
            week = roadmap["weeks"][week_index]
            # A `product_event` milestone used to refuse the checkbox outright,
            # on the reasoning that the app verifies these for itself. That was
            # only half true: it verifies work done *in the app*. Someone who
            # published straight to YouTube had done the thing and could not say
            # so, which stranded the roadmap — the milestone never completed,
            # the week never unlocked, and the cycle could never reach its
            # review. Trusting the tick costs a self-reported milestone; not
            # trusting it costs the creator their whole four weeks.
            self_reported = task.get("completionMode") == "product_event"
            was_complete = week_is_complete(week)
            if completed:
                if task["status"] != RoadmapTaskStatus.AVAILABLE:
                    raise ValueError("Complete the previous action first")
                task["status"] = RoadmapTaskStatus.COMPLETED
                task["completedAt"] = datetime.now(UTC).isoformat()
                # Kept so the record says how the app came to believe this, not
                # to treat the creator's word as a lesser kind of done.
                task["completedVia"] = "self" if self_reported else "manual"
            else:
                if task["status"] != RoadmapTaskStatus.COMPLETED:
                    raise ValueError("Only completed actions can be reopened")
                task["status"] = RoadmapTaskStatus.AVAILABLE
                task["completedAt"] = None
                task["completedVia"] = None
            apply_unlock_rules(roadmap)
            record_event(
                state,
                EventType.ROADMAP_TASK_COMPLETED if completed else EventType.ROADMAP_TASK_REOPENED,
                taskId=task_id,
                label=task["title"],
                selfReported=self_reported,
            )
            if completed and not was_complete and week_is_complete(week):
                record_event(
                    state,
                    EventType.ROADMAP_WEEK_COMPLETED,
                    weekId=week["id"],
                    week=week["week"],
                    label=f"Finished week {week['week']}",
                )
            return {"roadmap": Roadmap.model_validate(roadmap), **derived_state(state)}

        return await self.store.update(mutation)

    async def schedule_roadmap_task(self, task_id: str, scheduled_for: date | None, scheduled_time: str | None):
        """Put a roadmap milestone on a day so it shows up on the calendar.

        The roadmap still owns *what to do next and why*; this only records
        *when* the creator intends to do it, which is what lets one calendar
        show milestones and production blocks side by side without either
        becoming a copy of the other.
        """

        def mutation(state):
            roadmap = state.get("roadmap")
            if not roadmap:
                raise LookupError("Roadmap not found")
            task = next(
                (
                    item
                    for week in roadmap["weeks"]
                    for item in week["tasks"]
                    if item["id"] == task_id
                ),
                None,
            )
            if not task:
                raise LookupError("Roadmap task not found")
            if task["status"] == RoadmapTaskStatus.LOCKED:
                raise ValueError("Finish the earlier actions before scheduling this one.")
            task["scheduledFor"] = scheduled_for.isoformat() if scheduled_for else None
            task["scheduledTime"] = scheduled_time
            return {"roadmap": Roadmap.model_validate(roadmap), **derived_state(state)}

        return await self.store.update(mutation)

    def cycle_status(self, state: dict[str, Any]) -> dict[str, Any] | None:
        """This service's view of the cycle, using its configured windows."""
        return cycle_status(state, self.grace_hours, self.cycle_days)

    def review(self, state: dict[str, Any]) -> dict[str, Any] | None:
        """The closing summary, or None while the cycle is still running."""
        return cycle_review(state, self.cycle_status(state))

    async def start_new_cycle(
        self,
        profile: Profile | None = None,
        goal: str | None = None,
        days: list[str] | None = None,
    ):
        """Close the current four weeks and open a fresh set.

        This is both the end-of-cycle path and the escape hatch from a settled
        direction — the same act either way, so it is one mechanism rather than
        two. Nothing is deleted: the finished cycle is archived, and coins,
        streak, badges, published work and the Vault are untouched.

        `goal` and `days` let the cycle review recalibrate in the same action.
        Doing it here rather than as a separate profile save matters: saving
        through PUT would build a roadmap that this method immediately throws
        away, and the roadmap call is the slowest and most expensive in the app.
        """
        state = await self.store.read()
        current = profile or (Profile.model_validate(state["profile"]) if state.get("profile") else None)
        if not current:
            raise LookupError("No profile to build a cycle from")

        recalibrated = goal is not None or days is not None
        if recalibrated:
            current = current.model_copy(update={
                key: value for key, value in (("goal", goal), ("days", days)) if value is not None
            })
            ensure_safe_user_text(current.goal, *current.days)
            # The next month's goal is held to exactly the same standard as the
            # first one. An end-of-cycle target is not a lesser promise.
            validation = await self.ai.validate_goal(current)
            if not validation.valid:
                suggestion = f" Try: {validation.normalizedGoal}" if validation.normalizedGoal else ""
                raise ValueError(validation.reason + suggestion)

        draft = await self.ai.generate_roadmap(current)
        roadmap = _build_roadmap(draft)

        def mutation(inner):
            previous = inner.get("roadmap")
            status = self.cycle_status(inner)
            if previous:
                inner.setdefault("pastCycles", []).append(_archive_cycle(inner, previous, status))
            inner["roadmap"] = roadmap.model_dump(mode="json")
            if recalibrated:
                inner["profile"] = current.model_dump()
            record_event(
                inner,
                EventType.CYCLE_STARTED,
                cycle=len(inner.get("pastCycles", [])) + 1,
                niche=current.niche,
                platform=current.platform,
                label=f"Started a new four-week cycle: {current.niche}",
            )
            return {
                "roadmap": inner["roadmap"],
                "pastCycles": inner["pastCycles"],
                "profile": inner.get("profile"),
                **derived_state(inner),
            }

        result = await self.store.update(mutation)
        return {**result, "roadmap": Roadmap.model_validate(result["roadmap"])}

    async def rebuild_roadmap(self, profile: Profile | None = None):
        """Generate a fresh roadmap for the current direction.

        Used when the creator changes what they create about, or which platform
        they publish on — after either, the existing roadmap describes work that
        no longer matches them.

        Nothing else is touched. Coins, streak, badges, published projects and
        the whole Vault survive, and the event log keeps the record of every
        milestone already completed, so a rebuild loses history in the roadmap
        object only, never in the account.
        """
        state = await self.store.read()
        current = profile or (Profile.model_validate(state["profile"]) if state.get("profile") else None)
        if not current:
            raise LookupError("No profile to rebuild a roadmap from")
        status = self.cycle_status(state)
        if status and status["directionSettled"]:
            raise DirectionSettledError(status["endsAt"])

        draft = await self.ai.generate_roadmap(current)
        roadmap = _build_roadmap(draft)

        def mutation(inner):
            inner["roadmap"] = roadmap.model_dump(mode="json")
            record_event(
                inner,
                EventType.ROADMAP_REBUILT,
                niche=current.niche,
                platform=current.platform,
                label="Rebuilt the roadmap for a new direction",
            )
            return {"roadmap": inner["roadmap"], **derived_state(inner)}

        result = await self.store.update(mutation)
        return {**result, "roadmap": Roadmap.model_validate(result["roadmap"])}

    async def update_profile(self, profile: Profile):
        """Change the creator's setup without regenerating their roadmap.

        Onboarding has always told the creator "you can adjust all of this
        later". There was no way to. Deliberately does *not* rebuild the
        roadmap: progress already made must survive a change of working days.
        """
        ensure_safe_user_text(
            profile.niche, profile.level, profile.platform, profile.goal,
            profile.time, profile.confidence, *profile.days,
        )

        def mutation(state):
            state["profile"] = profile.model_dump()
            return {"profile": state["profile"], **derived_state(state)}

        return await self.store.update(mutation)

    async def save_idea(
        self, text: str, media_data: str | None, source: str = "creator"
    ) -> IdeaRecord:
        ensure_safe_user_text(text)
        media = parse_data_url(media_data) if media_data else None
        analysis = await self.ai.analyze_idea(text, media)
        idea = IdeaRecord(
            id=new_id("idea"),
            createdAt=datetime.now(UTC).isoformat(),
            text=text,
            image=media_data if media and media["mime_type"].startswith("image/") else None,
            source=source,
            analysis=analysis,
        )
        def mutation(state):
            state["ideas"].insert(0, idea.model_dump())
            record_event(
                state,
                EventType.IDEA_SAVED,
                ideaId=idea.id,
                label=f"Saved idea: {analysis.title}",
            )
            completed = complete_product_events(state, "vault")
            return {
                **derived_state(state),
                "roadmap": state.get("roadmap"),
                "roadmapTaskCompleted": completed,
            }

        result = await self.store.update(mutation)
        return {"record": idea, **result}

    @staticmethod
    def _idea_context(state: dict[str, Any]) -> tuple[list[IdeaRecord], list[IdeaRecord]]:
        ideas = [IdeaRecord.model_validate(item) for item in state["ideas"]]
        return (
            [idea for idea in ideas if idea.status == "active"],
            [idea for idea in ideas if idea.status == "covered"],
        )

    async def generate_directions(
        self, idea: IdeaRecord, signal: PulseSignal | None = None
    ):
        state = await self.store.read()
        active, covered = self._idea_context(state)
        return await self.ai.generate_content(
            ContentContext(
                profile=Profile.model_validate(state["profile"]) if state["profile"] else None,
                activeIdeas=active,
                coveredIdeas=covered,
                idea=idea,
                signal=signal,
            )
        )

    async def create_plan(self, direction: Direction, source_idea_id: str | None = None):
        state = await self.store.read()
        generated = await self.ai.generate_plan(
            PlanContext(
                profile=Profile.model_validate(state["profile"]) if state["profile"] else None,
                direction=direction,
            )
        )
        # The model chose what the blocks are; the app decides when they land,
        # honouring the days the creator said they are actually free.
        tasks = schedule_generated_tasks(
            profile=state["profile"],
            tasks=[
                {**task.model_dump(mode="json"), "id": new_id("task"), "done": False, "originalMinutes": None, "completedAt": None}
                for task in generated.tasks
            ],
            today=date.today(),
        )
        dated = [task["scheduledDate"] for task in tasks if task["scheduledDate"]]
        project = {
            **generated.model_dump(),
            "id": new_id("project"),
            "direction": direction.model_dump(),
            # The Vault idea this grew out of. Recorded now, while the answer is
            # known for certain, rather than reconstructed later from a title.
            "sourceIdeaId": source_idea_id,
            "createdAt": datetime.now(UTC).isoformat(),
            "status": "active",
            "publishTarget": max(dated) if dated else None,
            "tasks": tasks,
        }
        def save(state):
            active = [item for item in state["projects"] if item.get("status", "active") == "active"]
            if len(active) >= 3:
                raise ValueError("You can have up to three active projects. Pause or archive one first.")
            state["projects"].insert(0, project)
            if not state.get("focusProjectId"):
                state["focusProjectId"] = project["id"]
            record_event(
                state,
                EventType.PLAN_CREATED,
                projectId=project["id"],
                label=f"Started project: {project['title']}",
            )
            completed = complete_product_events(state, "ideation")
            return {
                "record": project,
                **derived_state(state),
                "roadmap": state.get("roadmap"),
                "roadmapTaskCompleted": completed,
                "focusProjectId": state["focusProjectId"],
            }

        return await self.store.update(save)

    async def platform_pulse(self):
        state = await self.store.read()
        active, covered = self._idea_context(state)
        return await self.ai.platform_pulse(
            CreatorContext(
                profile=Profile.model_validate(state["profile"]) if state["profile"] else None,
                activeIdeas=active,
                coveredIdeas=covered,
            )
        )

    async def save_opportunity(self, signal: PulseSignal) -> IdeaRecord:
        note = (
            f"Platform opportunity: {signal.title}\n"
            f"Why it fits: {signal.why}\n"
            f"Suggested angle: {signal.recommendation}"
        )
        idea = IdeaRecord(
            id=new_id("idea"),
            createdAt=datetime.now(UTC).isoformat(),
            text=note,
            source="platform_pulse",
            analysis=IdeaAnalysis(
                title=signal.title,
                summary=signal.recommendation,
                type="Platform opportunity",
                themes=[signal.type, "Platform Pulse"],
                possibleAngles=[signal.recommendation],
            ),
        )
        def mutation(state):
            # The client used to track which signals it had saved in a local Set,
            # so navigating away and back let the same opportunity be saved twice.
            # Dedupe where the records actually live.
            existing = next(
                (
                    item
                    for item in state["ideas"]
                    if item.get("source") == "platform_pulse"
                    and item.get("analysis", {}).get("title") == signal.title
                ),
                None,
            )
            if existing:
                return {
                    "record": IdeaRecord.model_validate(existing),
                    **derived_state(state),
                    "roadmap": state.get("roadmap"),
                    "roadmapTaskCompleted": [],
                    "duplicate": True,
                }
            state["ideas"].insert(0, idea.model_dump())
            record_event(
                state,
                EventType.IDEA_SAVED,
                ideaId=idea.id,
                label=f"Saved opportunity: {signal.title}",
            )
            completed = complete_product_events(state, "vault")
            return {
                "record": idea,
                **derived_state(state),
                "roadmap": state.get("roadmap"),
                "roadmapTaskCompleted": completed,
                "duplicate": False,
            }

        return await self.store.update(mutation)

    async def update_idea(self, idea_id: str, status: str):
        if status not in {"active", "covered", "archived"}:
            raise ValueError("Invalid idea status")
        def mutation(state):
            idea = next((item for item in state["ideas"] if item["id"] == idea_id), None)
            if not idea:
                raise LookupError("Idea not found")
            idea["status"] = status
            state["actions"].append(
                {"type": f"idea_{status}", "ideaId": idea_id, "at": datetime.now(UTC).isoformat()}
            )
            return IdeaRecord.model_validate(idea)
        return await self.store.update(mutation)

    async def update_task(self, project_id: str, task_id: str, payload):
        def mutation(state):
            project = next((item for item in state["projects"] if item["id"] == project_id), None)
            if not project:
                raise LookupError("Project not found")
            task = next((item for item in project["tasks"] if item["id"] == task_id), None)
            if not task:
                raise LookupError("Task not found")
            completed_roadmap: list[str] = []
            if payload.done is not None and task.get("done", False) != payload.done:
                task["done"] = payload.done
                task["completedAt"] = datetime.now(UTC).isoformat() if payload.done else None
                record_event(
                    state,
                    EventType.TASK_COMPLETED if payload.done else EventType.TASK_REOPENED,
                    projectId=project_id,
                    taskId=task_id,
                    label=task["title"],
                )
                if payload.done:
                    # A production block maps onto the roadmap action it embodies,
                    # so finishing real work advances the plan the creator was given.
                    completed_roadmap = complete_product_events(
                        state, ROADMAP_ACTION_BY_TASK_TYPE.get(str(task.get("type", "")).lower(), "create")
                    )
            fields_set = payload.model_fields_set
            rescheduled = False
            if "scheduledDate" in fields_set:
                task["scheduledDate"] = payload.scheduledDate.isoformat() if payload.scheduledDate else None
                rescheduled = True
            if "scheduledTime" in fields_set:
                task["scheduledTime"] = payload.scheduledTime.strftime("%H:%M") if payload.scheduledTime else None
                rescheduled = True
            if "minutes" in fields_set and payload.minutes is not None:
                # Remember the original size so "keep current scope" can restore it
                # after the creator has taken a lighter path once.
                task.setdefault("originalMinutes", task.get("minutes"))
                task["minutes"] = payload.minutes
                rescheduled = True
            if rescheduled:
                record_event(
                    state,
                    EventType.TASK_RESCHEDULED,
                    projectId=project_id,
                    taskId=task_id,
                    scheduledDate=task.get("scheduledDate"),
                    scheduledTime=task.get("scheduledTime"),
                    minutes=task.get("minutes"),
                )
            return {
                "project": project,
                **derived_state(state),
                "roadmap": state.get("roadmap"),
                "roadmapTaskCompleted": completed_roadmap,
            }

        return await self.store.update(mutation)

    async def update_project(self, project_id: str, status: str | None, focused: bool | None, publish_target: date | None = None, update_publish_target: bool = False):
        def mutation(state):
            project = next((item for item in state["projects"] if item["id"] == project_id), None)
            if not project:
                raise LookupError("Project not found")
            if status:
                if status not in {"active", "paused", "archived"}:
                    raise ValueError("Invalid project status")
                project["status"] = status
                if status != "active" and state.get("focusProjectId") == project_id:
                    replacement = next(
                        (item for item in state["projects"] if item["id"] != project_id and item.get("status", "active") == "active"),
                        None,
                    )
                    state["focusProjectId"] = replacement["id"] if replacement else None
            if focused:
                if project.get("status", "active") != "active":
                    project["status"] = "active"
                state["focusProjectId"] = project_id
            if update_publish_target:
                project["publishTarget"] = publish_target.isoformat() if publish_target else None
            return {"project": project, "focusProjectId": state.get("focusProjectId")}

        return await self.store.update(mutation)

    async def reschedule_options(self, project_id: str, task_id: str):
        """Suggested slots and size choices for one block.

        Everything here is computed, so the drawer opens instantly instead of
        waiting on a model call — and the "planner check" sentence it shows is a
        fact about the schedule rather than a plausible-sounding guess.
        """
        state = await self.store.read()
        project = _find_project(state, project_id)
        task = next((item for item in project["tasks"] if item["id"] == task_id), None)
        if not task:
            raise LookupError("Task not found")
        today = date.today()
        return {
            "task": task,
            "projectTitle": project.get("title", ""),
            "publishTarget": project.get("publishTarget"),
            "sizes": size_options(int(task.get("minutes") or 30)),
            "slots": suggest_slots(
                profile=state.get("profile"),
                projects=state["projects"],
                project=project,
                task=task,
                from_date=today,
            ),
        }

    async def recovery_status(self):
        """What slipped, and a lighter way back in.

        Returns ``plan: null`` when nothing was missed rather than an error, so
        the UI can offer a gentle "nothing to recover" state and still let the
        creator ask for a lighter week.
        """
        state = await self.store.read()
        today = date.today()
        missed = missed_blocks(state["projects"], today)
        plan = build_recovery_plan(profile=state.get("profile"), projects=state["projects"], today=today)
        copy = await self._recovery_copy(state, plan)
        return {
            "missed": missed,
            "plan": {**plan, **copy} if plan else None,
            "streak": state["rewards"].get("streak", 0),
            "alreadyAccepted": bool(plan) and _plan_already_accepted(state, plan["id"]),
        }

    async def _recovery_copy(self, state: dict[str, Any], plan: dict[str, Any] | None) -> dict[str, Any]:
        """Encouraging wording for the comeback, written by the model.

        The model gets no say over dates, minutes or task ids — it receives a
        plan that is already decided and returns two strings. If it fails we ship
        a template and label the source, because silently substituting mock
        content is exactly what docs/AI_SECURITY.md forbids.
        """
        if not plan:
            return {}
        cached = self._recovery_copy_cache.get(plan["id"])
        if cached:
            return cached
        fallback = {
            "headline": f"Pick it back up on {plan['dayLabel']}",
            "rationale": (
                f"Keep the core idea, trim the scope, and finish in about "
                f"{plan['totalMinutes']} minutes on {plan['dayLabel']}."
            ),
            "copySource": "template",
        }
        try:
            copy = await self.ai.recovery_copy(
                RecoveryCopyContext(
                    profile=Profile.model_validate(state["profile"]) if state.get("profile") else None,
                    dayLabel=plan["dayLabel"],
                    totalMinutes=plan["totalMinutes"],
                    blockTitles=[block["title"] for block in plan["blocks"]],
                )
            )
            written = {"headline": copy.headline, "rationale": copy.rationale, "copySource": "ai"}
            self._recovery_copy_cache[plan["id"]] = written
            return written
        except Exception:  # noqa: BLE001 — degraded copy must never block recovery
            # Not cached: a transient provider failure should not condemn this
            # plan to template wording for the rest of the session.
            logger.warning("recovery copy unavailable, using template", exc_info=True)
            return fallback

    async def accept_recovery(self, plan_id: str):
        """Apply the lighter plan, award it once, and protect the rhythm."""

        def mutation(state):
            today = date.today()
            # Recomputed server-side: the client may not invent task ids, dates
            # or durations, however convenient that would be.
            plan = build_recovery_plan(profile=state.get("profile"), projects=state["projects"], today=today)
            if not plan:
                raise LookupError("There is nothing to recover right now.")
            if plan["id"] != plan_id:
                raise ValueError("Your plan changed. Reopen Recovery Mode to see the current one.")
            if _plan_already_accepted(state, plan["id"]):
                raise AlreadyAcceptedError("You have already taken this lighter plan.")

            for block in plan["blocks"]:
                project = _find_project(state, block["projectId"])
                task = next((item for item in project["tasks"] if item["id"] == block["taskId"]), None)
                if not task:
                    continue
                task.setdefault("originalMinutes", task.get("minutes"))
                task["minutes"] = block["minutes"]
                task["scheduledDate"] = block["scheduledDate"]
                task["scheduledTime"] = block["scheduledTime"]

            # The missed days are forgiven, so the streak spans the gap instead
            # of resetting. "Consistency is the ability to recover."
            excused = set(state["rewards"].get("excusedDays", [])) | set(plan["excusedDays"])
            state["rewards"]["excusedDays"] = sorted(excused)

            streak_before = state["rewards"].get("streak", 0)
            record_event(
                state,
                EventType.RECOVERY_ACCEPTED,
                planId=plan["id"],
                blocks=len(plan["blocks"]),
                label="Took a lighter comeback plan",
            )
            state["rewards"]["streak"] = max(streak_before, state["rewards"].get("streak", 0))
            return {
                "plan": plan,
                "projects": state["projects"],
                **derived_state(state),
                "roadmap": state.get("roadmap"),
            }

        return await self.store.update(mutation)

    async def save_draft(self, project_id: str, text: str):
        """Persist the working draft so leaving the Planner does not lose it."""
        ensure_safe_user_text(text)

        def mutation(state):
            project = _find_project(state, project_id)
            project["draft"] = text
            project["draftUpdatedAt"] = datetime.now(UTC).isoformat()
            return {"project": project}

        return await self.store.update(mutation)

    async def check_draft(self, project_id: str | None, text: str, direction: Direction | None):
        """Run the pre-publish check and keep the result on the project.

        Persisting it is what lets the creator navigate away, come back, and still
        see which of the four checks needs work — and it is what `publish` reads
        to decide whether it needs an explicit override.
        """
        ensure_safe_user_text(text)
        state = await self.store.read()
        stored = next((item for item in state["projects"] if item["id"] == project_id), None)
        result = await self.ai.check_content(
            PrePublishContext(
                profile=Profile.model_validate(state["profile"]) if state["profile"] else None,
                direction=direction or (Direction.model_validate(stored["direction"]) if stored else None),
                draft=text,
            )
        )
        if not project_id:
            return {"check": result}

        def mutation(inner):
            project = _find_project(inner, project_id)
            project["lastCheck"] = result.model_dump(mode="json")
            project["lastCheckAt"] = datetime.now(UTC).isoformat()
            project["draft"] = text
            project["draftUpdatedAt"] = datetime.now(UTC).isoformat()
            record_event(
                inner,
                EventType.DRAFT_CHECKED,
                projectId=project_id,
                score=result.score,
                ready=result.ready,
            )
            completed = complete_product_events(inner, "review")
            return {
                "check": result,
                "project": project,
                **derived_state(inner),
                "roadmap": inner.get("roadmap"),
                "roadmapTaskCompleted": completed,
            }

        return await self.store.update(mutation)

    async def publish_project(self, project_id: str, override: bool = False):
        """Mark a project published, exactly once.

        The old implementation appended an action and awarded +40 coins and +1
        streak every time it was called, without ever changing the project — so
        five clicks were worth five publishes. Publishing is now a state
        transition, and the reward follows the transition rather than the click.
        """

        def mutation(state):
            project = _find_project(state, project_id)
            if project.get("status") == "published":
                raise AlreadyPublishedError("This project is already published.")
            check = project.get("lastCheck")
            if not check and not override:
                raise NeedsCheckError("Run the pre-publish check before publishing.")
            if check and not check.get("ready") and not override:
                # Not a dead end: the caller can retry with override=true, which
                # is what the UI's "Publish anyway" button does.
                raise NotReadyError("The pre-publish check found things to fix.")

            project["status"] = "published"
            project["publishedAt"] = datetime.now(UTC).isoformat()
            if state.get("focusProjectId") == project_id:
                replacement = next(
                    (
                        item
                        for item in state["projects"]
                        if item["id"] != project_id and item.get("status") == "active"
                    ),
                    None,
                )
                state["focusProjectId"] = replacement["id"] if replacement else None

            # Close the loop back to the Vault: the idea behind this project has
            # now been covered, so it stops being suggested as fresh material.
            _mark_source_idea_covered(state, project)

            record_event(
                state,
                EventType.PROJECT_PUBLISHED,
                projectId=project_id,
                override=bool(override),
                label=f"Published: {project.get('title', 'a project')}",
            )
            completed = complete_product_events(state, "publish")
            return {
                "project": project,
                **derived_state(state),
                "roadmap": state.get("roadmap"),
                "roadmapTaskCompleted": completed,
                "focusProjectId": state.get("focusProjectId"),
            }

        return await self.store.update(mutation)

    async def analyze_practice(self, media_data: str, project_id: str | None = None):
        feedback = await self.ai.analyze_practice(parse_data_url(media_data))
        practice = {
            "id": new_id("practice"),
            "createdAt": datetime.now(UTC).isoformat(),
            "projectId": project_id,
            "feedback": feedback.model_dump(),
        }

        def mutation(state):
            state["practices"].insert(0, practice)
            # The Progress screen has always advertised "+15 for finishing a
            # private practice". Until now nothing granted it.
            record_event(
                state,
                EventType.PRACTICE_COMPLETED,
                practiceId=practice["id"],
                projectId=project_id,
                label="Finished a practice take",
            )
            completed = complete_product_events(state, "practice")
            return {
                "record": practice,
                **derived_state(state),
                "roadmap": state.get("roadmap"),
                "roadmapTaskCompleted": completed,
            }

        return await self.store.update(mutation)
