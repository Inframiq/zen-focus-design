import logging
import uuid

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from redis.asyncio import Redis

from app.models.screen_time import ScreenTimeReport, AppUsageEntry
from app.models.ai_conversation import AIConversation, AIMessage
from app.schemas.usage import UsageReportRequest, UsageReportResponse, InterventionDecision
from app.agents.intervention_agent import InterventionAgent
from app.core.features import within_daily_ai_budget
from app.services.progress_service import get_focus_totals
from app.utils.timezone import local_day_bounds, today_in_tz

INTERVENTION_COOLDOWN_SECONDS = 1200  # 20 minutes
MAX_DECISIONS = 300  # per user and day: one report every 5 minutes

logger = logging.getLogger(__name__)


async def process_usage_report(
    db: AsyncSession,
    redis: Redis,
    user_id: uuid.UUID,
    payload: UsageReportRequest,
    discipline_mode: str,
    timezone_name: str,
) -> UsageReportResponse:
    no_intervention = InterventionDecision(
        should_intervene=False, urgency="none",
        notification_title="", notification_body="",
        coach_preload_message="", conversation_id=None,
    )

    # 1. Persist report
    total_social = sum(a.foreground_minutes for a in payload.apps if a.is_social)
    report = ScreenTimeReport(
        user_id=user_id,
        platform=payload.platform,
        reported_at=payload.reported_at,
        window_minutes=payload.window_minutes,
        total_social_minutes=total_social,
    )
    db.add(report)
    await db.flush()

    for app in payload.apps:
        db.add(AppUsageEntry(report_id=report.id, **app.model_dump()))
    await db.commit()

    # 2. Check cooldown — skip AI call entirely if in cooldown
    cooldown_key = f"intervention_cooldown:{user_id}"
    if await redis.get(cooldown_key):
        return UsageReportResponse(report_id=report.id, intervention=no_intervention)

    # 3. Load rolling 15-min context (last 3 reports)
    rolling_result = await db.execute(
        select(ScreenTimeReport)
        .where(ScreenTimeReport.user_id == user_id)
        .order_by(ScreenTimeReport.reported_at.desc())
        .limit(3)
    )
    rolling = rolling_result.scalars().all()
    rolling_social = sum(r.total_social_minutes for r in rolling)

    # 4. Today's focus minutes
    start, end = local_day_bounds(timezone_name, today_in_tz(timezone_name))
    focus_minutes_today, _, _ = await get_focus_totals(db, user_id, start, end)

    # 5. Build agent context
    context = {
        "current_window": {
            "platform": payload.platform,
            "window_minutes": payload.window_minutes,
            "total_social_minutes": total_social,
            "apps": [a.model_dump() for a in payload.apps],
        },
        "rolling_15min_social_minutes": rolling_social,
        "discipline_mode": discipline_mode,
        "focus_minutes_today": focus_minutes_today,
    }

    # 6. Call intervention agent
    if not await within_daily_ai_budget(user_id, "usage", MAX_DECISIONS, redis):
        return UsageReportResponse(report_id=report.id, intervention=no_intervention)
    try:
        decision = InterventionDecision.model_validate(await InterventionAgent().decide(context))
    except Exception:
        logger.exception("Intervention decision failed")
        decision = no_intervention

    if not decision.should_intervene:
        return UsageReportResponse(report_id=report.id, intervention=no_intervention)

    # 7. Pre-seed conversation so the monk message appears instantly on tap
    conv = AIConversation(user_id=user_id, title="Monk Intervention")
    db.add(conv)
    await db.flush()
    db.add(AIMessage(
        conversation_id=conv.id,
        role="assistant",
        content=decision.coach_preload_message,
    ))
    await db.commit()

    # 8. Set cooldown to prevent rapid re-intervention
    await redis.setex(cooldown_key, INTERVENTION_COOLDOWN_SECONDS, "1")

    decision.conversation_id = conv.id
    return UsageReportResponse(report_id=report.id, intervention=decision)
