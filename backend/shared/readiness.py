"""Readiness / dependency check, surfaced at /api/health.

Primary use of mock mode #1: run the app locally (no Azure) and confirm that the LIVE
dependencies are installed and the app is ready for a cloud deployment. This check
imports each live SDK and reports config presence, so a green `cloud_ready` in mock mode
means the deployable package is complete even before any Azure resource exists.
"""
from __future__ import annotations

import importlib

from . import config

# Packages the live (cloud) path needs at runtime.
_LIVE_DEPENDENCIES = (
    "azure.functions",
    "azurefunctions.extensions.http.fastapi",
    "azure.identity",
    "azure.ai.projects",
    "azure.ai.agents",
)


def _check_dependencies() -> dict:
    results = {}
    for name in _LIVE_DEPENDENCIES:
        try:
            importlib.import_module(name)
            results[name] = {"ok": True}
        except Exception as e:  # ImportError or transitive failure
            results[name] = {"ok": False, "error": f"{type(e).__name__}: {e}"}
    return results


def check() -> dict:
    deps = _check_dependencies()
    deps_ok = all(d["ok"] for d in deps.values())

    cfg = {
        "foundry_endpoint_set": bool(config.FOUNDRY_PROJECT_ENDPOINT),
        "model_deployment": config.FOUNDRY_MODEL_DEPLOYMENT,
    }
    config_ready = cfg["foundry_endpoint_set"]

    # Report the mode actually in effect (runtime override wins over config).
    from . import backends

    return {
        "status": "ok" if deps_ok else "degraded",
        "backend": backends.current_mode(),
        "capabilities": list(config.CAPABILITIES),
        "routes": config.CAPABILITY_ROUTE,
        "dependencies": deps,
        "config": cfg,
        # True only when every live SDK imports AND both endpoints are configured.
        "cloud_ready": deps_ok and config_ready,
    }
