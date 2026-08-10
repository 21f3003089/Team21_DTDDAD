from pathlib import Path

import logging
from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from httpx import HTTPStatusError, RequestError, TimeoutException

from .ai import create_ai_provider
from .ai.base import AIOutputError
from .ai.security import PromptInjectionError, ensure_safe_user_text
from .auth import COOKIE_NAME, SESSION_SECONDS, create_session, require_user
from .config import get_settings
from .logging_config import configure_logging
from .models import (
    ActionInput,
    ContentInput,
    IdeaInput,
    IdeaUpdate,
    OpportunitySaveInput,
    PlanInput,
    PracticeInput,
    PrePublishInput,
    PrePublishContext,
    Profile,
    LoginInput,
    RegistrationInput,
    AuthUser,
    GoalSuggestionInput,
    RoadmapTaskUpdate,
    RoadmapTaskEdit,
    ProjectUpdate,
    ProjectTaskReschedule,
    TaskChatInput,
    TaskUpdate,
)
from .services import CreatorService
from .store import SqliteStore

settings = get_settings()
configure_logging(settings.log_level)
logger = logging.getLogger("app.api")
store = SqliteStore(
    settings.database_file,
    settings.data_file,
    settings.auth_username,
    settings.auth_password,
)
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
    public = {"/api/health", "/api/auth/login", "/api/auth/register"}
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
    if not await store.verify_user(payload.username, payload.password):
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


@app.post("/api/auth/register", response_model=AuthUser, status_code=201)
async def register(payload: RegistrationInput, response: Response):
    created = await store.register_user(payload.username, payload.password)
    if not created:
        raise HTTPException(409, "That username is already taken")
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
async def state(username: str = Depends(require_user)):
    return await store.read(username)


@app.put("/api/profile")
async def profile(payload: Profile, username: str = Depends(require_user)):
    try:
        return await service.save_profile(username, payload)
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
    task_id: str, payload: RoadmapTaskUpdate, username: str = Depends(require_user)
):
    try:
        return await service.update_roadmap_task(username, task_id, payload.completed)
    except LookupError as error:
        raise HTTPException(404, str(error)) from error
    except ValueError as error:
        raise HTTPException(409, str(error)) from error


@app.patch("/api/roadmap/tasks/{task_id}/details")
async def edit_roadmap_task(
    task_id: str, payload: RoadmapTaskEdit, username: str = Depends(require_user)
):
    try:
        return await service.edit_roadmap_task(
            username, task_id, payload.title, payload.description, payload.estimatedMinutes
        )
    except LookupError as error:
        raise HTTPException(404, str(error)) from error


@app.get("/api/roadmap/tasks/{task_id}/chat")
async def task_chat_history(task_id: str, username: str = Depends(require_user)):
    try:
        return {"messages": await service.task_chat_history(username, task_id)}
    except LookupError as error:
        raise HTTPException(404, str(error)) from error


@app.post("/api/roadmap/tasks/{task_id}/chat")
async def task_chat(
    task_id: str, payload: TaskChatInput, username: str = Depends(require_user)
):
    try:
        return {"message": await service.send_task_chat(username, task_id, payload)}
    except LookupError as error:
        raise HTTPException(404, str(error)) from error
    except ValueError as error:
        raise HTTPException(422, str(error)) from error


@app.post("/api/ideas")
async def ideas(payload: IdeaInput, username: str = Depends(require_user)):
    if not payload.text.strip() and not payload.media:
        raise HTTPException(400, "Add a note or image first")
    return await service.save_idea(username, payload.text, payload.media.data if payload.media else None)


@app.post("/api/content/generate")
async def content(payload: ContentInput, username: str = Depends(require_user)):
    return await service.generate_directions(username, payload.idea, payload.signal)


@app.post("/api/plans")
async def plans(payload: PlanInput, username: str = Depends(require_user)):
    try:
        return await service.create_plan(username, payload.direction)
    except ValueError as error:
        raise HTTPException(409, str(error)) from error


@app.patch("/api/projects/{project_id}/tasks/{task_id}")
async def update_task(project_id: str, task_id: str, payload: TaskUpdate, username: str = Depends(require_user)):
    try:
        return await service.update_task(username, project_id, task_id, payload.done)
    except LookupError as error:
        raise HTTPException(404, str(error)) from error


@app.patch("/api/projects/{project_id}/tasks/{task_id}/schedule")
async def reschedule_task(project_id: str, task_id: str, payload: ProjectTaskReschedule, username: str = Depends(require_user)):
    try:
        return await service.reschedule_task(username, project_id, task_id, payload.day, payload.minutes)
    except LookupError as error:
        raise HTTPException(404, str(error)) from error


@app.patch("/api/projects/{project_id}")
async def update_project(project_id: str, payload: ProjectUpdate, username: str = Depends(require_user)):
    try:
        return await service.update_project(username, project_id, payload.status, payload.focused)
    except LookupError as error:
        raise HTTPException(404, str(error)) from error
    except ValueError as error:
        raise HTTPException(400, str(error)) from error


@app.post("/api/pulse")
async def pulse(username: str = Depends(require_user)):
    return await service.platform_pulse(username)


@app.post("/api/opportunities/save")
async def save_opportunity(payload: OpportunitySaveInput, username: str = Depends(require_user)):
    return await service.save_opportunity(username, payload.signal)


@app.patch("/api/ideas/{idea_id}")
async def update_idea(idea_id: str, payload: IdeaUpdate, username: str = Depends(require_user)):
    try:
        return await service.update_idea(username, idea_id, payload.status)
    except LookupError as error:
        raise HTTPException(404, str(error)) from error
    except ValueError as error:
        raise HTTPException(400, str(error)) from error


@app.post("/api/practice")
async def practice(payload: PracticeInput, username: str = Depends(require_user)):
    return await service.analyze_practice(username, payload.media.data)


@app.post("/api/prepublish")
async def prepublish(payload: PrePublishInput, username: str = Depends(require_user)):
    ensure_safe_user_text(payload.text)
    current = await store.read(username)
    return await ai.check_content(
        PrePublishContext(
            profile=Profile.model_validate(current["profile"]) if current["profile"] else None,
            direction=payload.direction,
            draft=payload.text,
        )
    )


@app.post("/api/actions")
async def actions(payload: ActionInput, username: str = Depends(require_user)):
    rewards = await service.publish(username, payload.model_dump(by_alias=True))
    return {"rewards": rewards}


@app.post("/api/reset")
async def reset(username: str = Depends(require_user)):
    return await store.reset(username)


frontend = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if frontend.exists():
    app.mount("/assets", StaticFiles(directory=frontend / "assets"), name="assets")

    @app.get("/{path:path}")
    async def spa(path: str):
        candidate = frontend / path
        return FileResponse(candidate if candidate.is_file() else frontend / "index.html")
