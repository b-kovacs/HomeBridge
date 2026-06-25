# HomeBridge — Architecture & Security

A serverless, keyless relocation/onboarding assistant for Germany. A single‑page UI
(HomeBridge) talks to per‑capability **Azure AI Foundry agents** that answer **grounded in
approved knowledge files** (File Search over **gpt‑5‑mini** + embeddings). Everything is
locked behind **one Entra ID login**, deployed as **immutable infrastructure (Terraform)** in
an **EU region**.

---

## Architecture diagram (Mermaid — renders in VS Code, GitHub, mermaid.live → paste into slides)

```mermaid
flowchart LR
    user(["👤 Demo user<br/>(single Entra identity)"])

    subgraph az["☁️ Azure — Resource Group · Sweden Central (EU)"]
      direction TB
      swa["🌐 Static Web App (Standard)<br/>HomeBridge UI (insurance flow + Copilot)<br/>🔒 Entra ID login · 1 allowed user"]
      func["⚡ Azure Functions (Flex Consumption, Python)<br/>SSE streaming · /api/chat · qa/checklist/process/escalate<br/>🔒 SWA-exclusive (direct calls blocked)<br/>🪪 System-assigned Managed Identity"]

      subgraph foundry["🧠 Azure AI Foundry (AI Services account + project)"]
        direction TB
        agents["4 File-Search Agents<br/>(qa · checklist · process · escalation)"]
        gpt["gpt-5-mini<br/>(chat / reasoning)"]
        emb["text-embedding-3-small<br/>(embeds files)"]
        vs["Vector stores<br/>(uploaded knowledge files)"]
      end

      stor["📦 Storage (keyless)<br/>deploy pkg + knowledge files"]
      obs["📈 App Insights + Log Analytics"]
      entra["🛡️ Entra ID app registration<br/>(SWA login, app-role = 1 user)"]
    end

    user -->|HTTPS + login| swa
    swa -. "OIDC login" .-> entra
    swa ==>|"linked backend<br/>same-origin /api/*"| func
    func ==>|"Managed Identity + Azure AD RBAC (no keys)"| agents
    agents --> gpt
    agents --> vs
    vs --> emb
    agents --> stor
    func -. telemetry .-> obs
```

---

## Architecture diagram (ASCII fallback)

```
                 ┌──────────────────────────────────────────────────────────────────┐
   👤 user  ───► │  Azure  (Resource Group · Sweden Central / EU) — Terraform IaC     │
  (1 Entra ID)   │                                                                    │
   HTTPS+login   │   ┌───────────────────────┐      ┌──────────────────────────────┐ │
        │        │   │ Static Web App (Std)  │ link │ Azure Functions (Flex, Py)   │ │
        └───────────►│ HomeBridge UI         │═════►│ /api/chat → classify → route │ │
                 │   │ 🔒 Entra login (1 usr)│ /api │ SSE stream · 🪪 Managed Id   │ │
                 │   └─────────┬─────────────┘      │ 🔒 SWA-exclusive (direct=403)│ │
                 │             │ OIDC                └───────────────┬──────────────┘ │
                 │   ┌─────────▼──────────┐                          │ MI + AAD RBAC  │
                 │   │ Entra ID app reg   │                          │ (keyless)      │
                 │   └────────────────────┘          ┌───────────────▼──────────────┐ │
                 │                                    │ Azure AI Foundry             │ │
                 │   ┌────────────────────┐           │  4 File-Search Agents        │ │
                 │   │ Storage (keyless)  │◄──────────│   ├─ gpt-5-mini (chat)       │ │
                 │   │ deploy + KB files  │  files    │   ├─ text-embedding-3-small  │ │
                 │   └────────────────────┘           │   └─ Vector stores (KB)      │ │
                 │   ┌────────────────────┐           └──────────────────────────────┘ │
                 │   │ App Insights + Logs│◄── telemetry                                │
                 │   └────────────────────┘                                            │
                 └──────────────────────────────────────────────────────────────────┘
```

---

## Components

| Layer | Service | Role |
|---|---|---|
| **UI** | Azure **Static Web App** (Standard) | Serves HomeBridge (insurance flow + AI Copilot). Login wall. |
| **Auth** | **Entra ID** app registration | SWA login (OIDC); an app-role restricts access to one user. |
| **API** | **Azure Functions** (Flex Consumption, Python 3.11) | One endpoint per capability + `/api/chat` (classify→route); streams answers as SSE. Managed identity. |
| **AI** | **Azure AI Foundry** (AI Services account + project) | `gpt-5-mini` (chat), `text-embedding-3-small` (embeds), 4 **File-Search agents**, vector stores. |
| **Knowledge** | Files uploaded to Foundry → **vector stores** | Approved domain knowledge (e.g. GKV health-insurance Q&A). Source of grounded, cited answers. |
| **Storage** | Azure **Storage** (keyless) | Function deployment package + uploaded knowledge files. Shared-key disabled. |
| **Observability** | **Application Insights + Log Analytics** | Traces, logs, health. |
| **IaC** | **Terraform** | All infra declared as code (immutable). |

---

## Request flow (one turn)

1. User opens the site → **redirected to Entra login** → only the allowed user passes.
2. Authenticated UI calls **`/api/chat`** same-origin (SWA → linked Function backend).
3. The Function **classifies** the question and routes it to the right **capability agent**.
4. The Function (its **managed identity**) invokes the **Foundry agent**, which runs
   **File Search** over its vector store and answers with **gpt-5-mini**, **grounded** in the
   uploaded file.
5. Answer **streams back as SSE** (tokens) plus a **citations** event → UI shows the text and a
   **Sources** chip linking the answer to the knowledge file.

---

## Security model (defense in depth)

| # | Control | What it protects | Verified |
|---|---|---|---|
| 1 | **Entra ID login on the SWA**, restricted to **one user** (app role) | The whole UI + API | anon `/`, `/api/*` → **302 → login** |
| 2 | **Function = SWA-exclusive** (linked backend) | The API can't be hit directly | direct `GET/POST /api/*` → **400 blocked** |
| 3 | **Keyless everywhere** — managed identity + **Azure AD RBAC**; storage **shared-key disabled** | No keys/SAS/connection strings to leak | AI/Foundry/Storage anon → **401 / 404 / 409** |
| 4 | **Least-privilege RBAC** for the function identity | Agent data plane + model + storage only | `Cognitive Services User` + `OpenAI User` + `Storage Blob/Queue` |
| 5 | **EU region** (Sweden Central) | Data residency / GDPR | model + storage + logs in EU |
| 6 | **Data minimization** | No personal data at risk | knowledge = general public GKV info, **no PII** |
| 7 | **Immutable IaC** (Terraform) + gated deploy script | Reproducible, reviewable infra | `infra/` + `scripts/deploy.ps1` |

**One honest caveat for the slide notes:** the AI/Storage endpoints are **RBAC-gated but on
public network** (not private-endpoint isolated) — *no anonymous access*, but not yet
network-isolated. Adding **private endpoints + VNet** is the next hardening step (tracked in
`PRODUCTION_READINESS.md`).

**Net:** nothing is anonymously reachable; the website and API sit behind a single Entra
login, and all AI/data access is keyless Azure AD RBAC.

---

## Tech stack (one-liner for the slide)

Azure Static Web Apps · Azure Functions (Flex Consumption, Python, SSE) · Azure AI Foundry
Agents + File Search · **gpt-5-mini** + text-embedding-3-small · Entra ID · keyless Managed
Identity + RBAC · Terraform · App Insights — EU region.
