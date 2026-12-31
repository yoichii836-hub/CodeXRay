# API (interactive docs: http://127.0.0.1:8000/docs, needs internet for its page assets)
| Method | Path | Purpose |
|---|---|---|
| GET | /api/health | status |
| POST | /api/analysis | `{code}` -> syntax error, summary, issues |
| POST | /api/analysis/format | `{code}` -> `{code}` |
| GET | /api/execution/policy | execution policy and limits |
| POST | /api/debugging/explain | `{type}` -> explanation, suggestion |
| GET, POST, DELETE | /api/history | list, save, clear |
| GET, DELETE | /api/history/{id} | open, delete |
| GET | /api/progress | completed lesson ids |
| PUT | /api/progress/{lesson_id} | mark complete |
| GET | /api/settings | settings |
| PUT | /api/settings/theme | `{value: "dark"\|"light"}` |
