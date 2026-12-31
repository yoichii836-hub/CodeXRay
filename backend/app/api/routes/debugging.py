from fastapi import APIRouter

from ...core.debugging.error_explainer import explain
from ...schemas.schemas import ErrorIn

router = APIRouter(prefix="/api/debugging", tags=["debugging"])


@router.post("/explain")
def explain_error(body: ErrorIn):
    return explain(body.type)
