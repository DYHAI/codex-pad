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

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, "..", "web");
const configHome = process.env.CODEX_HOME
  ? path.resolve(process.env.CODEX_HOME)
  : path.join(os.homedir(), ".codex");
const home = process.env.CODEX_PAD_HOME
  ? path.resolve(process.env.CODEX_PAD_HOME)
  : path.join(os.homedir(), ".ipad-codex");
const tokenFile = path.join(home, "token");
const libraryDir = path.join(home, "library");
const libraryFile = path.join(libraryDir, "library.json");
const LIBRARY_METADATA_VERSION = 2;

const options = parseArgs(process.argv.slice(2));
const token = resolveToken();
const serverName = os.hostname().replace(/\.local$/i, "");

let appServer = null;
let ownsAppServer = false;
let shuttingDown = false;
let previousCpuSample = null;
let previousRaplSample = null;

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
  ".pdf": "application/pdf",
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
  if (url.pathname === "/api/metrics" && request.method === "GET") {
    if (!sameToken(request.headers["x-codexpad-token"])) {
      sendJson(response, 401, { error: "unauthorized" });
      return;
    }
    collectMetrics()
      .then((metrics) => sendJson(response, 200, metrics))
      .catch((error) => sendJson(response, 500, { error: error.message }));
    return;
  }
  if (url.pathname === "/api/library" && request.method === "GET") {
    if (!sameToken(request.headers["x-codexpad-token"])) {
      sendJson(response, 401, { error: "unauthorized" });
      return;
    }
    sendJson(response, 200, { ok: true, items: publicLibraryItems() });
    return;
  }
  if (url.pathname === "/api/library" && request.method === "POST") {
    if (!sameToken(request.headers["x-codexpad-token"])) {
      sendJson(response, 401, { error: "unauthorized" });
      return;
    }
    readJsonBody(request, 1024 * 1024)
      .then(async (body) => sendJson(response, 200, { ok: true, item: await upsertLibraryItem(body) }))
      .catch((error) => sendJson(response, 400, { error: error.message }));
    return;
  }
  if (url.pathname === "/api/library/upload" && request.method === "POST") {
    if (!sameToken(request.headers["x-codexpad-token"])) {
      sendJson(response, 401, { error: "unauthorized" });
      return;
    }
    uploadLibraryPdf(request, response, url)
      .catch((error) => sendJson(response, 400, { error: error.message }));
    return;
  }
  if (url.pathname === "/api/library/ticket" && request.method === "POST") {
    if (!sameToken(request.headers["x-codexpad-token"])) {
      sendJson(response, 401, { error: "unauthorized" });
      return;
    }
    readJsonBody(request)
      .then((body) => sendJson(response, 200, { ok: true, ...issueLibraryTicket(body.id) }))
      .catch((error) => sendJson(response, 400, { error: error.message }));
    return;
  }
  if (url.pathname === "/api/library/read" && request.method === "GET" && verifyLibraryTicket(url)) {
    const item = libraryData().items.find((entry) => entry.id === url.searchParams.get("id") && entry.type === "pdf");
    if (!item || !item.fileName) {
      sendJson(response, 404, { error: "pdf not found" });
      return;
    }
    serveFile(request, response, path.join(libraryDir, "files", item.fileName), false, "application/pdf");
    return;
  }
  if (url.pathname.startsWith("/api/library/") && request.method === "DELETE") {
    if (!sameToken(request.headers["x-codexpad-token"])) {
      sendJson(response, 401, { error: "unauthorized" });
      return;
    }
    const id = decodeURIComponent(url.pathname.slice("/api/library/".length));
    sendJson(response, 200, { ok: true, item: deleteLibraryItem(id) });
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
  serveFile(request, response, filePath, headOnly, mime[extension] || "application/octet-stream");
}

