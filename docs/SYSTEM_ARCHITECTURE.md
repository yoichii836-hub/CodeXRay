# Architecture

    Browser (React)                              FastAPI (127.0.0.1:8000)
      Editor, inspectors  ---- /api (JSON) ---->  AST analysis, bug rules, format
      Web Workers                                 history, progress, settings
        Python: Pyodide/WebAssembly                   |
        JS/TS: JS-Interpreter + local TS transpiler  SQLite (backend/codexray.db)
        C/C++: bounded educational interpreter
        return JSON traces

* User code executes only in browser workers. The server does not execute it.
* Python's `backend/app/core/execution/execution_tracer.py` is bundled into its Pyodide worker.
* Each language runtime returns the shared trace shape consumed by the visualization panels.
* C/C++ tracing is an educational interpreted subset, not native compilation. Unsupported language
  features fail explicitly instead of being compiled or sent to the server.

## Differences from the originally planned folder layout
* `execution_engine`, `step_controller`, `visualization/*`: tracing and snapshots live in `execution_tracer.py`
  (it runs in the browser); step control and diffs are in `frontend/src/hooks` and `utils`.
* `routes/visualization.py`: not needed. `routes/user_data.py` added for progress and settings.
* No `Sidebar` (top navigation instead) and no `docker-compose.yml` (no containers, to save RAM).

## Libraries
* Pyodide: CPython compiled to WebAssembly, used for Python execution. Served from `node_modules`, works offline.
* JS-Interpreter and the C/C++ trace interpreter: local browser-worker runtimes; no user code is sent to a compiler service.
  Loads once per run in the background; uses extra browser memory while running.
* @xyflow/react (React Flow): memory graph.
* Not used: Tree-sitter (`ast` is enough for Python), Framer Motion (CSS transitions are enough).
