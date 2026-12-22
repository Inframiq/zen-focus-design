from datetime import date, timedelta
from typing import Literal


LADDER_LEVELS = [
    {"level": 1, "name": "Novice", "min_score": 0, "max_score": 39},
    {"level": 2, "name": "Apprentice", "min_score": 40, "max_score": 54},
    {"level": 3, "name": "Practitioner", "min_score": 55, "max_score": 69},
    {"level": 4, "name": "Adept", "min_score": 70, "max_score": 84},
    {"level": 5, "name": "Master", "min_score": 85, "max_score": 100},
]

PENALTY_MAP: dict[str, float] = {"gentle": 1.0, "balanced": 2.0, "strict": 3.0}


def calculate_daily_score(
    focus_minutes: int,
    habits_completed: int,
    habits_total: int,
    distraction_count: int,
    discipline_mode: Literal["gentle", "balanced", "strict"] = "balanced",
) -> dict:
    penalty = PENALTY_MAP.get(discipline_mode, 2.0)

    focus_component = min(focus_minutes / 120.0 * 40.0, 40.0)
    habit_component = (habits_completed / max(habits_total, 1)) * 40.0
    distraction_component = max(20.0 - distraction_count * penalty, 0.0)

    total = round(focus_component + habit_component + distraction_component)
    total = min(max(total, 0), 100)

    return {
        "total_score": total,
        "focus_component": round(focus_component, 2),
        "habit_component": round(habit_component, 2),
        "distraction_component": round(distraction_component, 2),
    }


def calculate_weekly_rolling_average(scores: list[int]) -> float:
    """Linearly weighted average — more recent days have higher weight."""
    if not scores:
        return 0.0
    n = len(scores)
    weights = list(range(1, n + 1))
    weighted_sum = sum(s * w for s, w in zip(scores, weights))
    return round(weighted_sum / sum(weights), 1)


def calculate_streak(activity_dates: list[str], today: date | None = None) -> dict:
    """
    Given a list of ISO date strings (any order), returns current + longest streak.
    A streak requires consecutive calendar days. It still counts if today has
    no activity yet, and ends once a whole day has been missed.
    """
    if not activity_dates:
        return {"current_streak": 0, "longest_streak": 0}

    unique_dates = sorted({date.fromisoformat(d) for d in activity_dates})
    today = today or date.today()

    # Walk back from today, or from yesterday if today has no activity yet
    date_set = set(unique_dates)
    check = today if today in date_set else today - timedelta(days=1)
    current = 0
    while check in date_set:
        current += 1
        check -= timedelta(days=1)

    # Longest streak
    longest = 0
    streak = 1
    for i in range(1, len(unique_dates)):
        delta = (unique_dates[i] - unique_dates[i - 1]).days
        if delta == 1:
            streak += 1
            longest = max(longest, streak)
        elif delta > 1:
            streak = 1
    longest = max(longest, streak, current)

    return {"current_streak": current, "longest_streak": longest}


def get_ladder_levels(current_score: int) -> list[dict]:
    result = []
    current_level = None
    for lvl in LADDER_LEVELS:
        if lvl["min_score"] <= current_score <= lvl["max_score"]:
            current_level = lvl["level"]
            break

    for lvl in LADDER_LEVELS:
        result.append({
            **lvl,
            "is_current": lvl["level"] == current_level,
            "is_unlocked": current_score >= lvl["min_score"],
        })
    return result


def get_current_level(current_score: int) -> dict:
    for lvl in LADDER_LEVELS:
        if lvl["min_score"] <= current_score <= lvl["max_score"]:
            return {**lvl, "is_current": True, "is_unlocked": True}
    return {**LADDER_LEVELS[-1], "is_current": True, "is_unlocked": True}
