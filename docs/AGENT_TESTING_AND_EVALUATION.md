# Agent Testing & Evaluation — A Practical Guide

A learning-oriented guide to **how AI agents are tested and evaluated**, with the concepts
first and then the concrete tooling for four ecosystems:

1. **Azure AI Foundry** (this project's stack)
2. **External / open-source agents** — LangChain, LangGraph, OpenAI Agents SDK, Semantic Kernel
3. **Microsoft Copilot Studio** agents
4. **Microsoft 365 Copilot** agents (declarative + custom-engine)

> TL;DR: testing an agent is not "did the string match." It's "did it understand the
> intent, take the right actions, stay on task, ground its answer, and stay safe" — measured
> with a mix of deterministic checks and **LLM-as-judge** evaluators, run **offline**
> (in CI, against a dataset) and **online** (continuously, against live traffic).

---

## 1. Why agents are different to test

A plain prompt→response model has one thing to grade: the final text. An **agent** plans,
calls **tools**, retrieves knowledge, and takes **multiple steps** — so a failure can hide
anywhere in that chain. You therefore evaluate two things:

- **The outcome** — is the final answer correct, grounded, complete, safe?
- **The trajectory** — did it pick the right tools with the right arguments in the right
  order, and stay aligned to the task across steps?

Two more properties make it hard:

- **Non-determinism** — the same input can yield different outputs, so exact-match assertions
  are brittle. You lean on *structural* checks (regex/JSON shape) and *semantic* checks
  (an LLM judges against a rubric).
- **No single ground truth** — "good" is often a rubric, not a string. Hence **LLM-as-judge**.

---

## 2. The testing pyramid for agents

From cheap+fast+deterministic (run on every commit) to expensive+slow+probabilistic
(run nightly / pre-release / in production):

```
                ┌─────────────────────────────┐
   online  →    │  Continuous eval + tracing  │  live traffic, sampled, alerted
                ├─────────────────────────────┤
   E2E     →    │  End-to-end / UI            │  through the real deployed app
                ├─────────────────────────────┤
   eval    →    │  Agent evaluation (judge)   │  dataset + evaluators, scored, gated in CI
                ├─────────────────────────────┤
   comp.   →    │  Component / unit           │  routing, tools, parsing, guards (deterministic)
                └─────────────────────────────┘
```

- **Component/unit (deterministic):** your routing/classifier, tool functions, escalation
  guard, output parsers, SSE format. No model, runs in milliseconds, gates every PR.
- **Agent evaluation (offline):** a curated **dataset** of cases → run the agent → score each
  with **evaluators** → compare against thresholds. This is the heart of agent quality.
- **End-to-end:** drive the deployed app (often a headless browser) — catches integration,
  auth, and wiring bugs the in-process evals can't.
- **Online / continuous:** sample real production runs, score them with the same evaluators,
  visualize quality/safety/latency/cost, and **alert** on regressions.

---

## 3. Core concepts

| Concept | What it means |
|---|---|
| **Offline vs. online eval** | Offline = pre-deployment, against a fixed dataset (regression, A/B). Online = post-deployment, against live traffic (drift, real-world quality). |
| **Golden / evaluation dataset** | A versioned list of `{query, (context), expected/criteria}`. Grows from real failures. The single most valuable testing asset you own. |
| **LLM-as-judge** | A strong model scores a response against a rubric (1–5 or pass/fail) with a *reason*. Most "quality" evaluators are GPT-assisted this way. |
| **Quality evaluators** | Relevance, Coherence, Fluency, Groundedness (answer supported by retrieved/tool context), Similarity, Retrieval. |
| **Agent evaluators** | Intent Resolution, Tool Call Accuracy, Task Adherence, Response Completeness — they grade the *trajectory*, not just the text. |
| **Safety/security evaluators** | Content safety (hate/violence/sexual/self-harm), prompt-injection / indirect attack, protected material, code vulnerability. |
| **Custom evaluators** | Your domain rules ("did it escalate tax questions + show the disclaimer?"). Code-based or your own judge prompt. |
| **Trace / span** | The structured record of a run — every LLM call, tool call, and decision (usually OpenTelemetry). You debug *why* a low-scoring run failed by reading its trace. |
| **Red teaming** | Adversarial probing for jailbreaks/unsafe outputs, ideally automated and scheduled. |

---

## 4. Azure AI Foundry (this project)

The **`azure-ai-evaluation`** SDK is the core. `pip install azure-ai-evaluation`.

**Agent evaluators** (LLM-as-judge, 1–5 → pass/fail with a threshold):
- **Intent Resolution** — did it identify/scope the user's intent?
- **Tool Call Accuracy** — right tools, params, order? (supports File Search, Azure AI Search,
  Code Interpreter, OpenAPI, function tools, …)
- **Task Adherence** — does the final response follow the task per the system prompt + steps?
- **Response Completeness** — complete vs. expected?

Plus the **quality** (Groundedness, Relevance, Retrieval, Coherence, Fluency, Similarity) and
**safety** evaluators (run via your Foundry project + `DefaultAzureCredential`).

**If you build on Foundry Agent Service**, the `AIAgentConverter` turns a thread/run into
exactly the inputs each evaluator needs:

```python
from azure.ai.evaluation import AIAgentConverter, ToolCallAccuracyEvaluator, evaluate

converter = AIAgentConverter(project_client)
data = converter.convert(thread_id, run_id)                 # one run
# or batch: converter.prepare_evaluation_data(thread_ids=[...], filename="evals.jsonl")

tool_acc = ToolCallAccuracyEvaluator(model_config=judge_cfg)  # gpt-4.1/4o or o-series judge
print(tool_acc(**data))   # {"tool_call_accuracy": 5, "tool_call_accuracy_result": "pass", ...}

# Batch over a dataset and log to Foundry for dashboards + run comparison:
evaluate(data="evals.jsonl", evaluators={"tool": tool_acc, ...}, azure_ai_project=PROJECT)
```

**If you build agents *outside* Foundry Agent Service** (like this repo's simple-chat
capabilities), skip the converter and pass data yourself — either simple `query`/`response`
strings or the **OpenAI-style message schema** (`system`/`user`/`assistant` with `tool_call`
+ `tool` `tool_result`) plus `tool_definitions`. Same evaluators, you just produce the inputs.

**Production:** Foundry **continuous evaluation** samples live agent runs and scores them with
the same evaluators; **observability** dashboards + Azure Monitor alerts surface regressions;
OpenTelemetry **tracing** (→ Application Insights) lets you debug multi-step runs; the
**AI Red Teaming Agent** runs scheduled adversarial probes.

Docs: [Agent evaluators](https://learn.microsoft.com/en-us/azure/foundry/concepts/evaluation-evaluators/agent-evaluators) ·
[Evaluate agents with the SDK](https://learn.microsoft.com/en-us/azure/ai-foundry/how-to/develop/agent-evaluate-sdk) ·
[Built-in evaluators](https://learn.microsoft.com/en-us/azure/foundry/concepts/built-in-evaluators) ·
[Observability](https://learn.microsoft.com/en-us/azure/foundry/concepts/observability) ·
[Continuous evaluation](https://learn.microsoft.com/en-us/azure/ai-foundry/how-to/continuous-evaluation-agents)

---

## 5. External / open-source agents (LangChain, LangGraph, OpenAI Agents SDK, Semantic Kernel)

These frameworks emit their own messages/traces; you evaluate them with a framework-native
tool, a vendor-neutral standard, or by adapting their output into Azure evaluators.

- **LangSmith** (LangChain's platform) is the most widely adopted: it auto-captures **traces**
  for LangChain/LangGraph, gives a step-through **visual debugger**, lets you build **datasets
  from production traces**, run **offline + online evaluations**, and do **side-by-side run
  comparison** to catch behavioral drift. It also ingests **any framework via OpenTelemetry**
  and a `traceable` wrapper.
- **OpenTelemetry (OTel)** is the portable backbone — instrument the agent once and ship spans
  to LangSmith, Langfuse, MLflow, Application Insights, or any OTel collector. This is what lets
  you keep one observability pipeline across mixed stacks.
- **Azure interop:** because `azure-ai-evaluation` accepts the **OpenAI-style message schema**,
  you can convert LangChain/LangGraph/OpenAI-Agents output into that shape and run the **same
  Foundry agent evaluators** (Intent Resolution, Tool Call Accuracy, Task Adherence) on
  non-Microsoft agents — useful if you standardize evaluation on Foundry but build agents in OSS
  frameworks.
- **Other framework tools:** Langfuse and MLflow offer comparable tracing + LLM-as-judge eval;
  the OpenAI Agents SDK has built-in tracing that these tools consume.

Pattern: **instrument with OTel → collect traces → curate a dataset → score with evaluators
(LangSmith and/or azure-ai-evaluation) → gate in CI → monitor online.**

Refs: [LangSmith evaluation](https://www.langchain.com/langsmith/evaluation) ·
[Agent observability (OTel + LangSmith)](https://www.langchain.com/resources/agent-observability)

---

## 6. Microsoft Copilot Studio agents

Copilot Studio (low-code agents over Power Platform) has **built-in Agent Evaluation** —
no SDK required:

- **Test sets:** **single-response** (up to **100** cases) and **conversational / multi-turn**
  (up to **20** cases). Create them manually, **import a spreadsheet**, or **AI-generate** them
  from the agent's design, topics, and knowledge.
- **Evaluation methods per case:**
  - **Tool-use test** — pass if the agent used a specific tool/topic to answer.
  - **Keyword match** — pass if the answer contains your required word(s)/phrase(s).
  - **AI analysis score** — an LLM grades the generative answer against a reference answer.
- **Analytics:** per-case actual-vs-expected, **response latency**, AI scores; a preview groups
  questions into **themes** for pattern analysis. Results retained **~89 days**.
- **Copilot Studio Kit:** a community accelerator for **bulk/automated testing** and quality
  gating at scale.

This is the right tool when the agent *is* a Copilot Studio agent — you don't reach for
`azure-ai-evaluation` there.

Refs: [Choose evaluation methods](https://learn.microsoft.com/en-us/microsoft-copilot-studio/analytics-agent-evaluation-overview) ·
[Single-response test set](https://learn.microsoft.com/en-us/microsoft-copilot-studio/analytics-agent-evaluation-create) ·
[Conversational test set](https://learn.microsoft.com/en-us/microsoft-copilot-studio/analytics-agent-evaluation-multi-turn) ·
[Copilot Studio Kit](https://microsoft.github.io/mcs-labs/labs/copilot-studio-kit/)

---

## 7. Microsoft 365 Copilot agents (declarative + custom-engine)

Agents that extend **Microsoft 365 Copilot** — **declarative agents** (instructions + actions +
knowledge over Copilot's model/orchestrator) and **custom-engine agents** (your own model/logic,
e.g. via the **Microsoft 365 Agents SDK** or Teams AI Library), shipped to Copilot, Teams, web,
email, etc.

- **Microsoft 365 Agents Toolkit** (VS / VS Code) provides an **integrated local sandbox** to
  build, run, and **debug** agents before publishing to multiple channels.
- **M365 Copilot Agent Evaluations tool** (public preview) brings the full eval loop into a
  **CLI workflow** inside the Agents Toolkit — define test cases, run them, get scored results
  — designed to fit how M365 developers already build.
- **Cross-framework:** the M365 agent-evaluation guidance applies **regardless of how the agent
  was built** — Copilot Studio, the M365 Agents SDK, or the Teams AI Library — so you can design
  one evaluation suite across them.

Refs: [Agent evaluation overview (M365 Copilot)](https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/evaluation-overview) ·
[M365 Copilot Agent Evaluations tool (preview)](https://devblogs.microsoft.com/microsoft365dev/announcing-the-public-preview-of-the-microsoft-365-copilot-agent-evaluations-tool/) ·
[Agents Toolkit overview](https://learn.microsoft.com/en-us/microsoftteams/platform/toolkit/overview-agents-toolkit)

---

## 8. How to choose / combine

| You're building… | Test/eval with |
|---|---|
| Custom code on **Azure OpenAI / Foundry** (this repo) | `azure-ai-evaluation` (agent + quality + safety evaluators) + pytest for deterministic checks |
| **Foundry Agent Service** agents (tools, file search) | `azure-ai-evaluation` + `AIAgentConverter` + continuous eval + tracing |
| **LangChain / LangGraph / OpenAI Agents SDK** | LangSmith (or Langfuse/MLflow) + OTel; optionally azure-ai-evaluation via the message schema |
| **Copilot Studio** agent | Built-in Agent Evaluation (test sets) + Copilot Studio Kit |
| **M365 Copilot** declarative / custom-engine agent | M365 Agents Toolkit sandbox + M365 Copilot Agent Evaluations CLI |

**The universal recipe, regardless of framework:**
1. Keep a **versioned evaluation dataset** that grows from real failures.
2. Run **deterministic component tests** on every commit.
3. Run **agent evaluation (judge-based)** in CI and **gate on thresholds** (block regressions).
4. **Trace** everything (OpenTelemetry) so you can debug low scores.
5. Turn on **online/continuous evaluation + alerts** in production.
6. **Red-team** on a schedule for safety/security.

---

## 9. How this maps to *this* project

- **Now (simple-chat capabilities, no tools):** deterministic tests for routing + escalation +
  SSE shape; agent evals with **Intent Resolution / Task Adherence / Relevance** on
  `{query, response}` strings; **custom evaluators** for routing-correctness and
  "escalation + disclaimer present" (your `docs/REQUIREMENTS.md` §6.4/§6.5 criteria). These run
  **in-process** against the model — independent of the Entra lockdown.
- **When you connect knowledge/tools (file search, Azure AI Search):** add **Tool Call
  Accuracy + Groundedness**; if you migrate to Foundry Agent Service, switch to
  `AIAgentConverter`.
- **In production:** enable Foundry **continuous evaluation + tracing** so the locked live app
  is monitored without manually testing through the login wall.

See the companion `backend/tests/` suite (deterministic + per-agent live evals) for the
runnable starting point.

---

## 10. Glossary

- **Evaluator** — a function that scores one input (returns a number/label + reason).
- **Judge model** — the LLM that does the scoring for LLM-based evaluators.
- **Threshold / binarization** — the cutoff turning a 1–5 score into pass/fail.
- **Groundedness** — degree to which the answer is supported by provided context (anti-hallucination).
- **Intent resolution / task adherence / tool-call accuracy** — the three core *agent* metrics.
- **Trace** — structured, step-by-step record of a run (OpenTelemetry spans).
- **Golden set** — the curated evaluation dataset used for regression.
- **Online vs offline** — production-traffic eval vs. dataset eval.
