# Production Readiness — Tracker

A living checklist to take the Relocation Agent from "working locked demo" to production.
Tick items as you go. Priority: **P0** = do before any real users, **P1** = soon after,
**P2** = maturity.

Legend: `[ ]` todo · `[x]` done · `[~]` partial

---

## ✅ Already in place
- [x] **IaC** — everything in Terraform (`infra/`)
- [x] **Keyless auth** — Function managed identity → AI Services / Storage (no keys)
- [x] **Entra lockdown** — SWA gated by login + Function is SWA-exclusive, restricted to one user
- [x] **EU region** — `swedencentral` (+ SWA `westeurope`), relevant for GDPR/data residency
- [x] **Test suite** — deterministic + in-process live agent evals + LLM-judge (`backend/tests`, `evals/`)
- [x] **Mock/live split** — runtime toggle; mock mode for $0 dev
- [x] **Responsible-AI start** — escalation + approved disclaimer for sensitive topics
- [~] **App Insights provisioned** — wired to the Function, but **no custom telemetry yet** (see Observability)

---

## 🔭 Observability  (P0)
- [ ] Add `azure-monitor-opentelemetry`; call `configure_azure_monitor()` at startup (auto-instrument HTTP/FastAPI)
- [ ] **Custom spans per turn**: capability, mock/live, model latency, **token usage**, escalation flag, errors
- [ ] **Structured log fields**: prompt version, model, token counts, retry count, error/fallback class, user action
- [ ] Scrub **PII** before it reaches traces/logs
- [ ] **Dashboards + Azure Monitor alerts**: error rate, p95 latency, 429s, token spend
- [ ] (Later) **Continuous evaluation** on sampled prod traffic (azure-ai-evaluation) — see `AGENT_TESTING_AND_EVALUATION.md`

## 🔁 CI/CD  (P1)
> ⚠️ Org **disables GitHub-hosted runners** — use **Azure DevOps Pipelines** or a **self-hosted runner**.
- [ ] **CI on PR**: `pytest` · `terraform fmt -check` + `validate` + `plan` · `run_evals.py --mode live --judge --threshold 0.9` · dependency scan
- [ ] **CD on merge**: run `scripts/deploy.ps1` (apply + publish + gated frontend)
- [ ] Run pipeline as a **service principal** (also removes the manual `az login` + CAE pain on apply)

## 🧱 Terraform / Infra hardening  (P0)
- [ ] **Remote state backend** (azurerm storage + blob) with **state locking** — local state is a prod no-go
- [ ] **`CanNotDelete` resource lock** on the prod RG (stops the accidental RG deletions)
- [ ] **Separate state per env** (dev / staging / prod) via workspaces or dirs
- [ ] **IaC security scan** (`checkov` / `tflint`) + `terraform fmt` in CI; **pre-commit hooks**
- [ ] **Budgets + cost alerts**

## 🔐 Security  (P0–P1)
- [ ] **Key Vault** for the SWA client secret (currently a plain app setting) — or switch to a **federated credential / certificate** (no secret to rotate) — **P0**
- [ ] **Content Safety** on input *and* output (jailbreak / prompt-injection / harmful content) — **P0** for user-typed input
- [ ] **Rate limiting / abuse protection** — APIM or Front Door + WAF, and/or a hard **TPM quota** on the model deployment (authenticated users can still burn tokens) — **P1**
- [ ] **Private networking** — private endpoints for AI Services + Storage, VNet integration — **P1/P2** (data-sensitivity dependent)
- [ ] **Pin & track preview SDKs** (`azure-ai-projects==2.0.0b1`); add `pip-audit` / SBOM — **P1**
- [ ] **Supply chain**: Dependabot/Renovate, commit lockfiles, secret scanning (gitleaks) — **P1**
- [ ] **User management at scale** — beyond the single demo user: group-based access + deprovisioning — **P1**

