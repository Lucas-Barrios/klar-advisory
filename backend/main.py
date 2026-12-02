import logging
import uuid

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from uvicorn.middleware.proxy_headers import ProxyHeadersMiddleware
from slowapi.errors import RateLimitExceeded
from routers import admin, admin_evaluation, admin_stats, diagnostic, early_access, employer, intake, pipeline_admin, regulatory
from services.db_safety import SupabaseOperationError
from services.rate_limiter import limiter
from services.request_id import RequestIdFilter, set_request_id

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s [%(request_id)s] %(name)s — %(message)s",
)
# On the handlers, not the root logger: logger-level filters do not run for
# records that propagate up from module loggers (logging.getLogger(__name__)),
# which would then fail to format the %(request_id)s field.
for _handler in logging.getLogger().handlers:
    _handler.addFilter(RequestIdFilter())

app = FastAPI(title="Klar API", version="2.0.0")
app.state.limiter = limiter


class _RequestIdMiddleware:
    """Pure ASGI middleware: reads/generates X-Request-ID, stores it in contextvar,
    and echoes it back on the response so it's visible in browser devtools."""

    def __init__(self, app):
        self._app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] not in ("http", "websocket"):
            await self._app(scope, receive, send)
            return

        headers = dict(scope.get("headers", []))
        request_id = headers.get(b"x-request-id", b"").decode() or str(uuid.uuid4())
        set_request_id(request_id)

        async def send_with_request_id(message):
            if message["type"] == "http.response.start":
                out_headers = list(message.get("headers", []))
                out_headers.append((b"x-request-id", request_id.encode()))
                message = {**message, "headers": out_headers}
            await send(message)

        try:
            await self._app(scope, receive, send_with_request_id)
        finally:
            set_request_id("-")


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:3001",
        "https://klar-advisory.vercel.app",
        "https://klaradvisory.de",
        "https://www.klaradvisory.de",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Unwrap X-Forwarded-For set by Render's edge proxy so slowapi sees the real
# visitor IP instead of the proxy IP. Must sit inside _RequestIdMiddleware
# but outside CORSMiddleware (Render is a single trusted edge proxy).
app.add_middleware(ProxyHeadersMiddleware, trusted_hosts="*")

# Request ID middleware must wrap everything, so add it last (outermost layer).
app.add_middleware(_RequestIdMiddleware)


@app.exception_handler(RateLimitExceeded)
async def _rate_limit_handler(request: Request, exc: RateLimitExceeded) -> JSONResponse:
    return JSONResponse(
        status_code=429,
        content={"detail": ("Too many requests. Please wait a while before trying again.")},
    )


@app.exception_handler(SupabaseOperationError)
async def _supabase_error_handler(request: Request, exc: SupabaseOperationError) -> JSONResponse:
    return JSONResponse(
        status_code=503,
        content={"detail": "A database operation failed. Please try again."},
    )


app.include_router(diagnostic.router, prefix="/api/diagnostic", tags=["diagnostic"])
app.include_router(admin.router, prefix="/api/admin", tags=["admin"])
app.include_router(admin_stats.router, prefix="/api/admin", tags=["admin"])
app.include_router(admin_evaluation.router, prefix="/api/admin", tags=["evaluation"])
app.include_router(regulatory.router, prefix="/api/admin", tags=["admin"])
app.include_router(pipeline_admin.router, prefix="/api/admin", tags=["pipeline"])
app.include_router(employer.router, prefix="/api/employer", tags=["employer"])
app.include_router(early_access.router, prefix="/api", tags=["early-access"])
app.include_router(intake.router, prefix="/api/intake", tags=["intake"])


@app.get("/health")
def health():
    return {"status": "ok", "product": "Klar"}
