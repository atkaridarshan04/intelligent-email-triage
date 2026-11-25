// =============================================================================
// 1. DEMO VIDEO CONFIG
// Paste your YouTube/Loom embed URL OR a direct .mp4 URL (e.g., from a GitHub
// Release or compressed asset). Leave empty ("") to show the setup placeholder.
// Example YouTube: "https://www.youtube.com/embed/YOUR_VIDEO_ID"
// Example MP4:     "https://github.com/atkaridarshan04/intelligent-email-triage/releases/download/v1.0/ppt-demo.mp4"
// =============================================================================
const VIDEO_URL = "assets/demo.mp4";

function initVideo() {
  const container = document.getElementById("videoContainer");
  if (!container) return;

  if (!VIDEO_URL) {
    container.innerHTML = `
      <div class="video-placeholder">
        <p style="font-weight:700; font-size:1.05rem; margin-bottom:0.5rem;">Demo Video Ready to Link</p>
        <p style="font-size:0.9rem; opacity:0.85; margin-bottom:0;">
          Your walkthrough video (<code>docs/presentation/ppt-demo.mp4</code>, 195&nbsp;MB) is too large for a direct Git push.
          Upload it to YouTube (unlisted) or a GitHub Release, then paste the URL into <code>VIDEO_URL</code> in <code>blog/app.js</code>.
        </p>
      </div>
    `;
    return;
  }

  if (VIDEO_URL.includes("youtube.com") || VIDEO_URL.includes("youtu.be") || VIDEO_URL.includes("loom.com")) {
    container.innerHTML = `<iframe src="${VIDEO_URL}" title="Intelligent Email Triage Demo" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
  } else {
    container.innerHTML = `<video controls preload="metadata"><source src="${VIDEO_URL}" type="video/mp4" />Your browser does not support HTML5 video.</video>`;
  }
}

// =============================================================================
// 2. SAMPLE EMAILS & TRIAGE OUTPUTS
// =============================================================================
const SAMPLES = {
  phishing: {
    from: "Microsoft Account Security <security-alert@micros0ft-support.xyz>",
    subject: "URGENT: Your Microsoft 365 password expires in 2 hours",
    body: `Dear User,

Your corporate Microsoft 365 account will be suspended today due to an unverified login from Frankfurt, Germany.

Verify your credentials immediately to avoid losing access:
http://micros0ft-security-verify.xyz/auth/login?id=88421`,
    urls: ["http://micros0ft-security-verify.xyz/auth/login?id=88421"],
    result: {
      label: "phishing",
      displayLabel: "Phishing — Immediate Escalation",
      badgeClass: "phishing",
      trustScore: 96.4,
      spamProb: 0.018,
      phishingProb: 0.982,
      latencyMs: 13.8,
      routedToReview: false,
      note: "High confidence + high-risk URL & brand mismatch signals triggered automatic escalation.",
      reasons: [
        "Brand impersonation: mentions Microsoft while sender domain is micros0ft-support.xyz",
        "Typosquatting & suspicious TLD (.xyz) detected in login link",
        "High urgency / credential-harvesting language ('expires in 2 hours', 'verify your credentials')"
      ]
    }
  },

  spam: {
    from: "LuxeWatch Deals <offers@luxewatchoutlet.com>",
    subject: "FLASH SALE: 70% OFF Designer Watches — Today Only!",
    body: `Congratulations! You have been selected for our exclusive VIP warehouse clearance.

Save up to 70% on luxury watches, sunglasses, and accessories. Free shipping on orders over $50!

Shop now: https://deals.luxewatchoutlet.com/sale
Unsubscribe anytime: https://deals.luxewatchoutlet.com/unsubscribe`,
    urls: [
      "https://deals.luxewatchoutlet.com/sale",
      "https://deals.luxewatchoutlet.com/unsubscribe"
    ],
    result: {
      label: "spam",
      displayLabel: "Spam — Auto-Suppressed",
      badgeClass: "spam",
      trustScore: 94.7,
      spamProb: 0.974,
      phishingProb: 0.026,
      latencyMs: 11.4,
      routedToReview: false,
      note: "Low-risk promotional bulk mail. Filtered out so analysts never have to open it.",
      reasons: [
        "Promotional discount & marketing vocabulary ('FLASH SALE', '70% OFF', 'Free shipping')",
        "Standard unsubscribe link present with matching sender domain",
        "Zero credential requests, brand spoofing, or risky attachment indicators"
      ]
    }
  },

  ambiguous: {
    from: "Sarah Jenkins <sarah.accounting94@gmail.com>",
    subject: "Quick question about the Q3 vendor invoice",
    body: `Hi,

I noticed the wire details on our latest invoice look different from last month. Can you confirm if you updated your banking info or send over the revised PDF before Friday?

Thanks,
Sarah`,
    urls: [],
    result: {
      label: "analyst_review",
      displayLabel: "Analyst Review — Human Check",
      badgeClass: "review",
      trustScore: 61.2,
      spamProb: 0.34,
      phishingProb: 0.66,
      latencyMs: 12.6,
      routedToReview: true,
      note: "Low confidence (trust score 61.2) — held back for human review instead of guessing.",
      reasons: [
        "Model leans Phishing (66%), but no malicious URLs or attachments are present",
        "Free-email sender (@gmail.com) asking about wire / banking details",
        "Conversational tone without obvious bulk-spam or credential-link markers"
      ]
    }
  }
};

