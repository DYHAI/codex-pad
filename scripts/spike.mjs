// Minimal end-to-end probe for the Codex app-server WebSocket protocol.
// Usage: node scripts/spike.mjs [ws://127.0.0.1:8931] ["prompt"]
// Env: SPIKE_CWD, SPIKE_APPROVAL, SPIKE_SANDBOX

const url = process.argv[2] || "ws://127.0.0.1:8931";
const prompt = process.argv[3] || "Reply with exactly: hello from ipad-codex";
const cwd = process.env.SPIKE_CWD || process.cwd();
const approvalPolicy = process.env.SPIKE_APPROVAL || "never";
const sandbox = process.env.SPIKE_SANDBOX || "workspace-write";

const ws = new WebSocket(url);
let nextId = 1;
const pending = new Map();

function send(message) {
  ws.send(JSON.stringify(message));
}

function request(method, params) {
  const id = nextId++;
  send({ id, method, params });
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject, method }));
}

function log(...args) {
  console.log(new Date().toISOString().slice(11, 23), ...args);
}

ws.onopen = async () => {
  log("connected", url);
  try {
    const init = await request("initialize", {
      clientInfo: { name: "ipad-codex-spike", title: "iPad Codex Spike", version: "0.1.0" },
      capabilities: { experimentalApi: true, requestAttestation: false },
    });
    log("initialized:", JSON.stringify(init));
    send({ method: "initialized" });

    const started = await request("thread/start", {
      cwd,
      approvalPolicy,
      sandbox,
    });
    log(
      "thread:",
      started.thread.id,
      "model:",
      started.model,
      "requested:",
      `${approvalPolicy}/${sandbox}`,
      "server:",
      `${JSON.stringify(started.approvalPolicy)}/${JSON.stringify(started.sandbox)}`,
    );

    const turn = await request("turn/start", {
      threadId: started.thread.id,
      input: [{ type: "text", text: prompt, text_elements: [] }],
    });
    log("turn:", turn.turn.id);
  } catch (error) {
    log("FAILED:", error.message);
    process.exitCode = 1;
    ws.close();
  }
};

ws.onmessage = (event) => {
  const message = JSON.parse(String(event.data));
  if (message.id !== undefined && !message.method) {
    const entry = pending.get(message.id);
    if (!entry) return;
    pending.delete(message.id);
    if (message.error) entry.reject(new Error(`${entry.method}: ${JSON.stringify(message.error)}`));
    else entry.resolve(message.result);
    return;
  }

  if (message.id !== undefined && message.method) {
    handleServerRequest(message);
    return;
  }

  const { method, params } = message;
  if (method === "item/agentMessage/delta") {
    process.stdout.write(params.delta);
    return;
  }
  if (method === "item/started") {
    const item = params.item;
    log("item started:", item.type, item.id, item.type === "commandExecution" ? item.command : "");
    return;
  }
  if (method === "item/completed") {
    const item = params.item;
    log("item completed:", item.type, item.id);
    if (item.type === "agentMessage") process.stdout.write("\n");
    if (item.type === "commandExecution") log("  output:", JSON.stringify(item.aggregatedOutput));
    return;
  }
  if (method === "item/commandExecution/outputDelta") {
    process.stdout.write(params.delta || "");
    return;
  }
  if (method === "turn/started" || method === "turn/completed") {
    log(method, JSON.stringify(params));
    if (method === "turn/completed") ws.close();
    return;
  }
  if (method === "error") {
    log("server error:", JSON.stringify(params));
    return;
  }
};

function handleServerRequest(message) {
  log("server request:", message.method, JSON.stringify(message.params).slice(0, 400));
  let result = {};
  if (message.method === "item/commandExecution/requestApproval") {
    result = { decision: "accept" };
  } else if (message.method === "item/fileChange/requestApproval") {
    result = { decision: "accept" };
  } else if (message.method === "item/tool/requestUserInput") {
    result = { answers: {} };
  }
  send({ id: message.id, result });
}

ws.onerror = () => log("websocket error");
ws.onclose = (event) => {
  log("closed", event.code, event.reason);
  process.exit(process.exitCode || 0);
};

setTimeout(() => {
  log("timeout");
  ws.close();
}, Number(process.env.SPIKE_TIMEOUT_MS || 180000));
