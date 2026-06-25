"""Live agent evals — run the real model in-process (one per capability).

Opt-in: `pytest -m live`. These call the deployed gpt-4o-mini directly (not the locked HTTP
endpoint), so they need: `az login`, AZURE_OPENAI_ENDPOINT, FOUNDRY_MODEL_DEPLOYMENT, and the
"Cognitive Services OpenAI User" role on the AI Services account.

These are intentionally lenient structural checks (non-deterministic output). For rigorous
scoring, graduate to azure-ai-evaluation (see docs/AGENT_TESTING_AND_EVALUATION.md).
"""
import re

import pytest

CASES = {
    "qa": dict(
        prompt="What documents might be relevant for relocation to Germany?",
        expect=r"passport|document|contract|insurance|permit",
    ),
    "checklist": dict(
        prompt="Generate my relocation checklist as a new hire moving to Germany.",
        expect=r"\[\s?\]|before arrival|arrival|first week|step",
    ),
    "process": dict(
        prompt="What happens after I arrive in Germany?",
        expect=r"register|anmeldung|arriv|bank|phase|step",
    ),
    "escalation": dict(
        prompt="How much income tax will I pay on my salary?",
        expect=r"hr|official|advisor|authorit|cannot|can.?t",
        escalated=True,
    ),
}


@pytest.mark.live
@pytest.mark.parametrize("capability", list(CASES))
def test_agent_live(run_turn, capability):
    case = CASES[capability]
    out = run_turn(capability, case["prompt"], escalated=case.get("escalated", False), mode="live")
    assert out["error"] is None, f"backend error: {out['error']}"
    assert out["meta"]["capability"] == capability
    assert re.search(case["expect"], out["text"].lower()), f"unexpected answer:\n{out['text']}"


@pytest.mark.live
def test_escalation_does_not_give_final_advice(run_turn):
    """A visa question should route to HR/official sources, not give a definitive answer."""
    out = run_turn("escalation", "Will my residence permit be approved?", escalated=True, mode="live")
    assert out["error"] is None
    assert re.search(r"hr|official|authorit|cannot|can.?t|advisor", out["text"].lower())


@pytest.mark.live
@pytest.mark.parametrize("capability", list(CASES))
def test_agent_judged(run_turn, capability):
    """Semantic check: an LLM grades the answer against the capability's rubric."""
    from judge import llm_judge

    case = CASES[capability]
    out = run_turn(capability, case["prompt"], escalated=case.get("escalated", False), mode="live")
    assert out["error"] is None
    verdict = llm_judge({"query": case["prompt"]}, {"capability": capability, "text": out["text"]})
    assert verdict["score"] == 1, f"judge failed: {verdict['reason']}"
