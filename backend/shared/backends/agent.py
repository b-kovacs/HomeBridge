"""Foundry agent backend — runs the per-capability File-Search agent (gpt-5-mini).

Each capability has its own Foundry agent (created by scripts/setup_agents.py) whose
FileSearchTool is bound to a vector store built from data/<capability>/docs.json uploaded as a
file in Azure. This backend creates a thread, posts the user turn, streams the agent run, and
emits the file-citation annotations as the SSE ``citations`` event.

The agents SDK is synchronous, so the run streams on a worker thread that pushes events onto an
asyncio queue (same pattern as the simple-chat LiveBackend). gpt-5-mini is a reasoning model —
no temperature is passed.

Preview SDKs (azure-ai-projects 2.0.0b1 / azure-ai-agents); validated end-to-end on redeploy.
"""
from __future__ import annotations

import asyncio
import logging
import uuid
from typing import AsyncIterator

from .. import agents, config, escalation
from ..streaming import sse
from . import live

log = logging.getLogger("relocation.agent")

# capability -> resolved agent id (cached across warm invocations).
_AGENT_IDS: dict[str, str] = {}


def _resolve_agent_id(capability: str) -> str:
    """Pinned AGENT_ID_<CAP>, else get-by-name from the project. Cached."""
    if capability in _AGENT_IDS:
        return _AGENT_IDS[capability]
    pinned = config.agent_id(capability)
    if pinned:
        _AGENT_IDS[capability] = pinned
        return pinned
    name = agents.agent_name(capability)
    client = live._agents_client()
    for a in client.list_agents():
        if getattr(a, "name", None) == name:
            _AGENT_IDS[capability] = a.id
            return a.id
    raise RuntimeError(
        f"No Foundry agent for '{capability}'. Run scripts/setup_agents.py or set "
        f"AGENT_ID_{capability.upper()}."
    )


def _extract_citations(agents_client, thread_id: str, capability: str) -> list:
    """Best-effort file-citation extraction from the latest assistant message."""
    items, seen = [], {}
    try:
        msgs = agents_client.messages.list(thread_id=thread_id, order="desc")
        for msg in msgs:
            if getattr(msg, "role", None) != "assistant":
                continue
            for tm in getattr(msg, "text_messages", []) or []:
                for ann in getattr(tm.text, "annotations", []) or []:
                    fc = getattr(ann, "file_citation", None)
                    if not fc:
                        continue
                    fid = getattr(fc, "file_id", None)
                    if fid in seen:
                        continue
                    n = len(seen) + 1
                    seen[fid] = n
                    title = "Source"
                    try:
                        title = agents_client.files.get(fid).filename
                    except Exception:
                        pass
                    items.append({
                        "n": n, "title": title, "source": f"{capability}-kb",
                        "content": getattr(fc, "quote", "") or getattr(ann, "text", ""),
                    })
            break  # newest assistant message only
    except Exception as e:  # pragma: no cover - defensive
        log.warning("citation extraction failed: %s", e)
    return items


def _run_agent(agent_id, thread_id, message, extra, capability, queue, loop) -> None:
    """Stream an agent run on a worker thread, pushing events onto the asyncio queue."""
    def put(item):
        loop.call_soon_threadsafe(queue.put_nowait, item)

    try:
        from azure.ai.agents.models import MessageDeltaChunk

        ac = live._agents_client()
        ac.messages.create(thread_id=thread_id, role="user", content=message)
        kwargs = {"thread_id": thread_id, "agent_id": agent_id}
        if extra:
            kwargs["additional_instructions"] = extra
        with ac.runs.stream(**kwargs) as stream:
            for _event_type, event_data, _func in stream:
                if isinstance(event_data, MessageDeltaChunk) and event_data.text:
                    put(("token", event_data.text))
        put(("citations", _extract_citations(ac, thread_id, capability)))
    except Exception as e:  # pragma: no cover - defensive
        log.exception("agent run failed")
        put(("error", str(e)))
    finally:
        put(("end", None))


class AgentBackend:
    """Streams a per-capability Foundry File-Search agent (gpt-5-mini, grounded on Azure files)."""

    async def stream_turn(self, capability, message, thread_id, escalated) -> AsyncIterator[str]:
        loop = asyncio.get_running_loop()

        # Resolve the agent and a thread up front (so meta carries the real thread id for
        # multi-turn). Both are quick blocking SDK calls run off the event loop.
        try:
            agent_id = await loop.run_in_executor(None, _resolve_agent_id, capability)
            if thread_id and str(thread_id).startswith("thread"):
                tid = thread_id
            else:
                tid = await loop.run_in_executor(
                    None, lambda: live._agents_client().threads.create().id
                )
        except Exception as e:
            log.exception("agent/thread setup failed")
            yield sse({"type": "meta", "capability": capability,
                       "thread_id": thread_id or f"agent-{uuid.uuid4().hex[:8]}", "escalated": escalated})
            yield sse({"type": "error", "message": f"Agent unavailable ({type(e).__name__}: {str(e)[:240]})"})
            yield sse({"type": "citations", "items": []})
            yield sse({"type": "done"})
            return

        yield sse({"type": "meta", "capability": capability, "thread_id": tid, "escalated": escalated})

        extra = (
            f"Include this approved disclaimer verbatim: {escalation.DISCLAIMER}"
            if escalated else None
        )
        queue: asyncio.Queue = asyncio.Queue()
        loop.run_in_executor(None, _run_agent, agent_id, tid, message, extra, capability, queue, loop)

        citations: list = []
        while True:
            kind, payload = await queue.get()
            if kind == "token":
                yield sse({"type": "token", "text": payload})
            elif kind == "citations":
                citations = payload
            elif kind == "error":
                yield sse({"type": "error", "message": f"Agent run failed: {str(payload)[:240]}"})
            elif kind == "end":
                break

        yield sse({"type": "citations", "items": citations})
        yield sse({"type": "done"})
