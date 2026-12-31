# Database (SQLite, `backend/codexray.db`)
| Table | Columns |
|---|---|
| code_projects | id, name (unique), language, created_at |
| execution_sessions | id, project_id, code, inputs, output, error, truncated, step_count, created_at |
| execution_frames | id, session_id, position, data (JSON step) |
| debug_reports | id, session_id, issues (JSON) |
| learning_progress | lesson_id, completed_at |
| application_settings | key, value |

No users table: there is no authentication. Tables are created at startup; there are no migrations yet.
