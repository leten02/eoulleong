// Loopback-only browser fixture. Never part of the deployed application.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
const base = resolve("dist");
const delayed = process.argv.includes("--delayed-identity");
const port = delayed ? 5186 : 5185;
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".jpg": "image/jpeg",
};
createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1:5185");
  if (url.pathname.startsWith("/api/")) {
    if (delayed) {
      setTimeout(() => {
        res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
        res.end(
          JSON.stringify(
            url.pathname === "/api/session"
              ? { user: { id: "synthetic-browser-fixture" } }
              : { loginEnabled: true, mapsKey: "" },
          ),
        );
      }, 1000);
      return;
    }
    res.writeHead(503, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    res.end('{"error":"identity fixture unavailable"}');
    return;
  }
  let file = resolve(base, "." + decodeURIComponent(url.pathname));
  if (file !== base && !file.startsWith(base + sep)) {
    res.writeHead(403);
    res.end();
    return;
  }
  try {
    const body = await readFile(file);
    res.setHeader("Content-Type", types[extname(file)] || "application/octet-stream");
    res.end(body);
  } catch {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(await readFile(resolve(base, "index.html")));
  }
}).listen(port, "127.0.0.1", () =>
  console.log(`Synthetic identity fixture: http://127.0.0.1:${port}`),
);
