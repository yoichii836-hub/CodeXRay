from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import FileResponse, JSONResponse

from .api.routes import analysis, debugging, execution
from .config import ALLOWED_HOSTS, ALLOWED_ORIGINS, BASE_DIR, MAX_BODY_BYTES

STATIC_ROOT = BASE_DIR / "frontend" / "dist"
app = FastAPI(title="CodeXRay API", version="1.0.0")


@app.middleware("http")
async def guard(request: Request, call_next):
    # Reject writes from other websites, and oversized bodies.
    origin = request.headers.get("origin")
    if (request.method not in ("GET", "HEAD", "OPTIONS") and origin
            and "*" not in ALLOWED_ORIGINS and origin not in ALLOWED_ORIGINS):
        return JSONResponse({"detail": "Origin not allowed"}, 403)
    if request.method in ("POST", "PUT", "PATCH"):
        length = request.headers.get("content-length")
        if not length or not length.isdigit():
            return JSONResponse({"detail": "Content-Length required"}, 411)
        if int(length) > MAX_BODY_BYTES:
            return JSONResponse({"detail": "Request too large"}, 413)
    return await call_next(request)


app.add_middleware(CORSMiddleware, allow_origins=ALLOWED_ORIGINS,
                   allow_methods=["GET", "POST", "PUT", "DELETE"], allow_headers=["Content-Type"])
app.add_middleware(TrustedHostMiddleware, allowed_hosts=ALLOWED_HOSTS)

# The public API is stateless. Personal history, lesson completion, and theme are
# kept in each browser rather than exposed through project-wide server endpoints.
for module in (analysis, execution, debugging):
    app.include_router(module.router)


@app.get("/api/health")
def api_health():
    return {"status": "ok"}


@app.get("/_app/health")
def deployment_health():
    return {"status": "ok"}


def frontend_file(path: str = ""):
    index = STATIC_ROOT / "index.html"
    if not index.is_file():
        raise HTTPException(status_code=404, detail="Frontend build is not available")
    if path == "sandbox/worker.js":
        worker = STATIC_ROOT / path
        if worker.is_file():
            return FileResponse(
                worker,
                headers={"Content-Security-Policy": "default-src 'none'; script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval'; connect-src 'self'; worker-src 'none'"},
            )
    candidate = (STATIC_ROOT / path).resolve()
    static_root = STATIC_ROOT.resolve()
    if candidate.is_relative_to(static_root) and candidate.is_file():
        return FileResponse(candidate)
    if path.startswith("api/"):
        raise HTTPException(status_code=404, detail="Not found")
    return FileResponse(index)


@app.get("/", include_in_schema=False)
def frontend_root():
    return frontend_file()


@app.get("/{path:path}", include_in_schema=False)
def frontend_routes(path: str):
    return frontend_file(path)
