/* Relocation Agent — chat client with a citation source panel.
 *
 * Flow per turn:
 *   1. POST /api/classify  -> { capability, sensitive_topics }
 *   2. POST /api/<capability endpoint> with the per-capability thread_id (SSE stream)
 *   3. Consume SSE: meta -> tokens -> citations -> done
 *
 * Citations: hover a chip to preview the referenced text; click to pin the full
 * source text in the right-hand panel.
 */
// Same-origin "/api" locally (SWA CLI proxy / func host). In the cloud, the SWA Free plan
// can't link a backend, so deploy writes config.js setting window.RELOCATION_API_BASE to
// the Function App's absolute API URL (CORS-allowed).
const API = (window.RELOCATION_API_BASE || "/api").replace(/\/$/, "");

const ROUTE = { qa: "qa", checklist: "checklist", process: "process", escalation: "escalate" };
const CAP_LABEL = { qa: "Q&A", checklist: "Checklist", process: "Process", escalation: "Escalation" };

const DISCLAIMER =
  "This touches a legal, tax, immigration, contract, or personal-HR topic. " +
  "I can't give final advice on these — please contact your HR relocation team or the " +
  "relevant official authority for guidance specific to your situation.";

const threads = {}; // capability -> thread_id

const $ = (sel) => document.querySelector(sel);
const messagesEl = $("#messages");
const inputEl = $("#input");
const sendBtn = $("#send");
const tooltipEl = $("#tooltip");
const refBody = $("#ref-body");
const REF_PLACEHOLDER = refBody.innerHTML;

let activeChip = null;

// ---- backend mode badge (click to switch) --------------------------------------------
const modeBadge = $("#mode-badge");

function applyMode(info) {
  const isMock = info.backend === "mock";
  modeBadge.textContent = isMock ? "🧪 mock mode" : "☁️ live";
  modeBadge.classList.toggle("badge--cap", !isMock);
  modeBadge.classList.toggle("badge--warn", !isMock && !info.cloud_ready);
  modeBadge.title =
    `backend: ${info.backend} · deps ${info.status} · cloud_ready: ${info.cloud_ready}\nClick to switch`;
  return info;
}

fetch(`${API}/health`)
  .then((r) => r.json())
  .then(applyMode)
  .catch(() => (modeBadge.textContent = "offline"));

modeBadge.addEventListener("click", async () => {
  modeBadge.disabled = true;
  try {
    const r = await fetch(`${API}/mode`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "toggle" }),
    });
    const info = applyMode(await r.json());
    if (info.backend === "live" && !info.cloud_ready) {
      addSysNote(
        "Switched to live mode — Foundry isn't configured yet (cloud_ready: false), so answers may error until the cloud is deployed."
      );
    } else {
      addSysNote(`Switched to ${info.backend} mode.`);
    }
  } catch (_) {
    addSysNote("Couldn't switch backend mode (request failed).");
  } finally {
    modeBadge.disabled = false;
  }
});

function addSysNote(text) {
  const note = document.createElement("div");
  note.className = "sysnote";
  note.textContent = text;
  messagesEl.appendChild(note);
  scrollDown();
}

// ---- message UI ----------------------------------------------------------------------
function addUserMessage(text) {
  const wrap = document.createElement("div");
  wrap.className = "msg msg--user";
  const bubble = document.createElement("div");
  bubble.className = "msg__bubble";
  bubble.textContent = text;
  wrap.appendChild(bubble);
  messagesEl.appendChild(wrap);
  scrollDown();
}

