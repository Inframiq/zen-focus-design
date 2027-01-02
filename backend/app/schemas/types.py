"""Field types that match the sizes of the database columns."""
import re
from typing import Annotated

from pydantic import AfterValidator, StringConstraints


def _time_of_day(value: str) -> str:
    if not re.fullmatch(r"([01]?\d|2[0-3]):[0-5]\d", value.strip()):
        raise ValueError("Use a time such as 09:00")
    return value.strip().zfill(5)


TimeOfDay = Annotated[str, AfterValidator(_time_of_day)]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
PushToken = Annotated[str, StringConstraints(min_length=1, max_length=500)]
# A person can't be kept locked out for explaining too much, so this is cut, not refused.
UnlockReason = Annotated[str, AfterValidator(lambda v: v.replace("\x00", "")[:500])]
