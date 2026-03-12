from datetime import datetime, timezone
import pytz


def now_in_tz(tz_str: str) -> datetime:
    tz = pytz.timezone(tz_str)
    return datetime.now(tz)


def today_in_tz(tz_str: str):
    return now_in_tz(tz_str).date()


def utc_to_local(dt: datetime, tz_str: str) -> datetime:
    tz = pytz.timezone(tz_str)
    return dt.astimezone(tz)
