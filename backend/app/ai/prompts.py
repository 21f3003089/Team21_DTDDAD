"""Feature prompts, shared by every provider.

Keeping these in one place means a new provider only implements transport, and
a wording change lands for all providers at once.
"""

from app.models import (
    ContentContext,
    CreatorContext,
    GoalSuggestionInput,
    PlanContext,
    PrePublishContext,
    Profile,
    RecoveryCopyContext,
)


def goal_suggestions(context: GoalSuggestionInput) -> str:
    return (
        "Return one JSON object only, with a suggestions field containing exactly three "
        "strings. Generate exactly three "
        "distinct, realistic four-week creator goals. Every goal must contain a numeric "
        "quantity and a concrete creator-controlled deliverable. Do not use views, likes, "
        "reach, followers, subscribers, vague words such as useful, or guaranteed results. "
        "Fit the available time and platform. Each goal must be a single sentence between "
        "12 and 180 characters. CONTEXT:\n" + context.model_dump_json()
    )


def goal_validation(profile: Profile) -> str:
    return (
        "Return one JSON object only with these fields: valid (boolean), reason (string), and "
        "normalizedGoal (string or null; use null when no correction is needed). Validate "
        "whether the niche and four-week goal meaningfully match. A valid goal contains a "
        "measurable creator-controlled output, fits the platform and available time, and "
        "relates to the niche. Audience metrics are invalid. A goal aimed beyond four weeks "
        "is also invalid — plans here are built one four-week cycle at a time, so scale the "
        "target down to what fits a single cycle in normalizedGoal. If invalid, explain one correction "
        "and optionally provide normalizedGoal. Keep reason under 240 characters and "
        "normalizedGoal under 180 characters. PROFILE:\n" + profile.model_dump_json()
    )


def roadmap(profile: Profile) -> str:
    return (
        "Create exactly four sequential stages for a beginner creator, from authentic idea "
        "selection through research/practice, creation/review, publishing/reflection. "
        "Number the weeks 1, 2, 3, and 4 in order. "
        "Personalize every task to the supplied niche, platform, goal, confidence, available "
        "time, and days. Tasks must be concrete controllable actions, fit the weekly time, "
        "and avoid follower or reach promises. Every task and outcome must have an observable "
        "finish condition. If the supplied goal is a views, likes, followers, subscribers, or "
        "reach target, treat it only as an aspiration and translate it into a realistic "
        "four-week output target the creator controls. Create exactly three concise tasks per "
        "week; keep task titles under 10 words and descriptions under 20 words. For this "
        "initial roadmap every task is required. "
        "Use product_event only for actions the app can "
        "observe: adding to the vault, selecting an idea, creating a plan, private practice, "
        "pre-publish review, or publishing. All other tasks are manual.\nPROFILE:\n"
        + profile.model_dump_json()
    )


def idea(text: str) -> str:
    return (
        "Analyze this creator note or image without identifying people or inferring sensitive "
        "traits. Return a faithful summary and three authentic content angles.\nNOTES: "
        + (text or "No notes provided.")
    )


def directions(context: ContentContext) -> str:
    return (
        "Generate exactly three authentic content directions. Never invent a personal story. "
        "Fit the creator's niche, platform, skill, goal, and time.\nCONTEXT:\n"
        + context.model_dump_json()
    )


def plan(context: PlanContext) -> str:
    return (
        "Turn this direction into three to five small production blocks on available days. "
        "Include research, creation, a check, and publishing.\nCONTEXT:\n"
        + context.model_dump_json()
    )


def pulse(context: CreatorContext) -> str:
    return (
        "Suggest two relevant platform opportunities using the creator profile and Idea Vault. "
        "Build on active ideas, use covered ideas for intelligent follow-ups, and avoid simply "
        "repeating topics they already covered. Express every fit score as a percentage from "
        "0 to 100 (for example, 86—not 8.6). Never claim live search volume or algorithm "
        "certainty. Label uncertainty and recommend verification.\nCONTEXT:\n"
        + context.model_dump_json()
    )


def practice(transcript: str | None = None) -> str:
    base = (
        "Act as a private, encouraging speaking coach. Transcribe briefly and assess pace, "
        "clarity, and delivery. Give exactly two strengths and at most two concrete "
        "improvements. Score delivery from 0 to 100. Do not diagnose emotion or health."
    )
    if transcript is None:
        return base
    # Providers without native audio input pass a pre-made transcript instead.
    return (
        base
        + "\nThe recording has already been transcribed for you. Copy it into the transcript "
        "field verbatim and base your assessment on it.\nTRANSCRIPT:\n"
        + transcript
    )


def recovery_copy(context: RecoveryCopyContext) -> str:
    """Wording only. The schedule was decided before this prompt was built.

    The model is given the finished plan and asked for encouragement, so it has
    no opportunity to move a date or resize a block even if it tried.
    """
    return (
        "A creator missed some planned work. A lighter comeback plan has ALREADY been "
        "decided by the application — you are only writing the encouragement for it.\n"
        "Write a headline and one sentence of rationale.\n"
        "Rules: never blame the creator, never mention streaks being broken or lost, "
        "never use words like failed, behind, or should have. Do not invent or change any "
        "date, duration, or task. Refer only to the day and total time given below. "
        "Sound like a calm collaborator, not a coach.\n"
        + context.model_dump_json()
    )


def prepublish(context: PrePublishContext) -> str:
    return (
        "Review this draft before publishing. Score hook, clarity, audience fit, and caption "
        "from 0 to 100. "
        "Be specific, flag factual claims for verification, and never promise performance.\n"
        + context.model_dump_json()
    )