function serveFile(request, response, filePath, headOnly, contentType) {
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
      "Content-Type": contentType,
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

async function collectMetrics() {
  const [cpuUsage, cpuPower, gpu] = await Promise.all([
    readCpuUsage(),
    readCpuPower(),
    readGpuMetrics(),
  ]);
  return {
    ok: true,
    platform: process.platform,
    timestamp: Date.now(),
    cpu: { usage: cpuUsage, power: cpuPower },
    gpu,
  };
}

async function readCpuUsage() {
  if (process.platform === "linux") {
    const current = readLinuxCpuSample();
    if (!current) return null;
    if (!previousCpuSample) {
      previousCpuSample = current;
      await sleep(180);
      return readCpuUsage();
    }
    const total = current.total - previousCpuSample.total;
    const idle = current.idle - previousCpuSample.idle;
    previousCpuSample = current;
    if (total <= 0) return null;
    return roundMetric(Math.max(0, Math.min(100, (1 - idle / total) * 100)));
  }
  if (process.platform === "darwin") {
    const result = await runCommand("/usr/bin/top", ["-l", "1", "-n", "0", "-s", "0"], 2500);
    if (!result.ok) return null;
    const match = /CPU usage:\s*[\d.]+%\s*user,\s*[\d.]+%\s*sys,\s*([\d.]+)%\s*idle/i.exec(result.stdout);
    return match ? roundMetric(100 - Number(match[1])) : null;
  }
  return null;
}

function readLinuxCpuSample() {
  try {
    const line = fs.readFileSync("/proc/stat", "utf8").split("\n").find((entry) => entry.startsWith("cpu "));
    if (!line) return null;
    const values = line.trim().split(/\s+/).slice(1).map(Number);
    const idle = (values[3] || 0) + (values[4] || 0);
    return { idle, total: values.reduce((sum, value) => sum + (Number.isFinite(value) ? value : 0), 0) };
  } catch {
    return null;
  }
}

async function readCpuPower() {
  if (process.platform !== "linux") return null;
  const current = readRaplSample();
  if (!current.size) return null;
  if (!previousRaplSample) {
    previousRaplSample = current;
    await sleep(180);
    return readCpuPower();
  }
  const now = Date.now();
  let energy = 0;
  let elapsed = 0;
  for (const [key, value] of current) {
    const previous = previousRaplSample.get(key);
    if (!previous) continue;
    let delta = value.energy - previous.energy;
    if (delta < 0) delta += value.maxEnergy || 0;
    if (delta >= 0) energy += delta;
    elapsed = Math.max(elapsed, now - previous.at);
  }
  previousRaplSample = current;
  return elapsed > 0 ? roundMetric(energy / 1_000_000 / (elapsed / 1000)) : null;
}

function readRaplSample() {
  const sample = new Map();
  const root = "/sys/class/powercap";
  try {
    for (const name of fs.readdirSync(root)) {
      if (!/^intel-rapl:\d+$/.test(name)) continue;
      const directory = path.join(root, name);
      try {
        const energy = Number(fs.readFileSync(path.join(directory, "energy_uj"), "utf8").trim());
        let maxEnergy = 0;
        try {
          maxEnergy = Number(fs.readFileSync(path.join(directory, "max_energy_range_uj"), "utf8").trim());
        } catch {}
        if (Number.isFinite(energy)) sample.set(name, { energy, maxEnergy, at: Date.now() });
      } catch {}
    }
  } catch {}
  return sample;
}

async function readGpuMetrics() {
  const nvidia = await runCommand("nvidia-smi", [
    "--query-gpu=name,utilization.gpu,power.draw,memory.used,memory.total,temperature.gpu",
    "--format=csv,noheader,nounits",
  ], 2500);
  if (nvidia.ok && nvidia.stdout.trim()) {
    const devices = nvidia.stdout.trim().split("\n").map((line) => {
      const [name, utilization, power, memoryUsed, memoryTotal, temperature] = line.split(",").map((value) => value.trim());
      return {
        name,
        utilization: numericMetric(utilization),
        power: numericMetric(power),
        memoryUsed: numericMetric(memoryUsed),
        memoryTotal: numericMetric(memoryTotal),
        temperature: numericMetric(temperature),
      };
    });
    return {
      available: true,
      name: devices[0]?.name || null,
      count: devices.length,
      utilization: roundMetric(Math.max(...devices.map((device) => device.utilization ?? 0))),
      power: devices.some((device) => device.power !== null)
        ? roundMetric(devices.reduce((sum, device) => sum + (device.power || 0), 0))
        : null,
      memoryUsed: devices.some((device) => device.memoryUsed !== null)
        ? devices.reduce((sum, device) => sum + (device.memoryUsed || 0), 0)
        : null,
      memoryTotal: devices.some((device) => device.memoryTotal !== null)
        ? devices.reduce((sum, device) => sum + (device.memoryTotal || 0), 0)
        : null,
      temperature: devices.some((device) => device.temperature !== null)
        ? Math.max(...devices.map((device) => device.temperature ?? 0))
        : null,
    };
  }
  if (process.platform === "darwin") {
    const apple = await runCommand("/usr/sbin/ioreg", ["-r", "-c", "AGXAccelerator", "-d", "1"], 2500);
    if (apple.ok) {
      const matches = [...apple.stdout.matchAll(/"Device Utilization %"\s*=\s*(\d+)/g)];
      if (matches.length) {
        return {
          available: true,
          name: "Apple GPU",
          count: matches.length,
          utilization: Math.max(...matches.map((match) => Number(match[1]))),
          power: null,
          memoryUsed: null,
          memoryTotal: null,
          temperature: null,
        };
      }
    }
  }
  return {
    available: false,
    name: null,
    count: 0,
    utilization: null,
    power: null,
    memoryUsed: null,
    memoryTotal: null,
    temperature: null,
  };
}

function numericMetric(value) {
  const number = Number(String(value).replaceAll(",", ""));
  return Number.isFinite(number) ? number : null;
}

function roundMetric(value) {
  return Number.isFinite(value) ? Math.round(value * 10) / 10 : null;
}

function runCommand(command, args, timeout) {
  return new Promise((resolve) => {
    let stdout = "";
    let stderr = "";
    let settled = false;
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      finish({ ok: false, stdout, stderr: "timeout" });
    }, timeout);
    child.stdout.on("data", (data) => { stdout += String(data); });
    child.stderr.on("data", (data) => { stderr += String(data); });
    child.on("error", (error) => finish({ ok: false, stdout, stderr: error.message }));
    child.on("close", (code) => finish({ ok: code === 0, stdout, stderr }));
  });
}

