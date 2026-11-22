#!/usr/bin/env node

import { spawn, spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import https from "node:https";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocket, WebSocketServer } from "ws";
import qrcode from "qrcode-terminal";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, "..", "web");
const configHome = process.env.CODEX_HOME
  ? path.resolve(process.env.CODEX_HOME)
  : path.join(os.homedir(), ".codex");
const home = process.env.CODEX_PAD_HOME
  ? path.resolve(process.env.CODEX_PAD_HOME)
  : path.join(os.homedir(), ".ipad-codex");
const tokenFile = path.join(home, "token");

const options = parseArgs(process.argv.slice(2));
const token = resolveToken();
const serverName = os.hostname().replace(/\.local$/i, "");

let appServer = null;
let ownsAppServer = false;
let shuttingDown = false;

const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
  ".m4v": "video/mp4",
  ".mov": "video/quicktime",
  ".webm": "video/webm",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
};
const mediaExtensions = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".mp4", ".m4v", ".mov", ".webm"]);

await ensureAppServer();

const server = options.tlsCert
  ? https.createServer({ cert: fs.readFileSync(options.tlsCert), key: fs.readFileSync(options.tlsKey) }, handleHttp)
  : http.createServer(handleHttp);
const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 * 1024 });

server.on("upgrade", (request, socket, head) => {
  const url = new URL(request.url || "/", "http://localhost");
  if (url.pathname !== "/ws") {
    socket.write("HTTP/1.1 404 Not Found\r\n\r\n");
    socket.destroy();
    return;
  }
  wss.handleUpgrade(request, socket, head, (ws) => wss.emit("connection", ws, request));
});

wss.on("connection", (client) => {
  attachClient(client);
});

server.listen(options.port, options.host, () => {
  printBanner();
});

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));
process.on("exit", stopAppServer);

function parseArgs(argv) {
  const parsed = {
    host: "0.0.0.0",
    port: 8787,
    codexPort: 8931,
    cwd: process.cwd(),
    codexBin: process.env.CODEX_BIN || "",
    spawn: true,
    rotateToken: false,
    token: "",
    qr: true,
    tlsCert: "",
    tlsKey: "",
    publicUrl: "",
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = () => {
      i += 1;
      if (i >= argv.length) fail(`Missing value for ${arg}`);
      return argv[i];
    };
    switch (arg) {
      case "--host": parsed.host = next(); break;
      case "--port": parsed.port = Number(next()); break;
      case "--codex-port": parsed.codexPort = Number(next()); break;
      case "--cwd": parsed.cwd = path.resolve(next()); break;
      case "--codex": parsed.codexBin = next(); break;
      case "--token": parsed.token = next(); break;
      case "--no-spawn": parsed.spawn = false; break;
      case "--rotate-token": parsed.rotateToken = true; break;
      case "--no-qr": parsed.qr = false; break;
      case "--tls-cert": parsed.tlsCert = path.resolve(next()); break;
      case "--tls-key": parsed.tlsKey = path.resolve(next()); break;
      case "--public-url": parsed.publicUrl = next().replace(/\/+$/, ""); break;
      case "-h":
      case "--help": printHelp(); process.exit(0); break;
      default: fail(`Unknown option: ${arg}`);
    }
  }
  if (!Number.isInteger(parsed.port) || parsed.port <= 0) fail("--port must be a positive integer");
  if (!Number.isInteger(parsed.codexPort) || parsed.codexPort <= 0) fail("--codex-port must be a positive integer");
  if (!fs.existsSync(parsed.cwd)) fail(`--cwd does not exist: ${parsed.cwd}`);
  if (Boolean(parsed.tlsCert) !== Boolean(parsed.tlsKey)) fail("--tls-cert and --tls-key must be used together");
  if (parsed.tlsCert && (!fs.existsSync(parsed.tlsCert) || !fs.existsSync(parsed.tlsKey))) fail("TLS certificate or key file not found");
  return parsed;
}

function printHelp() {
  console.log(`codex-pad - use Codex from an iPad on your LAN

Usage: node server/index.js [options]

  --host <addr>        Interface to bind (default 0.0.0.0)
  --port <port>        iPad-facing port (default 8787)
  --codex-port <port>  Internal app-server port (default 8931)
  --cwd <dir>          Default workspace for new threads (default cwd)
  --codex <path>       Path to the codex binary
  --token <value>      Use a fixed access token instead of the saved one
  --rotate-token       Generate and save a new access token
  --no-spawn           Reuse an app-server already listening on --codex-port
  --no-qr              Do not print a QR code
  --tls-cert <file>    Serve HTTPS with this certificate
  --tls-key <file>     Serve HTTPS with this private key
  --public-url <url>   URL printed and encoded in the QR (Tailscale, tunnel, …)
`);
}

