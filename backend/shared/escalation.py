"""Sensitive-topic detection and approved disclaimer wording.

Runs as a guard on every chat turn: if a message hits a sensitive topic, the turn is
routed to the escalation capability and the disclaimer is shown, regardless of the
classifier's first guess.
"""
from __future__ import annotations

import re

# Approved disclaimer text. In production this should be sourced from HR-approved
# content (data/escalation/*) rather than hard-coded.
DISCLAIMER = (
    "⚠️ This touches a legal, tax, immigration, contract, or personal-HR topic. "
    "I can't give final advice on these. Please contact your HR relocation team or the "
    "relevant official authority for guidance specific to your situation."
)

# Sensitive topic -> trigger patterns. Word-boundary regexes, case-insensitive.
_TOPIC_PATTERNS = {
    "immigration": r"\b(visa|visas|residence permit|blue ?card|immigration|work permit|aufenthaltstitel|niederlassung)\b",
    "tax": r"\b(tax|taxes|taxation|income tax|church tax|steuer|tax class|steuerklasse|wage tax)\b",
    "legal": r"\b(legal|lawyer|attorney|liability|sue|lawsuit|court|notary)\b",
    "contract": r"\b(contract|employment agreement|notice period|termination|severance|probation clause|salary negotiation|compensation package)\b",
    "personal_hr": r"\b(my salary|my pay|my bonus|my contract|my visa|my case|my family|dependent|spouse visa|parental leave|sick leave entitlement)\b",
}

_COMPILED = {topic: re.compile(pat, re.IGNORECASE) for topic, pat in _TOPIC_PATTERNS.items()}


def detect(text: str) -> list[str]:
    """Return the list of sensitive topics matched in `text` (possibly empty)."""
    if not text:
        return []
    return [topic for topic, rx in _COMPILED.items() if rx.search(text)]


def is_sensitive(text: str) -> bool:
    return bool(detect(text))
