from datetime import UTC, date, datetime, time, timedelta
from typing import Any
from uuid import uuid4

from .ai.base import AIProvider
from .ai.gemini import parse_data_url
from .ai.security import ensure_safe_user_text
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
    Roadmap,
    RoadmapTaskStatus,
)
from .store import JsonStore


def new_id(prefix: str) -> str:
    return f"{prefix}_{uuid4().hex[:12]}"


class CreatorService:
    def __init__(self, store: JsonStore, ai: AIProvider):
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
        now = datetime.now(UTC)
        roadmap = Roadmap.model_validate(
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
        await self.store.update(
            lambda state: state.update(
                # mode="json" turns createdAt/completedAt into ISO strings, matching
                # how every other record in the store is persisted.
                {"profile": profile.model_dump(), "roadmap": roadmap.model_dump(mode="json")}
            )
        )
        return {"profile": profile, "roadmap": roadmap}

    async def update_roadmap_task(self, task_id: str, completed: bool) -> Roadmap:
        def apply_unlock_rules(roadmap):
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
            if completed:
                if task["status"] != RoadmapTaskStatus.AVAILABLE:
                    raise ValueError("Complete the previous action first")
                task["status"] = RoadmapTaskStatus.COMPLETED
                task["completedAt"] = datetime.now(UTC).isoformat()
            else:
                if task["status"] != RoadmapTaskStatus.COMPLETED:
                    raise ValueError("Only completed actions can be reopened")
                task["status"] = RoadmapTaskStatus.AVAILABLE
                task["completedAt"] = None
            apply_unlock_rules(roadmap)
            state["actions"].append(
                {
                    "type": "roadmap_task_completed" if completed else "roadmap_task_reopened",
                    "taskId": task_id,
                    "at": datetime.now(UTC).isoformat(),
                }
            )
            return Roadmap.model_validate(roadmap)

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
            state["rewards"]["coins"] += 5
            state["rewards"].setdefault("coinHistory", []).insert(
                0, {"label": f"Saved idea: {analysis.title}", "amount": 5, "type": "idea", "at": datetime.now(UTC).isoformat()}
            )
        await self.store.update(mutation)
        return idea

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

    async def create_plan(self, direction: Direction):
        state = await self.store.read()
        generated = await self.ai.generate_plan(
            PlanContext(
                profile=Profile.model_validate(state["profile"]) if state["profile"] else None,
                direction=direction,
            )
        )
        cursor = date.today()
        weekday_lookup = {name.lower(): index for index, name in enumerate(("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"))}
        tasks = []
        for task in generated.tasks:
            task_data = task.model_dump()
            target = weekday_lookup.get(task.day.strip().split(",", 1)[0].lower())
            scheduled_date = None
            if target is not None:
                scheduled_date = cursor + timedelta(days=(target - cursor.weekday()) % 7)
                cursor = scheduled_date
            tasks.append({**task_data, "id": new_id("task"), "done": False, "scheduledDate": scheduled_date, "scheduledTime": None})
        dated = [task["scheduledDate"] for task in tasks if task["scheduledDate"]]
        project = {
            **generated.model_dump(),
            "id": new_id("project"),
            "direction": direction.model_dump(),
            "createdAt": datetime.now(UTC).isoformat(),
            "status": "active",
            "publishTarget": max(dated) if dated else None,
            "tasks": tasks,
        }
        def save(current):
            active = [item for item in current["projects"] if item.get("status", "active") == "active"]
            if len(active) >= 3:
                raise ValueError("You can have up to three active projects. Pause or archive one first.")
            current["projects"].insert(0, project)
            if not current.get("focusProjectId"):
                current["focusProjectId"] = project["id"]

        await self.store.update(save)
        return project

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
            state["ideas"].insert(0, idea.model_dump())
            state["rewards"]["coins"] += 5
            state["rewards"].setdefault("coinHistory", []).insert(
                0, {"label": f"Saved opportunity: {signal.title}", "amount": 5, "type": "idea", "at": datetime.now(UTC).isoformat()}
            )
        await self.store.update(mutation)
        return idea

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
            if payload.done is not None and task.get("done", False) != payload.done:
                task["done"] = payload.done
                amount = 10 if payload.done else -10
                state["rewards"]["coins"] = max(0, state["rewards"]["coins"] + amount)
                state["rewards"].setdefault("coinHistory", []).insert(0, {"label": task["title"], "amount": amount, "type": "task", "at": datetime.now(UTC).isoformat()})
                state["actions"].append({"type": "task_completed" if payload.done else "task_reopened", "at": datetime.now(UTC).isoformat()})
            fields_set = payload.model_fields_set
            if "scheduledDate" in fields_set:
                task["scheduledDate"] = payload.scheduledDate.isoformat() if payload.scheduledDate else None
            if "scheduledTime" in fields_set:
                task["scheduledTime"] = payload.scheduledTime.strftime("%H:%M") if payload.scheduledTime else None
            return {"project": project, "rewards": state["rewards"]}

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

    async def analyze_practice(self, media_data: str):
        feedback = await self.ai.analyze_practice(parse_data_url(media_data))
        practice = {
            "id": new_id("practice"),
            "createdAt": datetime.now(UTC).isoformat(),
            "feedback": feedback.model_dump(),
        }
        await self.store.update(lambda state: state["practices"].insert(0, practice))
        return practice

    async def publish(self, payload: dict[str, Any]):
        def mutation(state):
            state["actions"].append({**payload, "at": datetime.now(UTC).isoformat()})
            if payload["type"] == "published":
                state["rewards"]["coins"] += 40
                state["rewards"]["streak"] += 1
                if "First Publish" not in state["rewards"]["badges"]:
                    state["rewards"]["badges"].append("First Publish")
                state["rewards"].setdefault("coinHistory", []).insert(
                    0, {"label": "Published a project", "amount": 40, "type": "publish", "at": datetime.now(UTC).isoformat()}
                )
            return state["rewards"]

        return await self.store.update(mutation)
