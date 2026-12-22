import uuid
import json
import logging
from datetime import date, timedelta
from typing import AsyncGenerator

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from redis.asyncio import Redis

from app.models.ai_conversation import AIConversation, AIMessage
from app.models.attention_score import AttentionScore
from app.models.focus_session import FocusSession
from app.models.habit_log import HabitLog
from app.models.user import User
from app.agents.behavior_analysis_agent import BehaviorAnalysisAgent
from app.agents.coaching_agent import CoachingAgent

logger = logging.getLogger(__name__)

BEHAVIOR_CACHE_TTL = 3600  # 1 hour


async def get_or_create_conversation(
    db: AsyncSession, user_id: uuid.UUID, conversation_id: uuid.UUID | None
) -> AIConversation:
    if conversation_id:
        result = await db.execute(
            select(AIConversation).where(
                AIConversation.id == conversation_id,
                AIConversation.user_id == user_id,
            )
        )
        conv = result.scalar_one_or_none()
        if conv:
            return conv

    conv = AIConversation(user_id=user_id)
    db.add(conv)
    await db.flush()
    return conv


async def get_behavior_context(
    db: AsyncSession, user_id: uuid.UUID, redis: Redis
) -> dict | None:
    cache_key = f"behavior:{user_id}"
    cached = await redis.get(cache_key)
    if cached:
        return json.loads(cached)

    # Fetch 7-day stats
    since = date.today() - timedelta(days=7)
    scores_result = await db.execute(
        select(AttentionScore).where(
            AttentionScore.user_id == user_id,
            AttentionScore.calculation_date >= since,
        ).order_by(AttentionScore.calculation_date)
    )
    scores = scores_result.scalars().all()

    stats = {
        "attention_scores": [{"date": str(s.calculation_date), "score": s.total_score} for s in scores],
        "avg_focus_minutes": sum(s.focus_minutes for s in scores) / max(len(scores), 1),
        "avg_distraction_count": sum(s.distraction_count for s in scores) / max(len(scores), 1),
        "avg_habit_rate": sum(
            s.habits_completed / max(s.habits_total, 1) for s in scores
        ) / max(len(scores), 1),
    }

    try:
        agent = BehaviorAnalysisAgent()
        context = await agent.analyze(stats)
        await redis.setex(cache_key, BEHAVIOR_CACHE_TTL, json.dumps(context))
        return context
    except Exception:
        return None


async def stream_chat(
    db: AsyncSession,
    user_id: uuid.UUID,
    message: str,
    conversation_id: uuid.UUID | None,
    redis: Redis,
) -> AsyncGenerator[str, None]:
    conv = await get_or_create_conversation(db, user_id, conversation_id)
    await db.commit()

    # Load history
    result = await db.execute(
        select(AIMessage)
        .where(AIMessage.conversation_id == conv.id)
        .order_by(AIMessage.created_at)
    )
    history = [{"role": m.role, "content": m.content} for m in result.scalars().all()]

    behavior_context = await get_behavior_context(db, user_id, redis)

    agent = CoachingAgent()
    full_response = []

    async for chunk in agent.stream_chat(history, message, behavior_context):
        full_response.append(chunk)
        yield json.dumps({"chunk": chunk, "done": False, "conversation_id": str(conv.id)})

    full_text = "".join(full_response)

    # Awaited: a detached task could outlive the request's database session.
    await _persist_messages(db, conv.id, message, full_text)

    yield json.dumps({"chunk": "", "done": True, "conversation_id": str(conv.id)})


async def _persist_messages(db: AsyncSession, conversation_id: uuid.UUID, user_msg: str, assistant_msg: str):
    try:
        db.add(AIMessage(conversation_id=conversation_id, role="user", content=user_msg))
        db.add(AIMessage(conversation_id=conversation_id, role="assistant", content=assistant_msg))
        await db.commit()
    except Exception:
        logger.exception("Could not save chat messages")
        await db.rollback()


async def get_conversations(db: AsyncSession, user_id: uuid.UUID) -> list[AIConversation]:
    result = await db.execute(
        select(AIConversation)
        .where(AIConversation.user_id == user_id)
        .order_by(AIConversation.updated_at.desc())
    )
    return result.scalars().all()


async def get_conversation(db: AsyncSession, user_id: uuid.UUID, conversation_id: uuid.UUID) -> AIConversation | None:
    result = await db.execute(
        select(AIConversation).where(
            AIConversation.id == conversation_id,
            AIConversation.user_id == user_id,
        )
    )
    return result.scalar_one_or_none()


async def delete_conversation(db: AsyncSession, user_id: uuid.UUID, conversation_id: uuid.UUID):
    conv = await get_conversation(db, user_id, conversation_id)
    if conv:
        await db.delete(conv)
        await db.commit()
