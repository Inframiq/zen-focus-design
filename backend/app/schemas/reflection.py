import uuid
from datetime import date, datetime
from pydantic import BaseModel, Field


class CreateReflectionRequest(BaseModel):
    reflection_date: date
    mood_score: int = Field(ge=1, le=5)
    energy_level: int = Field(ge=1, le=5)
    wins: str | None = Field(default=None, max_length=4000)
    challenges: str | None = Field(default=None, max_length=4000)
    intentions: str | None = Field(default=None, max_length=4000)


class ReflectionResponse(BaseModel):
    id: uuid.UUID
    reflection_date: date
    mood_score: int
    energy_level: int
    wins: str | None
    challenges: str | None
    intentions: str | None
    ai_insight: str | None
    created_at: datetime

    model_config = {"from_attributes": True}
