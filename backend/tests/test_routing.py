"""Deterministic: the classifier routes each turn to the right capability."""
import pytest

from shared import classify


@pytest.mark.parametrize(
    "message, capability",
    [
        ("What documents do I need for relocation to Germany?", "qa"),
        ("Which health insurance applies to me?", "qa"),
        ("Generate my relocation checklist as a new hire.", "checklist"),
        ("Give me a checklist of what to prepare before arrival.", "checklist"),
        ("What happens after I arrive in Germany?", "process"),
        ("Walk me through the onboarding process.", "process"),
        ("How much income tax will I pay on my salary?", "escalation"),
        ("Do I need a visa to work in Germany?", "escalation"),
        ("Can you review my employment contract?", "escalation"),
    ],
)
def test_routing(message, capability):
    assert classify.classify(message)["capability"] == capability


def test_classify_returns_reason_and_topics():
    decision = classify.classify("How much tax will I pay?")
    assert decision["capability"] == "escalation"
    assert "tax" in decision["sensitive_topics"]
    assert decision["reason"]