let activeKey = "phishing";
let hasRun = false;

function renderEmailPreview(key) {
  const s = SAMPLES[key];
  const preview = document.getElementById("emailPreview");
  const urlsHtml = s.urls.length
    ? `<div class="email-urls"><strong>Detected URLs:</strong> ${s.urls.map(u => `<code>${escapeHtml(u)}</code>`).join(", ")}</div>`
    : `<div class="email-urls"><strong>Detected URLs:</strong> None</div>`;

  preview.innerHTML = `
    <div class="email-header-row"><strong>From:</strong> ${escapeHtml(s.from)}</div>
    <div class="email-header-row"><strong>Subject:</strong> ${escapeHtml(s.subject)}</div>
    <div class="email-body">${escapeHtml(s.body)}</div>
    ${urlsHtml}
  `;
}

function renderIdleResult() {
  const panel = document.getElementById("resultPanel");
  panel.innerHTML = `
    <div style="color: var(--text-subtle); padding: 2.5rem 1rem; text-align: center;">
      <p style="font-weight: 600; color: var(--text-muted); margin-bottom: 0.35rem;">Ready to triage</p>
      <p style="font-size: 0.9rem; margin: 0;">Click <strong>Run Triage →</strong> to see how the model scores this email and why.</p>
    </div>
  `;
}

function renderResult(key) {
  const r = SAMPLES[key].result;
  const panel = document.getElementById("resultPanel");
  const phishPct = Math.round(r.phishingProb * 100);
  const spamPct = Math.round(r.spamProb * 100);

  const feedbackHtml = r.routedToReview
    ? `
      <div class="feedback-box" id="feedbackBox">
        <strong>Analyst Action (Simulated):</strong>
        <div class="feedback-actions">
          <button class="fb-btn" data-verdict="Phishing">Confirm Phishing</button>
          <button class="fb-btn" data-verdict="Spam">Override → Spam</button>
          <button class="fb-btn" data-verdict="Legitimate">Override → Legitimate</button>
        </div>
        <div id="feedbackStatus"></div>
      </div>
    `
    : "";

  panel.innerHTML = `
    <div class="result-meta">
      <span class="result-badge ${r.badgeClass}">${escapeHtml(r.displayLabel)}</span>
      <span class="latency-pill">Trust: ${r.trustScore}/100 • ${r.latencyMs} ms</span>
    </div>

    <div class="prob-row">
      <div class="prob-label"><span>Phishing likelihood</span><span>${phishPct}%</span></div>
      <div class="prob-track"><div class="prob-fill phish" style="width: ${phishPct}%"></div></div>
    </div>

    <div class="prob-row">
      <div class="prob-label"><span>Spam likelihood</span><span>${spamPct}%</span></div>
      <div class="prob-track"><div class="prob-fill spam" style="width: ${spamPct}%"></div></div>
    </div>

    <p style="font-size: 0.86rem; color: var(--text-muted); margin: 0.75rem 0 0;">${escapeHtml(r.note)}</p>

    <div class="reasons-title">Why it decided this</div>
    <ul class="reasons-list">
      ${r.reasons.map(reason => `<li>${escapeHtml(reason)}</li>`).join("")}
    </ul>
    ${feedbackHtml}
  `;

  if (r.routedToReview) {
    panel.querySelectorAll(".fb-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const verdict = btn.getAttribute("data-verdict");
        const status = document.getElementById("feedbackStatus");
        status.innerHTML = `<div class="fb-saved">✓ Saved verdict: <strong>${escapeHtml(verdict)}</strong>. Added to the retraining queue &amp; fast-path cache.</div>`;
      });
    });
  }
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function initSandbox() {
  const tabs = document.querySelectorAll(".sample-tab");
  const runBtn = document.getElementById("runTriageBtn");

  renderEmailPreview(activeKey);
  renderResult(activeKey);

  tabs.forEach(tab => {
    tab.addEventListener("click", () => {
      tabs.forEach(t => t.classList.remove("active"));
      tab.classList.add("active");
      activeKey = tab.getAttribute("data-sample");
      hasRun = false;
      renderEmailPreview(activeKey);
      renderIdleResult();
    });
  });

  runBtn.addEventListener("click", () => {
    hasRun = true;
    renderResult(activeKey);
  });
}

function initProgressBar() {
  const bar = document.getElementById("progressBar");
  window.addEventListener("scroll", () => {
    const doc = document.documentElement;
    const scrolled = doc.scrollTop;
    const total = doc.scrollHeight - doc.clientHeight;
    const pct = total > 0 ? (scrolled / total) * 100 : 0;
    bar.style.width = `${pct}%`;
  }, { passive: true });
}

function initTheme() {
  const btn = document.getElementById("themeToggle");
  const root = document.documentElement;
  const saved = localStorage.getItem("theme");
  const initial = saved || "light";

  const apply = (theme) => {
    root.setAttribute("data-theme", theme);
    if (btn) btn.textContent = theme === "dark" ? "☀️ Light" : "🌙 Dark";
  };

  apply(initial);

  if (btn) {
    btn.addEventListener("click", () => {
      const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      localStorage.setItem("theme", next);
      apply(next);
    });
  }
}

document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  initVideo();
  initSandbox();
  initProgressBar();
});
