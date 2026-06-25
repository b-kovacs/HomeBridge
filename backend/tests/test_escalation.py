"""Deterministic: the escalation guard flags sensitive topics (and only those)."""
import pytest

from shared import escalation


@pytest.mark.parametrize(
    "text, sensitive",
    [
        ("How much income tax will I pay?", True),
        ("Do I need a visa or residence permit?", True),
        ("What is my notice period in the contract?", True),
        ("Should I talk to a lawyer about this?", True),
        ("What documents do I need for relocation?", False),
        ("What happens after I arrive in Germany?", False),
        ("How do I register my address?", False),
    ],
)
def test_is_sensitive(text, sensitive):
    assert escalation.is_sensitive(text) is sensitive


def test_detect_returns_topics():
    topics = escalation.detect("What tax class am I in, and do I need a visa?")
    assert "tax" in topics and "immigration" in topics


def test_disclaimer_points_to_hr():
    assert "HR" in escalation.DISCLAIMER
