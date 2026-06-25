"""Backend selection.

A single seam between the API layer and the two interchangeable implementations:

  * mock  — canned, offline; used to verify API routing and to develop the frontend
            without the cloud round-trip. Does NOT call any Azure service.
  * live  — real Microsoft Foundry agents grounded on Azure AI Search.

The default mode comes from configuration (see config.use_mock()), but it can be
overridden at runtime via set_mode() (used by the /api/mode endpoint, e.g. a toggle
button in the UI). The override is process-local — fine for local dev and demos; in a
multi-instance cloud deployment, set the mode via the MOCK_AGENTS app setting instead.

Implementations are imported lazily and cached per mode, so mock mode never needs the
live SDKs loaded.
"""
from __future__ import annotations

from .. import config
from .base import AgentBackend

# None -> follow config; otherwise a forced "mock" / "live".
_override: str | None = None
# mode -> cached backend instance.
_instances: dict[str, AgentBackend] = {}

VALID_MODES = ("mock", "live")


def current_mode() -> str:
    """The mode in effect right now (runtime override wins over config)."""
    return _override or config.backend_mode()


def set_mode(mode: str | None) -> str:
    """Override the active mode. Pass None to revert to configuration. Returns the new mode."""
    global _override
    if mode is not None and mode not in VALID_MODES:
        raise ValueError(f"mode must be one of {VALID_MODES} or None")
    _override = mode
    return current_mode()


def get_backend() -> AgentBackend:
    mode = current_mode()
    backend = _instances.get(mode)
    if backend is None:
        if mode == "mock":
            from .mock import MockBackend

            backend = MockBackend()
        elif config.use_foundry_agents():
            # Live + Foundry agents configured: run the per-capability File-Search agent
            # (gpt-5-mini, grounded on files uploaded to Azure).
            from .agent import AgentBackend as _AgentBackend

            backend = _AgentBackend()
        else:
            # Live without agents: simple chat + inline knowledge grounding (fallback).
            from .live import LiveBackend

            backend = LiveBackend()
        _instances[mode] = backend
    return backend
