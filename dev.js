// Tiny local server that mimics Vercel (static files + /api/*) -> `npm run dev`
// (or just use `vercel dev`). Open http://localhost:3000
const http = require("http"), fs = require("fs"), path = require("path");
const types = { ".html": "text/html", ".js": "text/javascript", ".png": "image/png", ".css": "text/css" };
http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://x");
  res.status = (c) => ((res.statusCode = c), res);
  res.send = (b) => res.end(b);
  res.json = (o) => (res.setHeader("Content-Type", "application/json"), res.end(JSON.stringify(o)));
  if (u.pathname.startsWith("/api/")) {
    const f = path.join(__dirname, "api", u.pathname.slice(5) + ".js");
    if (!fs.existsSync(f) || path.basename(f).startsWith("_")) return res.status(404).send("not found");
    req.query = Object.fromEntries(u.searchParams);
    const chunks = []; for await (const c of req) chunks.push(c);
    if (chunks.length) req.body = Buffer.concat(chunks);
    return require(f)(req, res);
  }
  const p = path.join(__dirname, "public", u.pathname === "/" ? "index.html" : u.pathname);
  if (!p.startsWith(path.join(__dirname, "public")) || !fs.existsSync(p)) return res.status(404).send("not found");
  res.setHeader("Content-Type", types[path.extname(p)] || "application/octet-stream");
  fs.createReadStream(p).pipe(res);
}).listen(process.env.PORT || 3000, () => console.log("http://localhost:" + (process.env.PORT || 3000)));
