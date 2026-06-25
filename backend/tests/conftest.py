"""Shared test fixtures.

The key fixture, `run_turn`, executes one capability turn through the selected backend
**in-process** (no HTTP, so the Entra lockdown on the deployed endpoint doesn't matter) and
returns the drained SSE stream as a simple dict.

For live evals, the model endpoint + deployment are auto-loaded from `terraform output`, so
you only need `az login` — no manual env vars.
"""
from __future__ import annotations

import asyncio
import functools
import json
import re
import subprocess
import sys
from pathlib import Path

import pytest

from shared import backends, config

_REPO = Path(__file__).resolve().parents[2]
_INFRA = _REPO / "infra"
sys.path.insert(0, str(_REPO / "evals"))  # so live tests can import the LLM judge


@functools.lru_cache(maxsize=1)
def _autoload_live_config() -> None:
    """Populate config.AZURE_OPENAI_ENDPOINT / FOUNDRY_MODEL_DEPLOYMENT from terraform output.

    Skips if already provided via environment. Silently no-ops if terraform/state is absent
    (the live test then fails with a clear 'endpoint missing' style error).
    """
    if config.AZURE_OPENAI_ENDPOINT:
        return
    try:
        out = subprocess.run(
            ["terraform", f"-chdir={_INFRA}", "output", "-json"],
            capture_output=True, text=True, timeout=60,
        )
        data = json.loads(out.stdout or "{}")
    except Exception:
        return

    endpoint = (data.get("azure_openai_endpoint") or {}).get("value")
    if not endpoint:
        # Derive from the Foundry endpoint: https://<sub>.services.ai.azure.com/... ->
        # https://<sub>.cognitiveservices.azure.com/
        foundry = (data.get("foundry_project_endpoint") or {}).get("value", "")
        m = re.match(r"https://([^.]+)\.", foundry)
        if m:
            endpoint = f"https://{m.group(1)}.cognitiveservices.azure.com/"

    deployment = (data.get("model_deployment_name") or {}).get("value")
    if endpoint:
        config.AZURE_OPENAI_ENDPOINT = endpoint
    if deployment:
        config.FOUNDRY_MODEL_DEPLOYMENT = deployment


async def _drain(agen):
    """Collect an SSE async generator into {meta, text, citations, error}."""
    meta, tokens, citations, error = None, [], [], None
    async for chunk in agen:
        evt = json.loads(chunk[len("data: "):].strip())
        kind = evt["type"]
        if kind == "meta":
            meta = evt
        elif kind == "token":
            tokens.append(evt["text"])
        elif kind == "citations":
            citations = evt["items"]
        elif kind == "error":
            error = evt["message"]
    return {"meta": meta, "text": "".join(tokens), "citations": citations, "error": error}


@pytest.fixture
def run_turn():
    """Run a capability turn and return {meta, text, citations, error}.

    mode="mock" (default, offline) or mode="live" (calls the model in-process — needs creds).
    """
    def _run(capability, message, *, escalated=False, mode="mock"):
        if mode == "live":
            _autoload_live_config()
        backends.set_mode(mode)
        backends._instances.clear()  # rebuild the backend for the chosen mode
        backend = backends.get_backend()
        try:
            return asyncio.run(_drain(backend.stream_turn(capability, message, None, escalated)))
        finally:
            backends.set_mode(None)
            backends._instances.clear()
    return _run
