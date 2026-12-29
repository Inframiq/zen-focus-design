import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    conversation_id: uuid.UUID | None = None


class CoachTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=4000)


class CoachRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    history: list[CoachTurn] = Field(default=[], max_length=60)


class CoachResponse(BaseModel):
    message: str
    ai_messages_used_today: int | None  # None = unlimited plan
    ai_messages_limit: int | None


class ReportRequest(BaseModel):
    source: Literal["coach", "unlock"]
    reason: Literal["offensive", "harmful", "other"]
    content: str = Field(min_length=1, max_length=4000)


class MessageResponse(BaseModel):
    id: uuid.UUID
    role: str
    content: str
    created_at: datetime

    model_config = {"from_attributes": True}


class ConversationResponse(BaseModel):
    id: uuid.UUID
    title: str | None
    created_at: datetime
    updated_at: datetime
    messages: list[MessageResponse] = []

    model_config = {"from_attributes": True}


class ConversationListItem(BaseModel):
    id: uuid.UUID
    title: str | None
    created_at: datetime
    updated_at: datetime
    last_message: str | None = None

    model_config = {"from_attributes": True}
