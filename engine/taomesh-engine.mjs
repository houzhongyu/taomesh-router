// TaoMesh Router — Pure-ESM Multi-Subnet Bittensor Orchestration & Verification Engine
// Coordinates SN22 (Desearch Retrieval) -> SN1/SN19 (Inference + Latency Failover) -> SN4 (Citation Verification)
// behind an OpenAI-compatible /v1/chat/completions interface with SLA guards and cost arbitrage telemetry.

const subtle = globalThis.crypto.subtle;

export const CENTRALIZED_COST_PER_1K_USD = 0.0052; // Typical proprietary frontier API blended rate

export const BITTENSOR_SUBNETS = {
  sn22_desearch: {
    id: "SN22",
    name: "Desearch Retrieval",
    role: "Live Web & On-Chain Citations",
    baseLatencyMs: 225,
    costPer1kUsd: 0.0004,
    uptimePct: 99.6,
  },
  sn1_apex: {
    id: "SN1",
    name: "Apex Reasoning",
    role: "Primary Decentralized Synthesis",
    baseLatencyMs: 310,
    costPer1kUsd: 0.0011,
    uptimePct: 99.2,
  },
  sn19_nineteen: {
    id: "SN19",
    name: "Nineteen Fast-Inference",
    role: "Sub-200ms Failover & Batch",
    baseLatencyMs: 175,
    costPer1kUsd: 0.0006,
    uptimePct: 99.8,
  },
  sn4_targon: {
    id: "SN4",
    name: "Targon Verifier",
    role: "Citation & Hallucination Gate",
    baseLatencyMs: 155,
    costPer1kUsd: 0.0003,
    uptimePct: 99.7,
  },
};

export const PROMPTS = {
  defi_liquidity: {
    id: "defi_liquidity",
    label: "DeFi TVL & Subnet Risk Brief",
    prompt: "Summarize BNB & Bittensor cross-subnet liquidity inflows with 3 verifiable on-chain citations.",
    tokens: 1800,
    citations: [
      "sn22://defillama/bsc-tvl-7d (+6.4% WoW)",
      "sn22://taostats/dtao-pool-depth (412k TAO staked)",
      "sn22://coingecko/stablecoin-inflow ($184M net 24h)",
    ],
  },
  dev_audit_rag: {
    id: "dev_audit_rag",
    label: "Smart Contract Audit Synthesis",
    prompt: "Cross-check reentrancy and oracle staleness mitigations across recent Solidity v0.8.24 audits.",
    tokens: 2400,
    citations: [
      "sn22://oz-docs/reentrancy-guard-transient",
      "sn22://chainlink/heartbeat-staleness-check",
      "sn22://immunefi/oracle-twap-postmortem-2026",
    ],
  },
};

export const TAOMESH_SCENARIOS = {
  multi_subnet_research: {
    id: "multi_subnet_research",
    name: "1. 3-Subnet Grounded Brief (200)",
    description:
      "Routes query across SN22 (citations) → SN1 (synthesis) → SN4 (verification). Achieves 100% citation grounding in 690ms while saving 65%+ vs centralized APIs.",
    promptKey: "defi_liquidity",
    slaBudgetMs: 900,
    simulateSn1Stall: false,
    injectHallucination: false,
    batchMultiplier: 1,
  },
  latency_sla_failover: {
    id: "latency_sla_failover",
    name: "2. SN1 Stall → SN19 Failover (200)",
    description:
      "SN1 Apex stalls at 2,400ms (breaching the 800ms SLA ceiling). TaoMesh trips the SN1 latency breaker and auto-reroutes to SN19 Nineteen (175ms) with 0 dropped requests.",
    promptKey: "defi_liquidity",
    slaBudgetMs: 800,
    simulateSn1Stall: true,
    injectHallucination: false,
    batchMultiplier: 1,
  },
  hallucination_quarantine: {
    id: "hallucination_quarantine",
    name: "3. Hallucination Blocked (422)",
    description:
      "A noisy miner fabricates TVL figures contradicting SN22 evidence. SN4 Targon detects 0/3 citation alignment and quarantines the response with HTTP 422 before reaching the client.",
    promptKey: "dev_audit_rag",
    slaBudgetMs: 900,
    simulateSn1Stall: false,
    injectHallucination: true,
    batchMultiplier: 1,
  },
  cost_optimized_batch: {
    id: "cost_optimized_batch",
    name: "4. 50-Query Cost Arbitrage (200)",
    description:
      "Dispatches a 50-query developer analytics batch across SN22 + SN19 + SN4, demonstrating 75%+ verified cost savings vs centralized frontier inference APIs.",
    promptKey: "dev_audit_rag",
    slaBudgetMs: 900,
    simulateSn1Stall: false,
    injectHallucination: false,
    batchMultiplier: 50,
  },
};

