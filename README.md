# TaoMesh Router — Multi-Subnet Decentralized AI Inference & Verification Gateway for Bittensor

> Built for the **2026 Bittensor Global Hackathon — Track 3: Build with Subnets (`$3,000` Prize Pool)**.
>
> Drop-in OpenAI-compatible `/v1/chat/completions` gateway that orchestrates **SN22 (Desearch Retrieval)** → **SN1 (Apex) / SN19 (Nineteen Fast-Failover)** → **SN4 (Targon Citation Verifier)** in a single resilient workflow.

- **Live Interactive Multi-Subnet Workbench**: https://houzhongyu.github.io/taomesh-router/
- **Drop-In OpenAI Proxy**: Point any OpenAI SDK client at `http://127.0.0.1:8789/v1/chat/completions` with zero paid keys required (or supply `TAOMESH_CHUTES_KEY` for live Chutes/Corcel subnet calls).

---

## Why TaoMesh Router?

Developers switching from centralized AI APIs to Bittensor subnets hit three real UX blockers:
1. **Single-subnet latency spikes**: If an inference subnet miner stalls, user-facing apps time out.
2. **Noisy/hallucinated miner outputs**: Single-hop inference without cross-subnet grounding leaks fabricated numbers.
3. **Integration friction**: Each subnet has its own synapse schema instead of a standard OpenAI REST interface.

**TaoMesh Router** solves all three:
- **3-Subnet Orchestration**: Grounds every query on `SN22 Desearch`, synthesizes on `SN1 Apex` (or `SN19 Nineteen` for batch/failover), and verifies citations on `SN4 Targon`.
- **Automatic SLA Latency Failover**: When `SN1` stalls past the SLA budget (`800ms`), TaoMesh reroutes cleanly to `SN19` (`175ms`) with `0` dropped requests.
- **Cross-Subnet Hallucination Quarantine (`HTTP 422`)**: Blocks responses with `0/3` verified citations (`ERR_UNGROUNDED_HALLUCINATION`) before they ever reach end users.
- **Transparent Decentralized Cost Arbitrage**: Tracks exact per-hop spend vs centralized API baselines (`65%–75%+` savings) with SHA-256 verifiable receipts.

---

## Quickstart & Verification

```bash
# Run all 6 automated routing, failover, quarantine & OpenAI-proxy tests
npm test

# Start the local OpenAI-compatible multi-subnet router (http://127.0.0.1:8789)
npm start

# Optional: route through live Chutes/Corcel Bittensor endpoints
TAOMESH_CHUTES_KEY="cpk_..." npm start
```

---

## Screenshots

| 3-Subnet Grounded Brief (`HTTP 200`) | SN1 Stall → SN19 Failover (`HTTP 200`) | Hallucination Blocked (`HTTP 422`) |
| :---: | :---: | :---: |
| ![Grounded](screenshots/01-grounded-mesh.png) | ![Failover](screenshots/02-sn19-failover.png) | ![Quarantine](screenshots/03-hallucination-422.png) |
