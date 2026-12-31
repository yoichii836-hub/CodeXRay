import os
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
os.environ["CODEXRAY_DATABASE_URL"] = f"sqlite:///{Path(tempfile.mkdtemp()).as_posix()}/test.db"

import pytest
from fastapi.testclient import TestClient

from app.core.execution.execution_limits import LIMITS
from app.core.execution.execution_tracer import run_trace
from app.main import app


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture
def trace():
    return lambda code, inputs=None, **over: run_trace(code, inputs, {**LIMITS, **over})
