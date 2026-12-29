// Zero-dependency Bittensor subnet gateway adapter (Chutes / Corcel / OpenAI-compatible subnet endpoints).
// Falls back cleanly to deterministic multi-subnet verification when TAOMESH_CHUTES_KEY is unset.

export async function callBittensorInference({
  prompt,
  apiKey = process.env.TAOMESH_CHUTES_KEY,
  endpoint = process.env.TAOMESH_SUBNET_URL || "https://llm.chutes.ai/v1/chat/completions",
  model = process.env.TAOMESH_MODEL || "deepseek-ai/DeepSeek-V3",
  timeoutMs = 8000,
}) {
  if (!apiKey) {
    return { mode: "deterministic-subnet-sim", subnet: "SN19", content: null };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        messages: [{ role: "user", content: prompt }],
      }),
    });
    if (!res.ok) throw new Error(`Subnet gateway HTTP ${res.status}`);
    const data = await res.json();
    return {
      mode: "live-bittensor-gateway",
      subnet: "SN19/Chutes",
      content: data?.choices?.[0]?.message?.content || "",
    };
  } finally {
    clearTimeout(timer);
  }
}