function fail(message) {
  console.error(`error: ${message}`);
  process.exit(1);
}

function resolveToken() {
  if (options.token) return options.token;
  fs.mkdirSync(home, { recursive: true, mode: 0o700 });
  if (!options.rotateToken && fs.existsSync(tokenFile)) {
    const saved = fs.readFileSync(tokenFile, "utf8").trim();
    if (saved) return saved;
  }
  const created = crypto.randomBytes(24).toString("base64url");
  fs.writeFileSync(tokenFile, created, { mode: 0o600 });
  return created;
}

function findCodexBinary() {
  if (options.codexBin) return options.codexBin;
  const which = spawnSync("which", ["codex"], { encoding: "utf8" });
  if (which.status === 0 && which.stdout.trim()) return which.stdout.trim();
  const fallback = "/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex";
  if (fs.existsSync(fallback)) return fallback;
  fail("Could not find the codex binary. Pass --codex <path>.");
}

async function ensureAppServer() {
  if (await isAppServerReady()) {
    console.log(`Reusing app-server on ws://127.0.0.1:${options.codexPort}`);
    return;
  }
  if (!options.spawn) fail(`No app-server is listening on ws://127.0.0.1:${options.codexPort}`);

  const binary = findCodexBinary();
  const args = ["app-server", "--listen", `ws://127.0.0.1:${options.codexPort}`];
  appServer = spawn(binary, args, {
    cwd: options.cwd,
    env: process.env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  ownsAppServer = true;

  const prefix = (line) => line && process.env.CODEX_PAD_VERBOSE ? console.log(`[app-server] ${line}`) : null;
  appServer.stdout.on("data", (data) => prefix(String(data).trim()));
  appServer.stderr.on("data", (data) => prefix(String(data).trim()));
  appServer.on("exit", (code) => {
    if (shuttingDown) return;
    console.error(`app-server exited with code ${code}`);
    process.exit(1);
  });

  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    if (await isAppServerReady()) return;
    await sleep(150);
  }
  fail("Timed out waiting for app-server to become ready");
}

async function isAppServerReady() {
  try {
    const response = await fetch(`http://127.0.0.1:${options.codexPort}/readyz`, {
      signal: AbortSignal.timeout(800),
    });
    return response.ok;
  } catch {
    return false;
  }
}

function handleHttp(request, response) {
  const url = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Allow-Headers", "content-type, x-codexpad-token");
  response.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  if (request.method === "OPTIONS") {
    response.writeHead(204);
    response.end();
    return;
  }
  if (request.method === "GET" && url.pathname === "/api/health") {
    sendJson(response, 200, {
      ok: true,
      serverName,
      hostname: os.hostname(),
      cwd: options.cwd,
      port: options.port,
      codexPort: options.codexPort,
      version: "0.1.0",
      platform: process.platform,
      scheme: options.tlsCert ? "https" : "http",
      publicUrl: options.publicUrl || null,
    });
    return;
  }
  if (url.pathname === "/api/config/backup" && request.method === "POST") {
    if (!sameToken(request.headers["x-codexpad-token"])) {
      sendJson(response, 401, { error: "unauthorized" });
      return;
    }
    try {
      const result = backupUserConfig();
      sendJson(response, 200, { ok: true, ...result });
    } catch (error) {
      sendJson(response, 500, { error: error.message });
    }
    return;
  }
  if (url.pathname === "/api/config/backups" && request.method === "GET") {
    if (!sameToken(request.headers["x-codexpad-token"])) {
      sendJson(response, 401, { error: "unauthorized" });
      return;
    }
    sendJson(response, 200, { ok: true, backups: listConfigBackups() });
    return;
  }
  if (url.pathname === "/api/config/restore" && request.method === "POST") {
    if (!sameToken(request.headers["x-codexpad-token"])) {
      sendJson(response, 401, { error: "unauthorized" });
      return;
    }
    readJsonBody(request)
      .then((body) => {
        const restored = restoreConfigBackup(body.name);
        sendJson(response, 200, { ok: true, path: restored });
      })
      .catch((error) => sendJson(response, 400, { error: error.message }));
    return;
  }
  if (url.pathname === "/api/media" && (request.method === "GET" || request.method === "HEAD")) {
    if (!sameToken(request.headers["x-codexpad-token"])) {
      sendJson(response, 401, { error: "unauthorized" });
      return;
    }
    serveMedia(request, response, url.searchParams.get("path") || "", request.method === "HEAD");
    return;
  }
  if (url.pathname === "/ws") {
    sendJson(response, 400, { error: "WebSocket endpoint" });
    return;
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    sendJson(response, 405, { error: "Method not allowed" });
    return;
  }
  serveStatic(url.pathname, request.method === "HEAD", response);
}

function serveMedia(request, response, requestedPath, headOnly) {
  const filePath = path.resolve(requestedPath);
  const extension = path.extname(filePath).toLowerCase();
  if (!path.isAbsolute(requestedPath) || !mediaExtensions.has(extension)) {
    sendJson(response, 400, { error: "unsupported media path" });
    return;
  }
  fs.stat(filePath, (error, stat) => {
    if (error || !stat.isFile()) {
      sendJson(response, 404, { error: "media not found" });
      return;
    }
    const range = parseByteRange(request.headers.range, stat.size);
    if (range === false) {
      response.writeHead(416, { "Content-Range": `bytes */${stat.size}` });
      response.end();
      return;
    }
    const start = range?.start ?? 0;
    const end = range?.end ?? Math.max(0, stat.size - 1);
    const length = stat.size === 0 ? 0 : end - start + 1;
    const headers = {
      "Accept-Ranges": "bytes",
      "Content-Type": mime[extension] || "application/octet-stream",
      "Content-Length": length,
      "Cache-Control": "private, max-age=60",
      "X-Content-Type-Options": "nosniff",
    };
    if (range) headers["Content-Range"] = `bytes ${start}-${end}/${stat.size}`;
    response.writeHead(range ? 206 : 200, headers);
    if (headOnly || length === 0) {
      response.end();
      return;
    }
    fs.createReadStream(filePath, { start, end }).pipe(response);
  });
}

function parseByteRange(value, size) {
  if (!value) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(value);
  if (!match || size <= 0) return false;
  let start;
  let end;
  if (!match[1]) {
    const suffix = Number(match[2]);
    if (!Number.isFinite(suffix) || suffix <= 0) return false;
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] ? Number(match[2]) : size - 1;
  }
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start >= size || end < start) return false;
  return { start, end: Math.min(end, size - 1) };
}

