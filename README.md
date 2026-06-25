# HomeBridge 🌉

**Relocating to a new country is a maze of bureaucracy.** HomeBridge is a relocation &
onboarding assistant for employees moving to **Germany** — it answers their questions with
**grounded, cited** information, builds personalized checklists, and walks them through each
official step, while responsibly escalating anything that needs a human or an authority.

Built **serverless** on Azure, powered by **gpt‑5‑mini** agents that retrieve from approved
knowledge files, **locked behind a single corporate sign‑in**, and shipped as **immutable
infrastructure** — so the whole thing stands up (or tears down) with one command.

---

## ✨ Highlights

- **🧠 Grounded AI agents, not a chatbot.** Four specialized **Azure AI Foundry agents**
  (Q&A · Checklist · Process · Escalation) answer using **File Search** over curated knowledge
  files — every answer is grounded in a source and shows a **Sources** citation. No
  hallucinated facts.
- **🛂 Responsible by design.** Legal/tax/visa/contract/HR questions don't get an answer — they
  get a clear **escalation + disclaimer** pointing to the right human or authority.
- **🔒 Nothing is public.** The whole app sits behind **one Entra ID login** (restricted to a
  single user for the demo); the API is reachable *only* through the front end; all cloud
  access is **keyless** (managed identity + Azure AD RBAC — no keys, no secrets in code).
- **🗺️ A real product UI.** A polished "My Journey" relocation overview (world map + progress
  timeline) and a guided **health‑insurance enrollment flow**, each with an in‑context
  **Copilot** that streams answers live.
- **🏗️ Immutable infrastructure.** Everything — Functions, Static Web App, Foundry, model
  deployments, RBAC, auth — is declared in **Terraform**. Clean `destroy` → `apply`.
- **🇪🇺 EU‑resident & cost‑lean.** Deployed in Sweden Central (GDPR‑aligned); ~**$9/month**
  fixed + cents per question.

---

## 🧭 Architecture

![Architecture](docs/architecture-diagram.png)

```
 👤 user ──HTTPS + Entra login──► Static Web App (UI)
                                       │  linked backend, same-origin /api/*
                                       ▼
                                 Azure Functions (Python, SSE streaming)
                                 /api/chat → classify → route to capability
                                       │  Managed Identity + Azure AD RBAC (keyless)
                                       ▼
                                 Azure AI Foundry
                                   ├─ gpt-5-mini (chat / reasoning)
                                   ├─ text-embedding-3-small (embeds files)
                                   ├─ 4 File-Search agents (qa·checklist·process·escalation)
                                   └─ vector stores  ◄── knowledge files in Azure Storage
```

A single chat box is routed by a lightweight **intent classifier** to the right capability
agent. Each agent runs **File Search** over its own vector store (built from approved
knowledge uploaded to Azure) and answers with **gpt‑5‑mini**, streaming tokens + citations
back as Server‑Sent Events. Full write‑up: **[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)**.

## 🔐 Security at a glance

| Layer | Control |
| --- | --- |
| **Front door** | Entra ID login on the Static Web App — restricted to one user (app role) |
| **API** | Function is **SWA‑exclusive** — direct calls are rejected |
| **Cloud access** | **Keyless** managed identity + Azure AD RBAC; storage shared‑key disabled |
| **Data** | Knowledge = general public info, **no PII**; EU region |
| **Infra** | Terraform (reviewable, reproducible) |

Verified by anonymous probes: site → `302 login`, direct API → `400`, AI/Storage → `401/404`.
No secrets are committed (all state/keys are git‑ignored). Details in
**[`docs/PRODUCTION_READINESS.md`](docs/PRODUCTION_READINESS.md)**.

---

## 🚀 Run it

### Local (no Azure, no cost)

```bash
npm install        # dev tooling (Azurite, Functions Core Tools, SWA CLI) — installed locally
npm run setup      # create backend/.venv + install deps + local.settings.json
npm run dev        # starts Azurite → Functions → Static Web App in one terminal
```

Open **http://localhost:4280**. In **mock mode** (default) the app streams canned answers —
full UI, routing, citations, escalation — with **zero Azure cost** and no login wall. `Ctrl+C`
stops everything.

### Cloud (immutable infra)

```bash
cd infra && cp terraform.tfvars.example terraform.tfvars   # set subscription / region
pwsh ../scripts/deploy.ps1                                  # apply → create agents → publish → gated deploy
```

`deploy.ps1` runs `terraform apply`, creates the File‑Search agents + vector stores
(`setup_agents.py`), publishes the backend, deploys the **Entra‑gated** frontend, and locks
the function. Requires `az login`, Terraform, Functions Core Tools, the SWA CLI, and Python.

---

## 🎬 Demo journey

1. *"What's the general info about GKV?"* → structured answer **grounded** in the health‑insurance knowledge, with a **Sources** chip.
2. Open the **insurance enrollment flow** → compare public providers → submit → get your card, with the Copilot answering questions at every step.
3. *"How much income tax will I pay?"* → **escalation + disclaimer**, routed to HR — no advice given.

## 🗂️ Repository layout

| Path | What |
| --- | --- |
| `frontend/` | HomeBridge UI (relocation journey + insurance flow + Copilot) served by Static Web Apps |
| `backend/` | Python Azure Functions (v2, SSE) — capability routing, agents, grounding, escalation |
| `backend/tests/`, `evals/` | Deterministic tests + live agent evals + LLM‑judge scorecard |
| `infra/` | Terraform — Functions, Static Web App, Foundry (gpt‑5‑mini + embeddings), RBAC, auth |
| `scripts/` | `setup_agents.py` (vector stores + agents), `deploy.ps1`, local dev helpers |
| `data/` | Approved knowledge per capability (uploaded to Foundry File Search) |
| `docs/` | Architecture, security, testing & evaluation, production‑readiness, requirements |

## 📚 Docs

- **[Architecture & Security](docs/ARCHITECTURE.md)** — diagram, components, request flow, security model
- **[Agent Testing & Evaluation](docs/AGENT_TESTING_AND_EVALUATION.md)** — how the agents are tested
- **[Production Readiness](docs/PRODUCTION_READINESS.md)** — what's done and what's next
- **[Requirements](docs/REQUIREMENTS.md)** — the MVP scope

---

*HomeBridge — making the move feel less like paperwork and more like a guided journey.*
