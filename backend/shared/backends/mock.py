"""Mock backend — canned, fully offline.

Two purposes only:
  1. Confirm every capability API is routed correctly and the app boots with all
     dependencies installed (run mock locally, hit the endpoints + /api/health).
  2. Let the frontend be developed without the cloud round-trip.

It calls NO Azure service. Answer text and citations are fixtures.
"""
from __future__ import annotations

import asyncio
import uuid
from typing import AsyncIterator

from ..streaming import sse

# Small delay between chunks so the UI visibly streams.
_DELAY_S = 0.02

_TEXT = {
    "qa": (
        "Here are the documents commonly relevant for relocating to Germany [1]:\n\n"
        "- **Valid passport / national ID** for you and any dependents.\n"
        "- **Employment contract or offer letter** from your Microsoft entity.\n"
        "- **Proof of address** (rental contract or registration confirmation).\n"
        "- **Visa / residence documentation** where applicable (handled separately).\n\n"
        "Exact requirements depend on your nationality and role. "
        "Sources: [1] HR Relocation FAQ."
    ),
    "checklist": (
        "Here is a starter **new-hire** relocation checklist for Germany [1]:\n\n"
        "**Before arrival**\n"
        "- [ ] Confirm start date and sign your employment contract (internal) [1]\n"
        "- [ ] Gather passport and required documents (external) [1]\n"
        "- [ ] Arrange temporary accommodation (external) [2]\n\n"
        "**On / after arrival**\n"
        "- [ ] Register your address (Anmeldung) at the local office (external) [2]\n"
        "- [ ] Open a German bank account (external) [2]\n\n"
        "**First weeks**\n"
        "- [ ] Complete IT and workplace onboarding (internal) [1]\n"
        "- [ ] Meet your onboarding buddy (internal) [1]\n\n"
        "Sources: [1] HR Onboarding Guide, [2] Germany Relocation Process."
    ),
    "process": (
        "At a high level, relocating to Germany happens in four phases [1]:\n\n"
        "1. **Before arrival** — offer, contract, document prep, and travel/housing planning.\n"
        "2. **Arrival** — address registration (Anmeldung), banking, and local setup.\n"
        "3. **First weeks** — IT/workplace onboarding and meeting your team and buddy.\n"
        "4. **Settled in** — ongoing support and any follow-up administrative steps.\n\n"
        "Each phase has its own checklist if you'd like the detailed steps. "
        "Sources: [1] Germany Relocation Process Overview."
    ),
    "escalation": (
        "Thanks for asking — this is an important question, and I want to point you to the "
        "right place rather than risk giving you incorrect guidance.\n\n"
        "For visa, tax, immigration, contract, or personal-HR matters, your **HR relocation "
        "team** and the relevant **official authority** are the correct sources [1].\n\n"
        "Sources: [1] HR Escalation Contacts."
    ),
}

_CITATIONS = {
    "qa": [
        {
            "n": 1, "title": "HR Relocation FAQ", "source": "hr-faq", "updated": "2026-05",
            "content": (
                "Commonly required documents include a valid passport or national ID for you "
                "and any dependents, your signed employment contract or offer letter, proof of "
                "address (rental contract or Anmeldung confirmation), recent passport photos, "
                "and, where applicable, visa or residence-permit paperwork. Exact requirements "
                "depend on your nationality and role. Visa/immigration specifics are handled by "
                "HR and official authorities."
            ),
        }
    ],
    "checklist": [
        {
            "n": 1, "title": "HR Onboarding Guide", "source": "hr-onboarding", "updated": "2026-05",
            "content": (
                "New-hire relocation: before arrival, sign the employment contract (internal) "
                "and gather passport and documents (external). On/after arrival, register your "
                "address (Anmeldung) and open a bank account. In the first weeks, complete IT "
                "and workplace onboarding and meet your onboarding buddy."
            ),
        },
        {
            "n": 2, "title": "Germany Relocation Process", "source": "reloc-process", "updated": "2026-04",
            "content": (
                "Temporary accommodation should be arranged before arrival. After arrival, the "
                "address registration (Anmeldung) at the local Bürgeramt is required and is used "
                "for banking, the tax ID, and more."
            ),
        },
    ],
    "process": [
        {
            "n": 1, "title": "Germany Relocation Process Overview", "source": "reloc-process", "updated": "2026-04",
            "content": (
                "The journey has four phases. Before arrival: offer, contract, document prep, and "
                "travel/housing planning. Arrival: address registration (Anmeldung), banking, and "
                "local setup. First weeks: IT/workplace onboarding and meeting your team and buddy. "
                "Settled in: ongoing support and any follow-up administrative steps."
            ),
        }
    ],
    "escalation": [
        {
            "n": 1, "title": "HR Escalation Contacts", "source": "hr-contacts", "updated": "2026-05",
            "content": (
                "For legal, tax, immigration, visa/residence-permit, contract, or personal-HR "
                "matters, contact your HR relocation team as the first point of contact. They can "
                "route you to the appropriate specialist (e.g. an immigration partner or tax "
                "advisor) or official authority. The assistant does not provide final advice on "
                "these topics."
            ),
        }
    ],
}


class MockBackend:
    """Streams canned answers; never touches Azure."""

    async def stream_turn(self, capability, message, thread_id, escalated) -> AsyncIterator[str]:
        tid = thread_id or f"mock-{uuid.uuid4().hex[:8]}"
        yield sse({"type": "meta", "capability": capability, "thread_id": tid, "escalated": escalated})

        text = _TEXT.get(capability, _TEXT["qa"])
        for word in text.split(" "):
            yield sse({"type": "token", "text": word + " "})
            await asyncio.sleep(_DELAY_S)

        yield sse({"type": "citations", "items": _CITATIONS.get(capability, [])})
        yield sse({"type": "done"})
