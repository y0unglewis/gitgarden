import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const OUT_DIR = path.resolve(process.cwd(), "out");
const HOST = process.env.HOST || "127.0.0.1";
const PORT = Number(process.env.PORT || "3000");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8",
};

function parseHeadersFile(filePath) {
  if (!fs.existsSync(filePath)) return [];
  const rules = [];
  let current = null;
  for (const rawLine of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trimEnd();
    if (!line.trim() || line.trim().startsWith("#")) continue;
    if (!line.startsWith(" ") && !line.startsWith("\t")) {
      current = { pattern: line.trim(), headers: [] };
      rules.push(current);
    } else if (current) {
      const idx = line.indexOf(":");
      if (idx > 0) {
        current.headers.push([line.slice(0, idx).trim(), line.slice(idx + 1).trim()]);
      }
    }
  }
  return rules;
}

function matchPattern(pattern, pathname) {
  if (pattern === "/*") return true;
  if (pattern.endsWith("/*")) {
    return pathname.startsWith(pattern.slice(0, -1));
  }
  return pathname === pattern;
}

const headerRules = parseHeadersFile(path.join(OUT_DIR, "_headers"));

function applyHeaders(res, pathname) {
  for (const rule of headerRules) {
    if (!matchPattern(rule.pattern, pathname)) continue;
    for (const [k, v] of rule.headers) {
      res.setHeader(k, v);
    }
  }
}

function resolveStaticFile(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (decoded.includes("\0")) return null;
  const rel = decoded === "/" ? "/index.html" : decoded;
  const candidate = path.resolve(OUT_DIR, "." + rel);
  if (!candidate.startsWith(OUT_DIR + path.sep) && candidate !== OUT_DIR) {
    return null;
  }
  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    return candidate;
  }
  const htmlFallback = path.resolve(OUT_DIR, "." + rel.replace(/\/$/, "") + "/index.html");
  if (htmlFallback.startsWith(OUT_DIR + path.sep) && fs.existsSync(htmlFallback)) {
    return htmlFallback;
  }
  return null;
}

const server = http.createServer((req, res) => {
  const reqUrl = new URL(req.url || "/", `http://${HOST}:${PORT}`);
  const pathname = reqUrl.pathname;
  const filePath = resolveStaticFile(pathname);

  applyHeaders(res, pathname);

  if (!filePath) {
    const notFound = path.join(OUT_DIR, "404.html");
    if (fs.existsSync(notFound)) {
      res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
      fs.createReadStream(notFound).pipe(res);
      return;
    }
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
  });
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, HOST, () => {
  console.log(`GitHem static server listening on http://${HOST}:${PORT}`);
});

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    server.close(() => process.exit(0));
  });
}
