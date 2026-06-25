"""Deterministic: the mock backend streams a well-formed answer for every capability."""
import pytest

from shared import config


@pytest.mark.parametrize("capability", list(config.CAPABILITIES))
def test_mock_stream_is_well_formed(run_turn, capability):
    out = run_turn(capability, "tell me about this", escalated=(capability == "escalation"))
    assert out["error"] is None
    assert out["meta"]["capability"] == capability
    assert out["meta"]["thread_id"]
    assert len(out["text"]) > 50
    # Citations carry the referenced text (for the UI source panel).
    assert isinstance(out["citations"], list) and out["citations"]
    assert all(c.get("content") for c in out["citations"])


def test_mock_checklist_has_checkboxes(run_turn):
    out = run_turn("checklist", "new hire checklist")
    assert "[ ]" in out["text"]


def test_mock_escalation_flagged(run_turn):
    out = run_turn("escalation", "How much tax will I pay?", escalated=True)
    assert out["meta"]["escalated"] is True
