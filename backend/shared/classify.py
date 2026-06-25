"""Lightweight intent classifier.

Maps a single chat turn to one of the four capabilities so the single chat box can route
to the right capability API. Kept deterministic and dependency-free (rule-based) for speed
and demo predictability — it can be swapped for an LLM classifier later behind the same
`classify()` signature.

Order of precedence:
  1. Sensitive topic  -> "escalation"  (safety first; see escalation.py)
  2. Checklist intent -> "checklist"
  3. Process intent   -> "process"
  4. Default          -> "qa"
"""
from __future__ import annotations

import re

from . import escalation

_CHECKLIST_RX = re.compile(
    r"\b(checklist|check list|to-?do|todo|steps i need|what (do|should) i (need to )?(do|prepare)|"
    r"list of (steps|tasks|things)|prepare (for|my)|tasks)\b",
    re.IGNORECASE,
)

_PROCESS_RX = re.compile(
    r"\b(process|overview|how does .* work|what happens (after|when|before)|timeline|"
    r"walk me through|stages|phases|journey|end[- ]to[- ]end)\b",
    re.IGNORECASE,
)


def classify(text: str) -> dict:
    """Return {'capability': str, 'sensitive_topics': list[str], 'reason': str}."""
    topics = escalation.detect(text)
    if topics:
        return {"capability": "escalation", "sensitive_topics": topics,
                "reason": f"sensitive topic(s): {', '.join(topics)}"}

    if _CHECKLIST_RX.search(text or ""):
        return {"capability": "checklist", "sensitive_topics": [], "reason": "checklist intent"}

    if _PROCESS_RX.search(text or ""):
        return {"capability": "process", "sensitive_topics": [], "reason": "process intent"}

    return {"capability": "qa", "sensitive_topics": [], "reason": "default factual Q&A"}
