import os

from fastapi import APIRouter, BackgroundTasks, Depends, Request, Response, status
from sqlalchemy.orm import Session

import utils.rate_limit as rate_limit_utils
from database import get_db

from . import logic
from .schemas import OrganizationSignupRequest, OrganizationSignupResponse


router = APIRouter(prefix="/public", tags=["Public Signup"])

RATE_LIMIT_SIGNUP_PER_HOUR = int(os.environ.get("RATE_LIMIT_SIGNUP_PER_HOUR", 10))


def signup_rate_limit(request: Request, response: Response):
    """Limit per IP klienta końcowego (nie per serwer landingu, który proxuje formularz)."""
    if rate_limit_utils.DISABLE_RATE_LIMIT:
        return
    limiter = rate_limit_utils._get_limiter(RATE_LIMIT_SIGNUP_PER_HOUR, 3600)
    remaining, reset_epoch = limiter.hit(f"organization_signup:{logic.client_ip(request)}")
    response.headers.setdefault("X-RateLimit-Limit", str(RATE_LIMIT_SIGNUP_PER_HOUR))
    response.headers.setdefault("X-RateLimit-Remaining", str(max(0, remaining)))
    response.headers.setdefault("X-RateLimit-Reset", str(reset_epoch))


@router.post(
    "/organization-signup",
    response_model=OrganizationSignupResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(signup_rate_limit)],
)
def organization_signup(
    data: OrganizationSignupRequest,
    request: Request,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    return logic.signup_organization(data, request, db, background_tasks)
