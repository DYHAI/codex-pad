import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocket, WebSocketServer } from "ws";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

async function freePort() {
  const server = net.createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

async function waitForHealth(port, child) {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`bridge exited with ${child.exitCode}`);
    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/health`, { signal: AbortSignal.timeout(500) });
      if (response.ok) return;
    } catch {
      // Retry until the listener is ready.
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("bridge did not become ready");
}

function startUpstream(wsPort) {
  const server = http.createServer((request, response) => {
    if (request.url === "/readyz") {
      response.writeHead(200, { "content-type": "text/plain" });
      response.end("ok");
      return;
    }
    response.writeHead(404);
    response.end();
  });
  const wss = new WebSocketServer({ server });
  wss.on("connection", (socket) => {
    socket.on("message", (data) => {
      const message = JSON.parse(String(data));
      if (message.id === undefined) return;
      socket.send(JSON.stringify({ id: message.id, result: { echoed: message.params ?? null } }));
    });
  });
  return new Promise((resolve) => server.listen(wsPort, "127.0.0.1", () => resolve({ server, wss })));
}

function openBridgeSocket(port, token) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    socket.once("error", reject);
    socket.once("open", () => socket.send(JSON.stringify({ type: "auth", token })));
    socket.once("message", (data) => {
      const message = JSON.parse(String(data));
      if (message.type === "bridge/ready") resolve(socket);
      else reject(new Error(`unexpected first frame: ${data}`));
    });
  });
}

function expectClose(port, token) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    socket.once("open", () => socket.send(JSON.stringify({ type: "auth", token })));
    socket.once("close", (code, reason) => resolve({ code, reason: String(reason) }));
    socket.once("error", reject);
  });
}

test("bridge authenticates clients, proxies RPC, and protects config backups", { timeout: 25000 }, async () => {
  const upstreamPort = await freePort();
  const stateHome = fs.mkdtempSync(path.join(os.tmpdir(), "codexpad-state-"));
  const configHome = fs.mkdtempSync(path.join(os.tmpdir(), "codexpad-config-"));
  const configFile = path.join(configHome, "config.toml");
  const originalConfig = 'model = "test-model"\nmodel_provider = "test"\n';
  fs.writeFileSync(configFile, originalConfig);
  const upstream = await startUpstream(upstreamPort);
  const bridgePort = await freePort();
  let stderr = "";

  const child = spawn(process.execPath, [
    path.join(projectRoot, "server", "index.js"),
    "--host", "127.0.0.1",
    "--port", String(bridgePort),
    "--codex-port", String(upstreamPort),
    "--cwd", projectRoot,
    "--token", "integration-token",
    "--no-spawn",
    "--no-qr",
  ], {
    cwd: projectRoot,
    env: { ...process.env, CODEX_PAD_HOME: stateHome, CODEX_HOME: configHome },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stderr.on("data", (data) => {
    stderr += String(data);
  });

  try {
    try {
      await waitForHealth(bridgePort, child);
    } catch (error) {
      throw new Error(`${error.message}\nbridge stderr:\n${stderr}`);
    }

    const rejected = await expectClose(bridgePort, "wrong-token");
    assert.equal(rejected.code, 4001);

    const socket = await openBridgeSocket(bridgePort, "integration-token");
    const echoed = await new Promise((resolve) => {
      socket.once("message", (data) => resolve(JSON.parse(String(data))));
      socket.send(JSON.stringify({ id: 7, method: "echo", params: { hello: "ipad" } }));
    });
    assert.deepEqual(echoed, { id: 7, result: { echoed: { hello: "ipad" } } });
    socket.close();

    const unauthorized = await fetch(`http://127.0.0.1:${bridgePort}/api/config/backup`, { method: "POST" });
    assert.equal(unauthorized.status, 401);

    const metricsUnauthorized = await fetch(`http://127.0.0.1:${bridgePort}/api/metrics`);
    assert.equal(metricsUnauthorized.status, 401);
    const metricsResponse = await fetch(`http://127.0.0.1:${bridgePort}/api/metrics`, {
      headers: { "x-codexpad-token": "integration-token" },
    });
    assert.equal(metricsResponse.status, 200);
    const metrics = await metricsResponse.json();
    assert.equal(metrics.ok, true);
    assert.equal(typeof metrics.cpu, "object");
    assert.equal(typeof metrics.gpu, "object");

    const linkResponse = await fetch(`http://127.0.0.1:${bridgePort}/api/library`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-codexpad-token": "integration-token" },
      body: JSON.stringify({ url: "https://example.com/paper", title: "Example paper", tags: "rl,test" }),
    });
    assert.equal(linkResponse.status, 200);
    const linkItem = (await linkResponse.json()).item;
    assert.equal(linkItem.type, "url");

    const noteResponse = await fetch(`http://127.0.0.1:${bridgePort}/api/library`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-codexpad-token": "integration-token" },
      body: JSON.stringify({ id: linkItem.id, notes: "Useful note" }),
    });
    assert.equal((await noteResponse.json()).item.notes, "Useful note");

    const pdfBytes = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n");
    const uploadResponse = await fetch(`http://127.0.0.1:${bridgePort}/api/library/upload?filename=paper.pdf&title=Paper`, {
      method: "POST",
      headers: { "content-type": "application/pdf", "x-codexpad-token": "integration-token" },
      body: pdfBytes,
    });
    assert.equal(uploadResponse.status, 200);
    const pdfItem = (await uploadResponse.json()).item;
    assert.equal(pdfItem.type, "pdf");

    const ticketResponse = await fetch(`http://127.0.0.1:${bridgePort}/api/library/ticket`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-codexpad-token": "integration-token" },
      body: JSON.stringify({ id: pdfItem.id }),
    });
    const ticket = await ticketResponse.json();
    assert.equal(ticketResponse.status, 200, JSON.stringify(ticket));
    assert.equal(typeof ticket.url, "string");
    const pdfResponse = await fetch(`http://127.0.0.1:${bridgePort}${ticket.url}`);
    assert.equal(pdfResponse.status, 200);
    assert.equal(Buffer.from(await pdfResponse.arrayBuffer()).subarray(0, 5).toString(), "%PDF-");

    const backupResponse = await fetch(`http://127.0.0.1:${bridgePort}/api/config/backup`, {
      method: "POST",
      headers: { "x-codexpad-token": "integration-token" },
    });
    assert.equal(backupResponse.status, 200);
    const backup = await backupResponse.json();
    assert.equal(backup.ok, true);
    assert.match(backup.name, /^config-.*\.toml$/);

    fs.writeFileSync(configFile, 'model = "changed"\n');
    const restoreResponse = await fetch(`http://127.0.0.1:${bridgePort}/api/config/restore`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-codexpad-token": "integration-token" },
      body: JSON.stringify({ name: backup.name }),
    });
    assert.equal(restoreResponse.status, 200);
    assert.equal(fs.readFileSync(configFile, "utf8"), originalConfig);

    const mediaFile = path.join(stateHome, "sample.mp4");
    fs.writeFileSync(mediaFile, Buffer.from("0123456789"));
    const mediaUrl = `http://127.0.0.1:${bridgePort}/api/media?path=${encodeURIComponent(mediaFile)}`;
    const mediaUnauthorized = await fetch(mediaUrl);
    assert.equal(mediaUnauthorized.status, 401);
    const mediaResponse = await fetch(mediaUrl, {
      headers: { "x-codexpad-token": "integration-token", range: "bytes=2-5" },
    });
    assert.equal(mediaResponse.status, 206);
    assert.equal(mediaResponse.headers.get("content-range"), "bytes 2-5/10");
    assert.equal(await mediaResponse.text(), "2345");
  } finally {
    child.kill("SIGTERM");
    upstream.wss.close();
    await new Promise((resolve) => upstream.server.close(resolve));
  }
});
