/* HomeBridge — Health Insurance Flow.
 * A 6-step health-insurance enrollment wizard (sidebar + services catalog +
 * stepper + 6 screens + Copilot panel + toasts). Static/self-contained —
 * re-renders #app on each state change. No backend required. */
(function () {
  "use strict";

  // ---- theme ----
  const ACCENT = "#5b46e5";
  function darken(hex, amt) {
    const h = (hex || "#5b46e5").replace("#", "");
    const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    r = Math.round(r * (1 - amt)); g = Math.round(g * (1 - amt)); b = Math.round(b * (1 - amt));
    return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
  }
  function hexToSoft(hex) {
    const h = (hex || "#5b46e5").replace("#", "");
    const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return "rgba(" + r + "," + g + "," + b + ",0.1)";
  }
  const ACCENT_DARK = darken(ACCENT, 0.18);
  const ACCENT_SOFT = hexToSoft(ACCENT);

  // ---- data ----
  const PROVIDERS = [
    { key: "TK", mono: "TK", name: "Techniker Krankenkasse", color: "#1f6fdc", tint: "#e7f0fc", price: "€280", rating: "4.6", hl: ["English support", "Great app", "Strong digital services"] },
    { key: "AOK", mono: "AOK", name: "AOK – Die Gesundheitskasse", color: "#0a9d57", tint: "#e6f7ee", price: "€275", rating: "4.4", hl: ["Wide local network", "Many branches", "Good customer service"] },
    { key: "BARMER", mono: "BA", name: "BARMER", color: "#17813b", tint: "#e8f4ec", price: "€290", rating: "4.3", hl: ["Digital first", "Bonus programs", "Health courses"] },
    { key: "DAK", mono: "DAK", name: "DAK-Gesundheit", color: "#e8631a", tint: "#fdeee4", price: "€285", rating: "4.2", hl: ["Cashback options", "Health programs", "Good for families"] },
  ];
  const NAV = [
    { key: "journey", label: "My Journey", d: "M9 5l-6 3v11l6-3 6 3 6-3V5l-6 3-6-3zM9 5v13M15 8v13" },
    { key: "tasks", label: "Tasks", badge: "3", d: "M9 11l3 3 7-7M20 12v7a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1h10" },
    { key: "documents", label: "Documents", d: "M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8zM14 3v5h5" },
    { key: "services", label: "Services", d: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" },
    { key: "compare", label: "Compare & Save", d: "M4 20V4M4 20h16M9 16V9M14 16V6M19 16v-4" },
    { key: "community", label: "Community", d: "M16 19v-1a4 4 0 00-4-4H6a4 4 0 00-4 4v1M9 10a3 3 0 100-6 3 3 0 000 6M22 19v-1a4 4 0 00-3-3.8M16 4.2a4 4 0 010 7.6" },
    { key: "support", label: "Support", d: "M12 21a9 9 0 100-18 9 9 0 000 18M9.2 9a3 3 0 015.6 1c0 2-2.8 2.5-2.8 4M12 17h.01" },
  ];
  const TITLES = [
    { t: "1. Choose Insurance", s: "Compare public vs private and select the right type." },
    { t: "2. Compare Providers", s: "Compare public insurance providers and prices." },
    { t: "3. Submit Application", s: "Submit your application to the selected provider." },
    { t: "4. Upload Documents", s: "Upload the required documents securely." },
    { t: "5. Receive Confirmation", s: "Get confirmation and next steps from the provider." },
    { t: "6. Insurance Card", s: "Receive your insurance card and you're all set." },
  ];
  const STEPLABELS = ["Choose", "Compare", "Submit", "Upload", "Confirm", "Card"];
  const CTAS = ["Continue to Compare Providers", "Continue to Application", "Submit Application", "Submit Documents", "View Insurance Card", "Back to My Journey"];
  const NEXTSTEPS = ["TK will review your application (1–3 business days).", "You will receive a confirmation email.", "Once approved, you will get your insurance certificate.", "Your health insurance card will be mailed to you."];
  const DONOW = [
    { t: "Find Doctors", s: "Search for doctors covered by TK", d: "M11 4a7 7 0 100 14 7 7 0 000-14zM21 21l-4.3-4.3M11 8v6M8 11h6" },
    { t: "Download App", s: "Manage your insurance on the go", d: "M7 2h10a1 1 0 011 1v18a1 1 0 01-1 1H7a1 1 0 01-1-1V3a1 1 0 011-1zM10 19h4" },
    { t: "View Benefits", s: "See all your benefits and services", d: "M3 7h18v13H3zM3 7l3-4h12l3 4M8 12h8" },
  ];
  const SERVICES = [
    { key: "health", title: "Health Insurance", desc: "Choose and enroll in public or private health insurance.", meta: "6 steps · ~10 min", status: "recommended", d: "M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6zM9 11l2 2 4-4" },
    { key: "anmeldung", title: "City Registration", desc: "Register your home address at the local Bürgeramt (Anmeldung).", meta: "Completed · 12 Jun", status: "completed", d: "M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6" },
    { key: "bank", title: "Bank Account", desc: "Open a German bank account to receive your salary.", meta: "Completed · 14 Jun", status: "completed", d: "M3 21h18M5 10l7-6 7 6M6 10v8M10 10v8M14 10v8M18 10v8" },
    { key: "visa", title: "Visa & Residence Permit", desc: "Apply for or extend your residence title.", meta: "~20 min", status: "notstarted", d: "M4 5h16v14H4zM8 11a2 2 0 104 0 2 2 0 00-4 0M14 10h3M14 14h3" },
    { key: "taxid", title: "Tax ID (Steuer-ID)", desc: "Get the tax number you need to start working.", meta: "~5 min", status: "notstarted", d: "M7 3h10a1 1 0 011 1v17l-3-2-3 2-3-2-3 2V4a1 1 0 011-1zM9 8h6M9 12h6" },
    { key: "housing", title: "Housing Search", desc: "Find an apartment and sign your rental contract.", meta: "Ongoing", status: "notstarted", d: "M3 10l9-7 9 7v10a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z" },
    { key: "mobile", title: "Mobile & Internet", desc: "Set up a phone plan and home internet.", meta: "~15 min", status: "notstarted", d: "M7 2h10a1 1 0 011 1v18a1 1 0 01-1 1H7a1 1 0 01-1-1V3a1 1 0 011-1zM10 19h4" },
    { key: "license", title: "Driver's License", desc: "Convert or apply for a German driving licence.", meta: "~25 min", status: "notstarted", d: "M3 6h18v12H3zM6 10a2 2 0 104 0 2 2 0 00-4 0M13 9h5M13 13h4" },
    { key: "schufa", title: "SCHUFA Credit Report", desc: "Get the credit score landlords ask for.", meta: "~10 min", status: "notstarted", d: "M4 20V4M4 20h16M8 16V9M13 16V6M18 16v-4" },
  ];
  const COP = {
    1: { intro: ["Hello John! How can I help you today?"], suggestions: [
      { q: "What is the difference between GKV and PKV?", a: "GKV (public) is income-based and mandatory below €77,400/yr — your employer pays half and family members are covered for free. PKV (private) is priced on age & health, offers more flexibility, but family needs separate cover and costs can rise over time." },
      { q: "Can my partner be included in GKV?", a: "Yes — in GKV a non-working spouse and children are covered for free under family insurance (Familienversicherung), as long as their income stays under the limit." },
      { q: "What happens if I earn more in the future?", a: "If your gross salary rises above €77,400/yr you may switch to PKV — but you can also stay in GKV voluntarily. Many people keep GKV for the free family coverage." },
    ] },
    2: { intro: ["Here are some things to consider when comparing providers:"],
      info: [
        { t: "Price", s: "Your contribution depends on your income. All GKV providers charge similar rates.", d: "M12 1v22M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6" },
        { t: "Extras", s: "Bonus programs, digital services and support can vary.", d: "M12 2l2.4 7.4H22l-6 4.5 2.3 7.1L12 16.6 5.7 21l2.3-7.1-6-4.5h7.6z" },
        { t: "Family", s: "Family members are included for free in GKV.", d: "M16 19v-1a4 4 0 00-4-4H6a4 4 0 00-4 4v1M9 10a3 3 0 100-6 3 3 0 000 6M22 19v-1a4 4 0 00-3-3.8" },
      ],
      suggestions: [
        { q: "Which provider has the best digital tools?", a: "Techniker Krankenkasse (TK) is known for the strongest app and digital services, with solid English support — a popular choice for internationals." },
        { q: "Do prices really differ much?", a: "Core coverage is identical by law (~95% of services). Differences are small — a few euros a month — plus extras like bonus programs and cashback." },
        { q: "Is English-language support available?", a: "TK and BARMER offer good English support. AOK has a wide network of local branches if you prefer in-person help." },
      ] },
    3: { intro: ["I can help you fill out the form. What would you like to know?"], suggestions: [
      { q: "What documents do I need?", a: "You'll need your passport/ID, Anmeldung (registration proof), employment contract or offer letter, and your last 3 payslips. Bank details (IBAN) can be added in the next step." },
      { q: "Where can I find my Anmeldung number?", a: "Your Anmeldung confirmation (Meldebescheinigung) is the document you received from the Bürgeramt after registering your address — the number is at the top." },
      { q: "Can I add my partner later?", a: "Yes — submit your application first, then add family members through your provider portal once your membership is active." },
    ] },
    4: { intro: ["Great! You've uploaded most of the documents.", "Make sure the files are clearly visible and in PDF, JPG or PNG format."], suggestions: [
      { q: "Show an example of a good upload", a: "A good upload is a flat, well-lit scan or photo where all four corners and text are clearly visible — no glare or cropping. PDF is preferred." },
      { q: "What is an IBAN?", a: "Your IBAN is your international bank account number (German ones start with DE). You can find it in your banking app or on a statement." },
      { q: "Are my documents secure?", a: "Yes — documents are encrypted and stored securely. Only your selected provider can access them." },
    ] },
    5: { intro: ["Well done! 🎉", "I will notify you as soon as we receive a response from TK. In the meantime, you can continue with other tasks."], suggestions: [
      { q: "How long until I am approved?", a: "TK typically reviews applications within 1–3 business days. You will get an email as soon as there is an update." },
      { q: "What if something's missing?", a: "If TK needs anything else they will reach out and I'll flag it in your Tasks. No action needed from you right now." },
      { q: "Can I start using benefits now?", a: "Coverage starts from your official start date. Your membership number and card will follow once approved." },
    ] },
    6: { intro: ["Congratulations! 🎉", "Your insurance is now active. You can always come back if you need help with anything."], suggestions: [
      { q: "How do I find a doctor?", a: "Use the 'Find Doctors' tool to search for physicians covered by TK near your address in Berlin. Most GPs accept GKV patients directly." },
      { q: "Can I change my plan later?", a: "Yes — you can switch providers after 12 months with about 2 months notice. I can walk you through it whenever you like." },
      { q: "How does reimbursement work?", a: "With GKV most treatment is billed directly to TK — you usually pay nothing at the point of care. For extras, submit receipts via the TK app." },
    ] },
  };
  const SERV_COP = { intro: ["Hi John! These are the relocation services I can guide you through.", "Health insurance is your recommended next step — shall we start there?"], suggestions: [
    { q: "Which service should I start with?", a: "Health insurance is required and time-sensitive, so I recommend starting there. After that, your Tax ID and visa are good next steps." },
    { q: "How long does all of this take?", a: "Most people complete the essentials within 2–4 weeks. Health insurance enrollment itself is quick once your documents are ready." },
    { q: "What have I completed so far?", a: "You have finished your Anmeldung (city registration) and opened a bank account. Health insurance is next on your list." },
  ] };
  const PROFILE = [
    { label: "Role", value: "Software Engineer", d: "M3 7h18v12H3zM8 7V5a2 2 0 012-2h4a2 2 0 012 2v2" },
    { label: "Employer", value: "Microsoft", d: "M4 21V5a1 1 0 011-1h9a1 1 0 011 1v16M15 21V9h4a1 1 0 011 1v11M8 8h2M8 12h2M8 16h2" },
    { label: "Annual Salary", value: "€65,000", d: "M12 1v22M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6" },
    { label: "Nationality", value: "United States", d: "M12 21a9 9 0 100-18 9 9 0 000 18M3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 000 18M12 3a14 14 0 010 18" },
    { label: "Age", value: "28", d: "M12 21a9 9 0 100-18 9 9 0 000 18M12 7v5l3 2" },
    { label: "Status", value: "Single", d: "M12 8a4 4 0 100-8 4 4 0 000 8M4 21a8 8 0 0116 0" },
  ];
  const JOURNEY = [
    { title: "Arrived in Germany", meta: "02 June 2026", status: "done", desc: "Relocated to Berlin and started settling in." },
    { title: "City Registration (Anmeldung)", meta: "Completed · 12 June", status: "done", desc: "Registered your home address at the Bürgeramt." },
    { title: "Opened a Bank Account", meta: "Completed · 14 June", status: "done", desc: "German account ready to receive your salary." },
    { title: "Health Insurance", meta: "In progress", status: "active", desc: "Choosing and enrolling in public insurance (GKV)." },
    { title: "Tax ID (Steuer-ID)", meta: "Up next", status: "todo", desc: "Required before your first payday on 01 July." },
    { title: "Start Work at Microsoft Berlin", meta: "01 July 2026", status: "todo", desc: "First day at your new role." },
  ];
  const JOURNEY_COP = { intro: ["Hi John! Here is your relocation journey at a glance.", "You're 60% of the way there — health insurance is your active step."], suggestions: [
    { q: "What should I focus on this week?", a: "Finish your health insurance enrollment — it is your active step and is needed before your 01 July payday. Your Tax ID is the natural next task after that." },
    { q: "Am I on track for my start date?", a: "Yes — you're ahead of schedule. Anmeldung and your bank account are done. Wrapping up insurance now leaves plenty of time before 01 July." },
    { q: "What is still outstanding?", a: "Two things remain: completing health insurance (in progress) and applying for your Tax ID (up next). Everything else is done." },
  ] };

  // ---- state ----
  const state = {
    view: "services", step: 1, insType: "GKV", provider: "TK", formTab: 1,
    ibanUploaded: false, copilotOpen: true, nav: "services", toast: "",
    chat: { j: [], s: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] },
  };
  let curSuggestions = [];
  let toastTimer = null;
  let streaming = false;

  // Same-origin "/api" locally (SWA CLI proxy / func host); window.RELOCATION_API_BASE in
  // the cloud. The Copilot's free-text questions stream from the real relocation backend
  // (/api/chat -> classify + capability agent), reusing the chat app's SSE protocol.
  const API_BASE = (window.RELOCATION_API_BASE || "/api").replace(/\/$/, "");

  // ---- helpers ----
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const path = (d, { w = 18, h = 18, stroke = "currentColor", sw = 1.7, fill = "none" } = {}) =>
    `<svg viewBox="0 0 24 24" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
  const check = (w, h, stroke, sw) => `<svg viewBox="0 0 24 24" width="${w}" height="${h}" fill="none" stroke="${stroke}" stroke-width="${sw}"><path d="M5 12l4 4 10-10"/></svg>`;
  function starsHTML(r) {
    let out = "";
    for (let i = 0; i < 5; i++) out += `<span style="color:${i < Math.round(r) ? "#f5a623" : "#d7d9e6"};">★</span>`;
    return `<span style="letter-spacing:1px;font-size:12px;">${out}</span>`;
  }

  function selectedProvider() { return PROVIDERS.find((p) => p.key === state.provider) || PROVIDERS[0]; }
  function selectedFull() { const p = selectedProvider(); return p.name + " (" + p.key + ")"; }
  function chatKey() { return state.view === "journey" ? "j" : state.view === "services" ? "s" : state.step; }

  // ---- screens ----
  function renderJourney() {
    const done = JOURNEY.filter((j) => j.status === "done").length;
    const pct = Math.round((done / JOURNEY.length) * 100);
    const profile = PROFILE.map((p) => `<div style="display:flex;align-items:center;gap:10px;">
        <div style="width:30px;height:30px;border-radius:9px;background:rgba(255,255,255,.09);display:flex;align-items:center;justify-content:center;flex:none;">${path(p.d, { w: 15, h: 15, stroke: "#bcbfea" })}</div>
        <div style="line-height:1.25;min-width:0;"><div style="font-size:10px;color:#8d91c2;text-transform:uppercase;letter-spacing:.4px;">${esc(p.label)}</div><div style="font-size:13px;font-weight:700;">${esc(p.value)}</div></div>
      </div>`).join("");
    const timeline = JOURNEY.map((j, i) => {
      const isDone = j.status === "done", active = j.status === "active";
      const notLast = i !== JOURNEY.length - 1;
      const dotStyle = "width:30px;height:30px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;z-index:1;" +
        (isDone ? "background:#15a05a;" : active ? "background:var(--accent);box-shadow:0 0 0 5px var(--accent-soft);" : "background:#fff;border:2px solid #d7d9e6;");
      const dotMark = isDone ? check(15, 15, "#fff", 3) : active ? `<span style="width:9px;height:9px;border-radius:50%;background:#fff;"></span>` : `<span style="font-size:12px;font-weight:700;color:#9094b6;">${i + 1}</span>`;
      const line = notLast ? `<span style="position:absolute;left:14px;top:30px;bottom:-18px;width:2px;background:${isDone ? "#15a05a" : "#e6e7f0"};"></span>` : "";
      const cardStyle = "flex:1;border-radius:13px;padding:14px 16px;border:1px solid " + (active ? "var(--accent)" : "#ececf3") + ";background:" + (active ? "#faf9ff" : "#fff") + ";";
      const metaStyle = "font-size:12px;font-weight:700;padding:3px 10px;border-radius:20px;flex:none;" +
        (isDone ? "background:#e3f6ec;color:#15a05a;" : active ? "background:var(--accent-soft);color:var(--accent);" : "background:#f1f2f8;color:#9094b6;");
      const act = active ? `data-act="startHealth"` : `data-act="noop"`;
      return `<div style="position:relative;display:flex;gap:16px;align-items:stretch;">
        <div style="position:relative;display:flex;justify-content:center;width:30px;flex:none;">${line}<span style="${dotStyle}">${dotMark}</span></div>
        <button ${act} class="rai-prov" style="${cardStyle}cursor:${active ? "pointer" : "default"};text-align:left;font-family:inherit;display:flex;align-items:center;justify-content:space-between;gap:14px;">
          <div style="min-width:0;"><div style="font-weight:700;font-size:14.5px;color:#2b2f4a;">${esc(j.title)}</div><div style="font-size:12.5px;color:#71769b;margin-top:2px;">${esc(j.desc)}</div></div>
          <span style="${metaStyle}">${esc(j.meta)}</span>
        </button>
      </div>`;
    }).join("");
    return `<div style="position:relative;animation:rai-fade .35s ease;">
      <div style="display:grid;grid-template-columns:1fr;gap:18px;">
        <div class="rai-mapbox" style="position:relative;width:100%;overflow:hidden;border-radius:18px;aspect-ratio:1400/541;min-height:360px;background:linear-gradient(135deg,#1b1c40,#241f52 60%,#2a2360);color:#fff;">
          <div style="position:absolute;inset:0;pointer-events:none;">
            <div style="position:absolute;inset:0;background-image:url('world-dots.svg');background-size:cover;background-position:center;opacity:.6;"></div>
            <svg viewBox="0 0 1400 541" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;"><path d="M225 138 Q480 35 752 118" fill="none" stroke="var(--accent)" stroke-width="3" stroke-dasharray="6 9" stroke-linecap="round" opacity="0.95"></path></svg>
            <div style="position:absolute;left:16.1%;top:25.4%;">
              <span style="position:absolute;left:0;top:0;transform:translate(-50%,-50%);width:10px;height:10px;border-radius:50%;background:#fff;opacity:.85;box-shadow:0 0 0 5px rgba(255,255,255,.14);"></span>
              <span style="position:absolute;left:11px;top:0;transform:translateY(-50%);font-size:11px;font-weight:600;color:#d6d8f0;white-space:nowrap;">Redmond, WA</span>
            </div>
            <div style="position:absolute;left:53.7%;top:21.9%;">
              <span style="position:absolute;left:0;top:0;transform:translate(-50%,-50%);width:13px;height:13px;">
                <span style="position:absolute;inset:0;border-radius:50%;background:var(--accent);animation:rai-pulse 1.8s ease-out infinite;"></span>
                <span style="position:absolute;inset:2.5px;border-radius:50%;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.2);"></span>
              </span>
              <span style="position:absolute;left:12px;top:0;transform:translateY(-50%);font-size:12px;font-weight:700;color:#fff;white-space:nowrap;background:rgba(20,21,46,.6);padding:2px 8px;border-radius:20px;">Berlin, Germany</span>
            </div>
          </div>
          <div class="rai-mappanel" style="position:absolute;left:0;top:0;bottom:0;width:392px;max-width:64%;padding:24px 26px;display:flex;flex-direction:column;gap:18px;background:linear-gradient(90deg,rgba(15,16,38,.99) 60%,rgba(15,16,38,.9) 80%,rgba(15,16,38,0));">
            <div style="display:flex;align-items:center;gap:14px;">
              <div style="width:54px;height:54px;border-radius:50%;background:linear-gradient(135deg,#ffb86b,#ff7eb3);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:18px;flex:none;">JS</div>
              <div style="min-width:0;"><div style="font-size:19px;font-weight:800;letter-spacing:-.3px;">John Smith</div>
                <div style="font-size:12.5px;color:#aeb2dc;margin-top:3px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;"><span>Redmond, WA</span><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="#7c7fb8" stroke-width="2"><path d="M5 12h13M13 6l6 6-6 6"/></svg><span style="color:#fff;font-weight:600;">Berlin, Germany</span></div>
              </div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:13px 18px;">${profile}</div>
            <div style="margin-top:auto;">
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:7px;"><span style="font-size:12.5px;color:#c3c6ec;font-weight:600;">Relocation progress</span><span style="font-size:13px;font-weight:800;color:#fff;">${pct}%</span></div>
              <div style="height:8px;border-radius:8px;background:rgba(255,255,255,.12);overflow:hidden;"><div style="height:100%;border-radius:8px;width:${pct}%;background:linear-gradient(90deg,var(--accent),#43c7ff);"></div></div>
              <div style="font-size:11.5px;color:#9094c4;margin-top:7px;">${done} of ${JOURNEY.length} milestones complete</div>
            </div>
          </div>
        </div>
        <div style="border:1px solid #ececf3;background:#fff;border-radius:18px;padding:24px 26px;">
          <div style="font-weight:700;font-size:16px;margin-bottom:20px;">Your Relocation Timeline</div>
          <div style="display:flex;flex-direction:column;gap:18px;">${timeline}</div>
        </div>
      </div>
    </div>`;
  }

  function renderServices() {
    const cards = SERVICES.map((sv) => {
      const rec = sv.status === "recommended", comp = sv.status === "completed";
      const act = rec ? `data-act="startHealth"` : comp ? `data-act="toastDone" data-arg="${esc(sv.title)}"` : `data-act="toastSoon" data-arg="${esc(sv.title)}"`;
      const cardStyle = "display:flex;flex-direction:column;background:#fff;border-radius:16px;padding:20px;cursor:pointer;font-family:inherit;text-align:left;transition:transform .15s ease,border-color .15s ease;" +
        (rec ? "border:2px solid var(--accent);box-shadow:0 10px 26px rgba(91,70,229,.14);" : "border:1px solid #ececf3;");
      const iconWrap = "width:42px;height:42px;border-radius:11px;display:flex;align-items:center;justify-content:center;background:" + (rec ? "var(--accent-soft)" : comp ? "#e6f7ee" : "#f1f2f8") + ";";
      const iconColor = rec ? "var(--accent)" : comp ? "#15a05a" : "#9094b6";
      const pill = "font-size:11px;font-weight:700;padding:4px 10px;border-radius:20px;flex:none;" + (rec ? "background:var(--accent-soft);color:var(--accent);" : comp ? "background:#e3f6ec;color:#15a05a;" : "background:#f1f2f8;color:#9094b6;");
      const pillText = rec ? "Recommended next" : comp ? "Completed" : "Not started";
      const ctaStyle = "display:flex;align-items:center;gap:6px;font-size:13px;font-weight:700;color:" + (rec ? "var(--accent)" : comp ? "#4a4f72" : "#aeb2cc") + ";";
      const cta = rec ? "Start" : comp ? "Review" : "Coming soon";
      const arrow = sv.status === "notstarted" ? "" : `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M5 12h13M13 6l6 6-6 6"/></svg>`;
      return `<button ${act} class="rai-service ${rec ? "" : "rai-service--plain"}" style="${cardStyle}">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
          <div style="${iconWrap}">${path(sv.d, { w: 20, h: 20, stroke: iconColor })}</div>
          <span style="${pill}">${pillText}</span>
        </div>
        <div style="font-weight:700;font-size:15px;color:#2b2f4a;margin-bottom:5px;">${esc(sv.title)}</div>
        <div style="font-size:13px;color:#71769b;line-height:1.45;flex:1;">${esc(sv.desc)}</div>
        <div style="display:flex;align-items:center;justify-content:space-between;margin-top:15px;">
          <span style="font-size:12px;color:#9094b6;font-weight:600;">${esc(sv.meta)}</span>
          <span style="${ctaStyle}">${cta}${arrow}</span>
        </div>
      </button>`;
    }).join("");
    return `<div style="animation:rai-fade .35s ease;">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:13px;margin-top:2px;">
        <div style="font-weight:800;font-size:16px;">All Services</div>
        <div style="font-size:13px;color:#9094b6;">2 of 9 completed</div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(248px,1fr));gap:16px;">${cards}</div>
    </div>`;
  }

  function profileAndRec() {
    const row = (icon, text) => `<div style="display:flex;gap:9px;align-items:center;">${icon}${esc(text)}</div>`;
    const user = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#9094b6" stroke-width="1.8"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/></svg>`;
    return `<div style="display:flex;flex-direction:column;gap:16px;">
      <div style="border:1px solid #ececf3;border-radius:14px;padding:18px;">
        <div style="font-weight:700;font-size:15px;margin-bottom:13px;">Your Profile</div>
        <div style="display:flex;flex-direction:column;gap:11px;font-size:13.5px;color:#3c4063;">
          ${row(user, "Employee")}
          ${row(`<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#9094b6" stroke-width="1.8"><path d="M12 3v18M7 8h7a3 3 0 010 6H6"/></svg>`, "Annual Salary: €65,000")}
          ${row(user, "Single")}
          ${row(`<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#9094b6" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`, "Age: 28")}
        </div>
      </div>
      <div style="border:1px solid var(--accent-soft);background:linear-gradient(180deg,#faf9ff,#f4f1ff);border-radius:14px;padding:18px;">
        <div style="font-weight:700;font-size:14px;color:var(--accent);margin-bottom:9px;">AI Recommendation</div>
        <p style="font-size:13px;color:#4a4f72;line-height:1.55;">You are below the income threshold of €77,400, so public insurance is mandatory and the best fit for your situation.</p>
        <button data-act="askCopilot" data-arg="What is the difference between GKV and PKV?" style="display:flex;align-items:center;gap:6px;background:none;border:none;color:var(--accent);font-size:12.5px;font-weight:600;margin-top:11px;cursor:pointer;padding:0;">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/></svg>Learn more about GKV vs PKV</button>
      </div>
    </div>`;
  }

  function insCard(kind) {
    const sel = state.insType === kind;
    const cardSel = "position:relative;text-align:left;cursor:pointer;border-radius:14px;padding:20px 18px;font-family:inherit;background:#fbfaff;border:2px solid var(--accent);box-shadow:0 8px 22px rgba(91,70,229,.12);";
    const cardUn = "position:relative;text-align:left;cursor:pointer;border-radius:14px;padding:20px 18px;font-family:inherit;background:#fff;border:2px solid #ececf3;";
    const checkOn = "position:absolute;top:13px;left:13px;width:22px;height:22px;border-radius:50%;background:var(--accent);display:flex;align-items:center;justify-content:center;";
    const checkOff = "position:absolute;top:13px;left:13px;width:22px;height:22px;border-radius:50%;border:2px solid #d7d9e6;background:#fff;";
    if (kind === "GKV") {
      const li = (t) => `<li style="display:flex;gap:8px;"><span style="color:var(--accent);">•</span>${t}</li>`;
      return `<button data-act="selType" data-arg="GKV" style="${sel ? cardSel : cardUn}">
        <span style="${sel ? checkOn : checkOff}">${sel ? check(13, 13, "#fff", 3) : ""}</span>
        <div style="width:60px;height:60px;border-radius:50%;background:var(--accent-soft);display:flex;align-items:center;justify-content:center;margin:0 auto 12px;"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="var(--accent)" stroke-width="1.7"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/></svg></div>
        <div style="text-align:center;font-weight:700;font-size:15px;color:var(--accent);margin-bottom:12px;">Public Insurance (GKV)</div>
        <ul style="list-style:none;display:flex;flex-direction:column;gap:9px;font-size:13px;color:#4a4f72;">
          ${li("Income-based contributions")}${li("Employer pays 50%")}${li("Family members included for free")}${li("Standardized benefits for everyone")}
        </ul></button>`;
    }
    const li = (t) => `<li style="display:flex;gap:8px;"><span style="color:#9094b6;">•</span>${t}</li>`;
    return `<button data-act="selType" data-arg="PKV" style="${sel ? cardSel : cardUn}">
      <span style="${sel ? checkOn : checkOff}">${sel ? check(13, 13, "#fff", 3) : ""}</span>
      <div style="width:60px;height:60px;border-radius:50%;background:#e6f7ee;display:flex;align-items:center;justify-content:center;margin:0 auto 12px;"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="#15a05a" stroke-width="1.7"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/></svg></div>
      <div style="text-align:center;font-weight:700;font-size:15px;color:#2b2f4a;margin-bottom:12px;">Private Insurance (PKV)</div>
      <ul style="list-style:none;display:flex;flex-direction:column;gap:9px;font-size:13px;color:#4a4f72;">
        ${li("Contribution based on age, health &amp; coverage")}${li("More flexibility and additional services")}${li("Family members require separate insurance")}${li("Costs may increase with age")}
      </ul></button>`;
  }

  function renderStep1() {
    return `<div style="background:#fff;border:1px solid #ececf3;border-radius:18px;padding:26px 28px;animation:rai-fade .35s ease;">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:22px;">
        <div><h2 style="font-size:20px;font-weight:800;">Let's choose the right health insurance for you.</h2>
        <p style="color:#71769b;font-size:14px;margin-top:3px;">Based on your profile, here are your options in Germany.</p></div>
        <span style="background:var(--accent-soft);color:var(--accent);font-size:12px;font-weight:700;padding:4px 11px;border-radius:20px;flex:none;">In Progress</span>
      </div>
      <div style="display:grid;grid-template-columns:minmax(220px,260px) 1fr;gap:22px;">
        ${profileAndRec()}
        <div>
          <div style="font-weight:700;font-size:15px;margin-bottom:13px;">Choose your insurance type</div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px;">${insCard("GKV")}${insCard("PKV")}</div>
        </div>
      </div>
    </div>`;
  }

  function renderStep2() {
    const rows = PROVIDERS.map((p) => {
      const sel = p.key === state.provider;
      const rowStyle = "display:grid;grid-template-columns:1.4fr .9fr 1.6fr .9fr .8fr;align-items:center;gap:10px;width:100%;text-align:left;cursor:pointer;font-family:inherit;border-radius:13px;padding:15px 14px;background:" +
        (sel ? "#fbfaff" : "#fff") + ";border:1.5px solid " + (sel ? "var(--accent)" : "#ececf3") + ";";
      const radio = "width:22px;height:22px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;" + (sel ? "background:var(--accent);" : "border:2px solid #d7d9e6;background:#fff;");
      const btn = "font-size:12.5px;font-weight:700;padding:8px 14px;border-radius:9px;" + (sel ? "background:var(--accent);color:#fff;" : "background:var(--accent-soft);color:var(--accent);");
      const hl = p.hl.map((h) => `<li style="display:flex;gap:6px;"><span style="color:var(--accent);">•</span>${esc(h)}</li>`).join("");
      return `<button data-act="selProvider" data-arg="${p.key}" class="rai-prov" style="${rowStyle}">
        <div style="display:flex;align-items:center;gap:12px;">
          <span style="${radio}">${sel ? check(12, 12, "#fff", 3) : ""}</span>
          <div style="width:42px;height:42px;border-radius:10px;background:${p.tint};color:${p.color};display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;">${p.mono}</div>
          <div style="font-weight:600;font-size:13.5px;color:#2b2f4a;text-align:left;line-height:1.3;">${esc(p.name)}</div>
        </div>
        <div style="font-size:14px;font-weight:700;color:#2b2f4a;">${p.price} <span style="font-weight:500;color:#9094b6;font-size:12px;">/ month</span></div>
        <ul style="list-style:none;display:flex;flex-direction:column;gap:4px;font-size:12.5px;color:#5a5f80;text-align:left;">${hl}</ul>
        <div style="display:flex;flex-direction:column;gap:3px;"><span style="font-weight:700;font-size:14px;">${p.rating}</span>${starsHTML(parseFloat(p.rating))}</div>
        <div style="display:flex;justify-content:flex-end;"><span style="${btn}">${sel ? "Selected" : "View Details"}</span></div>
      </button>`;
    }).join("");
    return `<div style="background:#fff;border:1px solid #ececf3;border-radius:18px;padding:0;overflow:hidden;animation:rai-fade .35s ease;">
      <div style="display:flex;gap:28px;border-bottom:1px solid #ececf3;padding:6px 28px 0;">
        <div style="padding:14px 2px;font-weight:700;font-size:14px;color:var(--accent);border-bottom:2.5px solid var(--accent);">Compare Providers</div>
        <div style="padding:14px 2px;font-weight:600;font-size:14px;color:#9094b6;">Overview</div>
        <div style="padding:14px 2px;font-weight:600;font-size:14px;color:#9094b6;">Details &amp; Requirements</div>
      </div>
      <div style="padding:24px 28px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:18px;">
          <div><h2 style="font-size:18px;font-weight:800;">Compare Public Insurance Providers</h2>
          <p style="color:#9094b6;font-size:13px;margin-top:3px;">All providers offer the same core coverage. Differences are in price, service and extras.</p></div>
          <div style="display:flex;background:#f1f2f8;border-radius:10px;padding:3px;flex:none;">
            <span style="background:var(--accent);color:#fff;font-size:12.5px;font-weight:600;padding:7px 13px;border-radius:8px;">Monthly Cost (Est.)</span>
            <span style="color:#71769b;font-size:12.5px;font-weight:600;padding:7px 13px;">Yearly Cost</span>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1.4fr .9fr 1.6fr .9fr .8fr;padding:0 14px 10px;font-size:12px;font-weight:700;color:#9094b6;text-transform:uppercase;letter-spacing:.4px;">
          <div>Provider</div><div>Monthly Cost</div><div>Highlights</div><div>Customer Rating</div><div></div>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px;">${rows}</div>
        <div style="display:flex;gap:10px;align-items:center;background:var(--accent-soft);border-radius:12px;padding:13px 16px;margin-top:18px;">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="var(--accent)" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/></svg>
          <p style="font-size:13px;color:#4a4f72;"><b>95% of medical services are identical</b> across all public insurers in Germany. Differences are in price, service quality and additional benefits.</p>
        </div>
      </div>
    </div>`;
  }

  function renderStep3() {
    const tabs = [["Personal Information", 1], ["Employment Details", 2], ["Confirm & Submit", 3]].map(([label, n]) => {
      const active = state.formTab === n, done = state.formTab > n;
      const num = "width:24px;height:24px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;flex:none;" + (active || done ? "background:var(--accent);color:#fff;" : "background:#eceef5;color:#9094b6;");
      const lab = "font-size:13.5px;font-weight:600;" + (active ? "color:var(--accent);" : done ? "color:#2b2f4a;" : "color:#9094b6;");
      return `<button data-act="setTab" data-arg="${n}" style="display:flex;align-items:center;gap:11px;background:none;border:none;cursor:pointer;padding:9px 4px;text-align:left;"><span style="${num}">${done ? "✓" : n}</span><span style="${lab}">${label}</span></button>`;
    }).join("");

    const inp = (label, value, span) =>
      `<label style="display:block;${span ? "grid-column:1 / -1;" : ""}"><span style="font-size:12.5px;font-weight:600;color:#5a5f80;">${label}</span>
        <input value="${esc(value)}" class="rai-input" style="width:100%;margin-top:6px;padding:11px 13px;border:1px solid #e2e4ee;border-radius:10px;font-size:14px;color:#2b2f4a;" /></label>`;

    let body = "";
    if (state.formTab === 1) {
      body = `<div style="font-weight:700;font-size:15px;margin-bottom:16px;">Personal Information</div>
        <div class="rai-2col" style="display:grid;grid-template-columns:1fr 1fr;gap:15px;">
          ${inp("First Name", "John")}${inp("Last Name", "Smith")}${inp("Date of Birth", "20.05.1997", true)}
          <label style="display:block;grid-column:1 / -1;"><span style="font-size:12.5px;font-weight:600;color:#5a5f80;">Nationality</span>
            <select class="rai-input" style="width:100%;margin-top:6px;padding:11px 13px;border:1px solid #e2e4ee;border-radius:10px;font-size:14px;color:#2b2f4a;background:#fff;"><option>United States</option><option>United Kingdom</option><option>India</option><option>Canada</option><option>Australia</option></select></label>
          ${inp("Email", "john.smith@email.com", true)}${inp("Phone Number", "+49 151 12345678", true)}
        </div>`;
    } else if (state.formTab === 2) {
      body = `<div style="font-weight:700;font-size:15px;margin-bottom:16px;">Employment Details</div>
        <div class="rai-2col" style="display:grid;grid-template-columns:1fr 1fr;gap:15px;">
          ${inp("Employer", "Microsoft", true)}${inp("Job Title", "Software Engineer")}${inp("Start Date", "01.07.2026")}${inp("Gross Annual Salary", "€65,000", true)}
        </div>`;
    } else {
      body = `<div style="font-weight:700;font-size:15px;margin-bottom:16px;">Confirm &amp; Submit</div>
        <div style="border:1px solid #ececf3;border-radius:12px;padding:16px 18px;display:flex;flex-direction:column;gap:11px;font-size:13.5px;">
          <div style="display:flex;justify-content:space-between;"><span style="color:#9094b6;">Name</span><b>John Smith</b></div>
          <div style="display:flex;justify-content:space-between;"><span style="color:#9094b6;">Provider</span><b>${esc(selectedFull())}</b></div>
          <div style="display:flex;justify-content:space-between;"><span style="color:#9094b6;">Email</span><b>john.smith@email.com</b></div>
          <div style="display:flex;justify-content:space-between;"><span style="color:#9094b6;">Insurance Type</span><b>Public (GKV)</b></div>
        </div>
        <label style="display:flex;gap:10px;align-items:center;margin-top:14px;font-size:13px;color:#4a4f72;cursor:pointer;"><input type="checkbox" checked style="width:17px;height:17px;accent-color:var(--accent);" />I confirm the information above is correct.</label>`;
    }

    const needs = [
      { label: "Passport or ID", done: true },
      { label: "Anmeldung (Registration proof)", done: true },
      { label: "Employment contract (or offer letter)", done: true },
      { label: "Last 3 payslips", done: true },
      { label: "Bank account (IBAN)", done: state.ibanUploaded },
    ].map((n) => {
      const icon = "width:20px;height:20px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;margin-top:1px;" + (n.done ? "background:#15a05a;" : "border:2px solid #d7d9e6;background:#fff;");
      const txt = "font-size:13px;line-height:1.4;" + (n.done ? "color:#3c4063;" : "color:#9094b6;");
      return `<div style="display:flex;gap:10px;align-items:flex-start;"><span style="${icon}">${n.done ? check(11, 11, "#fff", 3) : ""}</span><span style="${txt}">${esc(n.label)}</span></div>`;
    }).join("");

    return `<div style="background:#fff;border:1px solid #ececf3;border-radius:18px;padding:26px 28px;animation:rai-fade .35s ease;">
      <h2 style="font-size:18px;font-weight:800;">Submit your application</h2>
      <p style="color:#71769b;font-size:13.5px;margin-top:3px;margin-bottom:22px;">You selected: <b style="color:var(--accent);">${esc(selectedFull())}</b></p>
      <div class="rai-form3" style="display:grid;grid-template-columns:minmax(180px,210px) minmax(0,1fr) minmax(200px,250px);gap:26px;">
        <div style="display:flex;flex-direction:column;gap:24px;">
          <div style="display:flex;flex-direction:column;gap:2px;">${tabs}</div>
          <div style="border:1px solid var(--accent-soft);background:#faf9ff;border-radius:12px;padding:15px;">
            <div style="font-weight:700;font-size:13px;color:var(--accent);margin-bottom:7px;">AI Assistant</div>
            <p style="font-size:12.5px;color:#4a4f72;line-height:1.5;">Please make sure all your personal details match your ID and Anmeldung.</p>
            <button data-act="askCopilot" data-arg="What documents do I need?" style="background:none;border:none;color:var(--accent);font-size:12px;font-weight:600;margin-top:9px;cursor:pointer;padding:0;">Why is this important?</button>
          </div>
        </div>
        <div>${body}</div>
        <div class="rai-need" style="border-left:1px solid #f0f1f6;padding-left:24px;">
          <div style="font-weight:700;font-size:14px;margin-bottom:16px;">What you'll need</div>
          <div style="display:flex;flex-direction:column;gap:15px;">${needs}
            <div style="display:flex;gap:10px;align-items:flex-start;color:#aeb2cc;font-size:12px;line-height:1.45;margin-top:2px;">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" style="flex:none;margin-top:1px;"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>You can upload your documents in the next step.</div>
          </div>
        </div>
      </div>
    </div>`;
  }

  function renderStep4() {
    const okIcon = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="#15a05a" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-5"/></svg>`;
    const pendIcon = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="#e8861a" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`;
    const docs = [
      { name: "Passport or ID", desc: "Upload a clear copy of your passport or ID card.", up: true },
      { name: "Anmeldung", desc: "Your registration confirmation in Germany.", up: true },
      { name: "Employment Contract", desc: "Your employment or offer letter.", up: true },
      { name: "Last 3 Payslips", desc: "Upload your last 3 salary slips.", up: true },
      { name: "IBAN / Bank Account", desc: "Proof of your bank account details.", up: state.ibanUploaded, iban: true },
    ].map((d) => {
      const status = d.up ? `display:flex;align-items:center;gap:7px;font-size:13px;font-weight:600;color:#15a05a;` : `display:flex;align-items:center;gap:7px;font-size:13px;font-weight:600;color:#e8861a;`;
      const btnStyle = d.up
        ? "background:#fff;border:1px solid #e2e4ee;color:#4a4f72;font-size:13px;font-weight:600;padding:8px 18px;border-radius:9px;cursor:pointer;"
        : "background:var(--accent);border:none;color:#fff;font-size:13px;font-weight:700;padding:8px 18px;border-radius:9px;cursor:pointer;";
      const btnClass = d.up ? "rai-docbtn-up" : "rai-docbtn-pending";
      const act = d.iban && !d.up ? `data-act="uploadIban"` : `data-act="noop"`;
      return `<div style="display:grid;grid-template-columns:1fr 130px 96px;align-items:center;gap:14px;border:1px solid #ececf3;border-radius:13px;padding:15px 18px;">
        <div style="display:flex;gap:13px;align-items:center;">
          <div style="width:40px;height:40px;border-radius:10px;background:var(--accent-soft);display:flex;align-items:center;justify-content:center;flex:none;"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="var(--accent)" stroke-width="1.7"><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5"/></svg></div>
          <div><div style="font-weight:700;font-size:14px;color:#2b2f4a;">${esc(d.name)}</div><div style="font-size:12.5px;color:#9094b6;margin-top:1px;">${esc(d.desc)}</div></div>
        </div>
        <div style="${status}">${d.up ? okIcon : pendIcon}<span>${d.up ? "Uploaded" : "Pending"}</span></div>
        <div style="display:flex;justify-content:flex-end;"><button ${act} class="${btnClass}" style="${btnStyle}">${d.up ? "View" : "Upload"}</button></div>
      </div>`;
    }).join("");
    return `<div style="background:#fff;border:1px solid #ececf3;border-radius:18px;padding:26px 28px;animation:rai-fade .35s ease;">
      <h2 style="font-size:18px;font-weight:800;">Upload your documents</h2>
      <p style="color:#71769b;font-size:13.5px;margin-top:3px;margin-bottom:20px;">Securely upload the documents required for your application.</p>
      <div style="display:flex;flex-direction:column;gap:12px;">${docs}</div>
      <div style="display:flex;gap:10px;align-items:center;background:#f5f6fb;border-radius:12px;padding:13px 16px;margin-top:18px;">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#15a05a" stroke-width="2"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/></svg>
        <p style="font-size:13px;color:#4a4f72;">Your documents are encrypted and stored securely. Only your selected provider can access them.</p>
      </div>
    </div>`;
  }

  function renderStep5() {
    const confetti = [
      "left:38%;top:6px;width:7px;height:7px;border-radius:2px;background:#f5476b;animation:rai-fall 1.1s ease .05s infinite;",
      "left:46%;top:0;width:6px;height:6px;border-radius:2px;background:var(--accent);animation:rai-fall 1.3s ease .2s infinite;",
      "left:55%;top:8px;width:7px;height:7px;border-radius:2px;background:#15a05a;animation:rai-fall 1.2s ease .35s infinite;",
      "left:62%;top:2px;width:6px;height:6px;border-radius:2px;background:#f5a623;animation:rai-fall 1.4s ease .15s infinite;",
      "left:42%;top:10px;width:6px;height:6px;border-radius:50%;background:#43c7ff;animation:rai-fall 1.25s ease .45s infinite;",
    ].map((s) => `<span style="position:absolute;${s}"></span>`).join("");
    const next = NEXTSTEPS.map((x) => `<div style="display:flex;gap:10px;align-items:flex-start;font-size:13.5px;color:#4a4f72;"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="#15a05a" stroke-width="2.4" style="flex:none;margin-top:1px;"><path d="M5 12l4 4 10-10"/></svg>${esc(x)}</div>`).join("");
    return `<div style="background:#fff;border:1px solid #ececf3;border-radius:18px;padding:34px 28px;animation:rai-fade .35s ease;">
      <div style="text-align:center;position:relative;margin-bottom:26px;">
        <div style="position:absolute;inset:0;pointer-events:none;">${confetti}</div>
        <div style="width:62px;height:62px;border-radius:50%;background:#15a05a;display:flex;align-items:center;justify-content:center;margin:0 auto 16px;animation:rai-pop .5s ease;box-shadow:0 10px 24px rgba(21,160,90,.35);"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="#fff" stroke-width="3"><path d="M5 13l4 4 10-11"/></svg></div>
        <h2 style="font-size:23px;font-weight:800;">Application Submitted! 🎉</h2>
        <p style="color:#71769b;font-size:14px;margin-top:6px;">Your application has been successfully submitted to<br/><b style="color:var(--accent);">${esc(selectedFull())}</b></p>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:20px;">
        <div style="border:1px solid #ececf3;border-radius:14px;padding:20px;">
          <div style="font-weight:700;font-size:15px;margin-bottom:14px;">What happens next?</div>
          <div style="display:flex;flex-direction:column;gap:13px;">${next}</div>
        </div>
        <div style="border:1px solid #ececf3;border-radius:14px;padding:20px;">
          <div style="font-weight:700;font-size:15px;margin-bottom:14px;">Your Application</div>
          <div style="display:flex;flex-direction:column;gap:13px;font-size:13.5px;">
            <div style="display:flex;justify-content:space-between;"><span style="color:#9094b6;">Provider</span><b>${esc(selectedFull())}</b></div>
            <div style="display:flex;justify-content:space-between;"><span style="color:#9094b6;">Application Number</span><b>TK-2026-487392</b></div>
            <div style="display:flex;justify-content:space-between;align-items:center;"><span style="color:#9094b6;">Submitted On</span><b style="display:flex;align-items:center;gap:6px;"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#9094b6" stroke-width="1.8"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 9h18M8 3v4M16 3v4"/></svg>22 June 2026</b></div>
          </div>
          <button data-act="toastSoon" data-arg="Download Application Summary" class="rai-down" style="display:flex;align-items:center;justify-content:center;gap:8px;width:100%;margin-top:18px;background:var(--accent-soft);color:var(--accent);border:none;border-radius:10px;padding:11px;font-size:13.5px;font-weight:700;cursor:pointer;">Download Application Summary<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v12M7 11l5 5 5-5M5 21h14"/></svg></button>
        </div>
      </div>
    </div>`;
  }

  function renderStep6() {
    const doNow = DONOW.map((a) => `<button data-act="toastSoon" data-arg="${esc(a.t)}" class="rai-donow" style="border:1px solid #ececf3;border-radius:12px;padding:15px 12px;background:#fff;cursor:pointer;text-align:center;">
      <div style="width:38px;height:38px;border-radius:10px;background:var(--accent-soft);display:flex;align-items:center;justify-content:center;margin:0 auto 9px;">${path(a.d, { stroke: "var(--accent)", sw: 1.8 })}</div>
      <div style="font-weight:700;font-size:13px;">${esc(a.t)}</div>
      <div style="font-size:11.5px;color:#9094b6;margin-top:2px;line-height:1.35;">${esc(a.s)}</div></button>`).join("");
    const li = (t) => `<div style="display:flex;gap:8px;">${check(16, 16, "#15a05a", 2.4)}${t}</div>`;
    return `<div style="background:#fff;border:1px solid #ececf3;border-radius:18px;padding:28px;animation:rai-fade .35s ease;">
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:24px;align-items:start;">
        <div style="text-align:center;">
          <div style="width:230px;height:142px;border-radius:14px;background:linear-gradient(135deg,var(--accent),#8a6bff 70%,#43c7ff);margin:0 auto 16px;padding:16px 18px;color:#fff;text-align:left;box-shadow:0 14px 30px rgba(91,70,229,.35);position:relative;overflow:hidden;">
            <div style="font-size:10px;opacity:.85;letter-spacing:.5px;">GESUNDHEITSKARTE</div>
            <div style="font-weight:800;font-size:15px;margin-top:3px;">${esc(selectedProvider().name)}</div>
            <div style="display:flex;gap:5px;margin-top:18px;"><span style="width:34px;height:8px;background:rgba(255,255,255,.55);border-radius:3px;"></span><span style="width:60px;height:8px;background:rgba(255,255,255,.35);border-radius:3px;"></span></div>
            <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:14px;">
              <div><div style="font-size:9px;opacity:.8;">MEMBER</div><div style="font-size:12px;font-weight:600;">JOHN SMITH</div></div>
              <div style="width:30px;height:22px;border-radius:4px;background:linear-gradient(135deg,#ffe08a,#e8b14e);"></div>
            </div>
          </div>
          <h2 style="font-size:21px;font-weight:800;">You're All Set! 🎉</h2>
          <p style="color:var(--accent);font-size:14px;font-weight:600;margin-top:4px;">Your health insurance is active.</p>
          <div style="border:1px solid #cdeedd;background:#eef9f2;border-radius:13px;padding:16px 18px;margin-top:18px;text-align:left;">
            <div style="font-weight:700;font-size:13.5px;margin-bottom:11px;">Your Insurance is Active</div>
            <div style="display:flex;flex-direction:column;gap:9px;font-size:13px;color:#3c4063;">
              ${li(`Provider: <b>${esc(selectedFull())}</b>`)}
              ${li("Membership Number: <b>123456789</b>")}
              ${li("Coverage Start Date: <b>01 July 2026</b>")}
            </div>
          </div>
        </div>
        <div>
          <div style="border:1px solid #ececf3;border-radius:14px;padding:20px;">
            <div style="font-weight:700;font-size:15px;margin-bottom:14px;">What you received</div>
            <div style="display:flex;flex-direction:column;gap:12px;">
              <div style="display:flex;gap:13px;align-items:center;background:#f7f8fc;border-radius:11px;padding:13px 15px;">
                <div style="width:38px;height:38px;border-radius:9px;background:var(--accent-soft);display:flex;align-items:center;justify-content:center;flex:none;"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="var(--accent)" stroke-width="1.7"><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5"/></svg></div>
                <div style="flex:1;"><div style="font-weight:600;font-size:13.5px;">Insurance Certificate</div><div style="font-size:12px;color:#9094b6;">Available to download now</div></div>
                <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="var(--accent)" stroke-width="2"><path d="M12 3v12M7 11l5 5 5-5M5 21h14"/></svg>
              </div>
              <div style="display:flex;gap:13px;align-items:center;background:#f7f8fc;border-radius:11px;padding:13px 15px;">
                <div style="width:38px;height:38px;border-radius:9px;background:var(--accent-soft);display:flex;align-items:center;justify-content:center;flex:none;"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="var(--accent)" stroke-width="1.7"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/></svg></div>
                <div style="flex:1;"><div style="font-weight:600;font-size:13.5px;">Insurance Card</div><div style="font-size:12px;color:#9094b6;">Will arrive by mail in 5–7 business days</div></div>
              </div>
            </div>
          </div>
          <div style="border:1px solid #ececf3;border-radius:14px;padding:20px;margin-top:16px;">
            <div style="font-weight:700;font-size:15px;margin-bottom:14px;">What you can do now</div>
            <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;">${doNow}</div>
          </div>
        </div>
      </div>
    </div>`;
  }

  function stepScreen() {
    return [renderStep1, renderStep2, renderStep3, renderStep4, renderStep5, renderStep6][state.step - 1]();
  }

  // ---- shell ----
  function render() {
    const inServices = state.view === "services";
    const inJourney = state.view === "journey";
    const inFlow = !inServices && !inJourney;
    const app = document.getElementById("app");

    const navHTML = NAV.map((n) => {
      const active = n.key === state.nav;
      const style = "display:flex;align-items:center;gap:12px;width:100%;padding:10px 12px;border:none;border-radius:11px;cursor:pointer;font-size:14px;font-weight:600;font-family:inherit;" +
        (active ? "background:rgba(255,255,255,.12);color:#fff;" : "background:none;color:#b1b4e0;");
      const badge = n.badge ? `<span style="background:#f5476b;color:#fff;font-size:11px;font-weight:700;min-width:19px;height:19px;border-radius:10px;display:flex;align-items:center;justify-content:center;padding:0 5px;">${n.badge}</span>` : "";
      return `<button data-act="setNav" data-arg="${n.key}" class="rai-nav" style="${style}">${path(n.d, { w: 19, h: 19 })}<span style="flex:1;text-align:left;">${n.label}</span>${badge}</button>`;
    }).join("");

    // header
    const vTitle = inJourney ? "My Journey" : inServices ? "Services" : TITLES[state.step - 1].t;
    const vSub = inJourney ? "Your personal relocation overview, John." : inServices ? "Everything you need to settle into Germany — guided, step by step." : TITLES[state.step - 1].s;
    const statusText = state.step === 6 ? "Completed" : "In Progress";
    const statusBg = state.step === 6 ? "#e3f6ec" : "#ece9fd";
    const statusColor = state.step === 6 ? "#15a05a" : "#6d4bdb";
    const headerStatus = !inFlow ? "" :
      `<span style="display:inline-block;background:${statusBg};color:${statusColor};font-size:12.5px;font-weight:700;padding:5px 12px;border-radius:20px;">${statusText}</span>
       <div style="color:#9094b6;font-size:13px;margin-top:7px;font-weight:600;">Step ${state.step} of 6</div>`;

    // stepper
    let stepperHTML = "";
    if (inFlow) {
      stepperHTML = `<div class="rai-stepper" style="display:flex;align-items:center;max-width:1180px;margin:0 auto 22px;background:#fff;border:1px solid #ececf3;border-radius:14px;padding:14px 22px;">` +
        STEPLABELS.map((label, i) => {
          const n = i + 1, done = n < state.step, cur = n === state.step;
          const circle = "width:26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;flex:none;" +
            (done ? "background:var(--accent);color:#fff;" : cur ? "background:var(--accent);color:#fff;box-shadow:0 0 0 4px var(--accent-soft);" : "background:#eceef5;color:#9094b6;");
          const lab = "font-size:13px;font-weight:600;white-space:nowrap;" + (done || cur ? "color:#2b2f4a;" : "color:#9094b6;");
          const conn = i < 5 ? `<span style="flex:1;height:2px;margin:0 12px;border-radius:2px;background:${done ? "var(--accent)" : "#eceef5"};"></span>` : "";
          return `<div style="display:flex;align-items:center;flex:1;min-width:0;">
            <button data-act="goStep" data-arg="${n}" style="display:flex;align-items:center;gap:9px;background:none;border:none;cursor:pointer;min-width:0;"><span style="${circle}">${done ? "✓" : n}</span><span class="rai-step-label" style="${lab}">${label}</span></button>${conn}</div>`;
        }).join("") + `</div>`;
    }

    // footer
    let footerHTML = "";
    if (inFlow) {
      const back = state.step > 1
        ? `<button data-act="back" class="rai-back" style="display:flex;align-items:center;gap:8px;background:#fff;border:1px solid #e2e4ee;color:#4a4f72;border-radius:11px;padding:12px 20px;font-size:14px;font-weight:600;cursor:pointer;"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 6l-6 6 6 6"/></svg>Back</button>`
        : `<span></span>`;
      footerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;max-width:1180px;margin:22px auto 0;">${back}
        <button data-act="cta" class="rai-cta" style="display:flex;align-items:center;gap:9px;background:var(--accent);color:#fff;border:none;border-radius:11px;padding:13px 24px;font-size:14px;font-weight:700;cursor:pointer;box-shadow:0 8px 20px rgba(91,70,229,.32);margin-left:auto;">${CTAS[state.step - 1]}<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 12h13M13 6l6 6-6 6"/></svg></button></div>`;
    }

    const main = `<main class="rai-main" style="flex:1;min-width:0;container-type:inline-size;container-name:mainc;overflow-y:auto;background:#f5f6fb;padding:30px 34px 40px;">
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:20px;max-width:1180px;margin:0 auto 18px;">
        <div><h1 style="font-size:27px;font-weight:800;letter-spacing:-.6px;">${vTitle}</h1><p style="color:#71769b;font-size:15px;margin-top:4px;">${vSub}</p></div>
        <div style="text-align:right;flex:none;padding-top:4px;">${headerStatus}</div>
      </div>
      ${stepperHTML}
      <div style="max-width:1180px;margin:0 auto;">${inJourney ? renderJourney() : inServices ? renderServices() : stepScreen()}${footerHTML}</div>
    </main>`;

    app.innerHTML =
      `<div style="--accent:${ACCENT};--accent-dark:${ACCENT_DARK};--accent-soft:${ACCENT_SOFT};display:flex;height:100vh;width:100%;overflow:hidden;color:#11142a;">
        <aside style="flex:0 0 248px;background:linear-gradient(185deg,#1c1d44,#241f52 60%,#2a225b);color:#c3c6ec;display:flex;flex-direction:column;padding:22px 16px 16px;">
          <div style="display:flex;align-items:center;gap:11px;padding:4px 8px 22px;">
            <div style="width:34px;height:34px;border-radius:10px;background:linear-gradient(135deg,#7c5cff,#43c7ff);display:flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(96,80,255,.45);">
              <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="#fff" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M15 9l-2.5 5.5L9 12.5 11.5 9z" fill="#fff" stroke="none"/></svg></div>
            <span style="font-size:18px;font-weight:800;color:#fff;letter-spacing:-.3px;">HomeBridge</span>
          </div>
          <nav style="display:flex;flex-direction:column;gap:3px;flex:1;">${navHTML}</nav>
          <div style="display:flex;align-items:center;gap:11px;padding:12px 8px;border-top:1px solid rgba(255,255,255,.08);margin-top:8px;">
            <div style="width:38px;height:38px;border-radius:50%;background:linear-gradient(135deg,#ffb86b,#ff7eb3);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:14px;">JS</div>
            <div style="line-height:1.25;"><div style="color:#fff;font-weight:600;font-size:13.5px;">John Smith</div><div style="font-size:11.5px;color:#9498c8;">Software Engineer</div><div style="font-size:11px;color:#7e82b4;margin-top:1px;">Redmond, WA</div></div>
          </div>
        </aside>
        ${main}
        ${copilotHTML()}
      </div>
      ${state.toast ? `<div style="position:fixed;left:50%;bottom:30px;transform:translateX(-50%);background:#1c1d44;color:#fff;font-size:13.5px;font-weight:500;padding:13px 20px;border-radius:12px;box-shadow:0 12px 30px rgba(0,0,0,.25);z-index:40;animation:rai-toast .3s ease;">${esc(state.toast)}</div>` : ""}`;
  }

  function copilotHTML() {
    const cop = state.view === "journey" ? JOURNEY_COP : state.view === "services" ? SERV_COP : COP[state.step];
    const messages = state.chat[chatKey()];
    const asked = messages.filter((m) => m.role === "user").map((m) => m.text);
    curSuggestions = cop.suggestions.filter((x) => !asked.includes(x.q));

    if (!state.copilotOpen) {
      return `<button data-act="toggleCop" style="position:fixed;right:26px;bottom:26px;width:56px;height:56px;border-radius:18px;border:none;background:linear-gradient(135deg,#7c5cff,#43c7ff);box-shadow:0 12px 28px rgba(91,70,229,.45);display:flex;align-items:center;justify-content:center;cursor:pointer;z-index:30;"><svg viewBox="0 0 24 24" width="24" height="24" fill="#fff"><path d="M12 2l1.8 5.4L19 9l-5.2 1.6L12 16l-1.8-5.4L5 9l5.2-1.6z"/></svg></button>`;
    }

    const intro = cop.intro.map((t) => `<div style="background:#f1f2f8;color:#2b2f4a;font-size:13.5px;line-height:1.5;padding:12px 14px;border-radius:4px 14px 14px 14px;max-width:90%;align-self:flex-start;">${esc(t)}</div>`).join("");
    const info = (cop.info || []).map((i) => `<div style="display:flex;gap:11px;align-items:flex-start;">
      <div style="width:30px;height:30px;border-radius:8px;background:var(--accent-soft);display:flex;align-items:center;justify-content:center;flex:none;">${path(i.d, { w: 15, h: 15, stroke: "var(--accent)", sw: 1.8 })}</div>
      <div><div style="font-weight:700;font-size:13.5px;">${esc(i.t)}</div><div style="font-size:12.5px;color:#71769b;line-height:1.45;margin-top:2px;">${esc(i.s)}</div></div></div>`).join("");
    const friendly = (f) => ({
      "qa.md": "Health Insurance (GKV)", "checklist.md": "Relocation Checklist",
      "process.md": "Relocation Process", "escalation.md": "Escalation & Contacts",
    }[f] || String(f || "Source").replace(/\.(md|json|txt|pdf)$/i, ""));
    const docIcon = '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5"/></svg>';
    const chat = messages.map((m) => {
      const isUser = m.role === "user";
      const style = isUser
        ? "background:var(--accent);color:#fff;font-size:13.5px;line-height:1.5;padding:11px 14px;border-radius:14px 4px 14px 14px;max-width:90%;align-self:flex-end;"
        : "background:#f1f2f8;color:#2b2f4a;font-size:13.5px;line-height:1.5;padding:12px 14px;border-radius:4px 14px 14px 14px;max-width:90%;align-self:flex-start;white-space:pre-wrap;";
      let text = m.text;
      let sources = "";
      if (!isUser && m.citations && m.citations.length) {
        text = text.replace(/\n*Sources?:\s*$/i, "");  // drop the model's empty trailing "Sources:"
        sources = `<div style="margin-top:9px;padding-top:8px;border-top:1px solid #e3e5ef;display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
          <span style="font-size:10.5px;font-weight:700;color:#9094b6;text-transform:uppercase;letter-spacing:.4px;">Sources</span>` +
          m.citations.map((c) => `<span title="${esc((c.content || "").slice(0, 200))}" style="display:inline-flex;align-items:center;gap:5px;background:var(--accent-soft);color:var(--accent);font-size:11px;font-weight:600;padding:3px 9px;border-radius:20px;">${docIcon}${esc(friendly(c.title))}</span>`).join("") +
          `</div>`;
      }
      const body = esc(text) + (m.pending && !m.text ? '<span style="opacity:.5;">…</span>' : "") + sources;
      return `<div data-bubble="${m.role}" style="${style}">${body}</div>`;
    }).join("");
    const sugg = curSuggestions.map((s, i) => `<button data-act="ask" data-arg="${i}" class="rai-sugg" style="text-align:left;background:var(--accent-soft);color:var(--accent);font-size:13px;font-weight:600;line-height:1.45;padding:11px 14px;border:none;border-radius:12px;cursor:pointer;max-width:92%;align-self:flex-start;">${esc(s.q)}</button>`).join("");

    const scrim = `<div data-act="toggleCop" class="rai-scrim" style="display:none;position:fixed;inset:0;background:rgba(20,20,50,.28);z-index:55;"></div>`;
    return scrim + `<aside class="rai-copilot" style="flex:0 0 340px;background:#fff;border-left:1px solid #ececf3;display:flex;flex-direction:column;">
      <div style="display:flex;align-items:center;gap:11px;padding:18px 20px;border-bottom:1px solid #f0f1f6;">
        <div style="width:34px;height:34px;border-radius:10px;background:linear-gradient(135deg,#7c5cff,#43c7ff 60%,#5be8c0);display:flex;align-items:center;justify-content:center;"><svg viewBox="0 0 24 24" width="17" height="17" fill="#fff"><path d="M12 2l1.8 5.4L19 9l-5.2 1.6L12 16l-1.8-5.4L5 9l5.2-1.6z"/><path d="M18 14l.9 2.4L21 17l-2.1.6L18 20l-.9-2.4L15 17l2.1-.6z"/></svg></div>
        <div style="flex:1;"><div style="font-weight:800;font-size:16px;">Copilot</div><div style="font-size:12px;color:#9094b6;">Your AI assistant</div></div>
        <button data-act="toggleCop" class="rai-iconbtn" style="background:none;border:none;color:#aeb2cc;cursor:pointer;font-size:20px;line-height:1;padding:4px;">×</button>
      </div>
      <div class="rai-chat" style="flex:1;overflow-y:auto;padding:18px;display:flex;flex-direction:column;gap:13px;">${intro}${info}${chat}${sugg}</div>
      <div style="padding:14px 16px;border-top:1px solid #f0f1f6;">
        <form data-act="copForm" style="display:flex;align-items:center;gap:8px;border:1px solid #e2e4ee;border-radius:12px;padding:8px 10px 8px 14px;">
          <input class="rai-copinput" placeholder="Ask a question…" style="flex:1;border:none;font-size:13.5px;color:#2b2f4a;background:none;" />
          <button type="submit" style="width:30px;height:30px;border-radius:8px;border:none;background:var(--accent);display:flex;align-items:center;justify-content:center;cursor:pointer;flex:none;"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#fff" stroke-width="2"><path d="M5 12h13M13 6l6 6-6 6"/></svg></button>
        </form>
      </div>
    </aside>`;
  }

  // ---- state + actions ----
  function setState(patch, cb) { Object.assign(state, patch); render(); if (cb) cb(); }
  function scrollMain() { const el = document.querySelector(".rai-main"); if (el) el.scrollTop = 0; }
  function scrollChat() { requestAnimationFrame(() => { const el = document.querySelector(".rai-chat"); if (el) el.scrollTop = el.scrollHeight; }); }

  function goStep(n) { n = Math.max(1, Math.min(6, n)); setState({ step: n }, scrollMain); }
  function bumpToast() { clearTimeout(toastTimer); toastTimer = setTimeout(() => setState({ toast: "" }), 2600); }
  function toastMsg(msg) { setState({ toast: msg }); bumpToast(); }
  function setNav(k) {
    if (k === "journey") { setState({ view: "journey", nav: "journey" }, scrollMain); return; }
    if (k === "services") { setState({ view: "services", nav: "services" }, scrollMain); return; }
    if (k === "compare") { setState({ view: "flow", nav: "compare", step: Math.max(2, state.step) }, scrollMain); return; }
    toastMsg("“" + NAV.find((n) => n.key === k).label + "” is part of the full product — coming soon.");
  }
  function startHealth() { setState({ view: "flow", step: 1, nav: "services" }, scrollMain); }
  function ask(q, a) {
    const key = chatKey();
    state.chat[key] = [...state.chat[key], { role: "user", text: q }, { role: "assistant", text: a }];
    render();
    scrollChat();
  }
  function askByQuestion(q) {
    const cop = state.view === "journey" ? JOURNEY_COP : state.view === "services" ? SERV_COP : COP[state.step];
    const found = cop.suggestions.find((s) => s.q === q);
    ask(q, found ? found.a : "Thanks for your question — I'll look into that and follow up with details shortly.");
  }

  // Stream a real answer from the relocation backend (/api/chat) into the Copilot.
  async function streamApi(message) {
    if (streaming) return;
    streaming = true;
    const key = chatKey();
    state.chat[key] = [...state.chat[key], { role: "user", text: message }, { role: "assistant", text: "", pending: true }];
    render();
    scrollChat();

    const chatEl = document.querySelector(".rai-chat");
    const bubbles = chatEl ? chatEl.querySelectorAll('[data-bubble="assistant"]') : [];
    const node = bubbles.length ? bubbles[bubbles.length - 1] : null;
    const last = () => state.chat[key][state.chat[key].length - 1];
    let acc = "";
    let cites = [];
    const paint = () => { if (node) { node.textContent = acc; scrollChat(); } last().text = acc; };

    try {
      const resp = await fetch(`${API_BASE}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
      if (!resp.ok || !resp.body) throw new Error("HTTP " + resp.status);
      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let sep;
        while ((sep = buf.indexOf("\n\n")) !== -1) {
          const chunk = buf.slice(0, sep);
          buf = buf.slice(sep + 2);
          const line = chunk.split("\n").find((l) => l.startsWith("data:"));
          if (!line) continue;
          let evt; try { evt = JSON.parse(line.slice(5).trim()); } catch (_) { continue; }
          if (evt.type === "token") { acc += evt.text; paint(); }
          else if (evt.type === "citations") { cites = evt.items || []; }
          else if (evt.type === "error") { acc += (acc ? "\n\n" : "") + "(" + evt.message + ")"; paint(); }
        }
      }
    } catch (err) {
      acc = acc || ("Sorry — couldn't reach the assistant (" + err.message + ").");
    }
    last().text = acc || "(no response)";
    last().citations = cites;
    last().pending = false;
    streaming = false;
    render();
    scrollChat();
  }

  document.getElementById("app").addEventListener("click", (e) => {
    const t = e.target.closest("[data-act]");
    if (!t) return;
    const act = t.getAttribute("data-act");
    const arg = t.getAttribute("data-arg");
    switch (act) {
      case "setNav": setNav(arg); break;
      case "startHealth": startHealth(); break;
      case "goStep": goStep(parseInt(arg, 10)); break;
      case "back": goStep(state.step - 1); break;
      case "cta": if (state.step === 6) { setNav("journey"); } else { goStep(state.step + 1); } break;
      case "selType": setState({ insType: arg }); break;
      case "selProvider": setState({ provider: arg }); break;
      case "setTab": setState({ formTab: parseInt(arg, 10) }); break;
      case "uploadIban": setState({ ibanUploaded: true, toast: "IBAN / Bank Account uploaded ✓" }); bumpToast(); break;
      case "toggleCop": setState({ copilotOpen: !state.copilotOpen }); break;
      case "toastSoon": toastMsg("“" + arg + "” is part of the full product — coming soon."); break;
      case "toastDone": toastMsg("You have already completed “" + arg + "”."); break;
      case "ask": { const s = curSuggestions[parseInt(arg, 10)]; if (s) ask(s.q, s.a); break; }
      case "askCopilot": if (!state.copilotOpen) setState({ copilotOpen: true }); askByQuestion(arg); break;
      case "noop": default: break;
    }
  });

  document.getElementById("app").addEventListener("submit", (e) => {
    const form = e.target.closest('[data-act="copForm"]');
    if (!form) return;
    e.preventDefault();
    const input = form.querySelector(".rai-copinput");
    const q = (input.value || "").trim();
    if (!q || streaming) return;
    input.value = "";
    streamApi(q); // real relocation backend (mock or live), streamed
  });

  render();
})();
