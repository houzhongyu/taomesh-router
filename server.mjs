import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { TAOMESH_SCENARIOS, TaoMeshEngine } from "./engine/taomesh-engine.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8789);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

const engine = new TaoMeshEngine();
await engine.routeQuery(TAOMESH_SCENARIOS.multi_subnet_research);

function readBody(req) {
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (c) => {
      raw += c;
      if (raw.length > 100_000) req.destroy();
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
  });
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(payload));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
  const p = url.pathname;

  if (req.method === "GET" && p === "/health") {
    return sendJson(res, 200, { ok: true, service: "taomesh-router", version: "1.0.0" });
  }
  if (req.method === "GET" && p === "/api/state") {
    return sendJson(res, 200, { ok: true, snapshot: engine.getSnapshot() });
  }
  if (req.method === "POST" && p === "/api/run-scenario") {
    const body = await readBody(req);
    const sc = TAOMESH_SCENARIOS[body.scenarioId] || TAOMESH_SCENARIOS.multi_subnet_research;
    const out = await engine.routeQuery(sc);
    return sendJson(res, out.httpStatus || 200, { ...out, snapshot: engine.getSnapshot() });
  }
  if (req.method === "POST" && p === "/api/route") {
    const body = await readBody(req);
    const out = await engine.routeQuery(body);
    return sendJson(res, out.httpStatus || 200, { ...out, snapshot: engine.getSnapshot() });
  }
  if (req.method === "POST" && p === "/v1/chat/completions") {
    const body = await readBody(req);
    const userMsg = Array.isArray(body.messages) ? body.messages.find((m) => m.role === "user")?.content : null;
    const out = await engine.routeQuery({
      customPrompt: userMsg || undefined,
      slaBudgetMs: body.slaBudgetMs || 900,
      simulateSn1Stall: Boolean(body.simulateSn1Stall),
      injectHallucination: Boolean(body.injectHallucination),
      batchMultiplier: body.batchMultiplier || 1,
    });
    if (!out.ok) {
      return sendJson(res, out.httpStatus || 422, { error: { code: out.errorCode, message: out.message }, taomesh: out.receipt });
    }
    return sendJson(res, 200, { ...out.openaiCompletion, taomesh: out.receipt });
  }
  if (req.method === "POST" && p === "/api/reset") {
    engine.reset();
    const out = await engine.routeQuery(TAOMESH_SCENARIOS.multi_subnet_research);
    return sendJson(res, 200, { ...out, snapshot: engine.getSnapshot() });
  }

  const rel = p === "/" ? "index.html" : p.replace(/^\/+/, "");
  const full = path.resolve(__dirname, rel);
  if (!full.startsWith(__dirname) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Not Found");
  }
  const ext = path.extname(full);
  res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream", "Cache-Control": "no-store" });
  fs.createReadStream(full).pipe(res);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`TaoMesh Router listening at http://127.0.0.1:${PORT}`);
});
