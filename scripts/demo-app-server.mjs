// Local-only mock app-server used for screenshots and UI development.
// It never connects to a model provider or real workspace.

import http from "node:http";
import { WebSocketServer } from "ws";

const port = Number(process.env.DEMO_PORT || 8991);
const now = Date.now();
const threads = [
  {
    id: "demo-architecture",
    name: "Review project architecture",
    preview: "Explain the bridge and device responsibilities.",
    cwd: "/workspace/demo",
    createdAt: now - 35 * 60_000,
    updatedAt: now - 12 * 60_000,
    status: { type: "notLoaded" },
  },
  {
    id: "demo-table",
    name: "Summarize benchmark results",
    preview: "Render the latest benchmark metrics as a table.",
    cwd: "/workspace/demo",
    createdAt: now - 4 * 60 * 60_000,
    updatedAt: now - 3 * 60 * 60_000,
    status: { type: "notLoaded" },
  },
  {
    id: "demo-video",
    name: "Inspect visualization output",
    preview: "Describe the rendered simulation video.",
    cwd: "/workspace/demo",
    createdAt: now - 26 * 60 * 60_000,
    updatedAt: now - 24 * 60 * 60_000,
    status: { type: "notLoaded" },
  },
];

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
    let message;
    try {
      message = JSON.parse(String(data));
    } catch {
      return;
    }
    if (message.id === undefined) return;

    let result = {};
    switch (message.method) {
      case "initialize":
        result = {
          userAgent: "codex-pad-demo",
          codexHome: "/tmp/codex-pad-demo",
          platformFamily: "unix",
          platformOs: "demo",
        };
        break;
      case "model/list":
        result = {
          data: [{
            model: "demo-model",
            displayName: "Demo Model",
            hidden: false,
            isDefault: true,
            supportedReasoningEfforts: ["low", "medium", "high"],
          }],
        };
        break;
      case "thread/list":
        result = { data: threads, nextCursor: null };
        break;
      case "thread/read":
        result = { thread: { ...threads.find((thread) => thread.id === message.params?.threadId), turns: [] } };
        break;
      case "thread/turns/list":
        result = { data: [], nextCursor: null, backwardsCursor: null };
        break;
      case "config/read":
        result = {
          config: {
            model: "demo-model",
            model_provider: "demo",
            model_providers: {
              demo: { name: "Demo Provider", base_url: "https://example.invalid/v1", wire_api: "responses" },
            },
          },
        };
        break;
      default:
        result = {};
        break;
    }
    socket.send(JSON.stringify({ id: message.id, result }));
  });
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Demo app-server: ws://127.0.0.1:${port}`);
});

