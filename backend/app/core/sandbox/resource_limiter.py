"""Server-side checks on data sent back by the browser before it is stored."""
import json

from ..execution.execution_limits import LIMITS

MAX_FRAME_BYTES = 100_000


def check_trace(steps: list, output: str) -> None:
    if len(steps) > LIMITS["max_steps"]:
        raise ValueError("Too many steps")
    if len(output) > LIMITS["max_output_chars"]:
        raise ValueError("Output too large")
    if any(len(json.dumps(step)) > MAX_FRAME_BYTES for step in steps):
        raise ValueError("A step is too large to save")
