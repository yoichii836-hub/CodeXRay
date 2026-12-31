from fastapi import APIRouter

from ...core.debugging.suggestion_engine import analyze
from ...core.parser.python_parser import format_code
from ...schemas.schemas import CodeIn

router = APIRouter(prefix="/api/analysis", tags=["analysis"])


@router.post("")
def analyze_code(body: CodeIn):
    return analyze(body.code)


@router.post("/format")
def format_source(body: CodeIn):
    return {"code": format_code(body.code)}
