"""An offline provider that returns instant, plausible content.

Why this exists: walking the full journey — onboard, plan, practise, check,
publish, recalibrate — costs seven or eight model calls and well over a minute
of waiting. That makes the flow impossible to review and expensive to test.

Why it is safe: `docs/AI_SECURITY.md` forbids *silently* substituting mock
content, and this does not. It is off unless `AI_DEMO_MODE=true` is set
explicitly, it logs a warning on every call, and `/api/health` reports
`liveAI: false` so the interface can say plainly that the writing is canned.

Everything is derived from the caller's own input — the niche, goal, platform
and draft the creator actually supplied — so the output reads like their
product rather than someone else's fixture.
"""

from __future__ import annotations

import logging
import re

from app.models import (
    ContentContext,
    CreatorContext,
    Direction,
    DirectionSet,
    GeneratedPlan,
    GoalSuggestionInput,
    GoalSuggestionSet,
    GoalValidation,
    IdeaAnalysis,
    PlanContext,
    PlanTask,
    PlatformPulse,
    PracticeFeedback,
    PrePublishContext,
    PrePublishResult,
    Profile,
    PulseSignal,
    RecoveryCopy,
    RecoveryCopyContext,
    RoadmapDraft,
)
from .base import AIProvider

logger = logging.getLogger("app.ai.demo")

# Mirrors the real goal validator's rule so demo mode enforces the same product
# principle: creators aim at what they control, not at an audience response.
REACH_WORDS = re.compile(r"\b(views?|likes?|followers?|subscribers?|reach|impressions?|viral)\b", re.I)
# A goal aimed past the end of the cycle: the roadmap is exactly four weeks, so
# anything longer cannot be finished inside the plan being built.
LONG_HORIZON = re.compile(r"\b(years?|quarters?)\b|\b([2-9]|\d{2,})\s*months?\b|\b([5-9]|\d{2,})\s*weeks?\b", re.I)


def _format(platform: str) -> str:
    return "video" if (platform or "").lower().startswith("you") else "carousel"


def _subject(profile: Profile | None) -> str:
    return (profile.niche if profile else "") or "your topic"


