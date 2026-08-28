#!/usr/bin/env node
/**
 * Serves the production `expo export` output AND reverse-proxies API
 * prefixes to the local Axum backend (same-origin, like docker/nginx-web.conf).
 *
 * Phone browsers must not hit Metro: the first Metro web compile is so slow
 * that Safari aborts ("response took too long"). This server sends already
 * minified JS, gzipped.
 */
const fs = require("fs");
const http = require("http");
const path = require("path");
const zlib = require("zlib");
const { URL } = require("url");

const ROOT = path.resolve(__dirname, "..");
const DIST = path.resolve(process.argv[2] || path.join(ROOT, "dist"));
const PORT = Number(process.env.WEB_PORT || 8080);
const BIND = process.env.WEB_BIND || "0.0.0.0";
const API_ORIGIN = process.env.API_ORIGIN || "http://127.0.0.1:3000";

const API_PREFIXES = [
  "/auth",
  "/user",
  "/users",
  "/friends",
  "/logs",
  "/playlists",
  "/devices",
  "/deezer",
  "/docs",
  "/api-docs",
];

function isApiPath(urlPath) {
  return API_PREFIXES.some(
    (prefix) => urlPath === prefix || urlPath.startsWith(`${prefix}/`),
  );
}

function mimeType(filePath) {
  if (filePath.endsWith(".html")) return "text/html; charset=utf-8";
  if (filePath.endsWith(".js")) return "application/javascript; charset=utf-8";
  if (filePath.endsWith(".css")) return "text/css; charset=utf-8";
  if (filePath.endsWith(".json")) return "application/json";
  if (filePath.endsWith(".png")) return "image/png";
  if (filePath.endsWith(".jpg") || filePath.endsWith(".jpeg")) return "image/jpeg";
  if (filePath.endsWith(".svg")) return "image/svg+xml";
  if (filePath.endsWith(".woff2")) return "font/woff2";
  if (filePath.endsWith(".ico")) return "image/x-icon";
  return "application/octet-stream";
}

function wantsGzip(req) {
  return (req.headers["accept-encoding"] || "").includes("gzip");
}

function sendBuffer(req, res, status, headers, body) {
  if (wantsGzip(req) && body.length > 256) {
    zlib.gzip(body, (err, compressed) => {
      if (err) {
        res.writeHead(status, headers);
        res.end(body);
        return;
      }
      res.writeHead(status, {
        ...headers,
        "content-encoding": "gzip",
        "content-length": compressed.length,
        vary: "Accept-Encoding",
      });
      res.end(compressed);
    });
    return;
  }
  res.writeHead(status, {
    ...headers,
    "content-length": body.length,
  });
  res.end(body);
}

function proxyApi(req, res) {
  const target = new URL(req.url || "/", API_ORIGIN);
  const headers = { ...req.headers, host: target.host };
  delete headers.connection;

  const proxyReq = http.request(
    target,
    {
      method: req.method,
      headers,
      timeout: 15000,
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
      proxyRes.pipe(res);
    },
  );

  proxyReq.on("timeout", () => {
    proxyReq.destroy();
    if (!res.headersSent) {
      res.writeHead(504, { "content-type": "text/plain; charset=utf-8" });
      res.end("Le serveur API met trop de temps à répondre.");
    }
  });

  proxyReq.on("error", (err) => {
    if (!res.headersSent) {
      res.writeHead(502, { "content-type": "text/plain; charset=utf-8" });
      res.end(`API injoignable (${API_ORIGIN}): ${err.message}`);
    }
  });

  req.pipe(proxyReq);
}

function serveStatic(req, res) {
  const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
  const relative = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  const filePath = path.normalize(path.join(DIST, relative));

  if (!filePath.startsWith(DIST)) {
    res.writeHead(403);
    res.end();
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (!err) {
      const cache =
        filePath.endsWith(".html")
          ? "no-cache"
          : "public, max-age=31536000, immutable";
      sendBuffer(
        req,
        res,
        200,
        { "content-type": mimeType(filePath), "cache-control": cache },
        data,
      );
      return;
    }

    fs.readFile(path.join(DIST, "index.html"), (fallbackErr, html) => {
      if (fallbackErr) {
        res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
        res.end("Not found");
        return;
      }
      sendBuffer(
        req,
        res,
        200,
        { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" },
        html,
      );
    });
  });
}

if (!fs.existsSync(path.join(DIST, "index.html"))) {
  console.error(`No web build at ${DIST}. Run: npx expo export --platform web`);
  process.exit(1);
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || "/").split("?")[0];
  if (isApiPath(urlPath)) {
    proxyApi(req, res);
    return;
  }
  serveStatic(req, res);
});

server.listen(PORT, BIND, () => {
  console.log(
    `Music Room web on http://${BIND}:${PORT}  (static ${DIST}, API ${API_ORIGIN})`,
  );
});
