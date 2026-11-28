export const config = { maxDuration: 30 };

function setCors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-fish-key");
}

export default async function handler(req, res) {
  setCors(res);
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method === "GET") {
    return res.status(200).json({ ok: true, service: "vaani-fish-tts" });
  }
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const apiKey = req.headers["x-fish-key"] || process.env.FISH_API_KEY;
    if (!apiKey) {
      return res.status(401).json({ error: "Missing Fish API key (x-fish-key or FISH_API_KEY env)" });
    }

    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const text = String(body.text || "").trim();
    const model = String(body.model || "s2.1-pro-free");
    const reference_id = body.reference_id ? String(body.reference_id).trim() : undefined;

    if (!text) return res.status(400).json({ error: "Missing text" });

    const payload = { text, format: "mp3" };
    if (reference_id) payload.reference_id = reference_id;

    const upstream = await fetch("https://api.fish.audio/v1/tts", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "model": model
      },
      body: JSON.stringify(payload)
    });

    if (!upstream.ok) {
      const errText = await upstream.text();
      return res.status(upstream.status).json({ error: errText || "Fish Audio upstream error" });
    }

    const arrayBuf = await upstream.arrayBuffer();
    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).send(Buffer.from(arrayBuf));
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Fish Audio proxy failed" });
  }
}