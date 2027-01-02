import uuid
from datetime import date
from pydantic import BaseModel, Field


class AttentionScoreResponse(BaseModel):
    id: uuid.UUID
    calculation_date: date
    total_score: int
    focus_component: float
    habit_component: float
    distraction_component: float
    focus_minutes: int
    habits_completed: int
    habits_total: int
    distraction_count: int

    model_config = {"from_attributes": True}


class ReportDistractionsRequest(BaseModel):
    count: int = Field(ge=0, le=10_000)  # social app opens today


class StreakResponse(BaseModel):
    current_streak: int
    longest_streak: int


class LadderLevel(BaseModel):
    level: int
    name: str
    min_score: int
    max_score: int
    is_current: bool
    is_unlocked: bool


class ProgressSummaryResponse(BaseModel):
    today_score: int
    score_delta: int  # today minus yesterday; 0 if there was no yesterday
    has_yesterday: bool
    current_streak: int
    longest_streak: int
    weekly_average: float
    weekly_focus_minutes: int
    focus_sessions_today: int
    focus_minutes_today: int
    daily_focus_goal_hours: int
    discipline_tracker: dict  # weekly habit completion grid
    current_level: LadderLevel


class AttentionHistoryPoint(BaseModel):
    date: date
    score: int
