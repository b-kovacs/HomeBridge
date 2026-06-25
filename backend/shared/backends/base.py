"""Contract shared by the mock and live backends."""
from __future__ import annotations

from typing import AsyncIterator, Protocol


class AgentBackend(Protocol):
    """Streams one chat turn as Server-Sent-Event chunks.

    Implementations must emit, in order: a `meta` event (capability, thread_id,
    escalated), zero or more `token` events, an optional `citations` event, and a
    final `done` event. See shared/streaming.py for the SSE wire format.
    """

    def stream_turn(
        self,
        capability: str,
        message: str,
        thread_id: str | None,
        escalated: bool,
    ) -> AsyncIterator[str]:
        ...
