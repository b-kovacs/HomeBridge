"""Per-capability agent specs: stable name, instructions, and bound file-search store.

Each capability is its own Foundry agent over its own file-search vector store.
Instructions live as markdown in backend/prompts/ so non-engineers can tune behaviour.
"""
from __future__ import annotations

import os
from functools import lru_cache

from . import config

_PROMPT_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "prompts")

# Agents are named deterministically so setup/runtime can get-or-create by name
# (idempotent — no duplicate agents across deploys).
AGENT_NAME_PREFIX = "relocation"


def agent_name(capability: str) -> str:
    return f"{AGENT_NAME_PREFIX}-{capability}"


def vector_store_name(capability: str) -> str:
    return f"{AGENT_NAME_PREFIX}-{capability}-kb"


@lru_cache(maxsize=len(config.CAPABILITIES))
def instructions(capability: str) -> str:
    path = os.path.join(_PROMPT_DIR, f"{capability}.md")
    with open(path, encoding="utf-8") as f:
        return f.read().strip()


def spec(capability: str) -> dict:
    return {
        "capability": capability,
        "name": agent_name(capability),
        "vector_store": vector_store_name(capability),
        "model": config.FOUNDRY_MODEL_DEPLOYMENT,
    }


def all_specs() -> list[dict]:
    return [spec(c) for c in config.CAPABILITIES]
