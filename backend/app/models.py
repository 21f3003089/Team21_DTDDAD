from datetime import date, datetime, time
from enum import StrEnum
from typing import Annotated, Any
from pydantic import BaseModel, ConfigDict, Field, model_validator


class Profile(BaseModel):
    # `theme` is the durable category a pivot changes; `niche` stays the
    # human-readable string (theme plus optional detail) that prompts and the UI
    # already consume. Optional so profiles saved before the catalogue existed
    # still validate.
    theme: str | None = Field(default=None, max_length=40)
    nicheDetail: str = Field(default="", max_length=60)
    niche: str = Field(min_length=2, max_length=120)
    level: str = Field(min_length=2, max_length=60)
    platform: str = Field(min_length=2, max_length=40)
    goal: str = Field(min_length=4, max_length=240)
    time: str = Field(min_length=2, max_length=60)
    confidence: str = Field(min_length=2, max_length=100)
    days: list[str] = Field(min_length=1, max_length=7)


class LoginInput(BaseModel):
    username: str = Field(min_length=1, max_length=80)
    password: str = Field(min_length=1, max_length=200)


class AuthUser(BaseModel):
    username: str


class GoalSuggestionInput(BaseModel):
    niche: str = Field(min_length=2, max_length=120)
    level: str
    platform: str
    time: str


class GoalSuggestionSet(BaseModel):
    suggestions: list[
        Annotated[str, Field(min_length=12, max_length=180)]
    ] = Field(min_length=3, max_length=3)


class GoalValidation(BaseModel):
    valid: bool
    reason: str = Field(max_length=240)
    normalizedGoal: str | None = Field(default=None, max_length=180)


class RoadmapActionType(StrEnum):
    PROFILE = "profile"
    VAULT = "vault"
    IDEATION = "ideation"
    RESEARCH = "research"
    PRACTICE = "practice"
    CREATE = "create"
    REVIEW = "review"
    PUBLISH = "publish"
    REFLECT = "reflect"


class CompletionMode(StrEnum):
    MANUAL = "manual"
    PRODUCT_EVENT = "product_event"


class RoadmapTaskStatus(StrEnum):
    LOCKED = "locked"
    AVAILABLE = "available"
    COMPLETED = "completed"
    SKIPPED = "skipped"


class RoadmapTaskDraft(BaseModel):
    title: str = Field(min_length=3, max_length=120)
    description: str = Field(min_length=3, max_length=300)
    actionType: RoadmapActionType
    completionMode: CompletionMode
    estimatedMinutes: int = Field(ge=5, le=180)
    required: bool = True


class RoadmapWeekDraft(BaseModel):
    week: int
    title: str = Field(min_length=3, max_length=100)
    outcome: str = Field(min_length=3, max_length=240)
    tasks: list[RoadmapTaskDraft] = Field(min_length=2, max_length=6)


class RoadmapDraft(BaseModel):
    title: str = Field(min_length=3, max_length=140)
    summary: str = Field(min_length=3, max_length=400)
    weeks: list[RoadmapWeekDraft] = Field(min_length=4, max_length=4)

    @model_validator(mode="after")
    def has_four_ordered_weeks(self):
        if [week.week for week in self.weeks] != [1, 2, 3, 4]:
            raise ValueError("Roadmap weeks must be ordered 1 through 4")
        return self


class RoadmapTask(RoadmapTaskDraft):
    id: str
    order: int = Field(ge=1)
    status: RoadmapTaskStatus
    completedAt: datetime | None = None
    # How the app came to believe this was done: "app" when it observed the
    # work, "self" when the creator said so about something it could have
    # observed, "manual" for a milestone only they could ever confirm. A record,
    # not a ranking — a self-reported publish counts exactly the same.
    completedVia: str | None = None
    # When the creator intends to do this milestone, so it can appear on the
    # calendar alongside production blocks. The roadmap still owns what and why.
    scheduledFor: date | None = None
    scheduledTime: str | None = None


class RoadmapWeek(BaseModel):
    id: str
    week: int = Field(ge=1, le=4)
    title: str
    outcome: str
    unlocked: bool
    tasks: list[RoadmapTask]


class Roadmap(BaseModel):
    id: str
    title: str
    summary: str
    createdAt: datetime
    weeks: list[RoadmapWeek]


class IdeaAnalysis(BaseModel):
    title: str
    summary: str
    type: str
    themes: list[str]
    possibleAngles: list[str]


class IdeaRecord(BaseModel):
    id: str
    createdAt: str
    text: str
    image: str | None = None
    status: str = "active"
    source: str = "creator"
    analysis: IdeaAnalysis


class Direction(BaseModel):
    title: str
    format: str
    audience: str
    rationale: str
    hook: str


class DirectionSet(BaseModel):
    directions: list[Direction]


class PlanTask(BaseModel):
    id: str | None = None
    title: str
    minutes: int
    day: str
    type: str
    done: bool = False
    scheduledDate: date | None = None
    scheduledTime: time | None = None


class GeneratedPlan(BaseModel):
    title: str
    totalMinutes: int
    tasks: list[PlanTask]


