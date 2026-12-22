from datetime import date

from app.utils.scoring import (
    calculate_daily_score,
    calculate_weekly_rolling_average,
    calculate_streak,
    get_ladder_levels,
    get_current_level,
)


class TestDailyScore:
    def test_perfect_score(self):
        result = calculate_daily_score(120, 4, 4, 0, "balanced")
        assert result["total_score"] == 100
        assert result["focus_component"] == 40.0
        assert result["habit_component"] == 40.0
        assert result["distraction_component"] == 20.0

    def test_no_activity(self):
        result = calculate_daily_score(0, 0, 4, 0, "balanced")
        assert result["total_score"] == 20  # 0 + 0 + 20 distraction

    def test_focus_capped_at_40(self):
        result = calculate_daily_score(200, 0, 1, 0, "balanced")
        assert result["focus_component"] == 40.0

    def test_distraction_penalty_gentle(self):
        result = calculate_daily_score(0, 0, 0, 5, "gentle")
        assert result["distraction_component"] == 15.0  # 20 - 5*1

    def test_distraction_penalty_strict(self):
        result = calculate_daily_score(0, 0, 0, 5, "strict")
        assert result["distraction_component"] == 5.0  # 20 - 5*3

    def test_distraction_component_floor_zero(self):
        result = calculate_daily_score(0, 0, 0, 100, "strict")
        assert result["distraction_component"] == 0.0

    def test_partial_habits(self):
        result = calculate_daily_score(0, 2, 4, 0, "balanced")
        assert result["habit_component"] == 20.0  # 2/4 * 40

    def test_habits_total_zero_guard(self):
        result = calculate_daily_score(0, 0, 0, 0, "balanced")
        assert result["total_score"] >= 0

    def test_score_bounds(self):
        for _ in range(20):
            result = calculate_daily_score(0, 0, 5, 50, "strict")
            assert 0 <= result["total_score"] <= 100


class TestRollingAverage:
    def test_empty(self):
        assert calculate_weekly_rolling_average([]) == 0.0

    def test_single(self):
        assert calculate_weekly_rolling_average([80]) == 80.0

    def test_weighted_recent_heavier(self):
        # Recent score (80) should outweigh older score (20)
        avg = calculate_weekly_rolling_average([20, 80])
        assert avg > 50.0

    def test_uniform_scores(self):
        avg = calculate_weekly_rolling_average([60, 60, 60, 60, 60, 60, 60])
        assert avg == 60.0


class TestStreak:
    def test_no_dates(self):
        result = calculate_streak([])
        assert result == {"current_streak": 0, "longest_streak": 0}

    def test_streak_broken(self):
        result = calculate_streak(["2026-03-01", "2026-03-02", "2026-03-10"])
        assert result["longest_streak"] >= 2

    def test_streak_survives_until_today_is_over(self):
        today = date(2026, 3, 10)
        result = calculate_streak(["2026-03-08", "2026-03-09"], today=today)
        assert result["current_streak"] == 2

    def test_streak_ends_after_a_missed_day(self):
        result = calculate_streak(["2026-03-07", "2026-03-08"], today=date(2026, 3, 10))
        assert result["current_streak"] == 0

    def test_duplicates_handled(self):
        result = calculate_streak(["2026-03-10", "2026-03-10", "2026-03-09"])
        assert result["longest_streak"] == 2


class TestLadder:
    def test_novice(self):
        level = get_current_level(0)
        assert level["name"] == "Novice"
        assert level["is_current"] is True

    def test_master(self):
        level = get_current_level(95)
        assert level["name"] == "Master"

    def test_all_levels_returned(self):
        levels = get_ladder_levels(70)
        assert len(levels) == 5
        current = [l for l in levels if l["is_current"]]
        assert len(current) == 1
        assert current[0]["name"] == "Adept"

    def test_unlocked_flags(self):
        levels = get_ladder_levels(55)
        for lvl in levels:
            if lvl["min_score"] <= 55:
                assert lvl["is_unlocked"] is True
            else:
                assert lvl["is_unlocked"] is False
