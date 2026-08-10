from copy import deepcopy
from pathlib import Path

import logging
import secrets
from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from httpx import HTTPStatusError, RequestError, TimeoutException

from .ai import create_ai_provider
from .ai.base import AIOutputError
from .ai.security import PromptInjectionError, ensure_safe_user_text
from .auth import COOKIE_NAME, SESSION_SECONDS, create_session, require_user
from .config import get_settings
from .events import COIN_RULES, next_badge, total_actions, weekly_activity
from .projection import next_action, scheduled_items
from .logging_config import configure_logging
from .models import (
    ContentInput,
    DevSeedInput,
    DraftInput,
    IdeaInput,
    IdeaUpdate,
    OpportunitySaveInput,
    PlanInput,
    PracticeInput,
    PrePublishInput,
    PublishInput,
    Profile,
    LoginInput,
    AuthUser,
    GoalSuggestionInput,
    RecoveryAcceptInput,
    RoadmapTaskSchedule,
    RoadmapTaskUpdate,
    ProjectUpdate,
    TaskUpdate,
)
from .services import (
    AlreadyAcceptedError,
    AlreadyPublishedError,
    CreatorService,
    NeedsCheckError,
    NotReadyError,
)
from .store import SEED, JsonStore

settings = get_settings()
configure_logging(settings.log_level)
logger = logging.getLogger("app.api")
store = JsonStore(settings.data_file)
ai = create_ai_provider(settings)
service = CreatorService(store, ai)
app = FastAPI(title="Creator Compass API", version="1.0.0")
logger.info(
    "AI provider ready | primary=%s fast=%s base=%s",
    ai.model,
    ai.fast_model,
    settings.gemini_base_url,
)


@app.middleware("http")
async def authenticated_api(request, call_next):
    public = {"/api/health", "/api/auth/login"}
    if request.url.path.startswith("/api/") and request.url.path not in public:
        if request.url.path == "/api/auth/logout":
            return await call_next(request)
        try:
            require_user(request.cookies.get(COOKIE_NAME))
        except HTTPException as error:
            return JSONResponse(
                status_code=error.status_code, content={"detail": error.detail}
            )
    return await call_next(request)


@app.exception_handler(HTTPStatusError)
async def ai_error(request: Request, error: HTTPStatusError):
    hint = {
        400: "the request payload was rejected — check the model name and responseSchema",
        403: "the API key lacks access to this model",
        404: "the configured model does not exist for this API key",
        429: "Google AI Studio quota exceeded for this key",
    }.get(error.response.status_code, "unexpected provider error")
    # The provider's own error body is already logged by GeminiProvider._post.
    logger.error(
        "%s | request failed: provider HTTP %s — %s",
        request.url.path,
        error.response.status_code,
        hint,
    )
    status, detail = (
        (429, "The AI service is rate limited right now. Please wait a moment and try again.")
        if error.response.status_code == 429
        else (502, "The AI service couldn't complete that request. Please try again.")
    )
    return JSONResponse(status_code=status, content={"detail": detail})


@app.exception_handler(TimeoutException)
async def ai_timeout(request: Request, error: TimeoutException):
    logger.error("%s | provider timed out: %s", request.url.path, error)
    return JSONResponse(
        status_code=504,
        content={
            "detail": "The AI provider took too long to build the roadmap. "
            "Your answers are still here—please try again."
        },
    )


@app.exception_handler(RequestError)
async def ai_connection_error(request: Request, error: RequestError):
    logger.error(
        "%s | cannot reach provider: %s: %s",
        request.url.path,
        type(error).__name__,
        error,
    )
    return JSONResponse(
        status_code=502,
        content={
            "detail": "The AI provider is temporarily unreachable. "
            "Check the connection and try again."
        },
    )


@app.exception_handler(AIOutputError)
async def invalid_ai_output(request: Request, error: AIOutputError):
    logger.error("%s | unusable AI output: %s", request.url.path, error)
    return JSONResponse(status_code=502, content={"detail": str(error)})


@app.exception_handler(PromptInjectionError)
async def prompt_injection(request: Request, error: PromptInjectionError):
    logger.warning("%s | blocked suspected prompt injection", request.url.path)
    return JSONResponse(status_code=422, content={"detail": str(error)})


