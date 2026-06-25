"""Deterministic: QA grounding knowledge loads, injects as CONTEXT, and cites correctly."""
from shared import knowledge


def test_qa_knowledge_loads():
    entries = knowledge.entries("qa")
    assert len(entries) >= 10
    assert knowledge.has("qa")
    assert all(e["n"] and e["title"] and e["content"] for e in entries)


def test_context_block_is_grounding_prompt():
    ctx = knowledge.context_block("qa")
    assert ctx.startswith("CONTEXT")
    assert "cite" in ctx.lower()
    assert "[1]" in ctx and "GKV" in ctx


def test_citations_parse_only_referenced_markers():
    cites = knowledge.citations("qa", "GKV is mandatory below the threshold [5]; ~95% identical [2].")
    assert sorted(c["n"] for c in cites) == [2, 5]
    assert all(c["source"] == "qa-knowledge" and c["content"] for c in cites)


def test_no_knowledge_for_capabilities_without_a_file():
    assert knowledge.context_block("process") == ""
    assert knowledge.citations("process", "[1] [2]") == []
