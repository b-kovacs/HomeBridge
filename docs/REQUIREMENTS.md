# Relocation Agent — Requirements (MVP)

## 1. Project Summary
The current hackathon project focuses on building a **Relocation Agent** that supports employees,
candidates, or HR teams with relocation-related questions and onboarding guidance in Germany.
The goal is to create a useful prototype that demonstrates how an AI-powered agent can provide
structured, accessible, and context-aware relocation support.

This document captures the initial requirements, assumptions, user needs, MVP scope, open
questions, and team responsibilities.

## 2. Background
Relocation and onboarding can involve many recurring questions around processes, required
documents, timelines, local setup, and HR support. The Relocation Agent should help users find
relevant information more easily and reduce repetitive manual effort for HR or onboarding teams.

This is an initial hackathon concept and the requirements may evolve based on further HR input,
user research, and technical feasibility.

## 3. Problem Statement
The core challenge is not only the complexity and cost of relocating and onboarding employees in
Germany, but also the broader organizational impact of fragmented knowledge, manual processes, and
inconsistent guidance — resulting in lost productivity, significant HR overhead, compliance risks,
and diminished employee experience.

To address this, the Relocation Agent project will deliver an AI-powered prototype that:
- centralizes relocation and onboarding knowledge
- automates responses to common questions
- generates structured checklists
- provides clear escalation paths for sensitive topics

with the targets of:
- reducing repetitive HR workload
- accelerating employee readiness
- ensuring compliance
- demonstrating a scalable, responsible approach to knowledge management that can be extended
  across markets and functions.

## 4. Target Group

| User Group | Description | Main Needs |
| --- | --- | --- |
| Relocating employee | A new or existing employee moving to Germany | Clear guidance, checklist, timeline, required documents |
| Candidate / new hire | A person preparing to join the company in Germany | High-level relocation and onboarding information |
| HR team | HR stakeholders supporting relocation and onboarding | Reduced repetitive questions, structured information delivery |
| Manager / buddy | Internal contact supporting the new employee | Overview of onboarding steps and responsibilities |

## 5. User Needs
The agent should help users to:
- Understand the relocation and onboarding process in Germany
- Get answers to frequently asked questions
- Receive a structured checklist of next steps
- Identify which documents or information may be required
- Understand who to contact for topics that require human support
- Navigate onboarding-related information more easily

## 6. MVP Scope

### 6.1 MVP Target
Deliver a working prototype of a Relocation Agent for Germany that can answer common relocation and
onboarding questions, generate a basic scenario-based checklist, provide high-level process
guidance, escalate sensitive topics to HR or official support, and show the source or uncertainty
behind its answers.

The MVP is only complete when the main information pieces connect into one user journey:
1. The user asks a relocation or onboarding question.
2. The agent identifies whether the question is factual, process-related, checklist-related, or sensitive.
3. The agent responds using approved knowledge sources.
4. The agent provides a structured answer, checklist, or process overview.
5. The agent includes source attribution or states uncertainty.
6. The agent escalates legal, tax, immigration, contract, or personal HR topics instead of giving risky advice.

### 6.2 Capabilities in Scope

| Capability | Target | Does | Does not | Priority |
| --- | --- | --- | --- | --- |
| Structured Question Answering Engine | Parse user queries and return concise structured answers from a curated KB | Factual, process, policy questions | Generate checklists, escalate, track progress | High |
| Dynamic Checklist Generator | Create a personalized step-by-step checklist per scenario | New hire, internal transfer, external candidate | Answer open questions, legal/HR decisions | High |
| Process Guidance Module | High-level sequential overview of relocation/onboarding | Timeline overviews, process explanations | Detailed FAQ, checklists | High |
| Escalation & Disclaimers Handler | Detect sensitive topics and guide to HR/official support | Legal, tax, visa, immigration, contract, personal HR | Direct legal/tax/immigration/employment advice | High |
| Source Attribution Layer | Attach source references/provenance to answers | Show where the answer comes from | Validate or create new HR knowledge | Medium |
| Conversational Interface | Natural FAQ-style multi-turn interaction | Multi-turn + session context | Replace the other modules | Medium |

### 6.4 Done When

| Criteria | Success Measure |
| --- | --- |
| Answers common questions with structured responses | ≥80% of top-20 questions get validated, source-based answers |
| Generates useful checklists | Covers 3 scenarios: new hire, internal transfer, external candidate |
| Explains the process clearly | Stepwise overview for ≥2 user types (employee, manager) |
| Handles sensitive topics responsibly | All legal/tax/immigration/contract/personal HR → escalation + disclaimer |
| Shows information provenance | ≥90% of responses include a source reference or uncertainty statement |
| Supports a conversational demo | ≥10 FAQ-style turns while maintaining session context |
| MVP flow works end-to-end | Q&A, checklist, process, escalation, source attribution work together in one demo |

### 6.6 Out of Scope for MVP
- Legal, tax, or immigration advice (escalate instead)
- Personalized HR decisions / confidential employee data
- End-to-end HR workflow automation; production HR system integration
- Full progress tracking (stretch goal only)
- External recommendations or ads (needs stakeholder approval)

### 6.7 MVP Boundary Statement
The MVP is not a full HR relocation platform. It is a **source-grounded prototype** that
demonstrates how an AI agent could reduce repetitive relocation questions, guide users through
common steps, and safely redirect sensitive topics to HR or official support.

## 8. Non-Functional Requirements

| Category | Requirement |
| --- | --- |
| Usability | Easy to use; clear, concise responses |
| Trustworthiness | Avoid unsupported claims; clearly indicate uncertainty |
| Privacy | Do not request/process sensitive personal data unless necessary and approved |
| Compliance | Do not provide legal/tax/immigration/employment advice as final guidance |
| Safety | Recommend contacting HR or official resources for case-specific questions |
| Maintainability | Knowledge base easy to update with new HR/onboarding information |
| Demo readiness | Support a simple, repeatable demo flow for the presentation |

> Full spec (scenarios, acceptance test cases §6.5, information pieces §6.3) is preserved in the
> team's source document; the sections above are the load-bearing requirements for the build.
