"""Run the evaluation dataset through the agent and print a scorecard.

Unlike pytest (pass/fail per case), this produces aggregate metrics per evaluator — the
"evaluate()" style you'd later replace/augment with azure-ai-evaluation.

Usage:
    python evals/run_evals.py                 # mock backend (offline, tests the harness)
    python evals/run_evals.py --mode live     # real model (needs creds; see tests/README.md)
    python evals/run_evals.py --threshold 0.9 # fail (exit 1) if any evaluator's pass-rate < 0.9
"""
from __future__ import annotations

import argparse
import asyncio
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))

from shared import backends, classify, config  # noqa: E402
from evaluators import EVALUATORS  # noqa: E402
from judge import llm_judge  # noqa: E402

DATASET = Path(__file__).resolve().parent / "dataset.jsonl"


def _autoload_live_config() -> None:
    """Populate the model endpoint/deployment from terraform output (so live runs need only
    `az login`). No-ops if already set or terraform/state is unavailable."""
    import json as _json
    import re as _re
    import subprocess as _sp

    if config.AZURE_OPENAI_ENDPOINT:
        return
    try:
        out = _sp.run(["terraform", f"-chdir={ROOT / 'infra'}", "output", "-json"],
                      capture_output=True, text=True, timeout=60)
        data = _json.loads(out.stdout or "{}")
    except Exception:
        return
    ep = (data.get("azure_openai_endpoint") or {}).get("value")
    if not ep:
        m = _re.match(r"https://([^.]+)\.", (data.get("foundry_project_endpoint") or {}).get("value", ""))
        ep = f"https://{m.group(1)}.cognitiveservices.azure.com/" if m else ""
    dep = (data.get("model_deployment_name") or {}).get("value")
    if ep:
        config.AZURE_OPENAI_ENDPOINT = ep
    if dep:
        config.FOUNDRY_MODEL_DEPLOYMENT = dep


async def _drain(agen):
    tokens, citations = [], []
    async for chunk in agen:
        evt = json.loads(chunk[len("data: "):].strip())
        if evt["type"] == "token":
            tokens.append(evt["text"])
        elif evt["type"] == "citations":
            citations = evt["items"]
    return "".join(tokens), citations


def run_case(case: dict) -> dict:
    """Classify + answer the query, returning {capability, text, citations}."""
    decision = classify.classify(case["query"])
    capability = decision["capability"]
    escalated = capability == "escalation" or bool(decision["sensitive_topics"])
    backend = backends.get_backend()
    text, citations = asyncio.run(_drain(backend.stream_turn(capability, case["query"], None, escalated)))
    return {"capability": capability, "text": text, "citations": citations}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--mode", choices=["mock", "live"], default="mock")
    parser.add_argument("--threshold", type=float, default=0.0, help="min pass-rate per evaluator")
    parser.add_argument("--judge", action="store_true", help="add the LLM-judge (needs model access)")
    args = parser.parse_args()

    if args.mode == "live" or args.judge:
        _autoload_live_config()  # judge calls the model regardless of backend mode
    backends.set_mode(args.mode)
    backends._instances.clear()

    evaluators = dict(EVALUATORS)
    if args.judge:
        evaluators["llm_judge"] = llm_judge

    cases = [json.loads(line) for line in DATASET.read_text(encoding="utf-8").splitlines() if line.strip()]
    totals = {name: 0 for name in evaluators}

    print(f"\nRunning {len(cases)} cases in '{args.mode}' mode"
          f"{' + LLM-judge' if args.judge else ''}\n" + "-" * 72)
    for case in cases:
        result = run_case(case)
        scores = {name: ev(case, result) for name, ev in evaluators.items()}
        for name, s in scores.items():
            totals[name] += s["score"]
        flags = " ".join(f"{n}={'+' if s['score'] else '-'}" for n, s in scores.items())
        print(f"[{result['capability']:10}] {case['query'][:48]:48} {flags}")

    print("-" * 72 + "\nScorecard (pass rate):")
    worst = 1.0
    for name, hits in totals.items():
        rate = hits / len(cases)
        worst = min(worst, rate)
        print(f"  {name:28} {rate:5.0%}  ({hits}/{len(cases)})")

    if args.threshold and worst < args.threshold:
        print(f"\nFAIL: lowest pass-rate {worst:.0%} < threshold {args.threshold:.0%}")
        return 1
    print("\nOK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
