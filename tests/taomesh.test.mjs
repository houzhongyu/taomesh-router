import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { TAOMESH_SCENARIOS, TaoMeshEngine } from "../engine/taomesh-engine.mjs";
import { callBittensorInference } from "../adapters/subnet-gateway.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

test("1. 3-Subnet grounded pipeline verifies 3/3 citations with >60% savings vs centralized API", async () => {
  const engine = new TaoMeshEngine();
  const out = await engine.routeQuery(TAOMESH_SCENARIOS.multi_subnet_research);
  assert.equal(out.ok, true);
  assert.equal(out.httpStatus, 200);
  assert.equal(out.receipt.citationsMatched, "3 / 3");
  assert.ok(out.receipt.savingsPct > 60);
  assert.match(out.receipt.receiptDigest, /^0x[0-9a-f]{64}$/);
});

test("2. SN1 latency stall triggers automatic SN19 failover within SLA budget", async () => {
  const engine = new TaoMeshEngine();
  const out = await engine.routeQuery(TAOMESH_SCENARIOS.latency_sla_failover);
  assert.equal(out.ok, true);
  assert.equal(out.httpStatus, 200);
  assert.equal(out.receipt.failoverUsed, true);
  assert.ok(out.receipt.totalLatencyMs <= out.receipt.slaBudgetMs);
});

test("3. Fabricated miner claims quarantined by SN4 Targon verifier (HTTP 422)", async () => {
  const engine = new TaoMeshEngine();
  const out = await engine.routeQuery(TAOMESH_SCENARIOS.hallucination_quarantine);
  assert.equal(out.ok, false);
  assert.equal(out.httpStatus, 422);
  assert.equal(out.errorCode, "ERR_UNGROUNDED_HALLUCINATION");
  assert.equal(out.receipt.citationsMatched, "0 / 3");
});

test("4. 50-query batch optimizes onto SN19 achieving >=75% cost savings", async () => {
  const engine = new TaoMeshEngine();
  const out = await engine.routeQuery(TAOMESH_SCENARIOS.cost_optimized_batch);
  assert.equal(out.ok, true);
  assert.equal(out.receipt.batchSize, 50);
  assert.ok(out.receipt.savingsPct >= 75);
});

test("5. Zero-key Bittensor gateway adapter falls back cleanly at $0", async () => {
  const res = await callBittensorInference({ prompt: "test", apiKey: "" });
  assert.equal(res.mode, "deterministic-subnet-sim");
  assert.equal(res.subnet, "SN19");
});

test("6. Live OpenAI-compatible /v1/chat/completions proxy returns standard completions & 422 guards", async () => {
  const port = 18922;
  const proc = spawn(process.execPath, ["server.mjs"], {
    cwd: rootDir,
    env: { ...process.env, PORT: String(port) },
    stdio: "ignore",
  });

  const waitReady = async () => {
    for (let i = 0; i < 30; i++) {
      try {
        const r = await fetch(`http://127.0.0.1:${port}/health`);
        if (r.ok) return r.json();
      } catch {}
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error("Server failed to start");
  };

  try {
    const h = await waitReady();
    assert.equal(h.ok, true);
    assert.equal(h.service, "taomesh-router");

    const rOk = await fetch(`http://127.0.0.1:${port}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "bittensor/taomesh-auto",
        slaBudgetMs: 800,
        simulateSn1Stall: true,
        messages: [{ role: "user", content: "Summarize cross-subnet liquidity inflows." }],
      }),
    });
    assert.equal(rOk.status, 200);
    const dOk = await rOk.json();
    assert.equal(dOk.object, "chat.completion");
    assert.equal(dOk.taomesh.failoverUsed, true);

    const r422 = await fetch(`http://127.0.0.1:${port}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "bittensor/taomesh-auto",
        injectHallucination: true,
        messages: [{ role: "user", content: "Check TVL claims." }],
      }),
    });
    assert.equal(r422.status, 422);
    const d422 = await r422.json();
    assert.equal(d422.error.code, "ERR_UNGROUNDED_HALLUCINATION");
  } finally {
    proc.kill("SIGTERM");
  }
});
