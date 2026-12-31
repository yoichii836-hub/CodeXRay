"""Execution policy. The server has no code path that executes user code."""
from ..execution.execution_limits import LIMITS


def policy() -> dict:
    return {
        "server_execution": False,
        "executor": "browser-workers",
        "limits": LIMITS,
    }
