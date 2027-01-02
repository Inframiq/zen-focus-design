"""Errors the app ran into on someone's phone. They end up in the server's log."""
import logging

from fastapi import APIRouter, Request
from pydantic import BaseModel, Field

from app.core.limiter import limiter, visitor_address

router = APIRouter()
logger = logging.getLogger("client")


class ClientError(BaseModel):
    tag: str = Field(max_length=60)
    message: str = Field(max_length=500)
    detail: str = Field(default="", max_length=4000)
    app_version: str = Field(default="", max_length=20)
    platform: str = Field(default="", max_length=40)


@router.post("/client-errors", status_code=204)
@limiter.limit("60/minute", key_func=visitor_address)
async def report_client_error(request: Request, body: ClientError):
    # repr keeps it on one line, so a sender can't fake other log entries
    logger.error(
        "app %r on %r [%r] %r %r", body.app_version, body.platform, body.tag, body.message, body.detail
    )
