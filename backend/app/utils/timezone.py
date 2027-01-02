from datetime import date, datetime, time, timedelta, timezone

import pytz


def is_valid_timezone(tz_str: str) -> bool:
    return tz_str in pytz.all_timezones_set


def _tz(tz_str: str | None):
    """Falls back to UTC so one bad stored value can't break every request."""
    return pytz.timezone(tz_str) if tz_str and is_valid_timezone(tz_str) else pytz.utc


def date_in_tz(tz_str: str | None, moment: datetime) -> date:
    return moment.astimezone(_tz(tz_str)).date()


def today_in_tz(tz_str: str | None) -> date:
    return date_in_tz(tz_str, datetime.now(timezone.utc))


def local_day_bounds(tz_str: str | None, day: date) -> tuple[datetime, datetime]:
    """UTC start (inclusive) and end (exclusive) of a calendar day in tz_str."""
    tz = _tz(tz_str)
    start = tz.localize(datetime.combine(day, time.min))
    end = tz.localize(datetime.combine(day + timedelta(days=1), time.min))
    return start.astimezone(timezone.utc), end.astimezone(timezone.utc)
