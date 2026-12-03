// POST /api/rembg   (body: raw image bytes)  ->  PNG with background removed
// Forwards to YOUR rembg server (`rembg s`, see README) set in REMBG_API_URL.
const authorized = require("./_auth");

async function readBody(req) {
  if (Buffer.isBuffer(req.body)) return req.body;
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks);
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).send("POST only");
  if (!authorized(req, res)) return;
  const base = (process.env.REMBG_API_URL || "").replace(/\/+$/, "");
  if (!base) return res.status(501).send("REMBG_API_URL is not set");
  try {
    const buf = await readBody(req);
    if (!buf.length) return res.status(400).send("Empty body");
    const fd = new FormData();
    fd.append("file", new Blob([buf], { type: "image/jpeg" }), "image.jpg");
    const model = req.query.model; // optional, e.g. isnet-general-use
    const url = `${base}/api/remove` + (model ? `?model=${encodeURIComponent(model)}` : "");
    const r = await fetch(url, { method: "POST", body: fd, signal: AbortSignal.timeout(55000) });
    if (!r.ok) return res.status(502).send(`rembg server said ${r.status}: ${(await r.text()).slice(0, 200)}`);
    res.setHeader("Content-Type", "image/png");
    res.send(Buffer.from(await r.arrayBuffer()));
  } catch (e) {
    res.status(502).send(String(e.message || e));
  }
};