function libraryData() {
  fs.mkdirSync(libraryDir, { recursive: true, mode: 0o700 });
  if (!fs.existsSync(libraryFile)) return { version: 1, items: [] };
  try {
    const data = JSON.parse(fs.readFileSync(libraryFile, "utf8"));
    return {
      version: 1,
      items: Array.isArray(data.items) ? data.items.filter((item) => item && item.id) : [],
    };
  } catch {
    return { version: 1, items: [] };
  }
}

function writeLibraryData(data) {
  fs.mkdirSync(libraryDir, { recursive: true, mode: 0o700 });
  const temporary = `${libraryFile}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, `${JSON.stringify(data, null, 2)}\n`, { mode: 0o600 });
  fs.renameSync(temporary, libraryFile);
}

function publicLibraryItems() {
  return libraryData().items
    .map(({ fileName, ...item }) => {
      if (item.type !== "pdf") return item;
      const ticket = libraryTicketForItem(item);
      return { ...item, readUrl: ticket.url, readExpiresAt: ticket.expiresAt };
    })
    .sort((left, right) => (right.lastOpenedAt || right.updatedAt) - (left.lastOpenedAt || left.updatedAt));
}

function normalizeText(value, limit) {
  return String(value ?? "").trim().slice(0, limit);
}

function normalizeTags(value) {
  const tags = Array.isArray(value) ? value : String(value ?? "").split(",");
  return [...new Set(tags.map((tag) => normalizeText(tag, 32)).filter(Boolean))].slice(0, 20);
}

function normalizeLibraryUrl(value) {
  const parsed = new URL(String(value || "").trim());
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") throw new Error("仅支持 http/https 论文链接");
  return parsed.href;
}

async function upsertLibraryItem(body) {
  const id = normalizeText(body.id, 80);
  const now = Date.now();

  let data = libraryData();
  let item = id ? data.items.find((entry) => entry.id === id) : null;
  let url = normalizeText(body.url, 2000);
  if (!item && url) url = normalizeLibraryUrl(url);

  if (!item && url) {
    item = data.items.find((entry) => entry.type === "url" && entry.url === url) || null;
  }

  const shouldRefreshMetadata = item
    ? body.refreshMetadata || (Number(item.metadataVersion || 0) < LIBRARY_METADATA_VERSION && now - (item.metadataAttemptedAt || 0) > 10 * 60_000)
    : true;
  let metadata = null;
  if (shouldRefreshMetadata && (url || item?.url)) {
    metadata = await resolveLibraryMetadata(item?.url || url);
    data = libraryData();
    item = id
      ? data.items.find((entry) => entry.id === id)
      : data.items.find((entry) => entry.type === "url" && entry.url === (item?.url || url));
  }

  if (!item) {
    item = {
      id: crypto.randomUUID(),
      type: "url",
      title: normalizeText(body.title, 240) || metadata?.title || new URL(url).hostname,
      authors: normalizeText(body.authors, 300),
      url,
      notes: normalizeText(body.notes, 200000),
      tags: normalizeTags(body.tags || metadata?.tags),
      abstract: normalizeText(metadata?.abstract, 5000),
      pdfUrl: metadata?.pdfUrl || "",
      publishedDate: metadata?.publishedDate || "",
      arxivId: metadata?.arxivId || "",
      metadataResolved: Boolean(metadata?.resolved),
      metadataVersion: LIBRARY_METADATA_VERSION,
      metadataAttemptedAt: now,
      createdAt: now,
      updatedAt: now,
      lastOpenedAt: 0,
    };
    data.items.push(item);
  } else {
    if (metadata) applyLibraryMetadata(item, metadata, now);
    if (body.title) item.title = normalizeText(body.title, 240);
    for (const key of ["title", "authors", "notes"]) {
      if (body[key] !== undefined) item[key] = normalizeText(body[key], key === "notes" ? 200000 : 300);
    }
    if (body.tags !== undefined) item.tags = normalizeTags(body.tags);
    if (body.url !== undefined && item.type === "url") item.url = normalizeLibraryUrl(body.url);
    if (body.lastOpenedAt) item.lastOpenedAt = Number(body.lastOpenedAt) || now;
    item.updatedAt = now;
  }
  writeLibraryData(data);
  return item;
}

async function resolveLibraryMetadata(rawUrl) {
  const url = normalizeLibraryUrl(rawUrl);
  const arxivId = extractArxivId(url);
  if (arxivId) {
    try {
      const response = await fetch(`https://arxiv.org/abs/${encodeURIComponent(arxivId)}`, {
        headers: {
          "user-agent": "Mozilla/5.0 (compatible; CodexPad/0.1; +literature archive)",
          accept: "text/html",
        },
        signal: AbortSignal.timeout(9000),
      });
      const html = await readLimitedText(response.body, 750_000);
      if (response.ok) {
        const meta = parseHtmlMetadata(html, `https://arxiv.org/abs/${arxivId}`);
        if (meta.title) {
          return {
            ...meta,
            resolved: true,
            arxivId,
            pdfUrl: meta.pdfUrl || `https://arxiv.org/pdf/${arxivId}`,
          };
        }
      }
    } catch {
      // Try the export API below.
    }
    try {
      const response = await fetch(`https://export.arxiv.org/api/query?id_list=${encodeURIComponent(arxivId)}`, {
        headers: { "user-agent": "CodexPad/0.1 (literature archive)" },
        signal: AbortSignal.timeout(9000),
      });
      const xml = await readLimitedText(response.body, 600_000);
      if (response.ok) {
        const entry = /<entry>([\s\S]*?)<\/entry>/i.exec(xml)?.[1] || "";
        const title = cleanMetadataText(xmlValue(entry, "title"));
        const authors = [...entry.matchAll(/<author>\s*<name>([\s\S]*?)<\/name>\s*<\/author>/gi)]
          .map((match) => cleanMetadataText(match[1]))
          .filter(Boolean)
          .join(", ");
        const abstract = cleanMetadataText(xmlValue(entry, "summary"));
        const publishedDate = cleanMetadataText(xmlValue(entry, "published")).slice(0, 10);
        const category = /\bterm="([^"]+)"/.exec(entry)?.[1] || "";
        if (title) {
          return {
            resolved: true,
            title,
            authors,
            abstract,
            publishedDate,
            tags: category ? [category] : [],
            arxivId,
            pdfUrl: `https://arxiv.org/pdf/${arxivId}`,
          };
        }
      }
    } catch {
      // Fall back to metadata embedded in the page.
    }
  }

  try {
    const response = await fetch(url, {
      redirect: "follow",
      headers: {
        "user-agent": "Mozilla/5.0 (compatible; CodexPad/0.1; +literature archive)",
        accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(9000),
    });
    const html = await readLimitedText(response.body, 750_000);
    if (!response.ok) return { resolved: false, arxivId };
    const meta = parseHtmlMetadata(html, response.url || url);
    return { ...meta, resolved: Boolean(meta.title), arxivId };
  } catch {
    return { resolved: false, arxivId };
  }
}

