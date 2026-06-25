"""SSE wire format shared by both backends.

Event protocol (each is one `data: <json>\n\n` line):
  {"type": "meta",      "capability": str, "thread_id": str, "escalated": bool}
  {"type": "token",     "text": str}                      # streamed answer chunks
  {"type": "citations", "items": [{"n","title","source","updated","content"}, ...]}
  {"type": "done"}
  {"type": "error",     "message": str}
"""
from __future__ import annotations

import json


def sse(obj: dict) -> str:
    """Format a dict as one SSE `data:` event."""
    return f"data: {json.dumps(obj, ensure_ascii=False)}\n\n"
