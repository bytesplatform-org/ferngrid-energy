#!/usr/bin/env node
/**
 * Runs the website and the admin panel together, each on its own localhost:
 *
 *   npm run dev:all      website http://localhost:3000, admin http://localhost:3001/admin (next dev)
 *   npm run start:all    the same with the production build (run `npm run build` first)
 *
 * Both are one Next.js app, as in production. The admin port is a small proxy
 * to the same server rather than a second server: a second `next` process
 * would keep its own cache, so saving in the admin wouldn't refresh the
 * website on the other port. Ports: SITE_PORT and ADMIN_PORT (default 3000/3001).
 * Ctrl+C stops both.
 */
import http from "node:http";
import net from "node:net";
import { spawn } from "node:child_process";

const prod = process.argv.includes("--prod");
const SITE_PORT = Number(process.env.SITE_PORT ?? 3000);
const ADMIN_PORT = Number(process.env.ADMIN_PORT ?? 3001);

const next = spawn("npx", ["next", prod ? "start" : "dev", "-p", String(SITE_PORT)], {
  stdio: "inherit",
  env: process.env,
});

// Admin port: forwards everything (including the dev server's hot-reload websocket) to the website server.
const proxy = http.createServer((req, res) => {
  if (req.url === "/" || req.url === "") {
    res.writeHead(307, { location: "/admin" });
    res.end();
    return;
  }
  const upstream = http.request({ host: "127.0.0.1", port: SITE_PORT, method: req.method, path: req.url, headers: req.headers }, (r) => {
    res.writeHead(r.statusCode ?? 502, r.headers);
    r.pipe(res);
  });
  upstream.on("error", () => {
    if (!res.headersSent) res.writeHead(502, { "content-type": "text/plain" });
    res.end(`The website server on :${SITE_PORT} isn't ready yet. Refresh in a moment.`);
  });
  req.pipe(upstream);
});

proxy.on("upgrade", (req, socket, head) => {
  const upstream = net.connect(SITE_PORT, "127.0.0.1", () => {
    const headers = Object.entries(req.headers).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : v}`);
    upstream.write([`${req.method} ${req.url} HTTP/1.1`, ...headers, "", ""].join("\r\n"));
    if (head?.length) upstream.write(head);
    upstream.pipe(socket).pipe(upstream);
  });
  upstream.on("error", () => socket.destroy());
  socket.on("error", () => upstream.destroy());
});

proxy.listen(ADMIN_PORT, () => {
  console.log(`\n  Website  http://localhost:${SITE_PORT}`);
  console.log(`  Admin    http://localhost:${ADMIN_PORT}/admin  (same server: saves show on the website straight away)\n`);
});

let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  proxy.close();
  next.kill("SIGINT");
  setTimeout(() => process.exit(code), 1500).unref();
}
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
next.on("exit", (code) => {
  proxy.close();
  if (!stopping) process.exit(code ?? 1);
});
