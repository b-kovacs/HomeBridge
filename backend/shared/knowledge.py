"""Lightweight grounding knowledge for the live backend.

Each capability may have an approved knowledge file at ``backend/knowledge/{capability}.md``
containing numbered entries in the form ``[n] Title: text``. The live backend injects this as
the CONTEXT the capability prompts already expect, and emits the referenced entries as
citations. This is the no-Azure-Search grounding path — swap in file search / Azure AI Search
later without changing the prompt contract.
"""
from __future__ import annotations

import os
import re
from functools import lru_cache

_KB_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "knowledge")
_ENTRY = re.compile(r"^\[(\d+)\]\s*([^:\n]+):\s*(.+)$", re.M)


@lru_cache(maxsize=16)
def _raw(capability: str) -> str:
    try:
        with open(os.path.join(_KB_DIR, f"{capability}.md"), encoding="utf-8") as f:
            return f.read().strip()
    except FileNotFoundError:
        return ""


@lru_cache(maxsize=16)
def entries(capability: str) -> tuple:
    """Parsed knowledge entries as ({"n", "title", "content"}, ...)."""
    return tuple(
        {"n": int(n), "title": t.strip(), "content": c.strip()}
        for n, t, c in _ENTRY.findall(_raw(capability))
    )


def has(capability: str) -> bool:
    return bool(entries(capability))


def context_block(capability: str) -> str:
    """The CONTEXT string to prepend to the user message, or '' if no knowledge."""
    raw = _raw(capability)
    if not raw:
        return ""
    return "CONTEXT (approved knowledge — answer using ONLY this; cite facts with [n]):\n" + raw


def citations(capability: str, answer: str) -> list:
    """Knowledge entries the answer referenced (by [n]), shaped for the source panel."""
    used = {int(x) for x in re.findall(r"\[(\d+)\]", answer or "")}
    return [
        {"n": e["n"], "title": e["title"], "source": f"{capability}-knowledge",
         "updated": "2025", "content": e["content"]}
        for e in entries(capability)
        if e["n"] in used
    ]
