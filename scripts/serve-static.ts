import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { MemoryGitHubCache } from "../src/server/github/cache";
import { handleGitHubContributionsRequest } from "../src/server/github/handler";
import type { ProviderFetchResult } from "../src/server/github/provider";
import { InFlightCoalescer, IsolateRateGuard } from "../src/server/github/rate-guard";

const OUT_DIR = path.resolve(process.cwd(), "out");
const HOST = process.env.HOST || "127.0.0.1";
const PORT = Number(process.env.PORT || "3000");
const IS_MOCK_API = process.env.GITHEM_API_TEST_MODE === "mock";

const MIME_TYPES: Record<string, string> = {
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

interface HeaderRule {
  pattern: string;
  headers: Array<[string, string]>;
}

function parseHeadersFile(filePath: string): HeaderRule[] {
  if (!fs.existsSync(filePath)) return [];
  const rules: HeaderRule[] = [];
  let current: HeaderRule | null = null;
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

function matchPattern(pattern: string, pathname: string): boolean {
  if (pattern === "/*") return true;
  if (pattern.endsWith("/*")) {
    return pathname.startsWith(pattern.slice(0, -1));
  }
  return pathname === pattern;
}

const headerRules = parseHeadersFile(path.join(OUT_DIR, "_headers"));

function applyHeaders(res: http.ServerResponse, pathname: string): void {
  for (const rule of headerRules) {
    if (!matchPattern(rule.pattern, pathname)) continue;
    for (const [k, v] of rule.headers) {
      res.setHeader(k, v);
    }
  }
}

function resolveStaticFile(pathname: string): string | null {
  let decoded: string;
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

function buildMockCalendar(
  login: string,
  displayName: string | null,
  last14: number[],
  total: number,
  extraStreakDays = 0,
) {
  const endMs = Date.UTC(2026, 4, 10);
  const days: Array<{ date: string; contributionCount: number }> = [];
  const totalDays = Math.max(14, last14.length + extraStreakDays);

  for (let i = totalDays - 1; i >= 0; i--) {
    const date = new Date(endMs - i * 86_400_000).toISOString().slice(0, 10);
    if (i < last14.length) {
      days.push({ date, contributionCount: last14[last14.length - 1 - i]! });
    } else {
      days.push({ date, contributionCount: 2 });
    }
  }

  const weeks: Array<{ contributionDays: Array<{ date: string; contributionCount: number }> }> = [];
  for (let i = 0; i < days.length; i += 7) {
    weeks.push({ contributionDays: days.slice(i, i + 7) });
  }

  return {
    data: {
      user: {
        login,
        name: displayName,
        avatarUrl: `https://avatars.githubusercontent.com/u/100001?v=4`,
        contributionsCollection: {
          contributionCalendar: {
            totalContributions: total,
            weeks,
          },
        },
      },
      rateLimit: { remaining: 4990, resetAt: "2026-05-10T13:00:00Z" },
    },
  };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createMockGitHubFetch(): typeof fetch {
  return async (_input, init) => {
    const body = JSON.parse(String(init?.body ?? "{}")) as { variables?: { login?: string } };
    const login = (body.variables?.login ?? "").trim().toLowerCase();

    if (login === "notfound-dev") {
      return new Response(JSON.stringify({ data: { user: null } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (login === "ratelimit-dev") {
      return new Response(JSON.stringify({ message: "API rate limit exceeded" }), {
        status: 429,
        headers: { "Content-Type": "application/json", "Retry-After": "60" },
      });
    }
    if (login === "error-dev") {
      return new Response("upstream failure", { status: 502 });
    }
    if (login === "slow-dev") {
      await delay(450);
      return new Response(
        JSON.stringify(
          buildMockCalendar("slow-dev", "Slow Response", [0, 1, 0, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1], 45),
        ),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    if (login === "fast-dev") {
      await delay(10);
      return new Response(
        JSON.stringify(
          buildMockCalendar("fast-dev", "Fast Winner", [4, 3, 5, 4, 4, 3, 4, 5, 4, 3, 4, 4, 4, 4], 420),
        ),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    if (login === "low-dev") {
      return new Response(
        JSON.stringify(
          buildMockCalendar("low-dev", "Minh Low", [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1], 24),
        ),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    if (login === "high-dev") {
      return new Response(
        JSON.stringify(
          buildMockCalendar("high-dev", "Linh High", [5, 6, 4, 5, 6, 5, 4, 6, 5, 5, 6, 5, 5, 5], 640, 4),
        ),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    if (login === "zero-dev") {
      return new Response(
        JSON.stringify(
          buildMockCalendar("zero-dev", "Quiet Dev", [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 0),
        ),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    if (login === "alice-dev") {
      return new Response(
        JSON.stringify(
          buildMockCalendar("alice-dev", "Alice Nguyen", [1, 2, 1, 2, 0, 2, 1, 2, 1, 2, 2, 2, 2, 2], 180),
        ),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    if (login === "bob-dev") {
      return new Response(
        JSON.stringify(
          buildMockCalendar("bob-dev", "Bob Tran", [3, 4, 3, 4, 3, 4, 3, 4, 3, 4, 3, 4, 3, 3], 410, 2),
        ),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }

    return new Response(JSON.stringify({ data: { user: null } }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
}

const apiCache = new MemoryGitHubCache(500);
const apiRateGuard = new IsolateRateGuard(IS_MOCK_API ? 200 : 20, 60_000, 500);
const apiCoalescer = new InFlightCoalescer<ProviderFetchResult>();
const mockFetch = IS_MOCK_API ? createMockGitHubFetch() : undefined;

async function handleApiRoute(req: http.IncomingMessage, res: http.ServerResponse, reqUrl: URL) {
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === "string") headers.set(key, value);
    else if (Array.isArray(value)) headers.set(key, value.join(", "));
  }
  const webReq = new Request(reqUrl.toString(), {
    method: req.method || "GET",
    headers,
  });

  const webRes = await handleGitHubContributionsRequest(webReq, {
    token: process.env.GITHUB_TOKEN,
    resolveToken: IS_MOCK_API
      ? (normalized) => (normalized === "config-missing-dev" ? "" : "mock-test-token")
      : undefined,
    fetchImpl: mockFetch,
    cache: apiCache,
    rateGuard: apiRateGuard,
    coalescer: apiCoalescer,
  });

  const responseHeaders: Record<string, string> = {};
  webRes.headers.forEach((value, key) => {
    responseHeaders[key] = value;
  });
  res.writeHead(webRes.status, responseHeaders);
  const body = Buffer.from(await webRes.arrayBuffer());
  res.end(body);
}

const server = http.createServer((req, res) => {
  const reqUrl = new URL(req.url || "/", `http://${HOST}:${PORT}`);
  const pathname = reqUrl.pathname;

  if (pathname === "/api/github/contributions") {
    void handleApiRoute(req, res, reqUrl).catch(() => {
      res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ status: "upstream_error", error: "Internal server error." }));
    });
    return;
  }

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
  console.log(
    `GitHem static server (${IS_MOCK_API ? "mock API" : "live/configured API"}) listening on http://${HOST}:${PORT}`,
  );
});

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    server.close(() => process.exit(0));
  });
}
