# CodeXRay — Architecture and design

## Product and visual direction
CodeXRay is a practical Python tracing workbench for learners. Preserve the attached project's dark developer-tool interface, compact panels, teal interaction accent, code editor, and mobile-responsive layout; avoid a visual redesign.

## Runtime architecture
- **Frontend:** Existing React 19 + Vite application in `frontend/`; npm lockfile remains the dependency source. Monaco, React Router, XYFlow, and Pyodide remain as in the source project.
- **Execution safety:** Python snippets execute in a dedicated browser Web Worker through Pyodide and the pure-standard-library `backend/app/core/execution/execution_tracer.py` loaded into that worker. The API never executes submitted code.
- **API:** Existing FastAPI app under `backend/app`, proxied under `/api` in development. The same FastAPI process serves built frontend assets and the SPA fallback in the container.
- **Visitor state and privacy:** Execution history, learning progress, and theme settings live in each visitor's browser `localStorage`. The public API does not expose or persist visitor code, outputs, progress, or settings. This state is per browser and does not sync across devices.
- **Database:** The managed project database is not used for visitor state in this release. The older SQLAlchemy repositories remain in the source for compatibility/testing but their history/settings routes are not mounted in the public API.
- **Preview:** A managed Webdev command starts the FastAPI API on 8000 and Vite on port 3000; Vite proxies `/api` to localhost:8000.
- **Production:** A multi-stage Docker build compiles the frontend, copies the required Pyodide runtime assets into the static output, and launches Uvicorn on the platform-provided `PORT` (default 3000). `/_app/health` provides unauthenticated readiness.

## User flow
Run executes a complete trace, then lands on the final trace step so full output is immediately visible. Step navigation and autoplay move the trace cursor; the output panel shows the selected step's captured output, and the inspectors show the corresponding state.