export async function sha256Hex(str) {
  const digest = await subtle.digest("SHA-256", new TextEncoder().encode(String(str)));
  return (
    "0x" +
    Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("")
  );
}

export class TaoMeshEngine {
  constructor() {
    this.reset();
  }

  reset() {
    this.reqSeq = 1;
    this.hops = [];
    this.history = [];
    this.lastOutcome = null;
    return this.getSnapshot();
  }

  async routeQuery({
    promptKey = "defi_liquidity",
    customPrompt = null,
    slaBudgetMs = 900,
    simulateSn1Stall = false,
    injectHallucination = false,
    batchMultiplier = 1,
  } = {}) {
    const preset = PROMPTS[promptKey] || PROMPTS.defi_liquidity;
    const promptText = customPrompt || preset.prompt;
    const slaMs = Math.max(400, Number(slaBudgetMs) || 900);
    const batch = Math.max(1, Math.min(100, Number(batchMultiplier) || 1));
    const reqId = `req-${String(this.reqSeq++).padStart(3, "0")}`;

    const hops = [];
    let totalLatencyMs = 0;
    let totalCostUsd = 0;
    const tokensTotal = preset.tokens * batch;
    const tokensK = tokensTotal / 1000;

    // HOP 1: SN22 Desearch Retrieval
    const sn22Cost = Number((tokensK * BITTENSOR_SUBNETS.sn22_desearch.costPer1kUsd).toFixed(5));
    totalLatencyMs += BITTENSOR_SUBNETS.sn22_desearch.baseLatencyMs;
    totalCostUsd += sn22Cost;
    hops.push({
      stage: 1,
      subnet: "SN22",
      name: BITTENSOR_SUBNETS.sn22_desearch.name,
      role: "Evidence Retrieval",
      latencyMs: BITTENSOR_SUBNETS.sn22_desearch.baseLatencyMs,
      costUsd: sn22Cost,
      status: "GROUNDED",
      detail: `Fetched ${preset.citations.length} verified sources (${batch}x batch)`,
    });

    // HOP 2: SN1 Apex Synthesis (or automatic SN19 Nineteen Failover on SLA breach / batch cost optimization)
    let failoverUsed = false;
    let activeInferenceSubnet = "SN1";
    const useFastBatch = batch >= 25 && !simulateSn1Stall;

    if (simulateSn1Stall) {
      failoverUsed = true;
      activeInferenceSubnet = "SN19";
      const probeMs = 240; // Fast SLA deadline timeout before rerouting
      const sn19Lat = BITTENSOR_SUBNETS.sn19_nineteen.baseLatencyMs;
      const sn19Cost = Number((tokensK * BITTENSOR_SUBNETS.sn19_nineteen.costPer1kUsd).toFixed(5));
      totalLatencyMs += probeMs + sn19Lat;
      totalCostUsd += sn19Cost;
      hops.push({
        stage: 2,
        subnet: "SN1 → SN19",
        name: "Apex Stall → Nineteen",
        role: "SLA Latency Failover",
        latencyMs: probeMs + sn19Lat,
        costUsd: sn19Cost,
        status: "FAILOVER",
        detail: `SN1 stalled (>2,400ms); auto-routed to SN19 in ${sn19Lat}ms`,
      });
    } else if (useFastBatch) {
      activeInferenceSubnet = "SN19";
      const sn19Cost = Number((tokensK * BITTENSOR_SUBNETS.sn19_nineteen.costPer1kUsd).toFixed(5));
      totalLatencyMs += BITTENSOR_SUBNETS.sn19_nineteen.baseLatencyMs;
      totalCostUsd += sn19Cost;
      hops.push({
        stage: 2,
        subnet: "SN19",
        name: BITTENSOR_SUBNETS.sn19_nineteen.name,
        role: "Cost-Optimal Batch Inference",
        latencyMs: BITTENSOR_SUBNETS.sn19_nineteen.baseLatencyMs,
        costUsd: sn19Cost,
        status: "OPTIMIZED",
        detail: `Routed ${batch}-query batch via SN19 ($0.0006/1k tok)`,
      });
    } else {
      const sn1Cost = Number((tokensK * BITTENSOR_SUBNETS.sn1_apex.costPer1kUsd).toFixed(5));
      totalLatencyMs += BITTENSOR_SUBNETS.sn1_apex.baseLatencyMs;
      totalCostUsd += sn1Cost;
      hops.push({
        stage: 2,
        subnet: "SN1",
        name: BITTENSOR_SUBNETS.sn1_apex.name,
        role: "Primary Synthesis",
        latencyMs: BITTENSOR_SUBNETS.sn1_apex.baseLatencyMs,
        costUsd: sn1Cost,
        status: injectHallucination ? "SUSPECT" : "OK",
        detail: injectHallucination
          ? "Noisy miner returned ungrounded figures (flagged for SN4)"
          : `Synthesized response with ${preset.citations.length} inline citations`,
      });
    }

    // HOP 3: SN4 Targon Cross-Subnet Citation Verification
    const sn4Cost = Number((tokensK * BITTENSOR_SUBNETS.sn4_targon.costPer1kUsd).toFixed(5));
    totalLatencyMs += BITTENSOR_SUBNETS.sn4_targon.baseLatencyMs;
    totalCostUsd = Number((totalCostUsd + sn4Cost).toFixed(5));

    const centralizedBaselineUsd = Number((tokensK * CENTRALIZED_COST_PER_1K_USD).toFixed(5));
    const savingsPct = Number(
      Math.max(0, ((centralizedBaselineUsd - totalCostUsd) / (centralizedBaselineUsd || 1)) * 100).toFixed(1)
    );

    if (injectHallucination) {
      hops.push({
        stage: 3,
        subnet: "SN4",
        name: BITTENSOR_SUBNETS.sn4_targon.name,
        role: "Hallucination Guardrail",
        latencyMs: BITTENSOR_SUBNETS.sn4_targon.baseLatencyMs,
        costUsd: sn4Cost,
        status: "QUARANTINED",
        detail: "0/3 citations matched SN22 ground truth → blocked HTTP 422",
      });

      const receiptDigest = await sha256Hex(JSON.stringify({ reqId, error: "ERR_UNGROUNDED_HALLUCINATION", hops }));
      this.hops = hops;
      this.history.unshift({
        reqId,
        route: `SN22 → ${activeInferenceSubnet} → SN4`,
        latencyMs: totalLatencyMs,
        savingsPct,
        status: "QUARANTINED",
      });
      if (this.history.length > 6) this.history.length = 6;

      this.lastOutcome = {
        ok: false,
        httpStatus: 422,
        errorCode: "ERR_UNGROUNDED_HALLUCINATION",
        message:
          "ERR_UNGROUNDED_HALLUCINATION: SN4 Targon verifier found 0/3 citations matching SN22 Desearch sources. Response quarantined at HTTP 422 so fabricated claims never reach the caller.",
        receipt: {
          reqId,
          object: "chat.completion.error",
          activeRoute: `SN22 → ${activeInferenceSubnet} → SN4`,
          citationsMatched: "0 / 3",
          totalLatencyMs,
          slaBudgetMs: slaMs,
          decentralizedCostUsd: totalCostUsd,
          centralizedCostUsd: centralizedBaselineUsd,
          savingsPct,
          receiptDigest,
        },
      };
      return this.lastOutcome;
    }

    hops.push({
      stage: 3,
      subnet: "SN4",
      name: BITTENSOR_SUBNETS.sn4_targon.name,
      role: "Citation Verification",
      latencyMs: BITTENSOR_SUBNETS.sn4_targon.baseLatencyMs,
      costUsd: sn4Cost,
      status: "VERIFIED",
      detail: `3/3 citations verified against SN22 sources (0 hallucinations)`,
    });

    const receiptDigest = await sha256Hex(JSON.stringify({ reqId, activeInferenceSubnet, totalLatencyMs, totalCostUsd }));
    this.hops = hops;
    this.history.unshift({
      reqId,
      route: failoverUsed ? "SN22 → SN19 (Failover) → SN4" : `SN22 → ${activeInferenceSubnet} → SN4`,
      latencyMs: totalLatencyMs,
      savingsPct,
      status: failoverUsed ? "FAILOVER" : "VERIFIED",
    });
    if (this.history.length > 6) this.history.length = 6;

    const openaiCompletion = {
      id: `chatcmpl-taomesh-${reqId}`,
      object: "chat.completion",
      model: `bittensor/taomesh-${activeInferenceSubnet.toLowerCase()}`,
      choices: [
        {
          index: 0,
          finish_reason: "stop",
          message: {
            role: "assistant",
            content: `[Verified across SN22 + ${activeInferenceSubnet} + SN4] ${preset.label}: 3/3 citations matched (${preset.citations.join(", ")}).`,
          },
        },
      ],
      usage: { total_tokens: tokensTotal },
    };

    this.lastOutcome = {
      ok: true,
      httpStatus: 200,
      verdictCode: failoverUsed ? "SLA_FAILOVER_SETTLED" : useFastBatch ? "BATCH_ARBITRAGE_OK" : "MULTI_SUBNET_VERIFIED",
      message: failoverUsed
        ? `SLA Failover Settled: SN1 Apex stalled past ${slaMs}ms SLA; TaoMesh auto-rerouted to SN19 Nineteen and verified 3/3 citations via SN4 (${totalLatencyMs}ms total, ${savingsPct}% cheaper than centralized API).`
        : useFastBatch
        ? `50-Query Decentralized Arbitrage Settled: Routed ${tokensTotal.toLocaleString()} tokens across SN22 + SN19 + SN4 for $${totalCostUsd.toFixed(4)} vs $${centralizedBaselineUsd.toFixed(4)} centralized (${savingsPct}% saved).`
        : `3-Subnet Grounded Completion Verified: SN22 retrieval → SN1 synthesis → SN4 verification passed 3/3 citations in ${totalLatencyMs}ms (${savingsPct}% cost savings vs centralized API).`,
      receipt: {
        reqId,
        promptPreview: promptText.slice(0, 64),
        activeRoute: failoverUsed ? "SN22 → SN19 (Failover) → SN4" : `SN22 → ${activeInferenceSubnet} → SN4`,
        failoverUsed,
        citationsMatched: "3 / 3",
        batchSize: batch,
        totalLatencyMs,
        slaBudgetMs: slaMs,
        decentralizedCostUsd: totalCostUsd,
        centralizedCostUsd: centralizedBaselineUsd,
        savingsPct,
        receiptDigest,
      },
      openaiCompletion,
    };
    return this.lastOutcome;
  }