function sendJson(response, status, body) {
  const data = JSON.stringify(body);
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(data),
    "Cache-Control": "no-store",
  });
  response.end(data);
}

function configPath() {
  return path.join(configHome, "config.toml");
}

function backupDir() {
  return path.join(home, "backups");
}

function backupUserConfig() {
  const source = configPath();
  if (!fs.existsSync(source)) throw new Error("config.toml not found");
  const directory = backupDir();
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const name = `config-${stamp}.toml`;
  const destination = path.join(directory, name);
  fs.copyFileSync(source, destination);
  fs.chmodSync(destination, 0o600);
  return { name, path: destination };
}

function listConfigBackups() {
  const directory = backupDir();
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory)
    .filter((name) => /^config-.*\.toml$/.test(name))
    .map((name) => {
      const full = path.join(directory, name);
      const stat = fs.statSync(full);
      return { name, size: stat.size, modifiedAt: stat.mtimeMs };
    })
    .sort((left, right) => right.modifiedAt - left.modifiedAt)
    .slice(0, 30);
}

function restoreConfigBackup(name) {
  if (typeof name !== "string" || !/^config-[A-Za-z0-9-]+\.toml$/.test(name)) {
    throw new Error("invalid backup name");
  }
  const source = path.join(backupDir(), name);
  if (!fs.existsSync(source)) throw new Error("backup not found");
  const destination = configPath();
  fs.copyFileSync(source, destination);
  return destination;
}

function readJsonBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.setEncoding("utf8");
    request.on("data", (chunk) => {
      body += chunk;
      if (body.length > 65536) {
        reject(new Error("body too large"));
        request.destroy();
      }
    });
    request.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error("invalid JSON"));
      }
    });
    request.on("error", reject);
  });
}

function serveStatic(pathname, headOnly, response) {
  const relative = pathname === "/" ? "index.html" : decodeURIComponent(pathname).replace(/^\/+/, "");
  const resolved = path.resolve(webRoot, relative);
  if (!resolved.startsWith(`${webRoot}${path.sep}`) && resolved !== webRoot) {
    sendJson(response, 403, { error: "Forbidden" });
    return;
  }
  fs.stat(resolved, (error, stat) => {
    if (error || !stat.isFile()) {
      sendJson(response, 404, { error: "Not found" });
      return;
    }
    const contentType = mime[path.extname(resolved).toLowerCase()] || "application/octet-stream";
    const headers = {
      "Content-Type": contentType,
      "Content-Length": stat.size,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": contentType.startsWith("text/html") ? "no-cache" : "public, max-age=60",
    };
    response.writeHead(200, headers);
    if (headOnly) {
      response.end();
      return;
    }
    fs.createReadStream(resolved).pipe(response);
  });
}

