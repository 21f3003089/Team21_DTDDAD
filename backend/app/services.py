from datetime import UTC, datetime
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
    RoadmapTask,
    RoadmapTaskStatus,
    TaskChatContext,
    TaskChatInput,
)
from .store import SqliteStore


def new_id(prefix: str) -> str:
    return f"{prefix}_{uuid4().hex[:12]}"


class CreatorService:
    def __init__(self, store: SqliteStore, ai: AIProvider):
        self.store = store
        self.ai = ai

    async def save_profile(self, username: str, profile: Profile):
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
            username,
            lambda state: state.update(
                # mode="json" turns createdAt/completedAt into ISO strings, matching
                # how every other record in the store is persisted.
                {"profile": profile.model_dump(), "roadmap": roadmap.model_dump(mode="json")}
            )
        )
        return {"profile": profile, "roadmap": roadmap}

    async def update_roadmap_task(self, username: str, task_id: str, completed: bool) -> Roadmap:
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

        return await self.store.update(username, mutation)

    async def edit_roadmap_task(self, username: str, task_id: str, title: str, description: str, estimated_minutes: int) -> Roadmap:
        def mutation(state):
            roadmap = state.get("roadmap")
            if not roadmap:
                raise LookupError("Roadmap not found")
            task = next(
                (
                    task
                    for week in roadmap["weeks"]
                    for task in week["tasks"]
                    if task["id"] == task_id
                ),
                None,
            )
            if not task:
                raise LookupError("Roadmap task not found")
            task.update(
                {
                    "title": title,
                    "description": description,
                    "estimatedMinutes": estimated_minutes,
                }
            )
            state["actions"].append(
                {"type": "roadmap_task_edited", "taskId": task_id, "at": datetime.now(UTC).isoformat()}
            )
            return Roadmap.model_validate(roadmap)

        return await self.store.update(username, mutation)

    async def task_chat_history(self, username: str, task_id: str):
        await self._task_for_user(username, task_id)
        return await self.store.list_task_chat(username, task_id)

    async def send_task_chat(self, username: str, task_id: str, payload: TaskChatInput):
        task, profile = await self._task_for_user(username, task_id)
        if not payload.text.strip() and not payload.attachment:
            raise ValueError("Write a message or attach a file first")
        ensure_safe_user_text(payload.text)
        media = parse_data_url(payload.attachment.data) if payload.attachment else None
        attachment_name = payload.attachmentName if media else None
        attachment_mime = media["mime_type"] if media else None
        await self.store.add_task_chat_message(
            username,
            task_id,
            "user",
            payload.text.strip(),
            payload.attachment.data if payload.attachment else None,
            attachment_name,
            attachment_mime,
        )
        history = await self.store.list_task_chat(username, task_id)
        reply = await self.ai.task_chat(
            TaskChatContext(
                profile=profile,
                task=task,
                messages=history[-12:],
            ),
            media,
        )
        return await self.store.add_task_chat_message(
            username, task_id, "assistant", reply.reply
        )

    async def _task_for_user(self, username: str, task_id: str) -> tuple[RoadmapTask, Profile | None]:
        state = await self.store.read(username)
        roadmap = state.get("roadmap")
        if not roadmap:
            raise LookupError("Roadmap not found")
        task = next(
            (
                task
                for week in roadmap["weeks"]
                for task in week["tasks"]
                if task["id"] == task_id
            ),
            None,
        )
        if not task:
            raise LookupError("Roadmap task not found")
        return (
            RoadmapTask.model_validate(task),
            Profile.model_validate(state["profile"]) if state["profile"] else None,
        )

    async def save_idea(
        self, username: str, text: str, media_data: str | None, source: str = "creator"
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
        await self.store.update(username, mutation)
        return idea

    @staticmethod
    def _idea_context(state: dict[str, Any]) -> tuple[list[IdeaRecord], list[IdeaRecord]]:
        ideas = [IdeaRecord.model_validate(item) for item in state["ideas"]]
        return (
            [idea for idea in ideas if idea.status == "active"],
            [idea for idea in ideas if idea.status == "covered"],
        )

    async def generate_directions(
        self, username: str, idea: IdeaRecord, signal: PulseSignal | None = None
    ):
        state = await self.store.read(username)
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

    async def create_plan(self, username: str, direction: Direction):
        state = await self.store.read(username)
        generated = await self.ai.generate_plan(
            PlanContext(
                profile=Profile.model_validate(state["profile"]) if state["profile"] else None,
                direction=direction,
            )
        )
        project = {
            **generated.model_dump(),
            "id": new_id("project"),
            "direction": direction.model_dump(),
            "createdAt": datetime.now(UTC).isoformat(),
            "status": "active",
            "tasks": [
                {**task.model_dump(), "id": new_id("task"), "done": False}
                for task in generated.tasks
            ],
        }
        def save(current):
            active = [item for item in current["projects"] if item.get("status", "active") == "active"]
            if len(active) >= 3:
                raise ValueError("You can have up to three active projects. Pause or archive one first.")
            current["projects"].insert(0, project)
            if not current.get("focusProjectId"):
                current["focusProjectId"] = project["id"]

        await self.store.update(username, save)
        return project

    async def platform_pulse(self, username: str):
        state = await self.store.read(username)
        active, covered = self._idea_context(state)
        return await self.ai.platform_pulse(
            CreatorContext(
                profile=Profile.model_validate(state["profile"]) if state["profile"] else None,
                activeIdeas=active,
                coveredIdeas=covered,
            )
        )

    async def save_opportunity(self, username: str, signal: PulseSignal) -> IdeaRecord:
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
        await self.store.update(username, mutation)
        return idea

    async def update_idea(self, username: str, idea_id: str, status: str):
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
        return await self.store.update(username, mutation)

    async def update_task(self, username: str, project_id: str, task_id: str, done: bool):
        def mutation(state):
            project = next((item for item in state["projects"] if item["id"] == project_id), None)
            if not project:
                raise LookupError("Project not found")
            task = next((item for item in project["tasks"] if item["id"] == task_id), None)
            if not task:
                raise LookupError("Task not found")
            if task.get("done", False) == done:
                return {"project": project, "rewards": state["rewards"]}
            task["done"] = done
            amount = 10 if done else -10
            state["rewards"]["coins"] = max(0, state["rewards"]["coins"] + amount)
            state["rewards"].setdefault("coinHistory", []).insert(
                0,
                {
                    "label": task["title"],
                    "amount": amount,
                    "type": "task",
                    "at": datetime.now(UTC).isoformat(),
                },
            )
            state["actions"].append(
                {"type": "task_completed" if done else "task_reopened", "at": datetime.now(UTC).isoformat()}
            )
            return {"project": project, "rewards": state["rewards"]}

        return await self.store.update(username, mutation)

    async def reschedule_task(self, username: str, project_id: str, task_id: str, day: str, minutes: int):
        def mutation(state):
            project = next((item for item in state["projects"] if item["id"] == project_id), None)
            if not project:
                raise LookupError("Project not found")
            task = next((item for item in project["tasks"] if item["id"] == task_id), None)
            if not task:
                raise LookupError("Task not found")
            task["day"] = day
            task["minutes"] = minutes
            project["totalMinutes"] = sum(item["minutes"] for item in project["tasks"])
            state["actions"].append({"type": "task_rescheduled", "taskId": task_id, "at": datetime.now(UTC).isoformat()})
            return {"project": project}
        return await self.store.update(username, mutation)

    async def update_project(self, username: str, project_id: str, status: str | None, focused: bool | None):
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
            return {"project": project, "focusProjectId": state.get("focusProjectId")}

        return await self.store.update(username, mutation)

    async def analyze_practice(self, username: str, media_data: str):
        feedback = await self.ai.analyze_practice(parse_data_url(media_data))
        practice = {
            "id": new_id("practice"),
            "createdAt": datetime.now(UTC).isoformat(),
            "feedback": feedback.model_dump(),
        }
        await self.store.update(username, lambda state: state["practices"].insert(0, practice))
        return practice

    async def publish(self, username: str, payload: dict[str, Any]):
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

        return await self.store.update(username, mutation)
