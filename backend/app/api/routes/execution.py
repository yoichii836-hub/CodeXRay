from fastapi import APIRouter

from ...core.sandbox.sandbox_manager import policy

router = APIRouter(prefix="/api/execution", tags=["execution"])


@router.get("/policy")
def execution_policy():
    return policy()
