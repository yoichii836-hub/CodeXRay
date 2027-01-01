
# CodeXRay
**See Every Step. Understand Every Line.**
Local code visualizer and debugger for Python, JavaScript and TypeScript, with educational C/C++ tracing. Free, no API key, no AI models.

## How to Run in VS Code (Windows)
First, install: **Python 3.11+** (make sure to check "Add python.exe to PATH" during installation) and **Node.js 22.12+** (LTS).

1. Extract the ZIP file. In VS Code: `File > Open Folder` > `CodeXRay`.
2. `Terminal > New Terminal`.
3. Run once (internet required):

       powershell -ExecutionPolicy Bypass -File scripts\setup.ps1

4. Every time you want to run the project:

       powershell -ExecutionPolicy Bypass -File scripts\start.ps1

   Two new PowerShell windows will open (backend, frontend). Keep both running.
5. Open **http://localhost:5173** in your browser (Chrome or Edge).

To stop, press `Ctrl+C` in both windows.

### Manual Commands (Two Terminals)
    cd backend
    python -m venv .venv
    .\.venv\Scripts\python.exe -m pip install -r requirements.txt
    .\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000

    cd frontend
    npm ci
    npm run dev

## Tests
    powershell -ExecutionPolicy Bypass -File scripts\test.ps1

## Troubleshooting
| Problem | Solution |
|---|---|
| `python` not recognized | Reinstall Python and make sure to check the PATH option |
| `npm` not recognized | Install Node.js and restart VS Code |
| Port 5173 / 8000 busy | Close the old window |
| "Backend is not reachable" | Check the error in the backend window |

## Features
Monaco editor, Python/JavaScript/TypeScript tracing, educational C/C++ subset tracing,
variables, call stack, memory graph, timeline,
rule-based bug checks, 6 lessons with exercises, examples, browser-local history and preferences,
dark/light theme. Saved code and outputs stay in this browser and are not shared with other visitors.
Route, finding-detail and explanation transitions use Framer Motion and respect the system reduced-motion preference.

The codebase scanner accepts pasted source, individual files and ZIP archives for Python,
JavaScript, TypeScript, C and C++. It reads source locally in a browser worker and never executes
uploaded code. ZIP input is limited to 10 MB, 300 supported source files and 20 MB extracted text;
static checks are heuristic and do not certify correctness or security.
The Dashboard summarizes the latest in-memory scan with a heuristic health score, line and
complexity metrics, language breakdown and an interactive project graph. Import edges resolve
only to scanned files; call edges are unique static name matches, not a complete call graph.
The Review page filters findings by severity and type, shows source context and suggested next
steps, and explains file/function structure from local scan evidence. JavaScript and TypeScript
function summaries use parsed syntax; Python and C/C++ function explanations remain heuristic.

Docs: see [docs](docs/).
