// JSON-RPC client for the Codex app-server protocol, tunneled through the
// local bridge. The bridge authenticates the first frame, then transparently
// proxies WebSocket messages to `codex app-server`.

export class RpcClient extends EventTarget {
  constructor({ url, token }) {
    super();
    this.url = url;
    this.token = token;
    this.info = null;
    this.state = "idle";
    this.socket = null;
    this.pending = new Map();
    this.nextId = 1;
    this.intentionalClose = false;
  }

  connect() {
    this.#setState("connecting");
    const socket = new WebSocket(this.url);
    this.socket = socket;

    socket.onopen = () => {
      this.#sendRaw({ type: "auth", token: this.token });
    };

    socket.onmessage = (event) => {
      let message;
      try {
        message = JSON.parse(String(event.data));
      } catch {
        return;
      }
      this.#handleMessage(message);
    };

    socket.onerror = () => {
      // The close event carries the useful details.
    };

    socket.onclose = (event) => {
      this.#rejectAll(new Error("connection closed"));
      if (this.intentionalClose) return;
      this.#setState("closed", { code: event.code, reason: event.reason || "" });
    };
  }

  request(method, params, { timeout = 120000 } = {}) {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error("not connected"));
    }
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`${method} timed out`));
      }, timeout);
      this.pending.set(id, { resolve, reject, timer, method });
      this.#sendRaw({ id, method, params });
    });
  }

  notify(method, params) {
    this.#sendRaw(params === undefined ? { method } : { method, params });
  }

  respond(id, result) {
    this.#sendRaw({ id, result });
  }

  respondError(id, code, message) {
    this.#sendRaw({ id, error: { code, message } });
  }

  close() {
    this.intentionalClose = true;
    if (this.socket && this.socket.readyState <= WebSocket.OPEN) this.socket.close(1000, "bye");
  }

  async #initialize() {
    try {
      this.info = await this.request("initialize", {
        clientInfo: { name: "ipad-codex", title: "Codex Pad", version: "0.1.0" },
        capabilities: {
          experimentalApi: true,
          requestAttestation: false,
          requiredHumanApproval: true,
        },
      });
      this.notify("initialized");
      this.#setState("ready");
    } catch (error) {
      this.#setState("error", { message: error.message });
      this.close();
    }
  }

  #handleMessage(message) {
    if (message.type === "bridge/ready") {
      this.#initialize();
      return;
    }
    if (message.type === "bridge/error") {
      this.#setState("error", { message: message.message });
      return;
    }

    const hasId = message.id !== undefined && message.id !== null;
    const hasMethod = typeof message.method === "string";

    if (hasId && hasMethod) {
      this.dispatchEvent(new CustomEvent("server-request", { detail: message }));
      return;
    }
    if (hasId) {
      const entry = this.pending.get(message.id);
      if (!entry) return;
      this.pending.delete(message.id);
      clearTimeout(entry.timer);
      if (message.error) {
        const detail = message.error.message || JSON.stringify(message.error);
        entry.reject(new Error(`${entry.method}: ${detail}`));
      } else {
        entry.resolve(message.result);
      }
      return;
    }
    if (hasMethod) {
      this.dispatchEvent(new CustomEvent("notification", { detail: message }));
    }
  }

  #sendRaw(value) {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(value));
    }
  }

  #rejectAll(error) {
    for (const entry of this.pending.values()) {
      clearTimeout(entry.timer);
      entry.reject(error);
    }
    this.pending.clear();
  }

  #setState(state, detail = {}) {
    this.state = state;
    this.dispatchEvent(new CustomEvent("status", { detail: { state, ...detail } }));
  }
}
