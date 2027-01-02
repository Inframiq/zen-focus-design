from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import _rate_limit_exceeded_handler
from redis.exceptions import RedisError
from slowapi.errors import RateLimitExceeded
from sqlalchemy.exc import DBAPIError
import logging
import time

from app.core.config import settings
from app.core.limiter import limiter
from app.api import auth, focus, habits, progress, ai, reflections, notifications, usage, subscriptions, focus_lock, legal, client_errors
from app.api.deps import router as users_router

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="AI Monk API",
    description="Backend API for the AI Monk focus and meditation app",
    version="1.0.0",
    docs_url="/docs" if settings.APP_ENV != "production" else None,
    redoc_url="/redoc" if settings.APP_ENV != "production" else None,
    openapi_url="/openapi.json" if settings.APP_ENV != "production" else None,
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def log_requests(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    duration = (time.perf_counter() - start) * 1000
    logger.info(f"{request.method} {request.url.path} → {response.status_code} ({duration:.1f}ms)")
    return response


@app.exception_handler(DBAPIError)
async def database_error_handler(request: Request, exc: DBAPIError):
    # SQLSTATE class 22: the database refused a value, e.g. too long or with a NUL character
    sqlstate = getattr(exc.orig, "sqlstate", None) or ""
    if sqlstate.startswith("22"):
        logger.warning("Refused value in %s %s (%s)", request.method, request.url.path, sqlstate)
        return JSONResponse(status_code=422, content={"detail": "One of the values can't be saved."})
    return await global_exception_handler(request, exc)


@app.exception_handler(RedisError)
async def redis_error_handler(request: Request, exc: RedisError):
    logger.error("Redis is unreachable: %s", exc)
    return JSONResponse(status_code=503, content={"detail": "Temporarily unavailable. Please try again."})


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled exception: {exc}", exc_info=True)
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


app.include_router(auth.router, prefix="/auth", tags=["auth"])
app.include_router(users_router, prefix="/users", tags=["users"])
app.include_router(focus.router, prefix="/focus", tags=["focus"])
app.include_router(habits.router, prefix="/habits", tags=["habits"])
app.include_router(progress.router, prefix="/progress", tags=["progress"])
app.include_router(ai.router, prefix="/ai", tags=["ai"])
app.include_router(reflections.router, prefix="/reflections", tags=["reflections"])
app.include_router(notifications.router, prefix="/notifications", tags=["notifications"])
app.include_router(usage.router, prefix="/usage", tags=["usage"])
app.include_router(subscriptions.router, prefix="/subscriptions", tags=["subscriptions"])
app.include_router(focus_lock.router, prefix="/focus/lock", tags=["focus-lock"])
app.include_router(client_errors.router, tags=["client-errors"])
app.include_router(legal.router, include_in_schema=False)


@app.api_route("/health", methods=["GET", "HEAD"])  # uptime checkers often send HEAD
async def health():
    return {"status": "ok"}


