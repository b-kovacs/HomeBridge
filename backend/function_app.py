"""Relocation Agent — Azure Functions (Python v2) API.

One streaming endpoint per capability (each backed by its own Foundry agent + file-search
store), plus a convenience /api/chat that classifies + routes a single chat box, and a
/api/classify transparency endpoint. Responses stream as Server-Sent Events.

Access (cloud): the Function is linked as the Static Web App's backend. Linking makes the
Function SWA-exclusive at the platform level (only the SWA can call it; the Function's own
URL returns 401 to the public), and the SWA gates the whole site behind Entra login,
restricted to one user. So no function-level auth is needed here.
"""
from __future__ import annotations

import logging

import azure.functions as func
from azurefunctions.extensions.http.fastapi import JSONResponse, Request, StreamingResponse

from shared import backends
from shared import classify as classifier
from shared import readiness

log = logging.getLogger("relocation.api")

app = func.FunctionApp(http_auth_level=func.AuthLevel.ANONYMOUS)

# route segment -> capability key
_ROUTE_CAPABILITY = {
    "qa": "qa",
    "checklist": "checklist",
    "process": "process",
    "escalate": "escalation",
}

_SSE_HEADERS = {
    "Cache-Control": "no-cache",
    "Connection": "keep-alive",
    "X-Accel-Buffering": "no",  # discourage proxy buffering of the stream
}


async def _read_turn(req: Request) -> tuple[str, str | None]:
    """Extract (message, thread_id) from the request JSON body."""
    try:
        body = await req.json()
    except Exception:
        body = {}
    message = (body.get("message") or body.get("question") or "").strip()
    thread_id = body.get("thread_id") or None
    return message, thread_id


def _stream(capability: str, message: str, thread_id: str | None, escalated: bool) -> StreamingResponse:
    return StreamingResponse(
        backends.get_backend().stream_turn(capability, message, thread_id, escalated),
        media_type="text/event-stream",
        headers=_SSE_HEADERS,
    )


# --- One API per capability (each its own agent + index) -------------------------------

@app.route(route="qa", methods=[func.HttpMethod.POST])
async def qa(req: Request) -> StreamingResponse:
    message, thread_id = await _read_turn(req)
    escalated = classifier.escalation.is_sensitive(message)
    return _stream("qa", message, thread_id, escalated)


@app.route(route="checklist", methods=[func.HttpMethod.POST])
async def checklist(req: Request) -> StreamingResponse:
    message, thread_id = await _read_turn(req)
    escalated = classifier.escalation.is_sensitive(message)
    return _stream("checklist", message, thread_id, escalated)


@app.route(route="process", methods=[func.HttpMethod.POST])
async def process(req: Request) -> StreamingResponse:
    message, thread_id = await _read_turn(req)
    escalated = classifier.escalation.is_sensitive(message)
    return _stream("process", message, thread_id, escalated)


@app.route(route="escalate", methods=[func.HttpMethod.POST])
async def escalate(req: Request) -> StreamingResponse:
    message, thread_id = await _read_turn(req)
    return _stream("escalation", message, thread_id, escalated=True)


# --- Convenience: classify + route a single chat box -----------------------------------

@app.route(route="chat", methods=[func.HttpMethod.POST])
async def chat(req: Request) -> StreamingResponse:
    """Classify the turn, then stream the chosen capability's agent."""
    message, thread_id = await _read_turn(req)
    decision = classifier.classify(message)
    capability = decision["capability"]
    escalated = capability == "escalation" or bool(decision["sensitive_topics"])
    return _stream(capability, message, thread_id, escalated)


@app.route(route="classify", methods=[func.HttpMethod.POST])
async def classify_route(req: Request) -> JSONResponse:
    """Return the routing decision without answering (transparency / debugging)."""
    message, _ = await _read_turn(req)
    return JSONResponse(classifier.classify(message))


# --- Health ----------------------------------------------------------------------------

@app.route(route="health", methods=[func.HttpMethod.GET])
async def health(req: Request) -> JSONResponse:
    """Readiness: active backend, live-dependency import checks, and cloud-readiness.

    Locked behind the SWA like the rest (no anonymous probe in the cloud).
    """
    return JSONResponse(readiness.check())


@app.route(route="mode", methods=[func.HttpMethod.GET, func.HttpMethod.POST])
async def mode(req: Request) -> JSONResponse:
    """Read or switch the active backend at runtime (mock <-> live).

    POST body: {"mode": "mock" | "live" | "toggle"}. Process-local override — intended
    for local dev / demos. Returns the new mode plus readiness so the UI can warn when
    switching to live before the cloud is configured.
    """
    if req.method == "POST":
        try:
            body = await req.json()
        except Exception:
            body = {}
        requested = str(body.get("mode") or "toggle").lower()
        if requested == "toggle":
            requested = "live" if backends.current_mode() == "mock" else "mock"
        try:
            backends.set_mode(requested)
        except ValueError:
            return JSONResponse({"error": "mode must be 'mock', 'live', or 'toggle'"}, status_code=400)

    r = readiness.check()
    return JSONResponse(
        {"backend": r["backend"], "status": r["status"], "cloud_ready": r["cloud_ready"]}
    )
