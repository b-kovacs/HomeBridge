"""Create file-search vector stores + agents for each capability (Foundry).

For each capability: get-or-create a vector store (by name), upload the capability's
knowledge from data/<capability>/docs.json as one markdown file, then get-or-create an
agent bound to that store via FileSearchTool. Idempotent.

Usage:
    export FOUNDRY_PROJECT_ENDPOINT="https://<acct>.services.ai.azure.com/api/projects/<proj>"
    export FOUNDRY_MODEL_DEPLOYMENT="chat"
    python scripts/setup_agents.py

Writes scripts/.agents.json -> {capability: {agent_id, vector_store_id}} (git-ignored).
Targets the preview azure-ai-projects / azure-ai-agents SDKs.
"""
from __future__ import annotations

import json
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))

from shared import agents, config  # noqa: E402  (after sys.path tweak)
from shared.backends import live  # noqa: E402  (reuse the project client)

DATA = ROOT / "data"


def _kb_markdown(capability: str) -> str:
    docs = json.loads((DATA / capability / "docs.json").read_text(encoding="utf-8"))
    parts = []
    for d in docs:
        parts.append(
            f"# {d['title']}\n\n"
            f"_Source: {d.get('source', '')}, updated {d.get('updated', '')}_\n\n"
            f"{d['content']}\n"
        )
    return "\n".join(parts)


def _upload_kb(client, capability: str) -> list[str]:
    from azure.ai.agents.models import FilePurpose

    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / f"{capability}.md"
        path.write_text(_kb_markdown(capability), encoding="utf-8")
        f = client.files.upload_and_poll(file_path=str(path), purpose=FilePurpose.AGENTS)
        return [f.id]


def _get_or_create_vector_store(client, capability: str) -> tuple[str, bool]:
    name = agents.vector_store_name(capability)
    try:
        for vs in client.vector_stores.list():
            if getattr(vs, "name", None) == name:
                return vs.id, False
    except Exception as e:
        print(f"  (vector_stores.list failed: {e})")
    file_ids = _upload_kb(client, capability)
    vs = client.vector_stores.create_and_poll(file_ids=file_ids, name=name)
    return vs.id, True


def _get_or_create_agent(client, capability: str, vector_store_id: str) -> str:
    from azure.ai.agents.models import FileSearchTool

    name = agents.agent_name(capability)
    try:
        for a in client.list_agents():
            if getattr(a, "name", None) == name:
                return a.id
    except Exception as e:
        print(f"  (list_agents failed: {e})")

    fs = FileSearchTool(vector_store_ids=[vector_store_id])
    a = client.create_agent(
        model=config.FOUNDRY_MODEL_DEPLOYMENT,
        name=name,
        instructions=agents.instructions(capability),
        tools=fs.definitions,
        tool_resources=fs.resources,
    )
    return a.id


def main() -> int:
    if not config.FOUNDRY_PROJECT_ENDPOINT:
        print("ERROR: set FOUNDRY_PROJECT_ENDPOINT (see `terraform output foundry_project_endpoint`).",
              file=sys.stderr)
        return 2

    client = live._agents_client()
    out: dict[str, dict] = {}
    for capability in config.CAPABILITIES:
        vs_id, created = _get_or_create_vector_store(client, capability)
        agent_id = _get_or_create_agent(client, capability, vs_id)
        out[capability] = {"agent_id": agent_id, "vector_store_id": vs_id}
        tag = " (new store)" if created else ""
        print(f"  {capability:11} agent={agent_id} vector_store={vs_id}{tag}")

    dest = ROOT / "scripts" / ".agents.json"
    dest.write_text(json.dumps(out, indent=2), encoding="utf-8")
    print(f"\nWrote {dest}")
    print("\nPin agent ids on the Function App so cold starts skip the lookup:")
    for cap, ids in out.items():
        print(f"  az functionapp config appsettings set -g <rg> -n <func> "
              f"--settings AGENT_ID_{cap.upper()}={ids['agent_id']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