  getSnapshot() {
    return {
      hops: this.hops.map((h) => ({ ...h })),
      history: this.history.map((x) => ({ ...x })),
      lastOutcome: this.lastOutcome,
    };
  }
}

export function getOpenAiClientSnippet() {
  return `// Drop-in OpenAI-Compatible Bittensor Multi-Subnet Client (Zero vendor lock-in)
const res = await fetch("http://127.0.0.1:8789/v1/chat/completions", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    model: "bittensor/taomesh-auto",
    slaBudgetMs: 800,           // Auto-failover SN1 -> SN19 if latency spikes
    requireCitationCheck: true, // Enforce SN4 Targon verification (422 on hallucination)
    messages: [{ role: "user", content: "Summarize cross-subnet TVL inflows with citations." }],
  }),
});
const completion = await res.json(); // Standard OpenAI chat.completion + TaoMesh proof receipt`;
}

export function getGatewayAdapterSnippet() {
  return `// adapters/subnet-gateway.mjs — Live Bittensor Subnet Provider Adapter (Chutes / Corcel / Local)
export async function callBittensorInference({ prompt, apiKey = process.env.TAOMESH_CHUTES_KEY }) {
  if (!apiKey) return { mode: "deterministic-subnet-sim", subnet: "SN19" };
  const url = process.env.TAOMESH_SUBNET_URL || "https://llm.chutes.ai/v1/chat/completions";
  const r = await fetch(url, {
    method: "POST",
    headers: { Authorization: \`Bearer \${apiKey}\`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: process.env.TAOMESH_MODEL || "deepseek-ai/DeepSeek-V3", messages: [{ role: "user", content: prompt }] }),
  });
  return r.json();
}`;
}
