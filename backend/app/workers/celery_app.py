from celery import Celery
from celery.schedules import crontab
from app.core.config import settings

celery_app = Celery(
    "aimonk",
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND,
    include=["app.workers.tasks"],
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    beat_schedule={
        "nightly-score-recalculation": {
            "task": "app.workers.tasks.nightly_score_recalculation",
            "schedule": crontab(hour=0, minute=5),  # 00:05 UTC daily
        },
        "morning-notifications": {
            "task": "app.workers.tasks.send_morning_notifications",
            "schedule": crontab(hour=7, minute=0),  # 07:00 UTC — per-user timezone handled inside
        },
        "evening-notifications": {
            "task": "app.workers.tasks.send_evening_notifications",
            "schedule": crontab(hour=20, minute=0),
        },
        "aggregate-screen-time": {
            "task": "app.workers.tasks.aggregate_screen_time_to_attention_score",
            "schedule": crontab(minute=0),  # every hour
        },
    },
)
