"""Environment-driven configuration shared across capability APIs."""
from __future__ import annotations

import os

# The four agentic-workflow capabilities. One API + one Foundry agent + one file-search
# vector store each.
CAPABILITIES = ("qa", "checklist", "process", "escalation")

# capability -> HTTP route segment (escalation is exposed as /api/escalate).
CAPABILITY_ROUTE = {
    "qa": "qa",
    "checklist": "checklist",
    "process": "process",
    "escalation": "escalate",
}

FOUNDRY_PROJECT_ENDPOINT = os.environ.get("FOUNDRY_PROJECT_ENDPOINT", "").strip()
FOUNDRY_MODEL_DEPLOYMENT = os.environ.get("FOUNDRY_MODEL_DEPLOYMENT", "chat").strip()

# Azure OpenAI endpoint for the live (simple chat) backend.
AZURE_OPENAI_ENDPOINT = os.environ.get("AZURE_OPENAI_ENDPOINT", "").strip()

# MOCK_AGENTS: "1" force mock, "0" force real, "auto" (default) -> mock when Foundry
# isn't configured. Mock mode lets the whole app run locally without Azure.
_MOCK = os.environ.get("MOCK_AGENTS", "auto").strip().lower()

# USE_FOUNDRY_AGENTS: "1"/"0" force, "auto" (default) -> on when a Foundry project is
# configured. When on, the live backend runs the per-capability File-Search agent
# (gpt-5-mini grounded on uploaded files); when off it falls back to simple chat.
_USE_AGENTS = os.environ.get("USE_FOUNDRY_AGENTS", "auto").strip().lower()


def use_mock() -> bool:
    if _MOCK in ("1", "true", "yes"):
        return True
    if _MOCK in ("0", "false", "no"):
        return False
    return not FOUNDRY_PROJECT_ENDPOINT  # auto


def use_foundry_agents() -> bool:
    if _USE_AGENTS in ("1", "true", "yes"):
        return True
    if _USE_AGENTS in ("0", "false", "no"):
        return False
    return bool(FOUNDRY_PROJECT_ENDPOINT)  # auto


def agent_id(capability: str) -> str:
    """Pinned agent id for a capability from the AGENT_ID_<CAP> app setting, or ''."""
    return os.environ.get(f"AGENT_ID_{capability.upper()}", "").strip()


def backend_mode() -> str:
    return "mock" if use_mock() else "live"
