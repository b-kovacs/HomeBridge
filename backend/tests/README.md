# Tests

Two tiers (see `docs/AGENT_TESTING_AND_EVALUATION.md` for the why):

- **Deterministic** (default) — routing, escalation guard, mock-backend shape. No Azure, fast,
  CI-safe.
- **Live agent evals** (`-m live`) — run the real model **in-process** per capability. These
  bypass the locked HTTP endpoint (they call the model directly), so the Entra lockdown is
  irrelevant.

## Setup
```bash
cd backend
.venv\Scripts\activate                      # or: source .venv/bin/activate
pip install -r requirements-dev.txt
```

## Run
```bash
pytest                                       # deterministic suite (default; skips live)
pytest -m live                               # live per-agent evals (needs the env below)
pytest -m "not live or live"                 # everything
```

## Live evals need
Just **`az login`** with the **Cognitive Services OpenAI User** role on the AI Services
account (Terraform grants your deployer identity this — `rbac.tf`).

The model endpoint + deployment are **auto-loaded from `terraform output`** (see
`conftest.py::_autoload_live_config`), so you don't set any env vars. To override, set
`AZURE_OPENAI_ENDPOINT` / `FOUNDRY_MODEL_DEPLOYMENT` and they win.

## Aggregate scorecard
For a metrics-style run over a dataset (not pass/fail), see `evals/`:
```bash
python evals/run_evals.py                       # mock, deterministic evaluators
python evals/run_evals.py --mode live --judge   # live answers + LLM-judge column
python evals/run_evals.py --mode live --judge --threshold 0.9   # CI gate
```
The **LLM-judge** (`evals/judge.py`) grades each answer 1-5 against a per-capability rubric.
Override the judge model with `JUDGE_MODEL_DEPLOYMENT` (a stronger model = a better judge;
self-judging gpt-4o-mini is just a starting point). The judged pytest cases run under
`pytest -m live`.
