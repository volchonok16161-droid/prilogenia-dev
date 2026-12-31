"use strict";

const http = require("node:http");
const httpProxy = require("http-proxy");

const PORT = Number(process.env.PORT || 10000);
const UPSTREAM_URL = process.env.UPSTREAM_URL || "https://fecigiwjtbtabnsfsdym.supabase.co";
const allowedOrigins = new Set(
  (process.env.ALLOWED_ORIGINS || "https://volchonok16161-droid.github.io")
    .split(",").map(value => value.trim()).filter(Boolean)
);
const allowedPath = /^\/(auth\/v1|rest\/v1|storage\/v1|functions\/v1|realtime\/v1|graphql\/v1)(\/|$)/;
const allowedMethods = "GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS";
const allowedHeaders = [
  "apikey", "authorization", "content-type", "x-client-info",
  "accept", "accept-profile", "content-profile", "prefer",
  "range", "x-upsert", "x-client-version", "x-supabase-api-version",
  "cache-control", "if-match", "if-none-match"
].join(",");

const proxy = httpProxy.createProxyServer({
  target: UPSTREAM_URL,
  changeOrigin: true,
  secure: true,
  xfwd: true,
  ws: true,
  proxyTimeout: 30000,
  timeout: 35000
});

function cors(req, res) {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Credentials", "true");
  }
}

const server = http.createServer((req, res) => {
  const origin = req.headers.origin;
  if (origin && !allowedOrigins.has(origin)) {
    res.writeHead(403, { "content-type": "application/json; charset=utf-8" });
    return res.end(JSON.stringify({ error: "Origin not allowed" }));
  }

  if (req.url === "/healthz") {
    res.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
    return res.end(JSON.stringify({ status: "ok", gateway: "prilogenia-supabase-test" }));
  }

  if (req.method === "OPTIONS") {
    cors(req, res);
    res.setHeader("Access-Control-Allow-Methods", allowedMethods);
    res.setHeader("Access-Control-Allow-Headers", allowedHeaders);
    res.setHeader("Access-Control-Max-Age", "600");
    res.writeHead(204);
    return res.end();
  }

  const pathname = (req.url || "").split("?")[0];
  if (!allowedPath.test(pathname)) {
    res.writeHead(404, { "content-type": "application/json; charset=utf-8" });
    return res.end(JSON.stringify({ error: "Path not available through this gateway" }));
  }

  cors(req, res);
  proxy.web(req, res, {}, error => {
    if (!res.headersSent) {
      res.writeHead(502, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
    }
    res.end(JSON.stringify({ error: "Upstream temporarily unavailable" }));
    console.error("Upstream proxy error:", error.message);
  });
});

server.on("upgrade", (req, socket, head) => {
  const origin = req.headers.origin;
  const pathname = (req.url || "").split("?")[0];
  if ((origin && !allowedOrigins.has(origin)) || !pathname.startsWith("/realtime/v1/")) {
    socket.write("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
    return socket.destroy();
  }
  proxy.ws(req, socket, head);
});

proxy.on("proxyRes", (proxyRes, req, res) => {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.has(origin)) {
    proxyRes.headers["access-control-allow-origin"] = origin;
    proxyRes.headers["access-control-allow-credentials"] = "true";
    proxyRes.headers["vary"] = "Origin";
  }
});

proxy.on("error", (error) => console.error("Proxy error:", error.message));

server.listen(PORT, "0.0.0.0", () => {
  console.log("Prilogenia test gateway listening on", PORT);
});
