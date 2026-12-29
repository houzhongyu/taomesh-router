import {
  TAOMESH_SCENARIOS,
  TaoMeshEngine,
  getGatewayAdapterSnippet,
  getOpenAiClientSnippet,
} from "./engine/taomesh-engine.mjs";

const state = {
  liveServer: false,
  localEngine: new TaoMeshEngine(),
  snapshot: null,
  lastOutcome: null,
  scenarioId: "multi_subnet_research",
  codeTab: "client",
};

const el = {
  runtimeBadge: document.getElementById("runtimeBadge"),
  runtimeBadgeText: document.getElementById("runtimeBadgeText"),
  btnResetMesh: document.getElementById("btnResetMesh"),
  scenarioButtons: document.getElementById("scenarioButtons"),
  scenarioDesc: document.getElementById("scenarioDesc"),
  kpiRouteCard: document.getElementById("kpiRouteCard"),
  kpiRoute: document.getElementById("kpiRoute"),
  kpiRouteSub: document.getElementById("kpiRouteSub"),
  kpiLatencyCard: document.getElementById("kpiLatencyCard"),
  kpiLatency: document.getElementById("kpiLatency"),
  kpiLatencySub: document.getElementById("kpiLatencySub"),
  kpiCiteCard: document.getElementById("kpiCiteCard"),
  kpiCite: document.getElementById("kpiCite"),
  kpiCiteSub: document.getElementById("kpiCiteSub"),
  kpiSaveCard: document.getElementById("kpiSaveCard"),
  kpiSave: document.getElementById("kpiSave"),
  kpiSaveSub: document.getElementById("kpiSaveSub"),
  statusBanner: document.getElementById("statusBanner"),
  statusPill: document.getElementById("statusPill"),
  statusMsg: document.getElementById("statusMsg"),
  meshSvg: document.getElementById("meshSvg"),
  selectPrompt: document.getElementById("selectPrompt"),
  inputSla: document.getElementById("inputSla"),
  selectSn1: document.getElementById("selectSn1"),
  selectBatch: document.getElementById("selectBatch"),
  checkHallucination: document.getElementById("checkHallucination"),
  btnRouteQuery: document.getElementById("btnRouteQuery"),
  btnTestFailover: document.getElementById("btnTestFailover"),
  btnTestQuarantine: document.getElementById("btnTestQuarantine"),
  httpBadge: document.getElementById("httpBadge"),
  meshTag: document.getElementById("meshTag"),
  checksGrid: document.getElementById("checksGrid"),
  receiptPre: document.getElementById("receiptPre"),
  hopCountPill: document.getElementById("hopCountPill"),
  hopTableBody: document.getElementById("hopTableBody"),
  histCountPill: document.getElementById("histCountPill"),
  histTableBody: document.getElementById("histTableBody"),
  tabClient: document.getElementById("tabClient"),
  tabGateway: document.getElementById("tabGateway"),
  btnCopyCode: document.getElementById("btnCopyCode"),
  codeBlock: document.getElementById("codeBlock"),
  toast: document.getElementById("toast"),
};

let toastTimer = null;
function showToast(msg) {
  el.toast.textContent = msg;
  el.toast.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove("is-visible"), 2200);
}

function escapeHtml(s) {
  return String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function shortHex(hex, left = 10, right = 6) {
  const s = String(hex || "");
  if (s.length <= left + right + 3) return s;
  return `${s.slice(0, left)}...${s.slice(-right)}`;
}

async function detectServer() {
  try {
    const r = await fetch("/health", { cache: "no-store" });
    if (!r.ok) return;
    const d = await r.json();
    if (d && d.ok && d.service === "taomesh-router") {
      state.liveServer = true;
      el.runtimeBadge.classList.remove("runtime-sim");
      el.runtimeBadge.classList.add("runtime-live");
      el.runtimeBadgeText.textContent = "LIVE TAOMESH PROXY";
    }
  } catch {
    state.liveServer = false;
  }
}

async function apiPost(path, body, localFn) {
  if (state.liveServer) {
    const r = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body || {}),
    });
    const d = await r.json();
    if (d.snapshot) state.snapshot = d.snapshot;
    return { ...d, httpStatus: r.status };
  }
  const out = await localFn();
  state.snapshot = state.localEngine.getSnapshot();
  return out;
}

