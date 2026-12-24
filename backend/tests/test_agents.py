from types import SimpleNamespace

import pytest
from unittest.mock import AsyncMock, patch
from app.agents.behavior_analysis_agent import BehaviorAnalysisAgent
from app.agents.coaching_agent import CoachingAgent
from app.agents.reflection_agent import ReflectionAgent
from app.agents.planning_agent import PlanningAgent


MOCK_BEHAVIOR = {
    "focus_trend": "improving",
    "habit_consistency": "high",
    "primary_distraction_pattern": "social media",
    "strengths": ["consistent morning sessions"],
    "areas_for_improvement": ["afternoon focus"],
    "recommended_session_duration": 25,
    "momentum_score": 0.75,
    "coaching_tone": "encouraging",
}


@pytest.mark.asyncio
async def test_behavior_analysis_returns_dict():
    agent = BehaviorAnalysisAgent()
    import json
    with patch.object(agent, "complete", AsyncMock(return_value=json.dumps(MOCK_BEHAVIOR))):
        result = await agent.analyze({"some": "stats"})
        assert result["focus_trend"] == "improving"
        assert "strengths" in result


@pytest.mark.asyncio
async def test_behavior_analysis_handles_malformed_json():
    agent = BehaviorAnalysisAgent()
    with patch.object(agent, "complete", AsyncMock(return_value="not json at all")):
        result = await agent.analyze({})
        assert "focus_trend" in result  # fallback dict


@pytest.mark.asyncio
async def test_coaching_agent_chat():
    agent = CoachingAgent()
    with patch.object(agent, "complete", AsyncMock(return_value="Discipline is built in silence.")):
        result = await agent.chat([], "How do I stay focused?", MOCK_BEHAVIOR)
        assert isinstance(result, str)
        assert len(result) > 0


@pytest.mark.asyncio
async def test_coaching_agent_stream():
    agent = CoachingAgent()

    async def mock_stream(messages):
        for word in ["Be", " present."]:
            yield word

    with patch.object(agent, "stream", mock_stream):
        chunks = []
        async for chunk in agent.stream_chat([], "Focus tip?"):
            chunks.append(chunk)
        assert "".join(chunks) == "Be present."


@pytest.mark.asyncio
async def test_reflection_agent():
    agent = ReflectionAgent()
    with patch.object(agent, "complete", AsyncMock(return_value="Distraction is a habit of avoidance. Rest when needed.")):
        insight = await agent.generate_insight({"mood_score": 3}, [])
        assert isinstance(insight, str)


@pytest.mark.asyncio
async def test_planning_agent_returns_dict():
    agent = PlanningAgent()
    plan = {
        "focus_blocks": [{"time": "09:00", "duration": 25, "activity": "Deep work"}],
        "habit_schedule": [],
        "daily_intention": "Show up.",
        "estimated_attention_score": 70,
    }
    import json
    with patch.object(agent, "complete", AsyncMock(return_value=json.dumps(plan))):
        result = await agent.generate_plan({}, ["Reading", "Exercise"], "balanced")
        assert "focus_blocks" in result
        assert result["estimated_attention_score"] == 70


async def test_claude_reply_skips_thinking_and_sends_no_temperature():
    agent = CoachingAgent()
    create = AsyncMock(return_value=SimpleNamespace(
        content=[SimpleNamespace(type="thinking", thinking=""), SimpleNamespace(type="text", text="Wait ten seconds.")],
        stop_reason="end_turn",
    ))
    with patch.object(agent, "_client", SimpleNamespace(messages=SimpleNamespace(create=create))):
        assert await agent.chat([], "I keep opening Instagram") == "Wait ten seconds."
    assert "temperature" not in create.call_args.kwargs


async def test_claude_reply_without_text_is_an_error():
    agent = CoachingAgent()
    create = AsyncMock(return_value=SimpleNamespace(content=[], stop_reason="refusal"))
    with patch.object(agent, "_client", SimpleNamespace(messages=SimpleNamespace(create=create))):
        with pytest.raises(RuntimeError):
            await agent.chat([], "hello")
