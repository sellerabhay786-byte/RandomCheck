// GET /api/proxy?url=<image url>
// Fetches a remote image server-side so the browser can edit images whose
// hosts don't send CORS headers. Blocks private/internal addresses (SSRF).
const dns = require("dns").promises;
const net = require("net");
const authorized = require("./_auth");

const MAX_BYTES = 4.4 * 1024 * 1024; // Vercel response limit is 4.5 MB

function isPrivate(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  if (v.startsWith("::ffff:")) return isPrivate(v.slice(7));
  return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe8") ||
    v.startsWith("fe9") || v.startsWith("fea") || v.startsWith("feb");
}

async function checkHost(u) {
  if (!/^https?:$/.test(u.protocol)) throw new Error("Only http(s) URLs");
  if (process.env.ALLOW_PRIVATE_PROXY === "1") return; // local testing only
  const { address } = await dns.lookup(u.hostname);
  if (isPrivate(address)) throw new Error("Private addresses are blocked");
}

module.exports = async (req, res) => {
  if (!authorized(req, res)) return;
  try {
    let u = new URL(req.query.url);
    let r;
    for (let hop = 0; hop < 4; hop++) {
      await checkHost(u);
      r = await fetch(u, {
        redirect: "manual",
        headers: { "User-Agent": "Mozilla/5.0", Accept: "image/*,*/*;q=0.8" },
        signal: AbortSignal.timeout(20000),
      });
      if (r.status >= 300 && r.status < 400 && r.headers.get("location")) {
        u = new URL(r.headers.get("location"), u);
        continue;
      }
      break;
    }
    if (!r.ok) return res.status(502).send(`Source returned ${r.status}`);
    const type = r.headers.get("content-type") || "";
    if (!type.startsWith("image/")) return res.status(415).send("Not an image");
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > MAX_BYTES) return res.status(413).send("Image larger than 4.4 MB");
    res.setHeader("Content-Type", type);
    res.setHeader("Cache-Control", "private, max-age=3600");
    res.send(buf);
  } catch (e) {
    res.status(400).send(String(e.message || e));
  }
};