function renderMeshSvg(snap, outcome) {
  const hops = snap?.hops || [];
  const r = outcome?.receipt || {};
  const isQuarantine = outcome?.httpStatus === 422;
  const isFailover = Boolean(r.failoverUsed);

  const hop1 = hops[0] || { subnet: "SN22", name: "Desearch Retrieval", latencyMs: 225, status: "GROUNDED", detail: "3 verified sources" };
  const hop2 = hops[1] || { subnet: "SN1", name: "Apex Reasoning", latencyMs: 310, status: "OK", detail: "Primary synthesis" };
  const hop3 = hops[2] || { subnet: "SN4", name: "Targon Verifier", latencyMs: 155, status: "VERIFIED", detail: "3/3 citations matched" };

  const svgNote1 = `Fetched 3 verified SN22 sources`;
  const svgNote2 = isFailover
    ? "SN1 stalled → rerouted to SN19"
    : isQuarantine
    ? "Ungrounded claims flagged for SN4"
    : r.batchSize >= 25
    ? `${r.batchSize}-query batch via SN19`
    : "Synthesized with 3 inline citations";
  const svgNote3 = isQuarantine
    ? "0/3 citations matched → HTTP 422"
    : "3/3 citations verified (0 hallu.)";

  const boxes = [
    {
      x: 18,
      w: 310,
      step: "1. RETRIEVAL SUBNET (SN22)",
      title: `${hop1.subnet} · ${hop1.name}`,
      sub: "Live web & on-chain evidence",
      state: hop1.status,
      metric: `${hop1.latencyMs}ms · $${Number(hop1.costUsd || 0).toFixed(4)}`,
      note: svgNote1,
      color: "#38BDF8",
      fill: "#101B26",
    },
    {
      x: 404,
      w: 312,
      step: "2. INFERENCE SUBNET (SN1 / SN19)",
      title: `${hop2.subnet} · ${hop2.name}`,
      sub: isFailover ? "SLA latency breaker triggered" : "Decentralized synthesis",
      state: hop2.status,
      metric: `${hop2.latencyMs}ms · $${Number(hop2.costUsd || 0).toFixed(4)}`,
      note: svgNote2,
      color: isFailover ? "#F59E0B" : isQuarantine ? "#EF4444" : "#F59E0B",
      fill: isFailover ? "#241C0E" : isQuarantine ? "#231217" : "#1C1810",
    },
    {
      x: 792,
      w: 310,
      step: "3. VERIFIER SUBNET (SN4)",
      title: `${hop3.subnet} · ${hop3.name}`,
      sub: "Cross-subnet hallucination gate",
      state: hop3.status,
      metric: `${hop3.latencyMs}ms · Cite ${r.citationsMatched || "3 / 3"}`,
      note: svgNote3,
      color: isQuarantine ? "#EF4444" : "#10B981",
      fill: isQuarantine ? "#231217" : "#0F211B",
    },
  ];

  const parts = [];
  parts.push(`<rect x="0" y="0" width="1120" height="264" rx="8" fill="#0B0E14"/>`);

  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    parts.push(
      `<text x="${b.x + b.w / 2}" y="24" text-anchor="middle" fill="#64748B" font-family="JetBrains Mono, monospace" font-size="10.4" font-weight="700" letter-spacing="0.06em">${b.step}</text>`
    );
    parts.push(`<rect x="${b.x}" y="38" width="${b.w}" height="184" rx="10" fill="${b.fill}" stroke="${b.color}" stroke-width="1.8"/>`);
    parts.push(`<text x="${b.x + 16}" y="64" fill="#F1F5F9" font-family="JetBrains Mono, monospace" font-size="12.2" font-weight="700">${escapeHtml(b.title)}</text>`);
    parts.push(`<text x="${b.x + 16}" y="86" fill="#94A3B8" font-family="Inter, sans-serif" font-size="11.2">${escapeHtml(b.sub)}</text>`);
    parts.push(`<rect x="${b.x + 16}" y="102" width="${b.w - 32}" height="48" rx="6" fill="#0B0E14" stroke="${b.color}" stroke-width="1"/>`);
    parts.push(`<text x="${b.x + 26}" y="122" fill="${b.color}" font-family="JetBrains Mono, monospace" font-size="11.2" font-weight="700">STATE: ${escapeHtml(b.state)}</text>`);
    parts.push(`<text x="${b.x + 26}" y="140" fill="#94A3B8" font-family="JetBrains Mono, monospace" font-size="10">${escapeHtml(b.metric)}</text>`);
    parts.push(`<text x="${b.x + 16}" y="176" fill="#CBD5E1" font-family="Inter, sans-serif" font-size="11.2">${escapeHtml(String(b.note).slice(0, 42))}</text>`);
    parts.push(`<text x="${b.x + 16}" y="198" fill="#64748B" font-family="JetBrains Mono, monospace" font-size="9.8">Bittensor Mainnet Mesh</text>`);

    if (i < boxes.length - 1) {
      const x1 = b.x + b.w;
      const x2 = boxes[i + 1].x - 10;
      const col = boxes[i + 1].color;
      parts.push(`<path d="M ${x1} 130 L ${x2} 130" fill="none" stroke="${col}" stroke-width="2.4" ${isQuarantine && i === 1 ? 'stroke-dasharray="6 4"' : ""}/>`);
      parts.push(`<polygon points="${x2},124 ${x2 + 10},130 ${x2},136" fill="${col}"/>`);
    }
  }

  const footColor = isQuarantine ? "#EF4444" : isFailover ? "#F59E0B" : "#10B981";
  const footText = isQuarantine
    ? "SN4 TARGON HALLUCINATION GUARD ACTIVE · FABRICATED CLAIM QUARANTINED (HTTP 422)"
    : isFailover
    ? "SN1 STALL DETECTED → AUTO-ROUTED TO SN19 NINETEEN WITHIN SLA BUDGET (HTTP 200)"
    : "3-SUBNET BITTENSOR MESH VERIFIED · OPENAI-COMPATIBLE OUTPUT + COST ARBITRAGE";

  parts.push(
    `<text x="560" y="250" text-anchor="middle" fill="${footColor}" font-family="JetBrains Mono, monospace" font-size="10.4" font-weight="700" letter-spacing="0.05em">${escapeHtml(footText)}</text>`
  );
  el.meshSvg.innerHTML = parts.join("");
}

