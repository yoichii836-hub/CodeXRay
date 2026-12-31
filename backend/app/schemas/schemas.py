from typing import Literal

from pydantic import BaseModel, Field

from ..core.execution.execution_limits import LIMITS


class CodeIn(BaseModel):
    code: str = Field(max_length=LIMITS["max_code_chars"])
    language: Literal["python"] = "python"


class ErrorIn(BaseModel):
    type: str = Field(max_length=80)


class SessionIn(BaseModel):
    title: str = Field(default="Untitled", max_length=100)
    code: str = Field(max_length=LIMITS["max_code_chars"])
    inputs: str = Field(default="", max_length=5000)
    output: str = ""
    error: dict | None = None
    truncated: str | None = Field(default=None, max_length=100)
    steps: list[dict]


class SettingIn(BaseModel):
    value: Literal["dark", "light"]