class PulseSignal(BaseModel):
    title: str
    type: str
    fit: int = Field(ge=0, le=100, description="Fit score expressed as a percentage from 0 to 100")
    why: str
    recommendation: str


class PlatformPulse(BaseModel):
    disclaimer: str
    signals: list[PulseSignal]


class PracticeFeedback(BaseModel):
    score: int
    transcript: str
    strengths: list[str]
    improvements: list[str]
    nextTakePrompt: str


class CheckItem(BaseModel):
    score: int
    feedback: str


class CheckCollection(BaseModel):
    hook: CheckItem
    clarity: CheckItem
    audienceFit: CheckItem
    caption: CheckItem


class PrePublishResult(BaseModel):
    score: int
    ready: bool
    checks: CheckCollection
    suggestedRevision: str
    safetyNote: str


class CreatorContext(BaseModel):
    profile: Profile | None
    activeIdeas: list[IdeaRecord] = Field(default_factory=list)
    coveredIdeas: list[IdeaRecord] = Field(default_factory=list)


class ContentContext(CreatorContext):
    idea: IdeaRecord
    signal: PulseSignal | None = None


class PlanContext(BaseModel):
    profile: Profile | None
    direction: Direction


class PrePublishContext(BaseModel):
    profile: Profile | None
    direction: Direction | None
    draft: str


class RecoveryCopyContext(BaseModel):
    """Input for the only AI call in the recovery path.

    The plan is already decided when this is built. The model is given the
    outcome and asked purely for encouraging wording, so it has no way to
    influence a date, a duration, or which blocks are involved.
    """

    profile: Profile | None
    dayLabel: str
    totalMinutes: int
    blockTitles: list[str]


class RecoveryCopy(BaseModel):
    headline: str = Field(min_length=4, max_length=90)
    rationale: str = Field(min_length=10, max_length=240)


class RecoveryAcceptInput(BaseModel):
    planId: str = Field(min_length=4, max_length=200)


class MediaInput(BaseModel):
    data: str = Field(max_length=20_000_000)


class IdeaInput(BaseModel):
    text: str = Field(default="", max_length=5000)
    media: MediaInput | None = None


class ContentInput(BaseModel):
    idea: IdeaRecord
    signal: PulseSignal | None = None


class PlanInput(BaseModel):
    direction: Direction
    # Which Vault idea this direction came from. Optional so a legacy client
    # still works, but without it the project can only be matched back to its
    # idea by title — which fails whenever the model rewrites the title, as two
    # of the three generated directions always do.
    sourceIdeaId: str | None = None


class PracticeInput(BaseModel):
    media: MediaInput
    projectId: str | None = None


class PrePublishInput(BaseModel):
    text: str = Field(min_length=1, max_length=20_000)
    direction: Direction | None = None
    projectId: str | None = None


class DraftInput(BaseModel):
    # No min_length: clearing the draft back to empty is a legitimate edit.
    text: str = Field(default="", max_length=20_000)


class PublishInput(BaseModel):
    # Set by the UI's "Publish anyway" button when the creator has read the
    # check's findings and decided to ship regardless.
    override: bool = False


class TaskUpdate(BaseModel):
    done: bool | None = None
    scheduledDate: date | None = None
    scheduledTime: time | None = None
    # Shrinking a block ("make it lighter") is a reschedule, not a separate verb.
    minutes: int | None = Field(default=None, ge=5, le=480)


class RoadmapTaskUpdate(BaseModel):
    completed: bool


class RoadmapTaskSchedule(BaseModel):
    """When the creator intends to do a roadmap milestone. Null clears it."""

    scheduledFor: date | None = None
    scheduledTime: str | None = Field(default=None, pattern=r"^\d{2}:\d{2}$")


class CycleStartInput(BaseModel):
    """Optional recalibration carried into the next four weeks.

    Both fields are optional because the same endpoint serves two callers: the
    cycle review, which sets a fresh goal, and Settings' escape hatch, which
    just wants out of a settled direction.
    """

    goal: str | None = Field(default=None, max_length=180)
    days: list[str] | None = None


class ProjectUpdate(BaseModel):
    status: str | None = None
    focused: bool | None = None
    publishTarget: date | None = None


class IdeaUpdate(BaseModel):
    status: str


class OpportunitySaveInput(BaseModel):
    signal: PulseSignal


class DevSeedInput(BaseModel):
    """Test-only state seed for POST /api/dev/seed.

    Collections stay loosely typed on purpose so a test can seed legacy record
    shapes and exercise the store migration. ``extra="forbid"`` still catches a
    misspelled top-level key, which is the mistake that actually happens.
    Only keys present in the request are written; the rest of the state is left
    alone, so a test can seed just a project without clearing the profile.
    """

    model_config = ConfigDict(extra="forbid")

    reset: bool = Field(default=False, description="Reset to SEED before applying the rest")
    profile: dict[str, Any] | None = None
    roadmap: dict[str, Any] | None = None
    ideas: list[dict[str, Any]] | None = None
    projects: list[dict[str, Any]] | None = None
    practices: list[dict[str, Any]] | None = None
    actions: list[dict[str, Any]] | None = None
    events: list[dict[str, Any]] | None = None
    focusProjectId: str | None = None
    rewards: dict[str, Any] | None = None