function applyLibraryMetadata(item, metadata, now) {
  const hostname = (() => {
    try { return new URL(item.url).hostname; } catch { return ""; }
  })();
  if (metadata.title && (!item.title || item.title === hostname)) item.title = normalizeText(metadata.title, 240);
  if (metadata.authors && !item.authors) item.authors = normalizeText(metadata.authors, 300);
  if (metadata.abstract) item.abstract = normalizeText(metadata.abstract, 5000);
  if (metadata.pdfUrl) item.pdfUrl = metadata.pdfUrl;
  if (metadata.publishedDate) item.publishedDate = metadata.publishedDate;
  if (metadata.arxivId) item.arxivId = metadata.arxivId;
  if (!item.tags?.length && metadata.tags?.length) item.tags = normalizeTags(metadata.tags);
  item.metadataResolved = Boolean(metadata.resolved);
  item.metadataVersion = LIBRARY_METADATA_VERSION;
  item.metadataAttemptedAt = now;
}

function extractArxivId(value) {
  return /\/(?:abs|pdf|html)\/(\d{4}\.\d{4,5})(?:v\d+)?(?:\.pdf)?(?:[?#/]|$)/i.exec(value)?.[1] || "";
}

function parseHtmlMetadata(html, baseUrl) {
  const values = new Map();
  for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
    const key = /\b(?:name|property)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase();
    const content = /\bcontent\s*=\s*["']([\s\S]*?)["']/i.exec(tag)?.[1];
    if (!key || content === undefined) continue;
    if (!values.has(key)) values.set(key, []);
    values.get(key).push(decodeHtmlEntities(content));
  }
  const title = cleanMetadataText(
    values.get("citation_title")?.[0]
    || values.get("og:title")?.[0]
    || values.get("twitter:title")?.[0]
    || /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]
    || "",
  );
  const authors = (values.get("citation_author") || []).map(cleanMetadataText).filter(Boolean).join(", ");
  const abstract = cleanMetadataText(
    values.get("citation_abstract")?.[0] || values.get("description")?.[0] || values.get("og:description")?.[0] || "",
  );
  const pdfCandidate = values.get("citation_pdf_url")?.[0] || "";
  let pdfUrl = "";
  try { pdfUrl = pdfCandidate ? new URL(pdfCandidate, baseUrl).href : ""; } catch {}
  const keywords = (values.get("citation_keywords") || []).flatMap((value) => value.split(/[;,]/));
  return {
    title,
    authors,
    abstract,
    pdfUrl,
    publishedDate: cleanMetadataText(values.get("citation_publication_date")?.[0] || values.get("citation_date")?.[0] || ""),
    tags: keywords,
  };
}

function xmlValue(xml, name) {
  return new RegExp(`<${name}[^>]*>([\\s\\S]*?)<\\/${name}>`, "i").exec(xml)?.[1] || "";
}

function cleanMetadataText(value) {
  return decodeHtmlEntities(String(value || ""))
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function decodeHtmlEntities(value) {
  return String(value)
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", "\"")
    .replaceAll("&#39;", "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)));
}

async function readLimitedText(stream, limit) {
  if (!stream) return "";
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let text = "";
  while (text.length < limit) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
  }
  reader.cancel().catch(() => {});
  return text;
}

function deleteLibraryItem(id) {
  const data = libraryData();
  const index = data.items.findIndex((item) => item.id === id);
  if (index < 0) throw new Error("文献不存在");
  const [item] = data.items.splice(index, 1);
  if (item.fileName && /^[a-f0-9-]+\.pdf$/i.test(item.fileName)) {
    fs.rm(path.join(libraryDir, "files", item.fileName), { force: true }, () => {});
  }
  writeLibraryData(data);
  return item;
}

function issueLibraryTicket(id) {
  const item = libraryData().items.find((entry) => entry.id === id && entry.type === "pdf");
  if (!item) throw new Error("PDF 文献不存在");
  return libraryTicketForItem(item);
}

function libraryTicketForItem(item) {
  const expires = Math.floor(Date.now() / 1000) + 300;
  const signature = crypto.createHmac("sha256", token).update(`${item.id}:${expires}`).digest("base64url");
  return {
    url: `/api/library/read?id=${encodeURIComponent(item.id)}&expires=${expires}&sig=${signature}`,
    expiresAt: expires * 1000,
  };
}

function verifyLibraryTicket(url) {
  const id = url.searchParams.get("id") || "";
  const expires = Number(url.searchParams.get("expires"));
  const signature = url.searchParams.get("sig") || "";
  if (!id || !Number.isInteger(expires) || expires < Math.floor(Date.now() / 1000)) return false;
  const expected = crypto.createHmac("sha256", token).update(`${id}:${expires}`).digest("base64url");
  return sameValue(signature, expected);
}

async function uploadLibraryPdf(request, response, url) {
  const rawName = path.basename(url.searchParams.get("filename") || "paper.pdf");
  if (path.extname(rawName).toLowerCase() !== ".pdf") throw new Error("仅支持 PDF 文件");
  const id = crypto.randomUUID();
  const filesDir = path.join(libraryDir, "files");
  fs.mkdirSync(filesDir, { recursive: true, mode: 0o700 });
  const fileName = `${id}.pdf`;
  const temporary = path.join(filesDir, `${id}.upload`);
  const destination = path.join(filesDir, fileName);
  const maxBytes = 100 * 1024 * 1024;
  let size = 0;

  await new Promise((resolve, reject) => {
    const output = fs.createWriteStream(temporary, { mode: 0o600 });
    request.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        request.destroy();
        output.destroy();
        reject(new Error("PDF 不能超过 100 MB"));
      }
    });
    request.on("error", reject);
    output.on("error", reject);
    output.on("finish", resolve);
    request.pipe(output);
  });

  try {
    const descriptor = fs.openSync(temporary, "r");
    const header = Buffer.alloc(5);
    fs.readSync(descriptor, header, 0, 5, 0);
    fs.closeSync(descriptor);
    if (header.toString("ascii") !== "%PDF-") throw new Error("文件不是有效的 PDF");
    fs.renameSync(temporary, destination);
    const data = libraryData();
    const now = Date.now();
    const item = {
      id,
      type: "pdf",
      title: normalizeText(url.searchParams.get("title"), 240) || rawName.replace(/\.pdf$/i, ""),
      authors: normalizeText(url.searchParams.get("authors"), 300),
      notes: normalizeText(url.searchParams.get("notes"), 200000),
      tags: normalizeTags(url.searchParams.get("tags")),
      fileName,
      originalName: rawName,
      size,
      createdAt: now,
      updatedAt: now,
      lastOpenedAt: 0,
    };
    data.items.push(item);
    writeLibraryData(data);
    sendJson(response, 200, { ok: true, item });
  } catch (error) {
    fs.rm(temporary, { force: true }, () => {});
    throw error;
  }
}

function sameValue(left, right) {
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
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

function readJsonBody(request, maxBytes = 65536) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.setEncoding("utf8");
    request.on("data", (chunk) => {
      body += chunk;
      if (body.length > maxBytes) {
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
    import("qrcode-terminal")
      .then(({ default: qrcode }) => qrcode.generate(ipadUrl, { small: true }, (code) => console.log(code)))
      .catch((error) => console.log(`  Could not render QR code: ${error.message}`));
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
