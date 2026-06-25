"""Deterministic: the factory picks the agent vs simple-chat backend, and the QA data parses."""
import json
from pathlib import Path

from shared import backends, config

_REPO = Path(__file__).resolve().parents[2]


def _reset():
    backends.set_mode(None)
    backends._instances.clear()


def test_agent_backend_when_live_and_agents_configured(monkeypatch):
    monkeypatch.setattr(config, "use_foundry_agents", lambda: True)
    backends.set_mode("live")
    backends._instances.clear()
    try:
        assert type(backends.get_backend()).__name__ == "AgentBackend"
    finally:
        _reset()


def test_simple_chat_backend_when_agents_off(monkeypatch):
    monkeypatch.setattr(config, "use_foundry_agents", lambda: False)
    backends.set_mode("live")
    backends._instances.clear()
    try:
        assert type(backends.get_backend()).__name__ == "LiveBackend"
    finally:
        _reset()


def test_mock_backend_unaffected(monkeypatch):
    monkeypatch.setattr(config, "use_foundry_agents", lambda: True)
    backends.set_mode("mock")
    backends._instances.clear()
    try:
        assert type(backends.get_backend()).__name__ == "MockBackend"
    finally:
        _reset()


def test_qa_docs_json_parses_and_matches_shape():
    docs = json.loads((_REPO / "data" / "qa" / "docs.json").read_text(encoding="utf-8"))
    assert len(docs) >= 10
    assert all({"id", "title", "content", "source", "updated"} <= set(d) for d in docs)
    assert any("GKV" in d["title"] or "GKV" in d["content"] for d in docs)