function renderTables(snap) {
  const hops = snap?.hops || [];
  el.hopCountPill.textContent = `${hops.length} hops`;
  el.hopTableBody.innerHTML = hops
    .map((h) => {
      const cls =
        h.status === "QUARANTINED" || h.status === "SUSPECT"
          ? "badge-danger"
          : h.status === "FAILOVER" || h.status === "OPTIMIZED"
          ? "badge-amber"
          : "badge-good";
      return `
        <tr>
          <td>
            <span class="cell-main">${escapeHtml(h.subnet)} · ${escapeHtml(h.name)}</span>
            <span class="cell-sub">${escapeHtml(h.detail)}</span>
          </td>
          <td class="mono-nowrap">${h.latencyMs}ms · $${Number(h.costUsd).toFixed(4)}</td>
          <td><span class="${cls}">${escapeHtml(h.status)}</span></td>
        </tr>`;
    })
    .join("");

  const hist = snap?.history || [];
  el.histCountPill.textContent = `${hist.length} routed`;
  el.histTableBody.innerHTML = hist
    .map((x) => {
      const cls = x.status === "QUARANTINED" ? "badge-danger" : x.status === "FAILOVER" ? "badge-amber" : "badge-good";
      return `
        <tr>
          <td>
            <span class="cell-main">${escapeHtml(x.reqId)}</span>
            <span class="cell-sub">${escapeHtml(x.route)}</span>
          </td>
          <td class="mono-nowrap">${x.latencyMs}ms</td>
          <td class="mono-nowrap">${x.savingsPct}%</td>
          <td><span class="${cls}">${escapeHtml(x.status)}</span></td>
        </tr>`;
    })
    .join("");
}

function renderAll(outcome) {
  const snap = state.snapshot;
  state.lastOutcome = outcome;
  if (!snap || !outcome) return;

  const r = outcome.receipt;
  const isQuarantine = outcome.httpStatus === 422;
  const isFailover = Boolean(r.failoverUsed);

  el.kpiRoute.textContent = r.activeRoute.replace(" (Failover)", "");
  el.kpiRouteSub.textContent = isFailover ? "Auto-rerouted via SN19" : "OpenAI /v1/chat/completions";

  el.kpiLatency.textContent = `${r.totalLatencyMs} ms`;
  el.kpiLatencySub.textContent = `SLA ceiling: ${r.slaBudgetMs} ms`;

  el.kpiCiteCard.className = `kpi-card ${isQuarantine ? "kpi-danger" : "kpi-emerald"}`;
  el.kpiCite.textContent = isQuarantine ? "0 / 3 BLOCKED" : `${r.citationsMatched} PASS`;
  el.kpiCiteSub.textContent = isQuarantine ? "Quarantined at HTTP 422" : "0 ungrounded claims";

  el.kpiSave.textContent = `${r.savingsPct}% SAVED`;
  el.kpiSaveSub.textContent = `$${Number(r.decentralizedCostUsd).toFixed(4)} vs $${Number(r.centralizedCostUsd).toFixed(4)} API`;

  el.statusBanner.className = `status-banner ${isQuarantine ? "is-blocked" : isFailover ? "is-amber" : "is-ok"}`;
  el.statusPill.textContent = isQuarantine ? outcome.errorCode : outcome.verdictCode;
  el.statusMsg.textContent = outcome.message;

  el.httpBadge.className = `http-pill ${isQuarantine ? "http-422" : "http-200"}`;
  el.httpBadge.textContent = isQuarantine ? "HTTP 422 QUARANTINED" : isFailover ? "HTTP 200 FAILOVER" : "HTTP 200 OK";

  el.meshTag.className = isQuarantine ? "warn-tag" : "safe-tag";
  el.meshTag.textContent = isQuarantine ? "Hallucination Blocked" : isFailover ? "SN19 SLA Failover" : "Citations Grounded";

  el.checksGrid.innerHTML = `
    <span class="check-chip check-pass">SN22: GROUNDED</span>
    <span class="check-chip ${isFailover ? "check-warn" : "check-pass"}">SLA: ${isFailover ? "SN19 FAILOVER" : "PASS"}</span>
    <span class="check-chip ${isQuarantine ? "check-fail" : "check-pass"}">SN4 Verify: ${isQuarantine ? "422 BLOCK" : "3/3 PASS"}</span>`;

  el.receiptPre.textContent = JSON.stringify(
    {
      ok: outcome.ok,
      httpStatus: outcome.httpStatus,
      reqId: r.reqId,
      activeRoute: r.activeRoute,
      citationsMatched: r.citationsMatched,
      totalLatencyMs: r.totalLatencyMs,
      decentralizedCostUsd: r.decentralizedCostUsd,
      centralizedCostUsd: r.centralizedCostUsd,
      savingsPct: r.savingsPct,
      receiptDigest: shortHex(r.receiptDigest, 12, 8),
    },
    null,
    2
  );

  renderMeshSvg(snap, outcome);
  renderTables(snap);
}

