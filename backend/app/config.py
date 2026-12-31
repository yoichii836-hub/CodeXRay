"""Non-secret configuration. Environment variables are optional overrides."""
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[2]
DATABASE_URL = (
    os.getenv("CODEXRAY_DATABASE_URL")
    or os.getenv("DATABASE_URL")
    or f"sqlite:///{(BASE_DIR / 'codexray.db').as_posix()}"
)
ALLOWED_ORIGINS = [value.strip() for value in os.getenv(
    "CODEXRAY_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173"
).split(",") if value.strip()]
ALLOWED_HOSTS = [value.strip() for value in os.getenv(
    "CODEXRAY_HOSTS", "localhost,127.0.0.1,testserver"
).split(",") if value.strip()]
MAX_BODY_BYTES = 5 * 1024 * 1024