function attachClient(client) {
  let authenticated = false;
  let upstream = null;
  let upstreamOpen = false;
  const queue = [];

  const authTimer = setTimeout(() => client.close(4001, "auth timeout"), 8000);

  client.on("message", (data, isBinary) => {
    if (!authenticated) {
      let message = null;
      try {
        message = JSON.parse(String(data));
      } catch {
        client.close(4002, "bad auth message");
        return;
      }
      if (message?.type !== "auth" || !sameToken(message.token)) {
        client.close(4001, "unauthorized");
        return;
      }
      authenticated = true;
      clearTimeout(authTimer);
      connectUpstream();
      return;
    }

    if (upstreamOpen) upstream.send(data, { binary: isBinary });
    else queue.push({ data, isBinary });
  });

  client.on("close", () => {
    clearTimeout(authTimer);
    if (upstream) upstream.close();
  });
  client.on("error", () => client.close(1011, "client error"));

  function connectUpstream() {
    upstream = new WebSocket(`ws://127.0.0.1:${options.codexPort}`, { maxPayload: 64 * 1024 * 1024 });
    upstream.on("open", () => {
      upstreamOpen = true;
      sendJsonFrame(client, { type: "bridge/ready", serverName, cwd: options.cwd });
      for (const item of queue.splice(0)) upstream.send(item.data, { binary: item.isBinary });
    });
    upstream.on("message", (data, isBinary) => {
      if (client.readyState === WebSocket.OPEN) client.send(data, { binary: isBinary });
    });
    upstream.on("close", (code, reason) => {
      if (client.readyState === WebSocket.OPEN) client.close(code === 1000 ? 1000 : 1011, String(reason || "upstream closed"));
    });
    upstream.on("error", (error) => {
      sendJsonFrame(client, { type: "bridge/error", message: `app-server connection failed: ${error.message}` });
      if (client.readyState === WebSocket.OPEN) client.close(1011, "upstream error");
    });
  }
}

function sendJsonFrame(socket, value) {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(value));
}

function sameToken(value) {
  if (typeof value !== "string") return false;
  const left = Buffer.from(value);
  const right = Buffer.from(token);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function printBanner() {
  const scheme = options.tlsCert ? "https" : "http";
  const lanBase = options.publicUrl || `${scheme}://${displayHost()}:${options.port}`;
  const localBase = `${scheme}://127.0.0.1:${options.port}`;
  const ipadUrl = `${lanBase}/#t=${encodeURIComponent(token)}`;
  const localUrl = `${localBase}/#t=${encodeURIComponent(token)}`;
  console.log("");
  console.log("  Codex Pad");
  console.log("  ─────────────────────────────────────────────");
  console.log(`  ${options.publicUrl ? "Remote URL   " : "iPad / LAN   "} ${ipadUrl}`);
  console.log(`  This Mac     ${localUrl}`);
  console.log(`  Workspace    ${options.cwd}`);
  console.log(`  App server   ws://127.0.0.1:${options.codexPort} ${ownsAppServer ? "(managed)" : "(reused)"}`);
  console.log(`  Token file   ${tokenFile}`);
  console.log("");
  if (options.host === "127.0.0.1" || options.host === "localhost") {
    console.log("  Note: bound to localhost. Use --host 0.0.0.0 for iPad access.");
    console.log("");
  }
  if (!options.tlsCert && options.publicUrl?.startsWith("https://")) {
    console.log("  Note: --public-url is HTTPS but this server is plain HTTP; put it behind a TLS proxy.");
    console.log("");
  }
  if (options.qr) {
    qrcode.generate(ipadUrl, { small: true }, (code) => console.log(code));
  }
}

function displayHost() {
  if (options.host !== "0.0.0.0" && options.host !== "::") return options.host;
  const interfaces = os.networkInterfaces();
  for (const entries of Object.values(interfaces)) {
    for (const entry of entries || []) {
      if (entry.family === "IPv4" && !entry.internal) return entry.address;
    }
  }
  return "127.0.0.1";
}

function stopAppServer() {
  if (!ownsAppServer || !appServer || appServer.killed) return;
  appServer.kill("SIGTERM");
  appServer = null;
}

function shutdown(code) {
  if (shuttingDown) return;
  shuttingDown = true;
  stopAppServer();
  server.close(() => process.exit(code));
  setTimeout(() => process.exit(code), 800);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
