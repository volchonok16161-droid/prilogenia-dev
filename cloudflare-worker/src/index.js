const ALLOWED_METHODS = "GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS";
const ALLOWED_HEADERS = new Set([
  "apikey", "authorization", "content-type", "x-client-info",
  "accept", "accept-profile", "content-profile", "prefer",
  "range", "x-upsert", "x-client-version", "x-supabase-api-version",
  "cache-control", "if-match", "if-none-match"
]);
const API_PATH = /^\/(auth\/v1|rest\/v1|storage\/v1|functions\/v1|realtime\/v1|graphql\/v1)(\/|$)/;

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers }
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const allowedOrigins = (env.ALLOWED_ORIGINS || "https://volchonok16161-droid.github.io")
      .split(",").map(value => value.trim()).filter(Boolean);

    if (origin && !allowedOrigins.includes(origin)) {
      return json({ error: "Origin not allowed" }, 403);
    }

    const incoming = new URL(request.url);
    if (incoming.pathname === "/healthz") {
      return json({ status: "ok", gateway: "prilogenia-supabase-test" });
    }

    const corsHeaders = new Headers();
    if (origin && allowedOrigins.includes(origin)) {
      corsHeaders.set("Access-Control-Allow-Origin", origin);
      corsHeaders.set("Access-Control-Allow-Credentials", "true");
      corsHeaders.set("Vary", "Origin");
    }

    if (request.method === "OPTIONS") {
      const requested = (request.headers.get("Access-Control-Request-Headers") || "")
        .split(",").map(value => value.trim().toLowerCase()).filter(Boolean);
      if (requested.some(header => !ALLOWED_HEADERS.has(header))) {
        return json({ error: "Requested header is not allowed" }, 403, Object.fromEntries(corsHeaders));
      }
      corsHeaders.set("Access-Control-Allow-Methods", ALLOWED_METHODS);
      corsHeaders.set("Access-Control-Allow-Headers", requested.join(", ") || [...ALLOWED_HEADERS].join(", "));
      corsHeaders.set("Access-Control-Max-Age", "600");
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (!API_PATH.test(incoming.pathname)) {
      return json({ error: "Path not available through this gateway" }, 404, Object.fromEntries(corsHeaders));
    }

    const upstreamBase = env.UPSTREAM_URL || "https://fecigiwjtbtabnsfsdym.supabase.co";
    const upstreamUrl = new URL(incoming.pathname + incoming.search, upstreamBase);
    const upstreamRequest = new Request(upstreamUrl.toString(), request);

    try {
      const upstreamResponse = await fetch(upstreamRequest);
      // Pass WebSocket upgrades through unchanged (Supabase Realtime).
      if (request.headers.get("Upgrade")?.toLowerCase() === "websocket") {
        return upstreamResponse;
      }

      const headers = new Headers(upstreamResponse.headers);
      for (const [key, value] of corsHeaders) headers.set(key, value);
      headers.set("Cache-Control", "no-store");
      return new Response(upstreamResponse.body, {
        status: upstreamResponse.status,
        statusText: upstreamResponse.statusText,
        headers
      });
    } catch (error) {
      return json({ error: "Upstream temporarily unavailable" }, 502, Object.fromEntries(corsHeaders));
    }
  }
};