class DemoProvider(AIProvider):
    """Instant canned content, shaped by the caller's own input."""

    name = "demo"
    model = "demo-offline"
    fast_model = "demo-offline"

    def _note(self, feature: str) -> None:
        logger.warning("AI_DEMO_MODE is on — %s returned canned content, not model output", feature)

    async def generate_roadmap(self, profile: Profile) -> RoadmapDraft:
        self._note("generate_roadmap")
        subject, fmt = _subject(profile), _format(profile.platform)
        return RoadmapDraft.model_validate({
            "title": f"Four weeks to a confident {subject} publish",
            "summary": f"Start with one honest observation about {subject}, shape it into something useful, and build a rhythm you can keep.",
            "weeks": [
                {
                    "week": 1,
                    "title": "Start small",
                    "outcome": f"Publish one useful {subject} {fmt}.",
                    "tasks": [
                        {"title": "Save your first real observation", "description": f"Something you noticed or were asked about {subject}.", "actionType": "vault", "completionMode": "product_event", "estimatedMinutes": 10, "required": True},
                        {"title": "Turn one idea into a production plan", "description": "Pick a direction and let the planner fit it around your week.", "actionType": "ideation", "completionMode": "product_event", "estimatedMinutes": 15, "required": True},
                        {"title": f"Publish your first {fmt}", "description": "Run the pre-publish check, then post it. Done is the goal.", "actionType": "publish", "completionMode": "product_event", "estimatedMinutes": 20, "required": True},
                    ],
                },
                {
                    "week": 2,
                    "title": "Practise your hook",
                    "outcome": "Make the first three seconds work without rewriting everything.",
                    "tasks": [
                        {"title": "Rehearse an opening out loud", "description": "One private take. No one else hears it.", "actionType": "practice", "completionMode": "product_event", "estimatedMinutes": 15, "required": True},
                        {"title": f"Draft the next {fmt}", "description": "Write it before worrying about design.", "actionType": "create", "completionMode": "product_event", "estimatedMinutes": 30, "required": True},
                        {"title": "Note what felt different this week", "description": "Two lines is enough. This is for you.", "actionType": "reflect", "completionMode": "manual", "estimatedMinutes": 10, "required": True},
                    ],
                },
                {
                    "week": 3,
                    "title": "Build a rhythm",
                    "outcome": "Publish twice without the week falling apart.",
                    "tasks": [
                        {"title": "Plan two posts at once", "description": "Batch the research so the second costs less.", "actionType": "ideation", "completionMode": "product_event", "estimatedMinutes": 25, "required": True},
                        {"title": f"Publish the second {fmt}", "description": "Same process, less hesitation.", "actionType": "publish", "completionMode": "product_event", "estimatedMinutes": 20, "required": True},
                        {"title": "Keep one idea in reserve", "description": "A backlog is what makes next week calm.", "actionType": "vault", "completionMode": "product_event", "estimatedMinutes": 10, "required": True},
                    ],
                },
                {
                    "week": 4,
                    "title": "Review and adapt",
                    "outcome": "Decide what to keep doing, based on what you controlled.",
                    "tasks": [
                        {"title": "Review your four weeks of actions", "description": "Look at what you finished, not who watched.", "actionType": "review", "completionMode": "manual", "estimatedMinutes": 20, "required": True},
                        {"title": f"Publish your last {fmt} of the cycle", "description": "Then set the next four-week goal.", "actionType": "publish", "completionMode": "product_event", "estimatedMinutes": 20, "required": True},
                        {"title": "Write down what you would change", "description": "One sentence about the week, not the numbers.", "actionType": "reflect", "completionMode": "manual", "estimatedMinutes": 10, "required": True},
                    ],
                },
            ],
        })

    async def suggest_goals(self, context: GoalSuggestionInput) -> GoalSuggestionSet:
        self._note("suggest_goals")
        fmt, niche = _format(context.platform), context.niche
        return GoalSuggestionSet(suggestions=[
            f"Publish 4 beginner-friendly {niche} {fmt}s in 4 weeks",
            f"Turn 6 real questions about {niche} into 3 published {fmt}s in 4 weeks",
            f"Publish 1 {fmt} a week explaining one {niche} decision I made",
        ])

    async def validate_goal(self, profile: Profile) -> GoalValidation:
        self._note("validate_goal")
        if REACH_WORDS.search(profile.goal):
            return GoalValidation(
                valid=False,
                reason="A goal should describe work you control, not an audience response.",
                normalizedGoal=f"Publish 4 {_format(profile.platform)}s about {profile.niche} this month",
            )
        if LONG_HORIZON.search(profile.goal):
            return GoalValidation(
                valid=False,
                reason="Plans are built one month at a time. Scale this to what you can finish in four weeks.",
                normalizedGoal=f"Publish 4 {_format(profile.platform)}s about {profile.niche} this month",
            )
        return GoalValidation(valid=True, reason="Measurable and within your control.", normalizedGoal=None)

    async def analyze_idea(self, text: str, media: dict[str, str] | None) -> IdeaAnalysis:
        self._note("analyze_idea")
        headline = (text or "An observation").strip().split("\n")[0]
        title = headline[:70].rstrip(" .,") or "An observation worth using"
        return IdeaAnalysis(
            title=title,
            summary="Something you have already said out loud once — usually the sign it is worth posting.",
            type="Observation",
            themes=["From your notes", "Beginner-friendly"],
            possibleAngles=[
                "Tell the story of the moment you noticed this",
                "Show the before and after in three steps",
                "Answer the question a friend actually asked you",
            ],
        )

    async def generate_content(self, context: ContentContext) -> DirectionSet:
        self._note("generate_content")
        fmt = _format(context.profile.platform if context.profile else "")
        idea = context.idea.analysis.title
        return DirectionSet(directions=[
            Direction(title=idea, format=f"5-slide {fmt}", audience="Beginners who have hit this themselves",
                      rationale="Answers a question your audience already asks you.",
                      hook="You do not need to get this perfect to be useful."),
            Direction(title=f"The mistake I made with {idea.lower()}", format=f"Story {fmt}",
                      audience="People at the start of the same path",
                      rationale="A specific failure is more memorable than general advice.",
                      hook="I got this wrong for six months before anyone told me."),
            Direction(title=f"{idea}, in three steps", format=f"How-to {fmt}",
                      audience="People who want the answer without the story",
                      rationale="A concrete process is the most saved and shared format.",
                      hook="Three steps. The second one is the one people skip."),
        ])

    async def generate_plan(self, context: PlanContext) -> GeneratedPlan:
        self._note("generate_plan")
        is_video = _format(context.profile.platform if context.profile else "") == "video"
        blocks = [
            ("Research 3 essential points", 20, "Tuesday", "Research"),
            ("Write the outline", 20, "Thursday", "Draft"),
            ("Practise the opening out loud", 15, "Saturday", "Record"),
            ("Record the footage" if is_video else "Design the slides", 25, "Saturday", "Create"),
            ("Write the caption", 10, "Tuesday", "Draft"),
            ("Run the pre-publish check", 10, "Thursday", "Review"),
            ("Post it and reply to the first comments", 15, "Saturday", "Publish"),
        ]
        return GeneratedPlan(
            title=context.direction.title,
            totalMinutes=sum(minutes for _, minutes, _, _ in blocks),
            tasks=[PlanTask(title=t, minutes=m, day=d, type=k) for t, m, d, k in blocks],
        )

    async def platform_pulse(self, context: CreatorContext) -> PlatformPulse:
        self._note("platform_pulse")
        subject = _subject(context.profile)
        return PlatformPulse(
            disclaimer="AI-assisted suggestions, not live platform data. Treat these as prompts, not predictions.",
            signals=[
                PulseSignal(title=f"Beginner explainers in {subject}", type="Format", fit=82,
                            why="Your Vault already leans toward answering real questions.",
                            recommendation="Take the question you get asked most and answer it in five steps."),
                PulseSignal(title="Short before-and-after stories", type="Format", fit=74,
                            why="You have first-hand experience to anchor it, which most accounts do not.",
                            recommendation="Show one thing that changed, and what you did differently."),
            ],
        )

    async def analyze_practice(self, media: dict[str, str]) -> PracticeFeedback:
        self._note("analyze_practice")
        return PracticeFeedback(
            score=72,
            transcript="Okay so, um, today I want to talk about the thing I keep getting asked about, and honestly I tried a few approaches and none of them stuck, so here is what I actually do now.",
            strengths=[
                "Your voice sounds like a real person talking, not a script being read.",
                "You got to the useful part within ten seconds.",
            ],
            improvements=["Two filler words in the first sentence. Try starting on the sentence after 'okay so'."],
            nextTakePrompt="Run it again and open directly on 'I tried a few approaches and none of them stuck.'",
        )

    async def check_content(self, context: PrePublishContext) -> PrePublishResult:
        self._note("check_content")
        # Short drafts come back not-ready, so the revise/override path is
        # reachable in a demo without contriving anything.
        thin = len(context.draft.split()) < 60
        return PrePublishResult.model_validate({
            "score": 58 if thin else 84,
            "ready": not thin,
            "checks": {
                "hook": {"score": 81, "feedback": "Strong and specific. The opening line earns the next one."},
                "clarity": {"score": 44 if thin else 82, "feedback": "The draft stops before the comparison it promises." if thin else "Each step follows the last."},
                "audienceFit": {"score": 72, "feedback": "Right reader, though it assumes some prior knowledge."},
                "caption": {"score": 35 if thin else 79, "feedback": "No caption yet, and no closing question to invite replies." if thin else "Ends with a question, which invites replies."},
            },
            "suggestedRevision": "Open with the number, then the method, then the one thing people get wrong." if thin else "",
            "safetyNote": "Verify any figures or claims against a primary source before posting.",
        })

    async def recovery_copy(self, context: RecoveryCopyContext) -> RecoveryCopy:
        self._note("recovery_copy")
        return RecoveryCopy(
            headline=f"Pick it back up on {context.dayLabel}",
            rationale=f"Keep the core idea, trim the scope, and finish in about {context.totalMinutes} minutes on {context.dayLabel}.",
        )