@app.exception_handler(Exception)
async def unhandled_error(request: Request, error: Exception):
    logger.exception(
        "%s | unhandled %s: %s", request.url.path, type(error).__name__, error
    )
    return JSONResponse(
        status_code=500,
        content={"detail": "Something went wrong on our side. Please try again."},
    )


@app.get("/api/health")
async def health():
    # Public endpoint: report readiness only. Model names stay in the startup log.
    return {"ok": True, "liveAI": True}


@app.post("/api/auth/login", response_model=AuthUser)
async def login(payload: LoginInput, response: Response):
    valid = secrets.compare_digest(payload.username, settings.auth_username) and secrets.compare_digest(
        payload.password, settings.auth_password
    )
    if not valid:
        raise HTTPException(401, "Incorrect username or password")
    response.set_cookie(
        COOKIE_NAME,
        create_session(payload.username),
        max_age=SESSION_SECONDS,
        httponly=True,
        samesite="lax",
        secure=False,
    )
    return AuthUser(username=payload.username)


@app.get("/api/auth/me", response_model=AuthUser)
async def me(username: str = Depends(require_user)):
    return AuthUser(username=username)


@app.post("/api/auth/logout", status_code=204)
async def logout(response: Response):
    response.delete_cookie(COOKIE_NAME, httponly=True, samesite="lax")


@app.get("/api/state")
async def state(_: str = Depends(require_user)):
    current = await store.read()
    # Derived values travel with the state so no screen has to recompute them —
    # and so none can quietly invent them, as the Progress chart used to.
    return {
        **current,
        "coinRules": COIN_RULES,
        "activity": weekly_activity(current),
        "totalActions": total_actions(current),
        "nextBadge": next_badge(current),
        "schedule": scheduled_items(current),
        "nextAction": next_action(current),
    }


@app.put("/api/profile")
async def profile(payload: Profile, _: str = Depends(require_user)):
    try:
        return await service.save_profile(payload)
    except ValueError as error:
        raise HTTPException(422, str(error)) from error


@app.post("/api/onboarding/goal-suggestions")
async def goal_suggestions(
    payload: GoalSuggestionInput, _: str = Depends(require_user)
):
    ensure_safe_user_text(payload.niche, payload.level, payload.platform, payload.time)
    return await ai.suggest_goals(payload)


@app.patch("/api/roadmap/tasks/{task_id}")
async def update_roadmap_task(
    task_id: str, payload: RoadmapTaskUpdate, _: str = Depends(require_user)
):
    try:
        return await service.update_roadmap_task(task_id, payload.completed)
    except LookupError as error:
        raise HTTPException(404, str(error)) from error
    except ValueError as error:
        raise HTTPException(409, str(error)) from error


@app.patch("/api/roadmap/tasks/{task_id}/schedule")
async def schedule_roadmap_task(
    task_id: str, payload: RoadmapTaskSchedule, _: str = Depends(require_user)
):
    try:
        return await service.schedule_roadmap_task(task_id, payload.scheduledFor, payload.scheduledTime)
    except LookupError as error:
        raise HTTPException(404, str(error)) from error
    except ValueError as error:
        raise HTTPException(409, str(error)) from error


@app.patch("/api/profile")
async def update_profile(payload: Profile, _: str = Depends(require_user)):
    """Edit setup after onboarding. Unlike PUT, this never rebuilds the roadmap."""
    return await service.update_profile(payload)


@app.post("/api/ideas")
async def ideas(payload: IdeaInput):
    if not payload.text.strip() and not payload.media:
        raise HTTPException(400, "Add a note or image first")
    return await service.save_idea(payload.text, payload.media.data if payload.media else None)


@app.post("/api/content/generate")
async def content(payload: ContentInput):
    return await service.generate_directions(payload.idea, payload.signal)


@app.post("/api/plans")
async def plans(payload: PlanInput):
    try:
        return await service.create_plan(payload.direction)
    except ValueError as error:
        raise HTTPException(409, str(error)) from error


@app.patch("/api/projects/{project_id}/tasks/{task_id}")
async def update_task(project_id: str, task_id: str, payload: TaskUpdate):
    try:
        return await service.update_task(project_id, task_id, payload)
    except LookupError as error:
        raise HTTPException(404, str(error)) from error


