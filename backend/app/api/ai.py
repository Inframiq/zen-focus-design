import logging
import uuid

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from redis.asyncio import Redis

from app.core.database import get_db
from app.core.redis import get_redis
from app.core.limiter import limiter
from app.core.features import check_ai_message_limit, increment_ai_message_count
from app.api.deps import get_current_user
from app.models.ai_report import AIReport
from app.models.user import User
from app.schemas.ai import ChatRequest, ReportRequest, CoachRequest, CoachResponse, ConversationResponse, ConversationListItem
from app.agents.coaching_agent import CoachingAgent
from app.services import ai_service

router = APIRouter()
logger = logging.getLogger(__name__)


@router.post("/coach", response_model=CoachResponse)
@limiter.limit("10/minute")
async def coach(
    request: Request,
    body: CoachRequest,
    current_user: User = Depends(get_current_user),
    redis: Redis = Depends(get_redis),
    usage: dict = Depends(check_ai_message_limit),
):
    """One coach reply. The phone keeps the chat history; nothing is stored here."""
    try:
        reply = await CoachingAgent().chat([t.model_dump() for t in body.history], body.message)
    except Exception:
        logger.exception("Coach reply failed")
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "The coach is unavailable right now.")

    # Counted only after a reply, so failures don't use up a free message.
    used = None if usage["is_pro"] else await increment_ai_message_count(str(current_user.id), redis)
    return {"message": reply, "ai_messages_used_today": used, "ai_messages_limit": usage["limit"]}


@router.post("/report", status_code=204)
@limiter.limit("10/minute")
async def report_reply(
    request: Request,
    body: ReportRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """A user flagged an AI reply. Google Play requires this for AI chat."""
    db.add(AIReport(user_id=current_user.id, **body.model_dump()))
    await db.commit()
    logger.warning("AI reply reported: source=%s reason=%s", body.source, body.reason)


@router.post("/chat")
@limiter.limit("10/minute")
async def chat(
    request: Request,
    body: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
    usage: dict = Depends(check_ai_message_limit),  # enforces free tier daily cap
):
    accept = request.headers.get("accept", "")

    if "text/event-stream" in accept:
        async def event_generator():
            async for chunk in ai_service.stream_chat(
                db, current_user.id, body.message, body.conversation_id, redis
            ):
                yield f"data: {chunk}\n\n"
            # Count message after stream completes
            if not usage["is_pro"]:
                await increment_ai_message_count(str(current_user.id), redis)

        return StreamingResponse(event_generator(), media_type="text/event-stream")

    # Non-streaming fallback
    from app.services.ai_service import get_or_create_conversation, get_behavior_context, _persist_messages
    from sqlalchemy import select
    from app.models.ai_conversation import AIMessage

    conv = await get_or_create_conversation(db, current_user.id, body.conversation_id)
    await db.commit()

    result = await db.execute(
        select(AIMessage).where(AIMessage.conversation_id == conv.id).order_by(AIMessage.created_at)
    )
    history = [{"role": m.role, "content": m.content} for m in result.scalars().all()]

    behavior_context = await get_behavior_context(db, current_user.id, redis)
    agent = CoachingAgent()
    response = await agent.chat(history, body.message, behavior_context)
    await _persist_messages(db, conv.id, body.message, response)

    if not usage["is_pro"]:
        new_count = await increment_ai_message_count(str(current_user.id), redis)
    else:
        new_count = None

    return {
        "message": response,
        "conversation_id": str(conv.id),
        "ai_messages_used_today": new_count,
        "ai_messages_limit": usage["limit"],
    }


@router.get("/conversations", response_model=list[ConversationListItem])
async def list_conversations(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await ai_service.get_conversations(db, current_user.id)


@router.get("/conversations/{conversation_id}", response_model=ConversationResponse)
async def get_conversation(
    conversation_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy import select
    from sqlalchemy.orm import selectinload
    from app.models.ai_conversation import AIConversation

    result = await db.execute(
        select(AIConversation)
        .where(AIConversation.id == conversation_id, AIConversation.user_id == current_user.id)
        .options(selectinload(AIConversation.messages))
    )
    conv = result.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")

    return conv


@router.delete("/conversations/{conversation_id}", status_code=204)
async def delete_conversation(
    conversation_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await ai_service.delete_conversation(db, current_user.id, conversation_id)