## 🛡️ Reliability  (P1)
- [ ] **Retries + backoff + timeouts** on model calls (handle 429s gracefully); circuit breaker; graceful "try again / contact HR" fallback
- [ ] Decide **model capacity**: pay-as-you-go vs provisioned throughput; alert on 429s
- [ ] **Cold-start mitigation** — Flex Consumption *always-ready* instances to hit a latency SLO
- [ ] **Semantic caching** of repeated questions (cuts cost + latency)
- [ ] **Load test**; define an **SLA**; consider multi-region + Front Door for HA

## 📚 Grounding (the real product gap)  (P0 for quality)
- [ ] Connect **file search / Azure AI Search** so answers cite real sources (today `Sources: [1]` is hallucinated)
- [ ] Then enable **Groundedness** + **Tool Call Accuracy** evaluators
- [ ] Knowledge-base **update/governance/versioning** process

## ⚖️ Regulatory — EU AI Act + GDPR (EU HR data)  (P0)
- [ ] **Classify under the EU AI Act.** AI in *employment* (recruitment, evaluation, contract/
  termination, performance monitoring) is **high-risk** (obligations from **2 Aug 2026**). This
  app is *informational + escalates decisions to humans* — likely **not** high-risk, but the
  classification must be **made and documented** (the escalation/no-final-advice design is what
  keeps it out of high-risk). If it ever influences employment decisions → high-risk.
- [ ] If high-risk: **risk assessment, technical documentation, bias testing, human oversight
  (override + accountability), worker notice/transparency, audit trail of AI-supported decisions,
  continuous monitoring.**
- [ ] **GDPR**: retention policies, audit logging, DSAR support, **no PII in logs**, data minimization
- [ ] Confirm **data residency** end-to-end (model + storage + logs in EU)
- [ ] Formalize **Responsible AI**: content safety, disclaimers, documented human-handoff path

## 🔒 LLM security — OWASP LLM Top 10  (P0)
- [ ] **Prompt-injection** defenses (direct + indirect) + the `IndirectAttack` evaluator
- [ ] **Insecure output handling** — validate/encode model output before it's rendered/used
- [ ] **Sensitive-info disclosure** — never leak secrets/PII/system prompts
- [ ] Keep the LLM **away from privileged actions** — a trusted layer authorizes any tool/data access

## 🧠 Prompt & model management  (P1)
- [ ] **Version prompts** (they live in `backend/prompts/*.md`) — track changes, prevent "prompt drift"
- [ ] **A/B + regression** prompt changes against the eval dataset before rollout
- [ ] **Pin the model + judge version**; plan a model-upgrade/eval-revalidation process

## 🚨 Incident response & rollback  (P1)
- [ ] **Incident playbook**: provider outage, **cost runaway**, prompt/model rollback, user comms
- [ ] **Kill switch** — you already have a partial one (`/api/mode` → mock; `MOCK_AGENTS=1`); formalize it
- [ ] **Staging environment** (SWA preview env) + **canary**; clear **rollback** for code/infra/prompts

## ♿ Accessibility & i18n  (P1)
- [ ] **Accessibility** — WCAG 2.1 AA / EN 301 549 (EU Accessibility Act); keyboard nav, screen readers,
  ARIA, contrast (employee-facing tool → likely required)
- [ ] **Localization** — German (and others); the UI + answers are English-only today
- [ ] **Frontend hardening** — Content-Security-Policy + HSTS headers (only `Cache-Control` set today),
  client-side error tracking (App Insights JS), build/minify/SRI

## 🔄 Product flywheel  (P2)
- [ ] **Feedback capture** (👍/👎) in the UI → grows the eval dataset → gates CI (the loop that improves the agents)
- [ ] **Server-side multi-turn memory** (currently client-side per capability)
- [ ] Usage analytics

---

## Recommended next 3 moves
1. **Remote Terraform state + `CanNotDelete` lock** — stops RG loss, enables team/CD. (P0, ~30 min)
2. **OpenTelemetry tracing → App Insights** — you already pay for App Insights; light it up. (P0)
3. **CI gate** (pytest + terraform validate + eval threshold) on Azure DevOps / self-hosted runner. (P1)

_Companion docs: `AGENT_TESTING_AND_EVALUATION.md` (eval strategy), `REQUIREMENTS.md` (MVP scope)._