@app.patch("/api/projects/{project_id}")
async def update_project(project_id: str, payload: ProjectUpdate):
    try:
        return await service.update_project(project_id, payload.status, payload.focused, payload.publishTarget, "publishTarget" in payload.model_fields_set)
    except LookupError as error:
        raise HTTPException(404, str(error)) from error
    except ValueError as error:
        raise HTTPException(400, str(error)) from error


@app.post("/api/pulse")
async def pulse():
    return await service.platform_pulse()


@app.post("/api/opportunities/save")
async def save_opportunity(payload: OpportunitySaveInput):
    return await service.save_opportunity(payload.signal)


@app.patch("/api/ideas/{idea_id}")
async def update_idea(idea_id: str, payload: IdeaUpdate):
    try:
        return await service.update_idea(idea_id, payload.status)
    except LookupError as error:
        raise HTTPException(404, str(error)) from error
    except ValueError as error:
        raise HTTPException(400, str(error)) from error


@app.get("/api/planner/reschedule-options")
async def reschedule_options(projectId: str, taskId: str):
    try:
        return await service.reschedule_options(projectId, taskId)
    except LookupError as error:
        raise HTTPException(404, str(error)) from error


@app.get("/api/planner/recovery")
async def recovery():
    return await service.recovery_status()


@app.post("/api/planner/recovery/accept")
async def accept_recovery(payload: RecoveryAcceptInput):
    try:
        return await service.accept_recovery(payload.planId)
    except LookupError as error:
        raise HTTPException(404, str(error)) from error
    except AlreadyAcceptedError as error:
        raise HTTPException(409, str(error)) from error
    except ValueError as error:
        raise HTTPException(409, str(error)) from error


@app.post("/api/practice")
async def practice(payload: PracticeInput):
    return await service.analyze_practice(payload.media.data, payload.projectId)


@app.put("/api/projects/{project_id}/draft")
async def save_draft(project_id: str, payload: DraftInput):
    try:
        return await service.save_draft(project_id, payload.text)
    except LookupError as error:
        raise HTTPException(404, str(error)) from error


@app.post("/api/prepublish")
async def prepublish(payload: PrePublishInput):
    try:
        return await service.check_draft(payload.projectId, payload.text, payload.direction)
    except LookupError as error:
        raise HTTPException(404, str(error)) from error


@app.post("/api/projects/{project_id}/publish")
async def publish_project(project_id: str, payload: PublishInput):
    try:
        return await service.publish_project(project_id, payload.override)
    except LookupError as error:
        raise HTTPException(404, str(error)) from error
    except NotReadyError as error:
        # 422 rather than 409: the creator can proceed by overriding, so this is
        # "your draft needs attention", not "this transition is impossible".
        raise HTTPException(422, str(error)) from error
    except (AlreadyPublishedError, NeedsCheckError) as error:
        raise HTTPException(409, str(error)) from error


@app.post("/api/reset")
async def reset():
    return await store.reset()


@app.post("/api/dev/seed")
async def dev_seed(payload: DevSeedInput, _: str = Depends(require_user)):
    """Write deterministic state so end-to-end tests need no live AI calls.

    Returns 404 rather than 403 when disabled so the route leaves no trace in a
    production deployment. Goes through JsonStore.update, so it takes the same
    lock, atomic write, and migration path as every other mutation.
    """
    if not settings.enable_dev_seed:
        raise HTTPException(404, "Not Found")
    logger.warning("dev seed endpoint used | keys=%s", sorted(payload.model_fields_set - {"reset"}))
    provided = {
        key: value
        for key, value in payload.model_dump(mode="json").items()
        if key in payload.model_fields_set and key != "reset"
    }

    def mutation(state):
        if payload.reset:
            state.clear()
            state.update(deepcopy(SEED))
        state.update(provided)
        return state

    return await store.update(mutation)


frontend = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if frontend.exists():
    app.mount("/assets", StaticFiles(directory=frontend / "assets"), name="assets")

    @app.get("/{path:path}")
    async def spa(path: str):
        candidate = frontend / path
        return FileResponse(candidate if candidate.is_file() else frontend / "index.html")
