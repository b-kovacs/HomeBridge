"""Live backend — a simple streaming chat against the deployed model.

No connected resources yet: each capability is just a chat completion against the Foundry
model deployment (gpt-4o-mini) using that capability's system prompt. No agents, vector
stores, or file search — those can be layered in later (see setup_agents.py for the
file-search variant). Keyless: the Function's managed identity calls the model via AAD.
"""
from __future__ import annotations

import asyncio
import logging
import uuid
from functools import lru_cache
from typing import AsyncIterator

from .. import agents, config, escalation, knowledge
from ..streaming import sse

log = logging.getLogger("relocation.live")


@lru_cache(maxsize=1)
def _client():
    from azure.identity import DefaultAzureCredential, get_bearer_token_provider
    from openai import AzureOpenAI

    token_provider = get_bearer_token_provider(
        DefaultAzureCredential(), "https://cognitiveservices.azure.com/.default"
    )
    return AzureOpenAI(
        azure_endpoint=config.AZURE_OPENAI_ENDPOINT,
        azure_ad_token_provider=token_provider,
        api_version="2024-10-21",
    )


@lru_cache(maxsize=1)
def _agents_client():
    """Foundry AgentsClient (azure-ai-agents) — full surface: files, vector_stores, threads,
    messages, runs, create/list_agents. Used by the agent backend and scripts/setup_agents.py.
    Keyless via managed identity (cloud) / az login (local)."""
    from azure.ai.agents import AgentsClient
    from azure.identity import DefaultAzureCredential

    return AgentsClient(
        endpoint=config.FOUNDRY_PROJECT_ENDPOINT,
        credential=DefaultAzureCredential(),
    )


def _blocking_chat(messages: list[dict], queue: asyncio.Queue,
                   loop: asyncio.AbstractEventLoop) -> None:
    """Stream a chat completion, pushing token deltas onto an asyncio queue (worker thread)."""
    def put(item):
        loop.call_soon_threadsafe(queue.put_nowait, item)

    try:
        client = _client()
        stream = client.chat.completions.create(
            model=config.FOUNDRY_MODEL_DEPLOYMENT,
            messages=messages,
            stream=True,
            temperature=0.3,
        )
        for chunk in stream:
            if chunk.choices:
                delta = chunk.choices[0].delta
                if delta and delta.content:
                    put(("token", delta.content))
    except Exception as e:  # pragma: no cover - defensive
        log.exception("chat completion failed")
        put(("error", str(e)))
    finally:
        put(("end", None))


class LiveBackend:
    """Streams a plain model chat per capability (no connected resources)."""

    async def stream_turn(self, capability, message, thread_id, escalated) -> AsyncIterator[str]:
        tid = thread_id or f"live-{uuid.uuid4().hex[:8]}"
        yield sse({"type": "meta", "capability": capability, "thread_id": tid, "escalated": escalated})

        system = agents.instructions(capability)
        if escalated:
            system += f"\n\nInclude this approved disclaimer verbatim: {escalation.DISCLAIMER}"

        # Ground the answer in this capability's approved knowledge (if any), via the CONTEXT
        # section the prompts already expect. gpt-4o-mini answers from it and cites with [n].
        context = knowledge.context_block(capability)
        user_content = f"{context}\n\nQUESTION:\n{message}" if context else message
        messages = [
            {"role": "system", "content": system},
            {"role": "user", "content": user_content},
        ]

        loop = asyncio.get_running_loop()
        queue: asyncio.Queue = asyncio.Queue()
        loop.run_in_executor(None, _blocking_chat, messages, queue, loop)

        answer = ""
        while True:
            kind, payload = await queue.get()
            if kind == "token":
                answer += payload
                yield sse({"type": "token", "text": payload})
            elif kind == "error":
                yield sse({"type": "error", "message": "The model call failed; see server logs."})
            elif kind == "end":
                break

        # Surface the knowledge entries the answer referenced as citations.
        yield sse({"type": "citations", "items": knowledge.citations(capability, answer) if context else []})
        yield sse({"type": "done"})