function renderCodeBlock() {
  el.codeBlock.textContent = state.codeTab === "client" ? getOpenAiClientSnippet() : getGatewayAdapterSnippet();
}

async function runScenario(id) {
  const sc = TAOMESH_SCENARIOS[id];
  if (!sc) return;
  state.scenarioId = id;
  el.scenarioDesc.textContent = sc.description;
  el.selectPrompt.value = sc.promptKey;
  el.inputSla.value = String(sc.slaBudgetMs);
  el.selectSn1.value = sc.simulateSn1Stall ? "stall" : "healthy";
  el.selectBatch.value = String(sc.batchMultiplier >= 25 ? 50 : 1);
  el.checkHallucination.checked = Boolean(sc.injectHallucination);

  el.scenarioButtons.querySelectorAll(".scenario-btn").forEach((b) => {
    const active = b.dataset.scenario === id;
    b.classList.toggle("is-active", active);
    b.setAttribute("aria-selected", String(active));
  });

  const out = await apiPost("/api/run-scenario", { scenarioId: id }, () => state.localEngine.routeQuery(sc));
  renderAll(out);
}

el.scenarioButtons.addEventListener("click", (e) => {
  const btn = e.target.closest(".scenario-btn");
  if (!btn) return;
  runScenario(btn.dataset.scenario);
});

el.btnRouteQuery.addEventListener("click", async () => {
  const payload = {
    promptKey: el.selectPrompt.value,
    slaBudgetMs: Number(el.inputSla.value),
    simulateSn1Stall: el.selectSn1.value === "stall",
    injectHallucination: el.checkHallucination.checked,
    batchMultiplier: Number(el.selectBatch.value),
  };
  const out = await apiPost("/api/route", payload, () => state.localEngine.routeQuery(payload));
  renderAll(out);
});

el.btnTestFailover.addEventListener("click", () => runScenario("latency_sla_failover"));
el.btnTestQuarantine.addEventListener("click", () => runScenario("hallucination_quarantine"));

el.btnResetMesh.addEventListener("click", async () => {
  await apiPost("/api/reset", {}, () => {
    state.localEngine.reset();
    return state.localEngine.routeQuery(TAOMESH_SCENARIOS.multi_subnet_research);
  });
  await runScenario("multi_subnet_research");
  showToast("Reset TaoMesh router state");
});

el.tabClient.addEventListener("click", () => {
  state.codeTab = "client";
  el.tabClient.classList.add("is-active");
  el.tabGateway.classList.remove("is-active");
  renderCodeBlock();
});

el.tabGateway.addEventListener("click", () => {
  state.codeTab = "gateway";
  el.tabGateway.classList.add("is-active");
  el.tabClient.classList.remove("is-active");
  renderCodeBlock();
});

el.btnCopyCode.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(el.codeBlock.textContent);
    showToast("Copied TaoMesh snippet");
  } catch {
    showToast("Snippet ready");
  }
});

async function init() {
  renderCodeBlock();
  await detectServer();
  await runScenario("multi_subnet_research");
}

init();