function addAgentMessage() {
  const wrap = document.createElement("div");
  wrap.className = "msg msg--agent";

  const avatar = document.createElement("div");
  avatar.className = "msg__avatar";
  avatar.textContent = "🤖";

  const bubble = document.createElement("div");
  bubble.className = "msg__bubble";

  const meta = document.createElement("div");
  meta.className = "msg__meta";
  const capBadge = document.createElement("span");
  capBadge.className = "badge badge--cap";
  capBadge.textContent = "…";
  meta.appendChild(capBadge);

  const body = document.createElement("div");
  body.className = "msg__body cursor";
  body.style.whiteSpace = "pre-wrap";

  bubble.appendChild(meta);
  bubble.appendChild(body);
  wrap.appendChild(avatar);
  wrap.appendChild(bubble);
  messagesEl.appendChild(wrap);
  scrollDown();
  return { capBadge, body, bubble };
}

function scrollDown() {
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

// Minimal, safe markdown rendering applied once the answer is complete.
function renderMarkdown(text) {
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const lines = text.split("\n");
  let html = "";
  let inList = false;
  const closeList = () => { if (inList) { html += "</ul>"; inList = false; } };
  const bold = (s) => s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");

  for (const raw of lines) {
    const line = esc(raw.trimEnd());
    if (/^\s*-\s*\[\s?\]\s+/.test(line)) {
      if (!inList) { html += "<ul>"; inList = true; }
      html += `<li>☐ ${bold(line.replace(/^\s*-\s*\[\s?\]\s+/, ""))}</li>`;
    } else if (/^\s*[-*]\s+/.test(line)) {
      if (!inList) { html += "<ul>"; inList = true; }
      html += `<li>${bold(line.replace(/^\s*[-*]\s+/, ""))}</li>`;
    } else if (line.trim() === "") {
      closeList();
    } else {
      closeList();
      html += `<p>${bold(line)}</p>`;
    }
  }
  closeList();
  return html;
}

// ---- citations -----------------------------------------------------------------------
function renderCitations(items) {
  if (!items || !items.length) return null;
  const box = document.createElement("div");
  box.className = "citations";
  for (const c of items) {
    const el = document.createElement("span");
    el.className = "citation";
    const meta = [c.source, c.updated].filter(Boolean).join(" · ");
    el.innerHTML = `<b>[${c.n}]</b> ${escapeHtml(c.title)}${meta ? " — " + escapeHtml(meta) : ""}`;
    el._cite = c;
    el.addEventListener("mouseenter", () => showTooltip(el, c));
    el.addEventListener("mousemove", (e) => positionTooltip(e.clientX, e.clientY));
    el.addEventListener("mouseleave", hideTooltip);
    el.addEventListener("click", () => openRef(el, c));
    box.appendChild(el);
  }
  return box;
}

function escapeHtml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// ---- tooltip -------------------------------------------------------------------------
function showTooltip(chip, cite) {
  const text = cite.content || "(no preview available)";
  const preview = text.length > 220 ? text.slice(0, 220).trimEnd() + "…" : text;
  tooltipEl.innerHTML =
    `${escapeHtml(preview)}<span class="tooltip__hint">Click to pin full source →</span>`;
  tooltipEl.hidden = false;
  const r = chip.getBoundingClientRect();
  positionTooltip(r.left + r.width / 2, r.top);
  requestAnimationFrame(() => tooltipEl.setAttribute("data-show", ""));
}

function positionTooltip(x, y) {
  if (tooltipEl.hidden) return;
  const pad = 12;
  const w = tooltipEl.offsetWidth;
  const h = tooltipEl.offsetHeight;
  let left = x - w / 2;
  left = Math.max(pad, Math.min(left, window.innerWidth - w - pad));
  let top = y - h - 10;
  if (top < pad) top = y + 18; // flip below if no room above
  tooltipEl.style.left = `${left}px`;
  tooltipEl.style.top = `${top}px`;
}

function hideTooltip() {
  tooltipEl.removeAttribute("data-show");
  tooltipEl.hidden = true;
}

// ---- reference panel -----------------------------------------------------------------
function openRef(chip, cite) {
  hideTooltip();
  if (activeChip && activeChip !== chip) activeChip.classList.remove("is-active");
  activeChip = chip;
  chip.classList.add("is-active");

  const meta = [cite.source, cite.updated].filter(Boolean).join(" · ");
  refBody.innerHTML = `
    <div class="source-card">
      <span class="source-card__num">[${cite.n}]</span>
      <h2 class="source-card__title"></h2>
      <p class="source-card__meta"></p>
      <div class="source-card__text"></div>
    </div>`;
  refBody.querySelector(".source-card__title").textContent = cite.title || "Source";
  refBody.querySelector(".source-card__meta").textContent = meta;
  refBody.querySelector(".source-card__text").textContent =
    cite.content || "(No source text available in this mode.)";

  document.body.classList.add("ref-open"); // slide-over on narrow screens
}

function closeRef() {
  if (activeChip) { activeChip.classList.remove("is-active"); activeChip = null; }
  refBody.innerHTML = REF_PLACEHOLDER;
  document.body.classList.remove("ref-open");
}

// ---- send a turn ---------------------------------------------------------------------
async function sendTurn(message) {
  addUserMessage(message);
  const ui = addAgentMessage();
  setBusy(true);

  let capability = "qa";
  try {
    const cr = await fetch(`${API}/classify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message }),
    });
    if (cr.ok) capability = (await cr.json()).capability || "qa";
  } catch (_) { /* fall back to qa */ }

  ui.capBadge.textContent = CAP_LABEL[capability] || capability;

  const route = ROUTE[capability] || "qa";
  let answer = "";
  let citations = null;

  try {
    const resp = await fetch(`${API}/${route}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, thread_id: threads[capability] || null }),
    });
    if (!resp.ok || !resp.body) throw new Error(`HTTP ${resp.status}`);

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let sep;
      while ((sep = buffer.indexOf("\n\n")) !== -1) {
        const chunk = buffer.slice(0, sep);
        buffer = buffer.slice(sep + 2);
        const dataLine = chunk.split("\n").find((l) => l.startsWith("data:"));
        if (!dataLine) continue;
        const evt = JSON.parse(dataLine.slice(5).trim());

        if (evt.type === "meta") {
          if (evt.thread_id) threads[evt.capability || capability] = evt.thread_id;
          if (evt.capability) ui.capBadge.textContent = CAP_LABEL[evt.capability] || evt.capability;
          if (evt.escalated && !ui.bubble.querySelector(".disclaimer")) {
            const banner = document.createElement("div");
            banner.className = "disclaimer";
            banner.textContent = "⚠️ " + DISCLAIMER;
            ui.bubble.insertBefore(banner, ui.body);
          }
        } else if (evt.type === "token") {
          answer += evt.text;
          ui.body.textContent = answer;
          scrollDown();
        } else if (evt.type === "citations") {
          citations = evt.items;
        } else if (evt.type === "error") {
          answer += `\n\n_(${evt.message})_`;
          ui.body.textContent = answer;
        }
      }
    }
  } catch (err) {
    answer = answer || `Sorry — something went wrong (${err.message}).`;
  }

  ui.body.classList.remove("cursor");
  ui.body.innerHTML = renderMarkdown(answer);

  const cites = renderCitations(citations);
  if (cites) ui.bubble.appendChild(cites);

  setBusy(false);
  scrollDown();
}

function setBusy(busy) {
  sendBtn.disabled = busy;
  inputEl.disabled = busy;
  if (!busy) inputEl.focus();
}

// ---- events --------------------------------------------------------------------------
$("#composer").addEventListener("submit", (e) => {
  e.preventDefault();
  const text = inputEl.value.trim();
  if (!text) return;
  inputEl.value = "";
  sendTurn(text);
});

messagesEl.addEventListener("click", (e) => {
  const chip = e.target.closest(".chip");
  if (chip && chip.dataset.prompt) sendTurn(chip.dataset.prompt);
});

$("#ref-close").addEventListener("click", closeRef);
window.addEventListener("keydown", (e) => { if (e.key === "Escape") closeRef(); });
