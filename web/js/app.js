import { RpcClient } from "./rpc.js";
import { renderMarkdown, escapeText as esc } from "./markdown.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const els = {
  app: $("#app"),
  sidebar: $("#sidebar"),
  scrim: $("#scrim"),
  main: $(".main"),
  threadList: $("#threadList"),
  searchInput: $("#searchInput"),
  newChatBtn: $("#newChatBtn"),
  libraryBtn: $("#libraryBtn"),
  libraryCount: $("#libraryCount"),
  closeSidebarBtn: $("#closeSidebarBtn"),
  menuBtn: $("#menuBtn"),
  settingsBtn: $("#settingsBtn"),
  connBtn: $("#connBtn"),
  connDot: $("#connDot"),
  connLabel: $("#connLabel"),
  connSub: $("#connSub"),
  connMini: $("#connMini"),
  threadTitle: $("#threadTitle"),
  threadSub: $("#threadSub"),
  runPill: $("#runPill"),
  hostBtn: $("#hostBtn"),
  hostChipText: $("#hostChipText"),
  hostOnlineCount: $("#hostOnlineCount"),
  modelBtn: $("#modelBtn"),
  modelChipText: $("#modelChipText"),
  moreBtn: $("#moreBtn"),
  moreMenu: $("#moreMenu"),
  offlineBanner: $("#offlineBanner"),
  offlineText: $("#offlineText"),
  reconnectBtn: $("#reconnectBtn"),
  threadNotice: $("#threadNotice"),
  threadNoticeText: $("#threadNoticeText"),
  threadNewBtn: $("#threadNewBtn"),
  threadRetryBtn: $("#threadRetryBtn"),
  timeline: $("#timeline"),
  scrollBottomBtn: $("#scrollBottomBtn"),
  input: $("#input"),
  sendBtn: $("#sendBtn"),
  attachBtn: $("#attachBtn"),
  attachmentStrip: $("#attachmentStrip"),
  approvalHint: $("#approvalHint"),
  cwdChip: $("#cwdChip"),
  approvalChip: $("#approvalChip"),
  sandboxChip: $("#sandboxChip"),
  metricsChip: $("#metricsChip"),
  metricsCpuInline: $("#metricsCpuInline"),
  metricsGpuInline: $("#metricsGpuInline"),
  metricsDialog: $("#metricsDialog"),
  metricsHostName: $("#metricsHostName"),
  metricsCpuValue: $("#metricsCpuValue"),
  metricsCpuPower: $("#metricsCpuPower"),
  metricsCpuMeter: $("#metricsCpuMeter"),
  metricsCpuChart: $("#metricsCpuChart"),
  metricsGpuName: $("#metricsGpuName"),
  metricsGpuValue: $("#metricsGpuValue"),
  metricsGpuPower: $("#metricsGpuPower"),
  metricsGpuMeter: $("#metricsGpuMeter"),
  metricsGpuChart: $("#metricsGpuChart"),
  metricsGpuExtra: $("#metricsGpuExtra"),
  metricsUpdatedAt: $("#metricsUpdatedAt"),
  libraryDialog: $("#libraryDialog"),
  libraryCloseBtn: $("#libraryCloseBtn"),
  librarySearchInput: $("#librarySearchInput"),
  libraryAddLinkBtn: $("#libraryAddLinkBtn"),
  libraryUploadBtn: $("#libraryUploadBtn"),
  libraryPdfInput: $("#libraryPdfInput"),
  libraryLinkForm: $("#libraryLinkForm"),
  libraryUrlInput: $("#libraryUrlInput"),
  libraryTitleInput: $("#libraryTitleInput"),
  libraryTagsInput: $("#libraryTagsInput"),
  libraryLinkCancel: $("#libraryLinkCancel"),
  libraryList: $("#libraryList"),
  libraryDetail: $("#libraryDetail"),
  libraryTypeBadge: $("#libraryTypeBadge"),
  libraryDetailTitle: $("#libraryDetailTitle"),
  libraryDetailMeta: $("#libraryDetailMeta"),
  libraryAbstract: $("#libraryAbstract"),
  libraryReadBtn: $("#libraryReadBtn"),
  libraryDeleteBtn: $("#libraryDeleteBtn"),
  libraryEditTitle: $("#libraryEditTitle"),
  libraryEditAuthors: $("#libraryEditAuthors"),
  libraryEditTags: $("#libraryEditTags"),
  libraryNotes: $("#libraryNotes"),
  librarySaveState: $("#librarySaveState"),
  toasts: $("#toasts"),
  settingsDialog: $("#settingsDialog"),
  approvalDialog: $("#approvalDialog"),
  confirmDialog: $("#confirmDialog"),
  confirmTitle: $("#confirmTitle"),
  confirmMessage: $("#confirmMessage"),
  confirmAccept: $("#confirmAccept"),
  renameDialog: $("#renameDialog"),
  renameForm: $("#renameForm"),
  renameInput: $("#renameInput"),
  gate: $("#gate"),
  gateToken: $("#gateToken"),
  gateConnect: $("#gateConnect"),
  gateError: $("#gateError"),
  photoInput: $("#photoInput"),
  cameraInput: $("#cameraInput"),
  setConnDot: $("#setConnDot"),
  setConnName: $("#setConnName"),
  setConnMeta: $("#setConnMeta"),
  setReconnect: $("#setReconnect"),
  setCopyLink: $("#setCopyLink"),
  setToken: $("#setToken"),
  setForget: $("#setForget"),
  hostList: $("#hostList"),
  addHostBtn: $("#addHostBtn"),
  hostDialog: $("#hostDialog"),
  hostForm: $("#hostForm"),
  hostId: $("#hostId"),
  hostName: $("#hostName"),
  hostUrl: $("#hostUrl"),
  hostToken: $("#hostToken"),
  hostDialogTitle: $("#hostDialogTitle"),
  gateUrl: $("#gateUrl"),
  gateHosts: $("#gateHosts"),
  apiSummary: $("#apiSummary"),
  apiDetail: $("#apiDetail"),
  apiProviderId: $("#apiProviderId"),
  apiProviderName: $("#apiProviderName"),
  apiBaseUrl: $("#apiBaseUrl"),
  apiKey: $("#apiKey"),
  apiWire: $("#apiWire"),
  apiModel: $("#apiModel"),
  apiSave: $("#apiSave"),
  apiReload: $("#apiReload"),
  apiNote: $("#apiNote"),
  providerIdOptions: $("#providerIdOptions"),
  apiModelOptions: $("#apiModelOptions"),
  modelSelect: $("#modelSelect"),
  effortSelect: $("#effortSelect"),
  approvalSelect: $("#approvalSelect"),
  sandboxSelect: $("#sandboxSelect"),
  cwdInput: $("#cwdInput"),
  themeSegment: $("#themeSegment"),
  fontSizeSlider: $("#fontSizeSlider"),
  fontSizeValue: $("#fontSizeValue"),
  enterToggle: $("#enterToggle"),
};

const SETTINGS_KEY = "codexpad.settings.v1";
const defaultSession = () => ({
  model: "",
  effort: "",
  approvalPolicy: "on-request",
  sandbox: "workspace-write",
  cwd: "",
  lastThreadId: null,
});
const defaultSettings = {
  token: "",
  hosts: [],
  activeHostId: null,
  theme: "cream",
  fontScale: 1,
  enterToSend: true,
  ...defaultSession(),
};

const state = {
  rpc: null,
  connection: "idle",
  connections: new Map(),
  runtimes: new Map(),
  info: null,
  health: null,
  host: null,
  hostConfig: null,
  apiHasKey: false,
  threads: [],
  thread: null,
  turns: [],
  threadReadOnly: false,
  resumedThreadId: null,
  threadBlockedReason: "",
  itemEls: new Map(),
  activeTurnId: null,
  activeThreads: new Map(),
  pending: [],
  currentRequest: null,
  models: [],
  attachments: [],
  imagePreview: new Map(),
  settings: { ...defaultSettings },
  search: "",
  reconnectAttempt: 0,
  reconnectTimer: null,
  refreshingThreads: null,
  sending: false,
  booted: false,
  metrics: null,
  metricsHostId: null,
  metricsTimer: null,
  metricsHistory: { cpu: [], gpu: [] },
  libraryItems: [],
  librarySelectedId: null,
  librarySearch: "",
  librarySaveTimer: null,
  libraryEnriching: new Set(),
};

const THREAD_ACTION_WIDTH = 204;
const THREAD_HISTORY_LIMIT = 80;
const THREAD_PREFETCH_TURNS = 30;
const THREAD_PREFETCH_CONCURRENCY = 3;
let openThreadSwipe = null;
let threadSwipeGesture = null;
let suppressThreadOpenId = "";
let renameThreadId = "";
let menuPointerHandledAt = 0;
let scrollPointerHandledAt = 0;
let sidebarTouchGesture = null;
const localMediaCache = new Map();
window.codexPadArchiveLink = archiveLibraryUrlFromNative;

init();

function init() {
  const hashToken = readTokenFromHash();
  state.settings = normalizeSettings(loadSettings());
  if (hashToken) applyPairingToken(hashToken);
  applyTheme();
  applyFontScale();
  bindEvents();
  updateSidebarToggleState();
  populateSettings();
  setConnection("idle");
  updateComposerMeta();
  const active = activeHost();
  if (active) {
    restoreHostRuntime(active.id);
    for (const host of state.settings.hosts) connect({ hostId: host.id, manual: true });
  } else {
    showGate();
  }
  registerServiceWorker();
}

/* ------------------------------------------------------------------ */
/* Connection                                                          */
/* ------------------------------------------------------------------ */

function connect({ manual = false, hostId = state.settings.activeHostId } = {}) {
  const host = state.settings.hosts.find((entry) => entry.id === hostId);
  if (!host?.token) {
    if (activeHost()?.id === hostId) showGate();
    return;
  }
  const current = connectionFor(host.id);
  if (!manual && current.rpc && (current.status === "connecting" || current.status === "ready")) {
    if (activeHost()?.id === host.id) {
      state.host = host;
      state.rpc = current.rpc;
      setConnection(current.status, current.message);
    }
    return;
  }
  clearTimeout(current.reconnectTimer);
  current.reconnectTimer = null;
  if (manual) current.reconnectAttempt = 0;
  current.rpc?.close();

  const rpc = new RpcClient({ url: wsUrlFor(host.url), token: host.token });
  current.rpc = rpc;
  current.status = "connecting";
  current.message = "";
  if (activeHost()?.id === host.id) {
    state.host = host;
    state.rpc = rpc;
    closeApproval();
    state.pending = [];
    setConnection("connecting");
  }
  renderHostList();

  rpc.addEventListener("status", (event) => {
    if (connectionFor(host.id).rpc !== rpc) return;
    const detail = event.detail;
    const isActive = activeHost()?.id === host.id;
    if (detail.state === "connecting") {
      current.status = "connecting";
      current.message = "";
      if (isActive) setConnection("connecting");
    }
    if (detail.state === "ready") {
      current.status = "ready";
      current.message = "";
      renderHostList();
      if (isActive) {
        hideGate();
        setConnection("ready");
        onReady(host.id).catch((error) => toast(error.message, "bad"));
      }
    }
    if (detail.state === "error") {
      current.status = "error";
      current.message = detail.message || "连接失败";
      renderHostList();
      if (isActive) setConnection("error", current.message);
      scheduleReconnect(host.id);
    }
    if (detail.state === "closed") {
      if (detail.code === 4001) {
        current.status = "error";
        current.message = "Token 无效或已过期";
        renderHostList();
        if (isActive) {
          setConnection("offline", current.message);
          showGate("Token 无效或已过期，请在主机终端重新获取。");
        }
        return;
      }
      current.status = "offline";
      current.message = detail.reason || "连接已断开";
      renderHostList();
      if (isActive) setConnection("offline", current.message);
      scheduleReconnect(host.id);
    }
  });

  rpc.addEventListener("notification", (event) => {
    if (connectionFor(host.id).rpc !== rpc) return;
    if (activeHost()?.id === host.id) {
      handleNotification(event.detail);
    } else if (event.detail.method === "thread/status/changed") {
      ensureHostRuntime(host.id).activeThreads.set(event.detail.params.threadId, event.detail.params.status);
    }
  });
  rpc.addEventListener("server-request", (event) => {
    if (connectionFor(host.id).rpc !== rpc) return;
    if (activeHost()?.id === host.id) {
      enqueueServerRequest(event.detail);
    } else {
      const runtime = ensureHostRuntime(host.id);
      runtime.pending.push(event.detail);
      renderHostList();
      toast(`${host.name || hostNameFromUrl(host.url)} 有一个请求等待确认`, "bad");
    }
  });
  rpc.connect();
}

async function onReady(hostId = activeHost()?.id) {
  const connection = connectionFor(hostId);
  if (activeHost()?.id !== hostId || connection.status !== "ready" || !connection.rpc) return;
  state.info = connection.rpc.info;
  connection.reconnectAttempt = 0;
  state.booted = true;
  updateSettingsStatus();

  try {
    state.health = await fetch(apiUrlFor(activeHost()?.url || location.origin, "/api/health")).then((response) => response.json());
  } catch {
    state.health = null;
  }
  if (activeHost()?.id !== hostId) return;
  if (!state.settings.cwd) {
    state.settings.cwd = state.health?.cwd || state.thread?.cwd || "";
    saveSettings();
  }
  updateSettingsStatus();

  await Promise.allSettled([loadModels(hostId), loadThreads(hostId)]);
  if (activeHost()?.id !== hostId) return;
  startMetricsPolling(hostId);
  loadLibrary(hostId, { silent: true }).catch(() => {});
  updateComposerMeta();
  renderHostList();
  if (els.settingsDialog.open) loadHostConfig().catch(() => {});

  const last = state.settings.lastThreadId;
  const exists = last && state.threads.some((thread) => thread.id === last);
  if (exists) {
    await openThread(last, { silent: true });
  } else {
    showNewChat();
  }
}

function scheduleReconnect(hostId) {
  const host = state.settings.hosts.find((entry) => entry.id === hostId);
  if (!host?.token) return;
  const connection = connectionFor(hostId);
  clearTimeout(connection.reconnectTimer);
  const attempt = Math.min(connection.reconnectAttempt += 1, 6);
  const delay = Math.min(1000 * 2 ** (attempt - 1), 12000);
  if (activeHost()?.id === hostId) {
    els.offlineText.textContent = `连接已断开，${Math.round(delay / 1000)} 秒后重试…`;
  }
  connection.reconnectTimer = setTimeout(() => {
    connect({ hostId, manual: true });
  }, delay);
}

function setConnection(kind, message = "") {
  if (kind !== "ready" && state.metricsHostId) stopMetricsPolling();
  state.connection = kind;
  const map = {
    idle: { dot: "", label: "未连接", sub: "点击配置", mini: "离线" },
    connecting: { dot: "warn", label: "正在连接", sub: "握手与同步中…", mini: "连接中…" },
    ready: { dot: "ok", label: "已连接", sub: serverLabel(), mini: serverLabel() },
    offline: { dot: "bad", label: "连接断开", sub: message || "正在重连…", mini: "离线" },
    error: { dot: "bad", label: "连接错误", sub: message || "请检查主机", mini: "错误" },
  };
  const view = map[kind] || map.idle;
  els.connDot.className = `dot ${view.dot}`;
  els.connLabel.textContent = view.label;
  els.connSub.textContent = view.sub;
  const miniDot = els.connMini.querySelector(".dot");
  miniDot.className = `dot ${view.dot}`;
  els.connMini.querySelector("span:last-child").textContent = view.mini;

  const offline = kind !== "ready";
  els.offlineBanner.classList.toggle("hidden", !offline || kind === "idle");
  if (offline && message) els.offlineText.textContent = message;
  els.sendBtn.disabled = offline;

  els.setConnDot.className = `dot ${view.dot}`;
  els.setConnName.textContent = view.label;
  els.setConnMeta.textContent = kind === "ready"
    ? `${state.host?.name || state.health?.serverName || "主机"} · ${state.health?.cwd || state.settings.cwd || ""}`
    : view.sub;
  renderHostList();
  updateRunPill();
}

function serverLabel() {
  return state.host?.name || state.health?.serverName || state.info?.platformOs || "Codex 主机";
}

function updateSettingsStatus() {
  if (state.connection === "ready") setConnection("ready");
}

/* ------------------------------------------------------------------ */
/* Data loading                                                        */
/* ------------------------------------------------------------------ */

async function loadModels(hostId = activeHost()?.id) {
  const rpc = connectionFor(hostId).rpc;
  if (!rpc) return;
  try {
    const response = await rpc.request("model/list", { limit: 100 });
    if (activeHost()?.id !== hostId) return;
    state.models = (response.data || []).filter((model) => !model.hidden);
    if (!state.settings.model) {
      const fallback = state.models.find((model) => model.isDefault) || state.models[0];
      if (fallback) state.settings.model = fallback.model;
    }
    populateModelSelects();
    updateModelChip();
    saveSettings();
  } catch (error) {
    console.warn("model/list failed", error);
  }
}

async function loadThreads(hostId = activeHost()?.id) {
  const rpc = connectionFor(hostId).rpc;
  if (!rpc) return;
  try {
    const response = await rpc.request("thread/list", {
      limit: 80,
      sortKey: "updated_at",
      sortDirection: "desc",
    });
    if (activeHost()?.id !== hostId) return;
    state.threads = response.data || [];
    renderSidebar();
    scheduleThreadPrefetch(hostId, state.threads);
  } catch (error) {
    toast(`加载会话失败：${error.message}`, "bad");
  }
}

function refreshThreads() {
  const hostId = activeHost()?.id;
  clearTimeout(state.refreshingThreads);
  state.refreshingThreads = setTimeout(() => {
    if (activeHost()?.id === hostId && state.connection === "ready") loadThreads(hostId);
  }, 700);
}

function scheduleThreadPrefetch(hostId, threads) {
  const runtime = ensureHostRuntime(hostId);
  const token = ++runtime.prefetchToken;
  const ids = threads.map((thread) => thread.id);
  const lastThreadId = activeHost()?.id === hostId ? state.settings.lastThreadId : null;
  const queue = [...new Set([lastThreadId, ...ids].filter(Boolean))];
  setTimeout(() => runThreadPrefetch(hostId, queue, token), 150);
}

async function runThreadPrefetch(hostId, queue, token) {
  const runtime = ensureHostRuntime(hostId);
  let cursor = 0;
  const worker = async () => {
    while (cursor < queue.length && runtime.prefetchToken === token) {
      const threadId = queue[cursor++];
      const cached = runtime.threadCache.get(threadId);
      if (cached && Date.now() - cached.loadedAt < 30000) continue;
      try {
        await fetchThreadSnapshot(hostId, threadId, THREAD_PREFETCH_TURNS);
      } catch {
        // A single unavailable session should not stop preloading the rest.
      }
      await new Promise((resolve) => setTimeout(resolve, 30));
    }
  };
  await Promise.all(Array.from({ length: THREAD_PREFETCH_CONCURRENCY }, worker));
}

function fetchThreadSnapshot(hostId, threadId, limit = THREAD_HISTORY_LIMIT) {
  const runtime = ensureHostRuntime(hostId);
  const loadKey = `${threadId}:${limit}`;
  const existing = runtime.threadPrefetching.get(loadKey);
  if (existing) return existing;
  const rpc = connectionFor(hostId).rpc;
  if (!rpc) return Promise.reject(new Error("not connected"));
  const promise = Promise.all([
    rpc.request("thread/read", { threadId, includeTurns: false }),
    rpc.request("thread/turns/list", {
      threadId,
      limit,
      sortDirection: "desc",
      itemsView: limit >= THREAD_HISTORY_LIMIT ? "full" : "summary",
    }),
  ]).then(([read, page]) => {
    const snapshot = {
      thread: read.thread,
      turns: (page.data || []).slice().reverse(),
      loadedAt: Date.now(),
      historyLimit: limit,
    };
    const previous = runtime.threadCache.get(threadId);
    if (previous && (previous.historyLimit || 0) > limit) return previous;
    runtime.threadCache.set(threadId, snapshot);
    return snapshot;
  }).finally(() => {
    runtime.threadPrefetching.delete(loadKey);
  });
  runtime.threadPrefetching.set(loadKey, promise);
  return promise;
}

function applyThreadSnapshot(hostId, snapshot) {
  if (activeHost()?.id !== hostId) return;
  state.thread = snapshot.thread;
  state.turns = snapshot.turns.map((turn) => ({ ...turn, items: turn.items || [] }));
  state.activeTurnId = state.turns.find((turn) => turn.status === "inProgress")?.id || null;
  state.threadReadOnly = true;
  state.resumedThreadId = null;
  state.threadBlockedReason = threadIsActive(state.thread)
    ? "这个会话正在另一台设备上运行。当前只显示历史，结束后可重新尝试继续。"
    : "";
  if (snapshot.thread.cwd) state.settings.cwd = snapshot.thread.cwd;
  state.settings.lastThreadId = snapshot.thread.id;
  saveSettings();
  renderTimeline();
  updateHeader();
  updateComposerMeta();
  updateThreadNotice();
  renderSidebar();
  closeDrawer();
}

async function openThread(threadId, { silent = false } = {}) {
  if (!threadId || state.connection !== "ready") return;
  if (!silent) closeDrawer();
  const hostId = activeHost()?.id;
  const runtime = ensureHostRuntime(hostId);
  const cached = runtime.threadCache.get(threadId);
  try {
    if (cached) {
      applyThreadSnapshot(hostId, cached);
      if ((cached.historyLimit || 0) < THREAD_HISTORY_LIMIT || Date.now() - cached.loadedAt > 15000) {
        fetchThreadSnapshot(hostId, threadId, THREAD_HISTORY_LIMIT)
          .then((snapshot) => {
            if (activeHost()?.id === hostId && state.thread?.id === threadId) {
              applyThreadSnapshot(hostId, snapshot);
            }
          })
          .catch(() => {});
      }
      return;
    }
    const snapshot = await fetchThreadSnapshot(hostId, threadId);
    applyThreadSnapshot(hostId, snapshot);
  } catch (error) {
    if (!silent) toast(`打开会话失败：${error.message}`, "bad");
  }
}

function showNewChat() {
  state.thread = null;
  state.turns = [];
  state.threadReadOnly = false;
  state.resumedThreadId = null;
  state.threadBlockedReason = "";
  state.itemEls.clear();
  state.activeTurnId = null;
  state.settings.lastThreadId = null;
  saveSettings();
  renderTimeline();
  updateHeader();
  updateThreadNotice();
  renderSidebar();
  closeDrawer();
  els.input.focus();
}

async function resumeThreadForWrite(threadId = state.thread?.id) {
  if (!threadId || state.connection !== "ready") return false;
  const hostId = activeHost()?.id;
  const rpc = connectionFor(hostId).rpc;
  if (!rpc) return false;
  try {
    const response = await rpc.request("thread/resume", { threadId });
    if (activeHost()?.id !== hostId) return false;
    state.thread = { ...state.thread, ...response.thread };
    state.threadReadOnly = false;
    state.resumedThreadId = threadId;
    state.threadBlockedReason = "";
    if (response.model) state.settings.model = response.model;
    if (response.reasoningEffort) state.settings.effort = response.reasoningEffort;
    if (typeof response.approvalPolicy === "string") state.settings.approvalPolicy = response.approvalPolicy;
    if (response.cwd) state.settings.cwd = response.cwd;
    updateHeader();
    updateComposerMeta();
    updateThreadNotice();
    updateRunPill();
    return true;
  } catch (error) {
    if (activeHost()?.id !== hostId) return false;
    const blocked = /already running|already active|open elsewhere|different rollout path|cannot resume/i.test(error.message);
    state.threadBlockedReason = blocked
      ? "这个会话正在桌面 Codex、终端或其他设备中运行。结束那边的任务后再点“重新尝试”。"
      : "";
    updateThreadNotice();
    updateRunPill();
    toast(blocked ? state.threadBlockedReason : error.message, "bad");
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* Sending                                                             */
/* ------------------------------------------------------------------ */

async function sendMessage() {
  const text = els.input.value.trim();
  if ((!text && state.attachments.length === 0) || state.sending) return;
  if (state.connection !== "ready") {
    toast("还没有连接主机", "bad");
    return;
  }
  const hostId = activeHost()?.id;
  const rpc = connectionFor(hostId).rpc;
  const runtime = ensureHostRuntime(hostId);
  if (!rpc) return;
  if (state.thread && state.resumedThreadId !== state.thread.id) {
    const resumed = await resumeThreadForWrite(state.thread.id);
    if (!resumed) return;
  }

  state.sending = true;
  updateRunPill();
  els.sendBtn.disabled = true;

  try {
    const uploads = [];
    for (const attachment of state.attachments) {
      const path = await uploadAttachment(attachment, rpc, state.info);
      state.imagePreview.set(path, attachment.dataUrl);
      uploads.push(path);
    }
    if (activeHost()?.id !== hostId) return;

    if (!state.thread) {
      const response = await rpc.request("thread/start", {
        cwd: state.settings.cwd || state.health?.cwd || undefined,
        model: state.settings.model || undefined,
        approvalPolicy: state.settings.approvalPolicy,
        sandbox: state.settings.sandbox,
      });
      state.thread = response.thread;
      state.turns = [];
      state.resumedThreadId = response.thread.id;
      state.threadReadOnly = false;
      state.threadBlockedReason = "";
      state.itemEls.clear();
      state.settings.lastThreadId = response.thread.id;
      if (response.cwd) state.settings.cwd = response.cwd;
      saveSettings();
      renderTimeline();
      updateHeader();
      refreshThreads();
    }
    if (activeHost()?.id !== hostId) return;

    const input = [];
    if (text) input.push({ type: "text", text, text_elements: [] });
    for (const path of uploads) input.push({ type: "localImage", path });

    els.input.value = "";
    resizeInput();
    state.attachments = [];
    renderAttachments();

    const response = await rpc.request("turn/start", {
      threadId: state.thread.id,
      input,
      model: state.settings.model || undefined,
      effort: state.settings.effort || undefined,
    });
    if (!state.thread.preview && text) state.thread.preview = text;
    ensureTurn(response.turn);
    state.activeTurnId = response.turn.id;
    updateHeader();
    updateRunPill();
    updateThinkingIndicator();
    scrollToBottom();
  } catch (error) {
    toast(error.message, "bad");
  } finally {
    runtime.sending = false;
    if (activeHost()?.id === hostId) {
      state.sending = false;
      els.sendBtn.disabled = state.connection !== "ready";
      updateRunPill();
    }
  }
}

async function uploadAttachment(attachment, rpc, info) {
  const home = info?.codexHome;
  if (!home) throw new Error("主机未提供 codexHome，无法上传图片");
  const directory = `${home.replace(/\/$/, "")}/attachments`;
  await rpc.request("fs/createDirectory", { path: directory, recursive: true }).catch(() => {});
  const base64 = attachment.dataUrl.split(",")[1] || "";
  const path = `${directory}/codex-pad-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${attachment.ext}`;
  await rpc.request("fs/writeFile", { path, dataBase64: base64 });
  return path;
}

async function stopTurn() {
  if (!state.thread || !state.activeTurnId) return;
  try {
    await state.rpc.request("turn/interrupt", {
      threadId: state.thread.id,
      turnId: state.activeTurnId,
    });
    toast("正在停止…");
  } catch (error) {
    toast(error.message, "bad");
  }
}

/* ------------------------------------------------------------------ */
/* Notifications                                                       */
/* ------------------------------------------------------------------ */

function handleNotification(message) {
  const { method, params } = message;

  if (method === "thread/started") {
    const thread = params.thread;
    if (state.thread && thread.id === state.thread.id) state.thread = { ...state.thread, ...thread };
    refreshThreads();
    return;
  }
  if (method === "thread/name/updated") {
    if (state.thread && state.thread.id === params.threadId && params.threadName) {
      state.thread.name = params.threadName;
      updateHeader();
      renderSidebar();
    }
    return;
  }
  if (method === "thread/status/changed") {
    state.activeThreads.set(params.threadId, params.status);
    if (state.thread && state.thread.id === params.threadId) {
      state.thread.status = params.status;
      updateRunPill();
      updateHeader();
    }
    renderSidebar();
    return;
  }
  if (method === "turn/started") {
    if (!isCurrent(params.threadId)) return;
    ensureTurn(params.turn);
    state.activeTurnId = params.turn.id;
    updateRunPill();
    updateThinkingIndicator();
    scrollToBottom();
    return;
  }
  if (method === "turn/completed") {
    if (!isCurrent(params.threadId)) return;
    mergeTurn(params.turn);
    if (state.activeTurnId === params.turn.id) state.activeTurnId = null;
    if (state.thread && !state.thread.name) {
      const lastUser = [...state.turns].reverse()
        .flatMap((turn) => turn.items || [])
        .find((item) => item.type === "userMessage");
      const preview = (lastUser?.content || []).find((part) => part.type === "text")?.text;
      if (preview) state.thread.preview = preview;
      updateHeader();
    }
    updateRunPill();
    updateThinkingIndicator();
    scrollToBottom();
    refreshThreads();
    return;
  }
  if (method === "thread/closed" || method === "thread/archived" || method === "thread/deleted") {
    refreshThreads();
    return;
  }
  if (method === "error") {
    if (params.threadId && !isCurrent(params.threadId)) return;
    const text = params.error?.message || "模型请求失败";
    toast(text, "bad");
    if (state.activeTurnId) {
      const turn = state.turns.find((entry) => entry.id === state.activeTurnId);
      if (turn) turn.status = "failed";
      state.activeTurnId = null;
    }
    updateRunPill();
    updateThinkingIndicator();
    return;
  }
  if (method === "warning") {
    toast(params.message || "警告");
    return;
  }
  if (method === "serverRequest/resolved") {
    removeResolvedRequest(params);
    return;
  }

  if (params?.threadId && !isCurrent(params.threadId)) return;

  switch (method) {
    case "item/started":
      upsertItem({ ...params.item, __streaming: params.item.type === "agentMessage" }, params.turnId);
      break;
    case "item/completed":
      upsertItem({ ...params.item, __streaming: false }, params.turnId);
      break;
    case "item/agentMessage/delta": {
      const entry = ensureStreamingItem(params.itemId, params.turnId, "agentMessage");
      entry.item.text = (entry.item.text || "") + params.delta;
      paintStreamingText(entry);
      if (isVisibleFinalAnswer(entry.item)) hideTurnTransitions(params.turnId);
      updateThinkingIndicator();
      maybeScroll();
      break;
    }
    case "item/commandExecution/outputDelta": {
      const entry = ensureStreamingItem(params.itemId, params.turnId, "commandExecution");
      entry.item.aggregatedOutput = (entry.item.aggregatedOutput || "") + params.delta;
      paintStreamingOutput(entry);
      maybeScroll();
      break;
    }
    case "item/reasoning/summaryTextDelta": {
      const entry = ensureStreamingItem(params.itemId, params.turnId, "reasoning");
      entry.item.summary = entry.item.summary || [];
      const index = params.summaryIndex || 0;
      entry.item.summary[index] = (entry.item.summary[index] || "") + params.delta;
      paintStreamingReasoning(entry);
      break;
    }
    case "item/reasoning/textDelta": {
      const entry = ensureStreamingItem(params.itemId, params.turnId, "reasoning");
      entry.item.content = entry.item.content || [];
      const index = params.contentIndex || 0;
      entry.item.content[index] = (entry.item.content[index] || "") + params.delta;
      paintStreamingReasoning(entry);
      break;
    }
    case "item/plan/delta": {
      const entry = ensureStreamingItem(params.itemId, params.turnId, "plan");
      entry.item.text = (entry.item.text || "") + params.delta;
      paintStreamingPlan(entry);
      break;
    }
    case "turn/plan/updated":
      if (params.explanation) toast(params.explanation);
      break;
    default:
      break;
  }
  updateThinkingIndicator();
}

function isCurrent(threadId) {
  return state.thread && threadId === state.thread.id;
}

function ensureTurn(turn) {
  let existing = state.turns.find((entry) => entry.id === turn.id);
  if (!existing) {
    existing = { ...turn, items: turn.items || [] };
    state.turns.push(existing);
    ensureTurnElement(existing);
  } else {
    existing.status = turn.status;
  }
  return existing;
}

function mergeTurn(turn) {
  const existing = ensureTurn(turn);
  existing.status = turn.status;
  existing.error = turn.error;
  for (const item of turn.items || []) upsertItem({ ...item, __streaming: false }, turn.id);
  hideTurnTransitions(turn.id);
  paintTurnStatus(existing);
}

function ensureStreamingItem(itemId, turnId, type) {
  let entry = state.itemEls.get(itemId);
  if (!entry) {
    const item = { id: itemId, type, text: "", aggregatedOutput: "", summary: [], content: [], __streaming: true };
    upsertItem(item, turnId);
    entry = state.itemEls.get(itemId);
  }
  return entry;
}

function upsertItem(item, turnId) {
  const existing = state.itemEls.get(item.id);
  if (existing) {
    existing.item = item;
    if (!paintItem(existing)) paintProcessItem(existing);
    if (isVisibleFinalAnswer(item)) hideTurnTransitions(turnId);
    return existing;
  }
  const entry = { item, turnId, el: document.createElement("div") };
  state.itemEls.set(item.id, entry);
  const turnEl = ensureTurnElement({ id: turnId });
  if (isProcessItem(item)) appendProcessItem(turnEl, entry);
  else if (isVisibleChatItem(item, turnId)) {
    paintItem(entry);
    turnEl.appendChild(entry.el);
  } else entry.el.classList.add("hidden");
  if (isVisibleFinalAnswer(item)) hideTurnTransitions(turnId);
  maybeScroll();
  return entry;
}

/* ------------------------------------------------------------------ */
/* Rendering: timeline                                                 */
/* ------------------------------------------------------------------ */

function renderTimeline() {
  els.timeline.innerHTML = "";
  state.itemEls.clear();
  updateScrollButton();

  if (!state.thread) {
    els.timeline.appendChild(renderIntro());
    updateThinkingIndicator();
    return;
  }
  if (state.turns.length === 0) {
    els.timeline.appendChild(renderIntro({ compact: true }));
    updateThinkingIndicator();
    return;
  }
  for (const turn of state.turns) {
    const turnEl = document.createElement("div");
    turnEl.className = "turn";
    turnEl.dataset.turnId = turn.id;
    for (const item of turn.items) {
      const element = renderItemEl(item, turn.id, turnEl);
      if (element) turnEl.appendChild(element);
    }
    els.timeline.appendChild(turnEl);
    hideTurnTransitions(turn.id);
  }
  updateThinkingIndicator();
  scrollToBottom(true);
}

function renderIntro({ compact = false } = {}) {
  const intro = document.createElement("div");
  intro.className = "intro";
  intro.innerHTML = `
    <div class="intro-hero">
      <svg class="intro-logo"><use href="#i-logo" /></svg>
      <div>
        <h2>随身指挥 Codex</h2>
        <p>${compact ? "这个会话还没有消息。" : "连接你的 Mac，让 Codex 读写代码、运行命令、修 bug。所有操作都在主机上执行。"}</p>
      </div>
    </div>
    <div class="prompt-grid">
      <button class="prompt-card" data-prompt="看看当前项目，告诉我它是做什么的，以及怎么运行。"><strong>了解这个项目</strong><span>阅读代码并给出概览</span></button>
      <button class="prompt-card" data-prompt="运行测试，找出失败原因并修复它们。"><strong>修好失败的测试</strong><span>运行、定位、修复、复跑</span></button>
      <button class="prompt-card" data-prompt="帮我实现一个新功能："><strong>实现一个功能</strong><span>从需求到可运行代码</span></button>
      <button class="prompt-card" data-prompt="审查最近的改动，指出潜在 bug 和风险。"><strong>审查改动</strong><span>代码 review 与风险提示</span></button>
    </div>`;
  intro.addEventListener("click", (event) => {
    const card = event.target.closest("[data-prompt]");
    if (!card) return;
    els.input.value = card.dataset.prompt;
    resizeInput();
    els.input.focus();
    els.input.setSelectionRange(els.input.value.length, els.input.value.length);
  });
  return intro;
}

function ensureTurnElement(turn) {
  let turnEl = els.timeline.querySelector(`.turn[data-turn-id="${CSS.escape(turn.id)}"]`);
  if (turnEl) return turnEl;
  els.timeline.querySelector(".intro")?.remove();
  turnEl = document.createElement("div");
  turnEl.className = "turn";
  turnEl.dataset.turnId = turn.id;
  els.timeline.appendChild(turnEl);
  return turnEl;
}

function renderItemEl(item, turnId, turnEl) {
  const entry = { item, turnId, el: document.createElement("div") };
  state.itemEls.set(item.id, entry);
  if (isProcessItem(item)) {
    appendProcessItem(turnEl, entry);
    return null;
  }
  if (!isVisibleChatItem(item, turnId)) return null;
  paintItem(entry);
  return entry.el;
}

function paintItem(entry) {
  const { item } = entry;
  entry.el.innerHTML = "";
  entry.el.className = "item";

  if (!isVisibleChatItem(item, entry.turnId)) {
    entry.el.classList.add("hidden");
    return false;
  }

  switch (item.type) {
    case "userMessage": paintUser(entry); break;
    case "agentMessage": paintAgent(entry); break;
    default:
      entry.el.classList.add("hidden");
      return false;
  }
  return true;
}

function isVisibleChatItem(item, turnId) {
  if (item.type === "userMessage") return true;
  if (item.type !== "agentMessage") return false;
  return item.phase === "final_answer";
}

function isVisibleFinalAnswer(item) {
  return item.type === "agentMessage" &&
    item.phase === "final_answer" &&
    Boolean(String(item.text || "").trim());
}

function turnHasVisibleFinalAnswer(turnId) {
  for (const entry of state.itemEls.values()) {
    if (entry.turnId === turnId && isVisibleFinalAnswer(entry.item)) return true;
  }
  return false;
}

function hideTurnTransitions(turnId) {
  updateProcessSummary(els.timeline.querySelector(`.turn[data-turn-id="${CSS.escape(turnId)}"]`));
}

function isProcessItem(item) {
  if (item.type === "agentMessage") return item.phase !== "final_answer";
  return [
    "commandExecution",
    "fileChange",
    "plan",
    "mcpToolCall",
    "dynamicToolCall",
    "webSearch",
    "error",
  ].includes(item.type);
}

function ensureProcessCard(turnEl) {
  let card = turnEl?.querySelector(".process-card");
  if (card) return card;
  card = document.createElement("details");
  card.className = "process-card";
  card.open = false;
  card.innerHTML = `
    <summary>
      <svg class="icon"><use href="#i-brain" /></svg>
      <strong>执行过程</strong>
      <span class="process-summary">准备中…</span>
      <svg class="icon process-chevron"><use href="#i-chevron" /></svg>
    </summary>
    <div class="process-steps"></div>`;
  const finalMessage = turnEl?.querySelector(".msg-final");
  if (finalMessage) turnEl.insertBefore(card, finalMessage);
  else turnEl?.appendChild(card);
  return card;
}

function appendProcessItem(turnEl, entry) {
  if (!turnEl) return;
  const card = ensureProcessCard(turnEl);
  const steps = card.querySelector(".process-steps");
  entry.el.className = "process-step";
  steps.appendChild(entry.el);
  paintProcessItem(entry);
  updateProcessSummary(turnEl);
}

function paintProcessItem(entry) {
  const view = processItemView(entry.item);
  if (!view) {
    entry.el.classList.add("hidden");
    return;
  }
  entry.el.className = `process-step${view.kind === "error" ? " error" : ""}`;
  entry.el.innerHTML = `
    <svg class="icon"><use href="${view.icon}" /></svg>
    <div class="process-step-copy"><strong>${esc(view.label)}</strong>${view.html}</div>
    <span class="process-step-status">${esc(view.status || "")}</span>`;
  updateProcessSummary(entry.el.closest(".turn"));
}

function processItemView(item) {
  if (item.type === "agentMessage") {
    return {
      kind: "progress",
      icon: "#i-spark",
      label: "进度",
      html: `<span>${esc(item.text || "正在处理…")}</span>`,
    };
  }
  if (item.type === "commandExecution") {
    const status = commandStatus(item);
    return {
      kind: "command",
      icon: "#i-terminal",
      label: "命令",
      html: `<code>${esc(String(item.command || "执行命令").slice(0, 220))}</code>`,
      status: status.label,
    };
  }
  if (item.type === "fileChange") {
    return {
      kind: "file",
      icon: "#i-file",
      label: "文件变更",
      html: `<span>修改 ${(item.changes || []).length} 个文件</span>`,
      status: "完成",
    };
  }
  if (item.type === "plan") {
    return {
      kind: "plan",
      icon: "#i-check",
      label: "计划",
      html: `<span>${esc(String(item.text || "").slice(0, 260))}</span>`,
    };
  }
  if (item.type === "webSearch") {
    return {
      kind: "search",
      icon: "#i-search",
      label: "搜索",
      html: `<span>${esc(item.query || item.action?.query || "网页搜索")}</span>`,
    };
  }
  if (item.type === "error") {
    return {
      kind: "error",
      icon: "#i-alert",
      label: "错误",
      html: `<span>${esc(item.message || "执行过程中出现错误")}</span>`,
    };
  }
  return {
    kind: "tool",
    icon: "#i-spark",
    label: "工具",
    html: `<span>${esc(item.tool || item.server || item.type)}</span>`,
  };
}

function updateProcessSummary(turnEl) {
  const card = turnEl?.querySelector(".process-card");
  if (!card) return;
  const steps = [...card.querySelectorAll(".process-step:not(.hidden)")];
  const summary = card.querySelector(".process-summary");
  if (summary) {
    const latest = steps.at(-1)?.querySelector(".process-step-copy span, .process-step-copy code")?.textContent || "";
    summary.textContent = `${steps.length} 个步骤${latest ? ` · ${latest.slice(0, 54)}` : ""}`;
  }
}

function paintUser(entry) {
  const { item } = entry;
  entry.el.className = "item msg-user";
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  const text = (item.content || [])
    .map((part) => {
      if (part.type === "text") return part.text;
      if (part.type === "mention") return `@${part.name}`;
      if (part.type === "skill") return `/${part.name}`;
      return "";
    })
    .join("");
  bubble.textContent = text;
  const images = (item.content || []).filter((part) => part.type === "localImage" || part.type === "image");
  if (images.length) {
    const strip = document.createElement("div");
    strip.className = "msg-attachments";
    for (const image of images) {
      const preview = image.path ? state.imagePreview.get(image.path) : image.url;
      if (preview) {
        const img = document.createElement("img");
        img.src = preview;
        img.alt = "附件";
        strip.appendChild(img);
      }
    }
    if (strip.children.length) bubble.appendChild(strip);
  }
  entry.el.appendChild(bubble);
}

function paintAgent(entry) {
  const { item } = entry;
  entry.el.className = `item msg-assistant${item.phase === "final_answer" ? " msg-final" : ""}`;
  const body = document.createElement("div");
  body.className = "assistant-body";
  const md = document.createElement("div");
  md.className = "md";
  if (item.__streaming) {
    md.classList.add("streaming");
    md.textContent = item.text || "";
  } else {
    md.innerHTML = renderMarkdown(item.text || "");
  }
  body.appendChild(md);
  entry.el.appendChild(body);
  hydrateLocalMedia(md);
}

async function hydrateLocalMedia(root) {
  const host = activeHost();
  if (!host?.token) return;
  for (const node of root.querySelectorAll("[data-local-media-path]")) {
    const figure = node.closest(".chat-media");
    const mediaPath = node.dataset.localMediaPath || "";
    if (!mediaPath || node.dataset.mediaLoaded === "true") continue;
    figure?.classList.add("loading");
    try {
      const cacheKey = `${host.id}:${mediaPath}`;
      let objectUrl = localMediaCache.get(cacheKey);
      if (!objectUrl) {
        objectUrl = await fetch(apiUrlFor(host.url, `/api/media?path=${encodeURIComponent(mediaPath)}`), {
          headers: { "x-codexpad-token": host.token },
        }).then(async (response) => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          return URL.createObjectURL(await response.blob());
        });
        localMediaCache.set(cacheKey, objectUrl);
      }
      node.src = objectUrl;
      node.dataset.mediaLoaded = "true";
      figure?.classList.remove("loading");
      figure?.classList.add("ready");
      if (node.tagName === "VIDEO") node.load();
    } catch {
      if (node.dataset.mediaLoaded === "true") continue;
      figure?.classList.remove("loading");
      figure?.classList.add("failed");
      if (figure && !figure.querySelector(".media-error")) {
        const error = document.createElement("div");
        error.className = "media-error";
        error.textContent = "媒体加载失败";
        figure.appendChild(error);
      }
    }
  }
}

function paintReasoning(entry) {
  const { item } = entry;
  entry.el.className = "item";
  const summary = (item.summary || []).filter(Boolean).join("\n\n");
  const content = (item.content || []).filter(Boolean).join("\n\n");
  const body = summary || content || "正在思考…";
  const details = document.createElement("details");
  details.className = "reasoning";
  if (item.__streaming) details.open = true;
  details.innerHTML = `
    <summary>
      <svg class="icon"><use href="#i-brain" /></svg>
      <span>思考过程</span>
      <svg class="icon chev"><use href="#i-chevron" /></svg>
    </summary>
    <pre class="reason-text">${esc(body)}</pre>`;
  entry.el.appendChild(details);
}

function commandStatus(item) {
  if (item.status === "inProgress" || item.status === "running") return { cls: "running", label: "运行中" };
  if (item.status === "failed" || item.exitCode > 0) return { cls: "failed", label: "失败" };
  if (item.status === "declined") return { cls: "declined", label: "已拒绝" };
  return { cls: "completed", label: "完成" };
}

function paintCommand(entry) {
  const { item } = entry;
  entry.el.className = "item";
  const status = commandStatus(item);
  const output = item.aggregatedOutput || item.output || "";
  const command = item.command || "命令";
  const card = document.createElement("details");
  card.className = "card output-card command-card";
  const exitBadge = Number.isFinite(item.exitCode)
    ? `<span class="badge ${item.exitCode === 0 ? "exit-0" : "exit-other"}">退出 ${item.exitCode}</span>`
    : "";
  card.innerHTML = `
    <summary class="card-head">
      <svg class="icon"><use href="#i-terminal" /></svg>
      <span class="card-title">${esc(command)}</span>
      <span class="grow"></span>
      ${exitBadge}
      <span class="command-status-label">${status.label}</span>
      <span class="status-dot ${status.cls}" title="${status.label}"></span>
      <svg class="icon command-chevron"><use href="#i-chevron" /></svg>
    </summary>
    <div class="command-detail">
      <pre class="command-line">$ ${esc(command)}</pre>
      ${output ? `<pre class="code">${esc(output)}</pre>` : ""}
    </div>`;
  entry.el.appendChild(card);
}

function paintFileChange(entry) {
  const { item } = entry;
  entry.el.className = "item";
  const card = document.createElement("div");
  card.className = "card";
  const files = item.changes || [];
  const rows = files.map((change) => {
    const diff = colorDiff(change.diff || "");
    const kind = typeof change.kind === "string" ? change.kind : change.kind?.type || "edit";
    return `<div class="file-row"><div class="file-name"><svg class="icon" style="width:13px;height:13px"><use href="#i-file" /></svg>${esc(change.path)}<span class="kind">${esc(kind)}</span></div><pre>${diff}</pre></div>`;
  }).join("");
  card.innerHTML = `<div class="card-head"><svg class="icon"><use href="#i-file" /></svg><span class="card-title">文件变更</span><span class="grow"></span><span class="badge">${files.length}</span></div><div class="card-body"><div class="files-list">${rows || '<span class="muted small">无变更内容</span>'}</div></div>`;
  entry.el.appendChild(card);
}

function colorDiff(diff) {
  return esc(diff)
    .split("\n")
    .map((line) => {
      if (line.startsWith("+++") || line.startsWith("---")) return line;
      if (line.startsWith("+")) return `<span style="color:#7ee2b8">${line}</span>`;
      if (line.startsWith("-")) return `<span style="color:#ff9a9a">${line}</span>`;
      if (line.startsWith("@@")) return `<span style="color:#86a9ff">${line}</span>`;
      return line;
    })
    .join("\n");
}

function paintPlan(entry) {
  const { item } = entry;
  entry.el.className = "item";
  const card = document.createElement("div");
  card.className = "card plan-card";
  card.innerHTML = `<div class="card-head"><svg class="icon"><use href="#i-check" /></svg><span class="card-title">计划</span></div><div class="card-body"><div class="md">${renderMarkdown(item.text || "")}</div></div>`;
  entry.el.appendChild(card);
}

function paintMcp(entry) {
  const { item } = entry;
  entry.el.className = "item";
  const status = item.status === "failed" ? "failed" : item.status === "inProgress" ? "running" : "completed";
  const card = document.createElement("div");
  card.className = "card";
  const args = item.arguments ? JSON.stringify(item.arguments, null, 2) : "";
  card.innerHTML = `
    <div class="card-head"><svg class="icon"><use href="#i-spark" /></svg><span class="card-title">${esc(item.server || "MCP")} · ${esc(item.tool || "tool")}</span><span class="grow"></span><span class="status-dot ${status}"></span></div>
    ${args ? `<pre class="code">${esc(args)}</pre>` : ""}`;
  entry.el.appendChild(card);
}

function paintTool(entry) {
  const { item } = entry;
  entry.el.className = "item";
  const card = document.createElement("div");
  card.className = "card";
  const args = item.arguments ? JSON.stringify(item.arguments, null, 2) : "";
  card.innerHTML = `<div class="card-head"><svg class="icon"><use href="#i-spark" /></svg><span class="card-title">${esc(item.tool || "tool")}</span><span class="grow"></span><span class="status-dot ${item.status === "failed" ? "failed" : "completed"}"></span></div>${args ? `<pre class="code">${esc(args)}</pre>` : ""}`;
  entry.el.appendChild(card);
}

function paintWebSearch(entry) {
  const { item } = entry;
  entry.el.className = "item";
  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML = `<div class="card-head"><svg class="icon"><use href="#i-search" /></svg><span class="card-title">网页搜索</span></div><div class="card-body small muted">${esc(item.query || item.action?.query || "")}</div>`;
  entry.el.appendChild(card);
}

function paintError(entry) {
  const { item } = entry;
  entry.el.className = "item";
  const card = document.createElement("div");
  card.className = "card error-card";
  card.innerHTML = `<div class="card-head"><svg class="icon"><use href="#i-alert" /></svg><span class="card-title">出错了</span></div><div class="card-body small">${esc(item.message || JSON.stringify(item))}</div>`;
  entry.el.appendChild(card);
}

function paintGeneric(entry) {
  const { item } = entry;
  entry.el.className = "item";
  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML = `<div class="card-head"><svg class="icon"><use href="#i-spark" /></svg><span class="card-title">${esc(item.type || "item")}</span></div><pre class="code">${esc(JSON.stringify(item, null, 2))}</pre>`;
  entry.el.appendChild(card);
}

function paintStreamingText(entry) {
  if (entry.item.type === "agentMessage" && entry.item.phase !== "final_answer") {
    paintProcessItem(entry);
    return;
  }
  if (!isVisibleChatItem(entry.item, entry.turnId)) return;
  const md = entry.el.querySelector(".md");
  if (!md) return paintAgent(entry);
  md.classList.add("streaming");
  md.textContent = entry.item.text || "";
}

function paintStreamingOutput(entry) {
  if (isProcessItem(entry.item)) {
    paintProcessItem(entry);
    return;
  }
  if (!isVisibleChatItem(entry.item, entry.turnId)) return;
  const pre = entry.el.querySelector("pre.code");
  if (!pre) return paintCommand(entry);
  pre.textContent = entry.item.aggregatedOutput || "";
  const dot = entry.el.querySelector(".status-dot");
  if (dot) dot.className = "status-dot running";
}

function paintStreamingReasoning(entry) {
  if (!isVisibleChatItem(entry.item, entry.turnId)) return;
  const pre = entry.el.querySelector(".reason-text");
  if (!pre) return paintReasoning(entry);
  const body = (entry.item.summary || []).filter(Boolean).join("\n\n") || (entry.item.content || []).filter(Boolean).join("\n\n");
  pre.textContent = body || "正在思考…";
}

function paintStreamingPlan(entry) {
  if (isProcessItem(entry.item)) {
    paintProcessItem(entry);
    return;
  }
  if (!isVisibleChatItem(entry.item, entry.turnId)) return;
  const md = entry.el.querySelector(".md");
  if (!md) return paintPlan(entry);
  md.textContent = entry.item.text || "";
}

function paintTurnStatus() {
  // Turn-level status is reflected through item statuses and the run pill.
}

/* ------------------------------------------------------------------ */
/* Rendering: chrome                                                   */
/* ------------------------------------------------------------------ */

function updateHeader() {
  if (!state.thread) {
    els.threadTitle.textContent = "新会话";
    els.threadSub.textContent = state.settings.cwd || "选择工作区开始";
    return;
  }
  const title = threadTitle(state.thread);
  els.threadTitle.textContent = title;
  const cwd = state.thread.cwd || state.settings.cwd || "";
  els.threadSub.textContent = `${shortPath(cwd)}${state.thread.model ? ` · ${state.thread.model}` : ""}${state.threadReadOnly ? " · 只读预览" : ""}`;
  updateModelChip();
}

function threadIsActive(thread) {
  const status = thread?.status?.type || thread?.status;
  return status === "active" || status === "running" || status === "inProgress";
}

function updateThreadNotice() {
  const blocked = Boolean(state.threadBlockedReason);
  els.threadNotice.classList.toggle("hidden", !blocked);
  els.threadNoticeText.textContent = state.threadBlockedReason;
  els.threadNewBtn.classList.toggle("hidden", !blocked);
  els.threadRetryBtn.classList.toggle("hidden", !blocked);
  if (blocked) els.input.placeholder = "会话正在其他设备运行，暂时只能查看历史";
  else els.input.placeholder = "让 Codex 构建、修复或解释…";
}

function threadTitle(thread) {
  if (!thread) return "新会话";
  if (thread.name) return thread.name;
  if (thread.preview?.trim()) return thread.preview.split("\n")[0].slice(0, 80);
  return "未命名会话";
}

function updateModelChip() {
  const model = state.models.find((entry) => entry.model === state.settings.model);
  const label = model?.displayName || state.settings.model || "默认模型";
  els.modelChipText.textContent = state.settings.effort ? `${label} · ${effortLabel(state.settings.effort)}` : label;
  updateComposerMeta();
}

function updateComposerMeta() {
  const cwd = state.thread?.cwd || state.settings.cwd || state.health?.cwd || "";
  els.cwdChip.querySelector("span").textContent = cwd ? shortPath(cwd) : "工作区";
  els.approvalChip.querySelector("span").textContent = approvalLabel(state.settings.approvalPolicy);
  els.sandboxChip.querySelector("span").textContent = sandboxLabel(state.settings.sandbox);
}

function updateRunPill() {
  const running = Boolean(state.activeTurnId) || state.sending;
  els.runPill.classList.toggle("hidden", !running);
  els.runPill.querySelector("span:last-child").textContent = state.sending ? "发送中" : "工作中";
  els.sendBtn.classList.toggle("stop", Boolean(state.activeTurnId) && !state.sending);
  els.sendBtn.innerHTML = `<svg class="icon"><use href="${state.activeTurnId && !state.sending ? "#i-stop" : "#i-send"}" /></svg>`;
  els.sendBtn.disabled = Boolean(state.threadBlockedReason) || state.sending || (state.connection !== "ready" && !state.activeTurnId);
}

function updateThinkingIndicator() {
  const turnId = state.activeTurnId;
  const turn = turnId ? state.turns.find((entry) => entry.id === turnId) : null;
  const busyStatus = !turn || !["completed", "failed", "interrupted"].includes(turn.status);
  const shouldShow =
    Boolean(turnId) &&
    !state.threadReadOnly &&
    state.connection === "ready" &&
    busyStatus &&
    !turnHasVisibleFinalAnswer(turnId);
  let indicator = $("#thinkingIndicator");
  if (!shouldShow) {
    indicator?.remove();
    return;
  }
  if (!indicator) {
    indicator = document.createElement("div");
    indicator.id = "thinkingIndicator";
    indicator.className = "thinking-indicator";
    indicator.setAttribute("role", "status");
    indicator.innerHTML = `<span class="thinking-spinner" aria-hidden="true"></span><span>正在思考</span>`;
  }
  if (indicator.parentElement !== els.timeline || indicator.nextElementSibling) {
    els.timeline.appendChild(indicator);
  }
}

function isThreadPinned(threadId) {
  return Boolean(activeHost()?.pinnedThreadIds?.includes(threadId));
}

function renderSidebar() {
  const query = state.search.trim().toLowerCase();
  const threads = state.threads.filter((thread) => {
    if (!query) return true;
    const haystack = `${thread.name || ""} ${thread.preview || ""} ${thread.cwd || ""}`.toLowerCase();
    return haystack.includes(query);
  });

  els.threadList.innerHTML = "";
  if (!threads.length) {
    const empty = document.createElement("div");
    empty.className = "thread-empty";
    empty.textContent = query ? "没有匹配的会话" : state.connection === "ready" ? "还没有会话" : "连接后显示会话";
    els.threadList.appendChild(empty);
    return;
  }

  const pinnedHost = activeHost();
  if (pinnedHost && !Array.isArray(pinnedHost.pinnedThreadIds)) pinnedHost.pinnedThreadIds = [];
  const orderedThreads = threads.slice().sort((left, right) => {
    const pinOrder = Number(isThreadPinned(right.id)) - Number(isThreadPinned(left.id));
    if (pinOrder) return pinOrder;
    return Number(right.updatedAt || right.createdAt || 0) - Number(left.updatedAt || left.createdAt || 0);
  });

  const groups = new Map();
  for (const thread of orderedThreads) {
    const label = isThreadPinned(thread.id) ? "置顶" : dateGroup(thread.updatedAt || thread.createdAt || 0);
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(thread);
  }

  for (const [label, items] of groups) {
    const heading = document.createElement("div");
    heading.className = "thread-group-label";
    heading.textContent = label;
    els.threadList.appendChild(heading);

    for (const thread of items) {
      const pinned = isThreadPinned(thread.id);
      const row = document.createElement("div");
      row.className = "thread-swipe";
      row.dataset.threadId = thread.id;

      const actions = document.createElement("div");
      actions.className = "thread-swipe-actions";
      actions.setAttribute("aria-hidden", "true");
      actions.innerHTML = `
        <button class="thread-swipe-action archive" type="button" data-swipe-action="archive" tabindex="-1">
          <svg class="icon"><use href="#i-archive" /></svg>
          <span>归档</span>
        </button>
        <button class="thread-swipe-action delete" type="button" data-swipe-action="delete" tabindex="-1">
          <svg class="icon"><use href="#i-trash" /></svg>
          <span>删除</span>
        </button>
        <button class="thread-swipe-action ${pinned ? "unpin" : "pin"}" type="button" data-swipe-action="${pinned ? "unpin" : "pin"}" tabindex="-1">
          <svg class="icon"><use href="#i-pin" /></svg>
          <span>${pinned ? "取消置顶" : "置顶"}</span>
        </button>`;

      const button = document.createElement("button");
      button.type = "button";
      button.className = `thread-item${state.thread?.id === thread.id ? " active" : ""}`;
      button.dataset.threadId = thread.id;
      const status = state.activeThreads.get(thread.id);
      const busy = status?.type === "active" || thread.status?.type === "active";
      button.innerHTML = `
        <span class="ti-main">
          <span class="ti-title">${esc(threadTitle(thread))}</span>
          <span class="ti-meta">${esc(relativeTime(thread.updatedAt || thread.createdAt))} · ${esc(shortPath(thread.cwd || ""))}</span>
        </span>
        ${pinned ? '<svg class="icon ti-pin"><use href="#i-pin" /></svg>' : ""}
        <span class="ti-dot ${busy ? "busy" : ""}"></span>`;
      button.addEventListener("click", (event) => {
        if (suppressThreadOpenId === thread.id) {
          event.preventDefault();
          suppressThreadOpenId = "";
          return;
        }
        if (row.classList.contains("swipe-open")) {
          setThreadSwipeOpen(row, false);
          return;
        }
        openThread(thread.id);
      });
      row.append(actions, button);
      els.threadList.appendChild(row);
    }
  }
}

function setThreadSwipeOpen(row, open) {
  if (!row) return;
  if (open && openThreadSwipe && openThreadSwipe !== row) {
    setThreadSwipeOpen(openThreadSwipe, false);
  }
  openThreadSwipe = open ? row : (openThreadSwipe === row ? null : openThreadSwipe);
  row.classList.toggle("swipe-open", open);
  const actions = row.querySelector(".thread-swipe-actions");
  actions?.setAttribute("aria-hidden", String(!open));
  actions?.querySelectorAll("button").forEach((button) => {
    button.tabIndex = open ? 0 : -1;
  });
}

function beginThreadSwipe(event) {
  if (event.pointerType === "mouse" && event.button !== 0) return;
  const item = event.target.closest(".thread-item");
  const row = item?.closest(".thread-swipe");
  if (!item || !row || !els.threadList.contains(row)) return;

  if (openThreadSwipe && openThreadSwipe !== row) setThreadSwipeOpen(openThreadSwipe, false);
  threadSwipeGesture = {
    row,
    item,
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    startOffset: row.classList.contains("swipe-open") ? -THREAD_ACTION_WIDTH : 0,
    offset: row.classList.contains("swipe-open") ? -THREAD_ACTION_WIDTH : 0,
    deltaX: 0,
    dragging: false,
    longPressed: false,
    longPressTimer: null,
  };
  const gesture = threadSwipeGesture;
  row.classList.add("pressing");
  gesture.longPressTimer = setTimeout(() => {
    if (threadSwipeGesture !== gesture || gesture.dragging) return;
    gesture.longPressed = true;
    row.classList.remove("pressing");
    setThreadSwipeOpen(row, false);
    openRenameDialog(row.dataset.threadId);
  }, 600);
  item.setPointerCapture?.(event.pointerId);
}

function moveThreadSwipe(event) {
  const gesture = threadSwipeGesture;
  if (!gesture || gesture.pointerId !== event.pointerId) return;
  if (gesture.longPressed) return;

  const deltaX = event.clientX - gesture.startX;
  const deltaY = event.clientY - gesture.startY;
  if (Math.abs(deltaX) > 6 || Math.abs(deltaY) > 6) {
    clearTimeout(gesture.longPressTimer);
    gesture.row.classList.remove("pressing");
  }
  if (!gesture.dragging) {
    if (Math.abs(deltaY) > 8 && Math.abs(deltaY) > Math.abs(deltaX)) {
      clearTimeout(gesture.longPressTimer);
      gesture.row.classList.remove("pressing");
      suppressThreadOpenId = gesture.row.dataset.threadId || "";
      setTimeout(() => {
        if (suppressThreadOpenId === gesture.row.dataset.threadId) suppressThreadOpenId = "";
      }, 350);
      threadSwipeGesture = null;
      return;
    }
    if (Math.abs(deltaX) < 8 || Math.abs(deltaX) <= Math.abs(deltaY)) return;
    gesture.dragging = true;
    gesture.row.classList.add("swiping");
  }

  if (event.cancelable) event.preventDefault();
  gesture.deltaX = deltaX;
  gesture.offset = Math.max(-THREAD_ACTION_WIDTH, Math.min(0, gesture.startOffset + deltaX));
  gesture.item.style.transform = `translateX(${gesture.offset}px)`;
}

function endThreadSwipe(event, cancelled = false) {
  const gesture = threadSwipeGesture;
  if (!gesture || gesture.pointerId !== event.pointerId) return;
  threadSwipeGesture = null;
  clearTimeout(gesture.longPressTimer);
  gesture.row.classList.remove("pressing");
  try {
    gesture.item.releasePointerCapture?.(event.pointerId);
  } catch {
    // The browser may have already released capture after a cancelled touch.
  }
  gesture.row.classList.remove("swiping");
  gesture.item.style.removeProperty("transform");

  if (gesture.longPressed) {
    suppressThreadOpenId = gesture.row.dataset.threadId || "";
    setTimeout(() => {
      if (suppressThreadOpenId === gesture.row.dataset.threadId) suppressThreadOpenId = "";
    }, 500);
    return;
  }
  if (!gesture.dragging) {
    if (cancelled) return;
    const threadId = gesture.row.dataset.threadId;
    suppressThreadOpenId = threadId || "";
    setTimeout(() => {
      if (suppressThreadOpenId === threadId) suppressThreadOpenId = "";
    }, 350);
    if (gesture.row.classList.contains("swipe-open")) {
      setThreadSwipeOpen(gesture.row, false);
    } else {
      openThread(threadId);
    }
    return;
  }
  const shouldOpen = cancelled
    ? gesture.offset <= -THREAD_ACTION_WIDTH / 2
    : gesture.offset <= -THREAD_ACTION_WIDTH / 2 || gesture.deltaX < -48;
  setThreadSwipeOpen(gesture.row, shouldOpen);
  suppressThreadOpenId = gesture.row.dataset.threadId || "";
  setTimeout(() => {
    if (suppressThreadOpenId === gesture.row.dataset.threadId) suppressThreadOpenId = "";
  }, 350);
}

async function runThreadRowAction(threadId, action) {
  const row = els.threadList.querySelector(`.thread-swipe[data-thread-id="${CSS.escape(threadId)}"]`);
  const buttons = row ? [...row.querySelectorAll("[data-swipe-action]")] : [];
  buttons.forEach((button) => { button.disabled = true; });
  try {
    if (action === "archive") await archiveThread(threadId);
    if (action === "delete") await deleteThread(threadId);
    if (action === "pin" || action === "unpin") {
      setThreadSwipeOpen(row, false);
      toggleThreadPin(threadId);
    }
  } finally {
    buttons.forEach((button) => { button.disabled = false; });
  }
}

async function archiveThread(threadId, { ask = false } = {}) {
  if (ask && !await askConfirm({
    title: "归档这个会话？",
    message: "归档后会从会话列表中隐藏，仍可在 Codex 历史中恢复。",
    confirmLabel: "归档",
  })) return false;
  try {
    await state.rpc.request("thread/archive", { threadId });
    removeThreadAfterAction(threadId);
    toast("会话已归档", "ok");
    return true;
  } catch (error) {
    toast(error.message, "bad");
    return false;
  }
}

async function deleteThread(threadId) {
  const thread = state.threads.find((entry) => entry.id === threadId);
  const title = thread ? threadTitle(thread).slice(0, 60) : "这个会话";
  if (!await askConfirm({
    title: "永久删除会话？",
    message: `“${title}”将从主机上永久删除，此操作无法恢复。`,
    confirmLabel: "删除",
    danger: true,
  })) return false;
  try {
    await state.rpc.request("thread/delete", { threadId });
    removeThreadAfterAction(threadId);
    toast("会话已删除", "ok");
    return true;
  } catch (error) {
    toast(error.message, "bad");
    return false;
  }
}

function removeThreadAfterAction(threadId) {
  const host = activeHost();
  ensureHostRuntime(host?.id).threadCache.delete(threadId);
  if (host && Array.isArray(host.pinnedThreadIds)) {
    host.pinnedThreadIds = host.pinnedThreadIds.filter((id) => id !== threadId);
    saveSettings();
  }
  state.threads = state.threads.filter((thread) => thread.id !== threadId);
  state.activeThreads.delete(threadId);
  if (state.thread?.id === threadId) {
    showNewChat();
  } else {
    renderSidebar();
  }
}

function toggleThreadPin(threadId) {
  const host = activeHost();
  if (!host) return;
  if (!Array.isArray(host.pinnedThreadIds)) host.pinnedThreadIds = [];
  const pinned = host.pinnedThreadIds.includes(threadId);
  host.pinnedThreadIds = pinned
    ? host.pinnedThreadIds.filter((id) => id !== threadId)
    : [threadId, ...host.pinnedThreadIds];
  saveSettings();
  renderSidebar();
  toast(pinned ? "已取消置顶" : "会话已置顶", "ok");
}

function askConfirm({ title, message, confirmLabel = "确定", danger = false }) {
  if (els.confirmDialog.open) els.confirmDialog.close("cancel");
  els.confirmTitle.textContent = title;
  els.confirmMessage.textContent = message;
  els.confirmAccept.textContent = confirmLabel;
  els.confirmAccept.className = `btn ${danger ? "danger-ghost" : "primary"}`;
  els.confirmDialog.returnValue = "cancel";
  return new Promise((resolve) => {
    const onClose = () => {
      els.confirmDialog.removeEventListener("close", onClose);
      resolve(els.confirmDialog.returnValue === "confirm");
    };
    els.confirmDialog.addEventListener("close", onClose);
    els.confirmDialog.showModal();
  });
}

/* ------------------------------------------------------------------ */
/* Approvals                                                           */
/* ------------------------------------------------------------------ */

function enqueueServerRequest(request) {
  state.pending.push(request);
  updateApprovalHint();
  if (!els.approvalDialog.open) showApproval(request);
}

function showApproval(request) {
  state.currentRequest = request;
  const params = request.params || {};
  let html = "";

  if (request.method === "item/commandExecution/requestApproval") {
    html = `
      <div class="approval-top">
        <div class="approval-kicker"><svg class="icon" style="width:14px;height:14px"><use href="#i-terminal" /></svg>需要审批</div>
        <h2>允许 Codex 运行这条命令？</h2>
        <p>${esc(params.reason || "命令会在你主机的工作区中执行。")}</p>
      </div>
      <div class="approval-body">
        <pre class="approval-cmd">${esc(params.command || "(未提供命令)")}</pre>
        ${params.cwd ? `<div class="approval-cwd">${esc(params.cwd)}</div>` : ""}
      </div>
      <div class="approval-actions">
        <button class="btn primary" data-decision="accept">允许一次</button>
        <div class="row">
          <button class="btn ghost" data-decision="acceptForSession">本会话内允许</button>
          <button class="btn decline" data-decision="decline">拒绝</button>
        </div>
      </div>`;
  } else if (request.method === "item/fileChange/requestApproval") {
    html = `
      <div class="approval-top">
        <div class="approval-kicker"><svg class="icon" style="width:14px;height:14px"><use href="#i-file" /></svg>需要审批</div>
        <h2>允许 Codex 修改文件？</h2>
        <p>${esc(params.reason || "Codex 想要写入工作区中的文件。")}</p>
      </div>
      <div class="approval-body">
        ${params.grantRoot ? `<div class="approval-cwd">${esc(params.grantRoot)}</div>` : ""}
      </div>
      <div class="approval-actions">
        <button class="btn primary" data-decision="accept">允许一次</button>
        <div class="row">
          <button class="btn ghost" data-decision="acceptForSession">本会话内允许</button>
          <button class="btn decline" data-decision="decline">拒绝</button>
        </div>
      </div>`;
  } else if (request.method === "item/tool/requestUserInput") {
    html = `
      <div class="approval-top">
        <div class="approval-kicker"><svg class="icon" style="width:14px;height:14px"><use href="#i-spark" /></svg>需要你的输入</div>
        <h2>Codex 有问题要问你</h2>
        <p>选择选项或直接填写答案。</p>
      </div>
      <div class="approval-body">
        ${(params.questions || []).map(renderQuestion).join("")}
      </div>
      <div class="approval-actions">
        <button class="btn primary" data-submit-input>提交</button>
        <button class="btn decline" data-decision-cancel>跳过</button>
      </div>`;
  } else if (request.method === "mcpServer/elicitation/request") {
    html = `
      <div class="approval-top">
        <div class="approval-kicker"><svg class="icon" style="width:14px;height:14px"><use href="#i-spark" /></svg>MCP 请求</div>
        <h2>${esc(params.message || params.title || "外部工具请求")}</h2>
        <p>来自 ${esc(params.serverName || "MCP server")}。</p>
      </div>
      <div class="approval-body">
        ${params.url ? `<a class="approval-cwd" href="${esc(params.url)}" target="_blank" rel="noopener">${esc(params.url)}</a>` : ""}
      </div>
      <div class="approval-actions">
        <button class="btn primary" data-mcp-accept>允许</button>
        <button class="btn decline" data-decision-cancel>拒绝</button>
      </div>`;
  } else {
    html = `
      <div class="approval-top"><h2>${esc(request.method)}</h2><p>主机请求你的确认。</p></div>
      <div class="approval-body"><pre class="approval-cmd">${esc(JSON.stringify(params, null, 2))}</pre></div>
      <div class="approval-actions"><button class="btn primary" data-raw-accept>继续</button><button class="btn decline" data-decision-cancel>取消</button></div>`;
  }

  els.approvalDialog.innerHTML = html;
  els.approvalDialog.showModal();
}

function renderQuestion(question) {
  const options = question.options || [];
  const optionHtml = options.map((option, index) => `
    <label class="option">
      <input type="radio" name="q-${esc(question.id)}" value="${esc(option.label)}" ${index === 0 ? "checked" : ""} />
      <span>${esc(option.label)}${option.description ? `<small>${esc(option.description)}</small>` : ""}</span>
    </label>`).join("");
  const free = !options.length || question.isOther
    ? `<input class="q-free" data-question="${esc(question.id)}" type="text" placeholder="输入答案…" />`
    : "";
  return `
    <div class="question" data-question-block="${esc(question.id)}">
      ${question.header ? `<div class="q-head">${esc(question.header)}</div>` : ""}
      <div class="q-text">${esc(question.question)}</div>
      <div class="options">${optionHtml}</div>
      ${free}
    </div>`;
}

function updateApprovalHint() {
  const count = state.pending.length;
  els.approvalHint.classList.toggle("hidden", count === 0);
  els.approvalHint.innerHTML = `<svg class="icon" style="width:15px;height:15px"><use href="#i-alert" /></svg><span>有 ${count} 个请求等待你确认</span>`;
}

function closeApproval() {
  if (els.approvalDialog.open) els.approvalDialog.close();
  state.currentRequest = null;
}

function resolveApproval(result) {
  const request = state.currentRequest;
  if (!request) return;
  state.currentRequest = null;
  state.pending = state.pending.filter((entry) => entry !== request);
  state.rpc?.respond(request.id, result);
  if (els.approvalDialog.open) els.approvalDialog.close();
  updateApprovalHint();
  const next = state.pending[0];
  if (next) setTimeout(() => showApproval(next), 180);
}

function cancelResult(request) {
  switch (request.method) {
    case "item/commandExecution/requestApproval":
    case "item/fileChange/requestApproval":
      return { decision: "cancel" };
    case "item/tool/requestUserInput":
      return { answers: {} };
    case "mcpServer/elicitation/request":
      return { action: "decline", content: null, _meta: null };
    default:
      return {};
  }
}

function submitUserInput() {
  const request = state.currentRequest;
  if (!request) return;
  const answers = {};
  for (const question of request.params?.questions || []) {
    const block = els.approvalDialog.querySelector(`[data-question-block="${CSS.escape(question.id)}"]`);
    if (!block) continue;
    const free = block.querySelector(".q-free");
    const selected = block.querySelector("input[type=radio]:checked");
    const value = free?.value.trim() || selected?.value || "";
    answers[question.id] = { answers: value ? [value] : [] };
  }
  resolveApproval({ answers });
}

function removeResolvedRequest(params) {
  const id = params?.requestId ?? params?.id;
  if (id !== undefined) {
    state.pending = state.pending.filter((request) => request.id !== id);
    if (state.currentRequest?.id === id) {
      state.currentRequest = null;
      if (els.approvalDialog.open) els.approvalDialog.close();
    }
    updateApprovalHint();
  }
}

/* ------------------------------------------------------------------ */
/* Settings UI                                                         */
/* ------------------------------------------------------------------ */

function populateSettings() {
  els.setToken.value = activeHost()?.token || "";
  els.cwdInput.value = state.settings.cwd;
  els.approvalSelect.value = state.settings.approvalPolicy;
  els.sandboxSelect.value = state.settings.sandbox;
  els.enterToggle.checked = state.settings.enterToSend;
  updateThemeSegment();
  populateModelSelects();
  renderHostList();
  updateSettingsStatus();
}

function populateModelSelects() {
  els.modelSelect.innerHTML = "";
  for (const model of state.models) {
    const option = document.createElement("option");
    option.value = model.model;
    option.textContent = `${model.displayName || model.model}${model.isDefault ? "（默认）" : ""}`;
    els.modelSelect.appendChild(option);
  }
  if (!state.models.length && state.settings.model) {
    const option = document.createElement("option");
    option.value = state.settings.model;
    option.textContent = state.settings.model;
    els.modelSelect.appendChild(option);
  }
  els.modelSelect.value = state.settings.model;
  populateEfforts();
}

function populateEfforts() {
  const model = state.models.find((entry) => entry.model === state.settings.model);
  const efforts = (model?.supportedReasoningEfforts || []).map((entry) => entry.reasoningEffort || entry.effort || entry);
  els.effortSelect.innerHTML = "";
  if (!efforts.length) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "默认";
    els.effortSelect.appendChild(option);
  }
  for (const effort of efforts) {
    const option = document.createElement("option");
    option.value = effort;
    option.textContent = effortLabel(effort);
    els.effortSelect.appendChild(option);
  }
  if (state.settings.effort && !efforts.includes(state.settings.effort)) {
    const option = document.createElement("option");
    option.value = state.settings.effort;
    option.textContent = effortLabel(state.settings.effort);
    els.effortSelect.appendChild(option);
  }
  if (!state.settings.effort && model?.defaultReasoningEffort) {
    state.settings.effort = model.defaultReasoningEffort;
  }
  els.effortSelect.value = state.settings.effort || "";
}

function updateThemeSegment() {
  for (const button of $$("button", els.themeSegment)) {
    button.classList.toggle("active", button.dataset.themeValue === state.settings.theme);
  }
}

function applyTheme() {
  const theme = ["white", "cream", "dark"].includes(state.settings.theme)
    ? state.settings.theme
    : "cream";
  document.documentElement.dataset.theme = theme;
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.content = theme === "white" ? "#f7f8fa" : theme === "cream" ? "#f3efe6" : "#0a0c11";
}

function applyFontScale() {
  const scale = Math.max(0.85, Math.min(1.35, Number(state.settings.fontScale) || 1));
  state.settings.fontScale = scale;
  document.documentElement.style.setProperty("--ui-font-scale", scale.toFixed(2));
  if (els.fontSizeSlider) els.fontSizeSlider.value = String(Math.round(scale * 100));
  if (els.fontSizeValue) els.fontSizeValue.textContent = `${Math.round(scale * 100)}%`;
}

/* ------------------------------------------------------------------ */
/* Attachments                                                         */
/* ------------------------------------------------------------------ */

function renderAttachments() {
  els.attachmentStrip.classList.toggle("hidden", state.attachments.length === 0);
  els.attachmentStrip.innerHTML = "";
  state.attachments.forEach((attachment, index) => {
    const item = document.createElement("div");
    item.className = "attachment";
    item.innerHTML = `<img src="${attachment.dataUrl}" alt="${esc(attachment.name)}" /><button aria-label="移除"><svg class="icon"><use href="#i-x" /></svg></button>`;
    item.querySelector("button").addEventListener("click", () => {
      state.attachments.splice(index, 1);
      renderAttachments();
    });
    els.attachmentStrip.appendChild(item);
  });
}

async function addFiles(files) {
  for (const file of files) {
    if (!file.type.startsWith("image/")) continue;
    if (file.size > 12 * 1024 * 1024) {
      toast("图片太大了（上限 12MB）", "bad");
      continue;
    }
    const dataUrl = await readFile(file);
    const ext = (file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
    state.attachments.push({ name: file.name || "image", dataUrl, ext });
  }
  renderAttachments();
}

function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/* ------------------------------------------------------------------ */
/* Events                                                              */
/* ------------------------------------------------------------------ */

function bindEvents() {
  els.menuBtn.addEventListener("click", () => {
    if (performance.now() - menuPointerHandledAt < 500) {
      menuPointerHandledAt = 0;
      return;
    }
    toggleSidebar();
  });
  els.menuBtn.addEventListener("touchstart", activateMenuImmediately, { passive: false });
  els.menuBtn.addEventListener("pointerdown", activateMenuImmediately);
  els.scrim.addEventListener("click", closeDrawer);
  els.closeSidebarBtn.addEventListener("click", closeDrawer);
  els.newChatBtn.addEventListener("click", showNewChat);
  bindInstantTap(els.libraryBtn, openLibrary);
  bindInstantTap(els.settingsBtn, openSettings);
  bindInstantTap(els.modelBtn, openSettings);
  bindInstantTap(els.hostBtn, openSettings);
  bindInstantTap(els.cwdChip, openSettings);
  bindInstantTap(els.approvalChip, openSettings);
  bindInstantTap(els.sandboxChip, openSettings);
  bindInstantTap(els.metricsChip, openMetricsDialog);
  bindInstantTap(els.connBtn, openSettings);
  els.setReconnect.addEventListener("click", () => connect({ manual: true }));
  els.reconnectBtn.addEventListener("click", () => connect({ manual: true }));
  els.threadRetryBtn.addEventListener("click", () => resumeThreadForWrite());
  els.threadNewBtn.addEventListener("click", showNewChat);
  els.scrollBottomBtn.addEventListener("click", () => {
    if (performance.now() - scrollPointerHandledAt < 500) {
      scrollPointerHandledAt = 0;
      return;
    }
    scrollToBottom(true);
  });
  els.scrollBottomBtn.addEventListener("touchstart", activateScrollToBottom, { passive: false });
  els.scrollBottomBtn.addEventListener("pointerdown", activateScrollToBottom);
  els.timeline.addEventListener("scroll", updateScrollButton, { passive: true });
  els.main.addEventListener("pointerdown", collapseSidebarFromContent, { passive: true });
  window.addEventListener("resize", () => requestAnimationFrame(updateScrollButton));
  window.matchMedia("(max-width: 920px)").addEventListener("change", () => {
    els.app.classList.remove("drawer-open");
    updateSidebarToggleState();
  });
  document.addEventListener("touchstart", beginSidebarTouch, { passive: false });
  document.addEventListener("touchmove", moveSidebarTouch, { passive: false });
  document.addEventListener("touchend", endSidebarTouch, { passive: true });
  document.addEventListener("touchcancel", endSidebarTouch, { passive: true });
  els.addHostBtn.addEventListener("click", () => openHostDialog());
  els.hostForm.addEventListener("submit", saveHostFromDialog);
  els.hostDialog.addEventListener("click", (event) => {
    if (event.target === els.hostDialog) els.hostDialog.close();
  });
  for (const container of [els.hostList, els.gateHosts]) {
    container.addEventListener("click", (event) => {
      const row = event.target.closest("[data-host-id]");
      if (!row) return;
      const host = state.settings.hosts.find((entry) => entry.id === row.dataset.hostId);
      if (!host) return;
      const action = event.target.closest("[data-host-action]")?.dataset.hostAction || "switch";
      if (action === "edit") return openHostDialog(host);
      if (action === "remove") return removeHost(host.id);
      switchHost(host.id);
    });
  }
  els.apiReload.addEventListener("click", () => loadHostConfig().catch((error) => setApiNote(error.message, true)));
  els.apiSave.addEventListener("click", saveHostConfig);

  els.searchInput.addEventListener("input", () => {
    state.search = els.searchInput.value;
    renderSidebar();
  });

  els.threadList.addEventListener("pointerdown", beginThreadSwipe, { passive: true });
  window.addEventListener("pointermove", moveThreadSwipe);
  window.addEventListener("pointerup", (event) => endThreadSwipe(event));
  window.addEventListener("pointercancel", (event) => endThreadSwipe(event, true));
  els.threadList.addEventListener("click", (event) => {
    const action = event.target.closest("[data-swipe-action]");
    const row = action?.closest(".thread-swipe");
    if (!action || !row) return;
    event.preventDefault();
    runThreadRowAction(row.dataset.threadId, action.dataset.swipeAction);
  });

  els.input.addEventListener("input", resizeInput);
  els.input.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    const command = event.metaKey || event.ctrlKey;
    if (command || (state.settings.enterToSend && !event.shiftKey)) {
      event.preventDefault();
      if (!state.activeTurnId) sendMessage();
    }
  });
  els.sendBtn.addEventListener("click", () => {
    if (state.activeTurnId && !state.sending) stopTurn();
    else sendMessage();
  });

  els.attachBtn.addEventListener("click", () => showAttachMenu());
  els.photoInput.addEventListener("change", async () => {
    await addFiles(els.photoInput.files);
    els.photoInput.value = "";
  });
  els.cameraInput.addEventListener("change", async () => {
    await addFiles(els.cameraInput.files);
    els.cameraInput.value = "";
  });

  bindInstantTap(els.moreBtn, toggleMoreMenu);
  els.moreMenu.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    hideMoreMenu();
    await runThreadAction(button.dataset.action);
  });
  document.addEventListener("pointerdown", (event) => {
    if (!els.moreMenu.classList.contains("hidden") && !els.moreMenu.contains(event.target) && !els.moreBtn.contains(event.target)) {
      hideMoreMenu();
    }
    if (openThreadSwipe && !event.target.closest(".thread-swipe")) {
      setThreadSwipeOpen(openThreadSwipe, false);
    }
  });

  els.timeline.addEventListener("click", async (event) => {
    const copy = event.target.closest("[data-copy]");
    if (copy) {
      const code = copy.closest(".code-block")?.querySelector("code")?.textContent || "";
      await copyText(code);
      copy.textContent = "已复制";
      setTimeout(() => { copy.textContent = "复制"; }, 1200);
    }
  });

  els.settingsDialog.addEventListener("click", (event) => {
    if (event.target === els.settingsDialog) els.settingsDialog.close();
  });
  els.metricsDialog.addEventListener("click", (event) => {
    if (event.target === els.metricsDialog) els.metricsDialog.close();
  });
  els.libraryCloseBtn.addEventListener("click", () => els.libraryDialog.close());
  els.libraryDialog.addEventListener("click", (event) => {
    if (event.target === els.libraryDialog) els.libraryDialog.close();
  });
  els.libraryDialog.addEventListener("close", () => {
    if (!state.librarySaveTimer) return;
    clearTimeout(state.librarySaveTimer);
    state.librarySaveTimer = null;
    saveSelectedLibraryItem();
  });
  els.librarySearchInput.addEventListener("input", () => {
    state.librarySearch = els.librarySearchInput.value.trim().toLowerCase();
    renderLibrary();
  });
  els.libraryAddLinkBtn.addEventListener("click", () => {
    els.libraryLinkForm.classList.toggle("hidden");
    if (!els.libraryLinkForm.classList.contains("hidden")) els.libraryUrlInput.focus();
  });
  els.libraryLinkCancel.addEventListener("click", () => els.libraryLinkForm.classList.add("hidden"));
  els.libraryLinkForm.addEventListener("submit", addLibraryLink);
  els.libraryUploadBtn.addEventListener("click", () => els.libraryPdfInput.click());
  els.libraryPdfInput.addEventListener("change", uploadLibraryPdf);
  els.libraryReadBtn.addEventListener("click", openSelectedLibraryItem);
  els.libraryDeleteBtn.addEventListener("click", deleteSelectedLibraryItem);
  for (const input of [els.libraryEditTitle, els.libraryEditAuthors, els.libraryEditTags, els.libraryNotes]) {
    input.addEventListener("input", scheduleLibrarySave);
  }
  els.setToken.addEventListener("change", () => {
    const host = activeHost();
    if (!host) return;
    host.token = els.setToken.value.trim();
    saveSettings();
    connect({ manual: true });
  });
  els.setForget.addEventListener("click", async () => {
    const host = activeHost();
    if (!host) return;
    await removeSavedHost(host.id);
    els.settingsDialog.close();
    els.setToken.value = activeHost()?.token || "";
    if (activeHost()) toast("已在这台设备上移除该主机，切换到另一台", "ok");
  });
  els.setCopyLink.addEventListener("click", async () => {
    const host = activeHost();
    if (!host) return;
    const url = `${host.url}/#t=${encodeURIComponent(host.token)}`;
    await copyText(url);
    toast("配对链接已复制", "ok");
  });

  els.modelSelect.addEventListener("change", () => {
    state.settings.model = els.modelSelect.value;
    state.settings.effort = "";
    populateEfforts();
    saveSettings();
    updateModelChip();
  });
  els.effortSelect.addEventListener("change", () => {
    state.settings.effort = els.effortSelect.value;
    saveSettings();
    updateModelChip();
  });
  els.approvalSelect.addEventListener("change", () => {
    state.settings.approvalPolicy = els.approvalSelect.value;
    saveSettings();
    updateComposerMeta();
  });
  els.sandboxSelect.addEventListener("change", () => {
    state.settings.sandbox = els.sandboxSelect.value;
    saveSettings();
    updateComposerMeta();
  });
  els.cwdInput.addEventListener("change", () => {
    state.settings.cwd = els.cwdInput.value.trim();
    saveSettings();
    updateComposerMeta();
    updateHeader();
  });
  els.enterToggle.addEventListener("change", () => {
    state.settings.enterToSend = els.enterToggle.checked;
    saveSettings();
  });
  els.themeSegment.addEventListener("click", (event) => {
    const button = event.target.closest("[data-theme-value]");
    if (!button) return;
    state.settings.theme = button.dataset.themeValue;
    saveSettings();
    applyTheme();
    updateThemeSegment();
  });
  els.fontSizeSlider.addEventListener("input", () => {
    state.settings.fontScale = Number(els.fontSizeSlider.value) / 100;
    applyFontScale();
    saveSettings();
  });

  els.approvalDialog.addEventListener("click", (event) => {
    const request = state.currentRequest;
    if (!request) return;
    const decision = event.target.closest("[data-decision]")?.dataset.decision;
    if (decision) {
      resolveApproval({ decision });
      return;
    }
    if (event.target.closest("[data-decision-cancel]")) {
      resolveApproval(cancelResult(request));
      return;
    }
    if (event.target.closest("[data-submit-input]")) {
      submitUserInput();
      return;
    }
    if (event.target.closest("[data-mcp-accept]")) {
      resolveApproval({ action: "accept", content: null, _meta: null });
      return;
    }
    if (event.target.closest("[data-raw-accept]")) {
      resolveApproval({});
    }
  });
  els.approvalDialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    if (state.currentRequest) resolveApproval(cancelResult(state.currentRequest));
  });

  els.renameForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (event.submitter?.value === "cancel") {
      renameThreadId = "";
      els.renameDialog.close();
      return;
    }
    const name = els.renameInput.value.trim();
    const threadId = renameThreadId || state.thread?.id;
    renameThreadId = "";
    els.renameDialog.close();
    if (!name || !threadId) return;
    try {
      await state.rpc.request("thread/name/set", { threadId, name });
      const target = state.threads.find((thread) => thread.id === threadId);
      if (target) target.name = name;
      if (state.thread?.id === threadId) state.thread.name = name;
      const cached = ensureHostRuntime(activeHost()?.id).threadCache.get(threadId);
      if (cached) cached.thread.name = name;
      updateHeader();
      renderSidebar();
      refreshThreads();
    } catch (error) {
      toast(error.message, "bad");
    }
  });

  els.gateConnect.addEventListener("click", () => {
    const token = els.gateToken.value.trim();
    if (!token) {
      els.gateError.textContent = "请先粘贴访问 Token";
      els.gateError.classList.remove("hidden");
      return;
    }
    let url;
    try {
      url = normalizeBaseUrl(els.gateUrl.value);
    } catch (error) {
      els.gateError.textContent = error.message;
      els.gateError.classList.remove("hidden");
      return;
    }
    let host = state.settings.hosts.find((entry) => entry.url === url);
    if (!host) {
      host = createHost(hostNameFromUrl(url), url, token);
      state.settings.hosts.push(host);
    } else {
      host.token = token;
    }
    els.setToken.value = token;
    hideGate();
    switchHost(host.id);
  });
  els.gateToken.addEventListener("keydown", (event) => {
    if (event.key === "Enter") els.gateConnect.click();
  });

  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      showNewChat();
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    for (const host of state.settings.hosts) {
      const status = connectionFor(host.id).status;
      if (status === "offline" || status === "error" || status === "idle") {
        connect({ hostId: host.id, manual: true });
      }
    }
  });
}

function activateMenuImmediately(event) {
  if (event.pointerType === "mouse" && event.button !== 0) return;
  const now = performance.now();
  if (now - menuPointerHandledAt < 220) return;
  if (event.cancelable) event.preventDefault();
  menuPointerHandledAt = now;
  els.menuBtn.classList.add("menu-active");
  setTimeout(() => els.menuBtn.classList.remove("menu-active"), 160);
  toggleSidebar();
}

function bindInstantTap(element, action) {
  let lastTouchAt = 0;
  const activate = (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const now = performance.now();
    if (now - lastTouchAt < 220) return;
    if (event.cancelable) event.preventDefault();
    lastTouchAt = now;
    element.classList.add("instant-pressed");
    setTimeout(() => element.classList.remove("instant-pressed"), 140);
    action(event);
  };
  element.addEventListener("touchstart", activate, { passive: false });
  element.addEventListener("pointerdown", activate);
  element.addEventListener("click", (event) => {
    if (performance.now() - lastTouchAt < 500) {
      lastTouchAt = 0;
      return;
    }
    action(event);
  });
}

function activateScrollToBottom(event) {
  if (event.pointerType === "mouse" && event.button !== 0) return;
  const now = performance.now();
  if (now - scrollPointerHandledAt < 220) return;
  if (event.cancelable) event.preventDefault();
  scrollPointerHandledAt = now;
  els.scrollBottomBtn.classList.add("pressed");
  setTimeout(() => els.scrollBottomBtn.classList.remove("pressed"), 140);
  scrollToBottom(true);
}

function startMetricsPolling(hostId) {
  stopMetricsPolling();
  state.metricsHostId = hostId;
  state.metrics = null;
  state.metricsHistory = { cpu: [], gpu: [] };
  updateMetricsUI();
  pollHostMetrics(hostId);
}

function stopMetricsPolling() {
  clearTimeout(state.metricsTimer);
  state.metricsTimer = null;
  state.metricsHostId = null;
  state.metrics = null;
  state.metricsHistory = { cpu: [], gpu: [] };
  updateMetricsUI();
}

async function pollHostMetrics(hostId) {
  if (state.metricsHostId !== hostId || activeHost()?.id !== hostId) return;
  const host = activeHost();
  if (connectionFor(hostId).status === "ready") {
    try {
      const response = await fetch(apiUrlFor(host.url, "/api/metrics"), {
        headers: { "x-codexpad-token": host.token },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const metrics = await response.json();
      if (state.metricsHostId !== hostId || activeHost()?.id !== hostId) return;
      state.metrics = metrics;
      if (Number.isFinite(metrics.cpu?.usage)) {
        state.metricsHistory.cpu.push(metrics.cpu.usage);
        state.metricsHistory.cpu = state.metricsHistory.cpu.slice(-30);
      }
      if (Number.isFinite(metrics.gpu?.utilization)) {
        state.metricsHistory.gpu.push(metrics.gpu.utilization);
        state.metricsHistory.gpu = state.metricsHistory.gpu.slice(-30);
      }
      updateMetricsUI();
    } catch {
      if (state.metricsHostId === hostId) updateMetricsUI();
    }
  }
  if (state.metricsHostId === hostId) {
    state.metricsTimer = setTimeout(() => pollHostMetrics(hostId), document.hidden ? 10000 : 2000);
  }
}

function updateMetricsUI() {
  if (!els.metricsChip) return;
  const metrics = state.metrics;
  const cpuUsage = metricNumber(metrics?.cpu?.usage);
  const gpuUsage = metricNumber(metrics?.gpu?.utilization);
  const available = state.metricsHostId && state.connection === "ready" && (cpuUsage !== null || gpuUsage !== null);
  els.metricsChip.classList.toggle("hidden", !available);
  if (!available) return;

  const cpuPower = metricNumber(metrics?.cpu?.power);
  const gpuPower = metricNumber(metrics?.gpu?.power);
  els.metricsCpuInline.textContent = formatResource(cpuUsage, cpuPower);
  els.metricsGpuInline.textContent = formatResource(gpuUsage, gpuPower);
  const level = Math.max(cpuUsage ?? 0, gpuUsage ?? 0);
  els.metricsChip.classList.toggle("warn", level >= 70 && level < 90);
  els.metricsChip.classList.toggle("hot", level >= 90);

  els.metricsHostName.textContent = activeHost()?.name || "当前主机";
  els.metricsCpuValue.textContent = formatPercent(cpuUsage);
  els.metricsCpuPower.textContent = formatPower(cpuPower);
  updateResourceMeter(els.metricsCpuMeter, cpuUsage);
  els.metricsGpuName.textContent = metrics?.gpu?.name || "GPU";
  els.metricsGpuValue.textContent = formatPercent(gpuUsage);
  els.metricsGpuPower.textContent = formatPower(gpuPower);
  updateResourceMeter(els.metricsGpuMeter, gpuUsage);
  els.metricsGpuExtra.textContent = formatGpuExtra(metrics?.gpu);
  els.metricsUpdatedAt.textContent = metrics?.timestamp
    ? `更新于 ${new Date(metrics.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`
    : "等待数据";
  renderMetricChart(els.metricsCpuChart, state.metricsHistory.cpu);
  renderMetricChart(els.metricsGpuChart, state.metricsHistory.gpu);
}

function openMetricsDialog() {
  updateMetricsUI();
  els.metricsHostName.textContent = activeHost()?.name || "当前主机";
  if (!els.metricsDialog.open) els.metricsDialog.showModal();
}

function metricNumber(value) {
  return Number.isFinite(value) ? Number(value) : null;
}

function formatPercent(value) {
  return value === null ? "—" : `${Math.round(value)}%`;
}

function formatPower(value) {
  return value === null ? "—" : `${Math.round(value)}W`;
}

function formatResource(usage, power) {
  return `${formatPercent(usage)} · ${formatPower(power)}`;
}

function updateResourceMeter(element, value) {
  if (!element) return;
  const amount = value === null ? 0 : Math.max(0, Math.min(100, value));
  element.style.width = `${amount}%`;
  element.classList.toggle("warn", amount >= 70 && amount < 90);
  element.classList.toggle("hot", amount >= 90);
}

function formatGpuExtra(gpu) {
  if (!gpu?.available) return "未检测到 GPU 传感器";
  const parts = [];
  if (gpu.count > 1) parts.push(`${gpu.count} GPUs`);
  if (Number.isFinite(gpu.memoryUsed) && Number.isFinite(gpu.memoryTotal)) {
    parts.push(`${(gpu.memoryUsed / 1024).toFixed(1)} / ${(gpu.memoryTotal / 1024).toFixed(1)} GB`);
  }
  if (Number.isFinite(gpu.temperature)) parts.push(`${Math.round(gpu.temperature)}°C`);
  return parts.join(" · ") || "GPU";
}

function renderMetricChart(svg, values) {
  if (!svg) return;
  if (!values.length) {
    svg.innerHTML = "";
    return;
  }
  const points = values.map((value, index) => {
    const x = values.length === 1 ? 100 : (index / (values.length - 1)) * 100;
    const y = 29 - Math.max(0, Math.min(100, value)) * 0.27;
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  }).join(" ");
  svg.innerHTML = `<polyline points="${points}" />`;
}

async function loadLibrary(hostId = activeHost()?.id, { silent = false } = {}) {
  const host = state.settings.hosts.find((entry) => entry.id === hostId);
  if (!host) return [];
  try {
    const response = await fetch(apiUrlFor(host.url, "/api/library"), {
      headers: { "x-codexpad-token": host.token },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const body = await response.json();
    if (activeHost()?.id !== hostId) return [];
    state.libraryItems = Array.isArray(body.items) ? body.items : [];
    updateLibraryCount();
    if (els.libraryDialog.open) renderLibrary();
    enrichUnresolvedLibraryItems(hostId);
    return state.libraryItems;
  } catch (error) {
    if (!silent) toast(`读取文献库失败：${error.message}`, "bad");
    if (els.libraryDialog.open) {
      els.libraryList.innerHTML = `<div class="library-empty">文献库读取失败</div>`;
    }
    return [];
  }
}

async function openLibrary() {
  closeDrawer();
  els.librarySearchInput.value = "";
  state.librarySearch = "";
  els.libraryLinkForm.classList.add("hidden");
  els.libraryList.innerHTML = `<div class="library-empty">正在读取文献库…</div>`;
  if (!els.libraryDialog.open) els.libraryDialog.showModal();
  await loadLibrary();
}

function updateLibraryCount() {
  if (els.libraryCount) els.libraryCount.textContent = String(state.libraryItems.length);
}

function renderLibrary() {
  const query = state.librarySearch;
  const items = state.libraryItems.filter((item) => {
    if (!query) return true;
    return `${item.title || ""} ${item.authors || ""} ${(item.tags || []).join(" ")}`.toLowerCase().includes(query);
  });
  els.libraryList.innerHTML = "";
  if (!items.length) {
    const empty = document.createElement("div");
    empty.className = "library-empty";
    empty.textContent = query ? "没有匹配的文献" : "还没有归档文献";
    els.libraryList.appendChild(empty);
  }
  const selectedId = items.some((item) => item.id === state.librarySelectedId)
    ? state.librarySelectedId
    : items[0]?.id || null;
  state.librarySelectedId = selectedId;
  for (const item of items) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `library-item${state.librarySelectedId === item.id ? " active" : ""}`;
    button.dataset.libraryId = item.id;
    const meta = [item.type === "pdf" ? "PDF" : "论文链接", item.authors, libraryDate(item.updatedAt)]
      .filter(Boolean)
      .join(" · ");
    button.innerHTML = `
      <strong>${esc(item.title || "未命名文献")}</strong>
      <small>${esc(meta)}</small>
      ${item.abstract ? `<small class="library-snippet">${esc(item.abstract.slice(0, 140))}</small>` : ""}
      ${(item.tags || []).length ? `<span class="library-item-tags">${item.tags.map((tag) => `<span class="library-tag">${esc(tag)}</span>`).join("")}</span>` : ""}`;
    button.addEventListener("click", () => selectLibraryItem(item.id));
    els.libraryList.appendChild(button);
  }
  const selected = state.libraryItems.find((item) => item.id === state.librarySelectedId) || items[0];
  if (selected) selectLibraryItem(selected.id, { rerenderList: false });
  else {
    state.librarySelectedId = null;
    els.libraryDetail.classList.add("hidden");
  }
}

function selectLibraryItem(id, { rerenderList = true } = {}) {
  const item = state.libraryItems.find((entry) => entry.id === id);
  if (!item) return;
  state.librarySelectedId = id;
  if (rerenderList) {
    for (const row of els.libraryList.querySelectorAll(".library-item")) {
      row.classList.toggle("active", row.dataset.libraryId === item.id);
    }
  }
  els.libraryDetail.classList.remove("hidden");
  els.libraryTypeBadge.textContent = item.type === "pdf" ? "PDF" : "论文链接";
  els.libraryDetailTitle.textContent = item.title || "未命名文献";
  els.libraryDetailMeta.textContent = [item.authors, item.publishedDate, item.type === "pdf" ? formatFileSize(item.size) : new URL(item.url).hostname, libraryDate(item.createdAt)]
    .filter(Boolean)
    .join(" · ");
  els.libraryAbstract.textContent = item.abstract || "";
  els.libraryEditTitle.value = item.title || "";
  els.libraryEditAuthors.value = item.authors || "";
  els.libraryEditTags.value = (item.tags || []).join(", ");
  els.libraryNotes.value = item.notes || "";
  els.librarySaveState.textContent = "自动保存";
}

async function enrichUnresolvedLibraryItems(hostId) {
  const host = state.settings.hosts.find((entry) => entry.id === hostId);
  if (!host) return;
  const queue = state.libraryItems.filter((item) =>
    item.type === "url" &&
    !state.libraryEnriching.has(item.id) &&
    (
      Number(item.metadataVersion || 0) < 2 ||
      (!item.metadataResolved && Date.now() - (item.metadataAttemptedAt || 0) > 10 * 60_000)
    )
  );
  let cursor = 0;
  const worker = async () => {
    while (cursor < queue.length) {
      const item = queue[cursor++];
      state.libraryEnriching.add(item.id);
      try {
        const response = await fetch(apiUrlFor(host.url, "/api/library"), {
          method: "POST",
          headers: { "content-type": "application/json", "x-codexpad-token": host.token },
          body: JSON.stringify({ id: item.id, refreshMetadata: true }),
        });
        if (!response.ok) continue;
        const body = await response.json();
        if (activeHost()?.id !== hostId) continue;
        const index = state.libraryItems.findIndex((entry) => entry.id === item.id);
        if (index >= 0) state.libraryItems[index] = body.item;
        if (els.libraryDialog.open && !els.libraryDetail.contains(document.activeElement)) {
          renderLibrary();
        }
      } catch {
        // Metadata is optional; keep the archived URL if resolution fails.
      } finally {
        state.libraryEnriching.delete(item.id);
      }
    }
  };
  await Promise.all([worker(), worker()]);
}

function scheduleLibrarySave() {
  const item = state.libraryItems.find((entry) => entry.id === state.librarySelectedId);
  if (!item) return;
  item.title = els.libraryEditTitle.value.trim();
  item.authors = els.libraryEditAuthors.value.trim();
  item.tags = els.libraryEditTags.value.split(",").map((tag) => tag.trim()).filter(Boolean);
  item.notes = els.libraryNotes.value;
  els.librarySaveState.textContent = "保存中…";
  clearTimeout(state.librarySaveTimer);
  state.librarySaveTimer = setTimeout(saveSelectedLibraryItem, 650);
}

async function saveSelectedLibraryItem() {
  state.librarySaveTimer = null;
  const item = state.libraryItems.find((entry) => entry.id === state.librarySelectedId);
  const host = activeHost();
  if (!item || !host) return;
  try {
    const response = await fetch(apiUrlFor(host.url, "/api/library"), {
      method: "POST",
      headers: { "content-type": "application/json", "x-codexpad-token": host.token },
      body: JSON.stringify({
        id: item.id,
        title: els.libraryEditTitle.value.trim(),
        authors: els.libraryEditAuthors.value.trim(),
        tags: els.libraryEditTags.value,
        notes: els.libraryNotes.value,
      }),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const body = await response.json();
    Object.assign(item, body.item);
    els.librarySaveState.textContent = "已保存";
    updateLibraryCount();
    renderLibraryListOnly();
  } catch (error) {
    els.librarySaveState.textContent = "保存失败";
    toast(`笔记保存失败：${error.message}`, "bad");
  }
}

function renderLibraryListOnly() {
  const selected = state.librarySelectedId;
  const detailHidden = els.libraryDetail.classList.contains("hidden");
  renderLibrary();
  if (!detailHidden && selected) selectLibraryItem(selected, { rerenderList: false });
}

async function addLibraryLink(event) {
  event.preventDefault();
  const host = activeHost();
  if (!host) return;
  try {
    const response = await fetch(apiUrlFor(host.url, "/api/library"), {
      method: "POST",
      headers: { "content-type": "application/json", "x-codexpad-token": host.token },
      body: JSON.stringify({
        url: els.libraryUrlInput.value.trim(),
        title: els.libraryTitleInput.value.trim(),
        tags: els.libraryTagsInput.value,
      }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || `HTTP ${response.status}`);
    els.libraryLinkForm.reset();
    els.libraryLinkForm.classList.add("hidden");
    await loadLibrary();
    selectLibraryItem(body.item.id);
    toast("论文链接已归档", "ok");
  } catch (error) {
    toast(`归档失败：${error.message}`, "bad");
  }
}

async function archiveLibraryUrlFromNative(url) {
  const host = activeHost();
  if (!host) {
    toast("请先连接 Codex 主机", "bad");
    return "no-host";
  }
  try {
    const response = await fetch(apiUrlFor(host.url, "/api/library"), {
      method: "POST",
      headers: { "content-type": "application/json", "x-codexpad-token": host.token },
      body: JSON.stringify({ url }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || `HTTP ${response.status}`);
    await loadLibrary(host.id, { silent: true });
    toast("链接已归档到文献库", "ok");
    return "archived";
  } catch (error) {
    toast(`归档失败：${error.message}`, "bad");
    return "error";
  }
}

async function uploadLibraryPdf() {
  const file = els.libraryPdfInput.files?.[0];
  els.libraryPdfInput.value = "";
  const host = activeHost();
  if (!file || !host) return;
  if (!file.name.toLowerCase().endsWith(".pdf")) {
    toast("请选择 PDF 文件", "bad");
    return;
  }
  els.libraryUploadBtn.disabled = true;
  els.libraryUploadBtn.textContent = "上传中…";
  try {
    const query = new URLSearchParams({ filename: file.name });
    const response = await fetch(apiUrlFor(host.url, `/api/library/upload?${query}`), {
      method: "POST",
      headers: { "content-type": "application/pdf", "x-codexpad-token": host.token },
      body: file,
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || `HTTP ${response.status}`);
    await loadLibrary();
    selectLibraryItem(body.item.id);
    toast("PDF 已归档", "ok");
  } catch (error) {
    toast(`PDF 上传失败：${error.message}`, "bad");
  } finally {
    els.libraryUploadBtn.disabled = false;
    els.libraryUploadBtn.textContent = "归档 PDF";
  }
}

async function openSelectedLibraryItem() {
  const item = state.libraryItems.find((entry) => entry.id === state.librarySelectedId);
  const host = activeHost();
  if (!item || !host) return;
  try {
    let target = item.url;
    if (item.type === "pdf") {
      if (item.readUrl && Number(item.readExpiresAt) > Date.now() + 5000) {
        target = apiUrlFor(host.url, item.readUrl);
        window.open(target, "_blank", "noopener,noreferrer");
        markLibraryOpened(host, item.id);
        return;
      }
      const response = await fetch(apiUrlFor(host.url, "/api/library/ticket"), {
        method: "POST",
        headers: { "content-type": "application/json", "x-codexpad-token": host.token },
        body: JSON.stringify({ id: item.id }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || `HTTP ${response.status}`);
      target = apiUrlFor(host.url, body.url);
    }
    window.open(target, "_blank", "noopener,noreferrer");
    markLibraryOpened(host, item.id);
  } catch (error) {
    toast(`打开文献失败：${error.message}`, "bad");
  }
}

function markLibraryOpened(host, id) {
  fetch(apiUrlFor(host.url, "/api/library"), {
      method: "POST",
      headers: { "content-type": "application/json", "x-codexpad-token": host.token },
      body: JSON.stringify({ id, lastOpenedAt: Date.now() }),
    }).catch(() => {});
}

async function deleteSelectedLibraryItem() {
  const item = state.libraryItems.find((entry) => entry.id === state.librarySelectedId);
  const host = activeHost();
  if (!item || !host) return;
  if (!await askConfirm({
    title: "删除文献？",
    message: `“${item.title || "未命名文献"}”及对应笔记将从主机删除。`,
    confirmLabel: "删除",
    danger: true,
  })) return;
  try {
    const response = await fetch(apiUrlFor(host.url, `/api/library/${encodeURIComponent(item.id)}`), {
      method: "DELETE",
      headers: { "x-codexpad-token": host.token },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    state.libraryItems = state.libraryItems.filter((entry) => entry.id !== item.id);
    state.librarySelectedId = null;
    updateLibraryCount();
    renderLibrary();
    toast("文献已删除", "ok");
  } catch (error) {
    toast(error.message, "bad");
  }
}

function libraryDate(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString([], { month: "short", day: "numeric" });
}

function formatFileSize(value) {
  if (!Number.isFinite(value)) return "";
  return value >= 1024 * 1024 ? `${(value / 1024 / 1024).toFixed(1)} MB` : `${Math.round(value / 1024)} KB`;
}

function openSettings() {
  populateSettings();
  updateSettingsStatus();
  if (state.connection === "ready") loadHostConfig().catch((error) => setApiNote(error.message));
  if (!els.settingsDialog.open) els.settingsDialog.showModal();
}

async function runThreadAction(action) {
  if (action === "settings") return openSettings();
  if (!state.thread) {
    toast("请先打开一个会话");
    return;
  }
  if (action === "rename") {
    openRenameDialog(state.thread.id);
    return;
  }
  if (action === "copy-id") {
    await copyText(state.thread.id);
    toast("会话 ID 已复制", "ok");
    return;
  }
  if (action === "fork") {
    try {
      const response = await state.rpc.request("thread/fork", { threadId: state.thread.id });
      await loadThreads();
      await openThread(response.thread.id);
      toast("已分叉会话", "ok");
    } catch (error) {
      toast(error.message, "bad");
    }
    return;
  }
  if (action === "archive") {
    await archiveThread(state.thread.id, { ask: true });
  }
}

function openRenameDialog(threadId) {
  const thread = state.threads.find((entry) => entry.id === threadId)
    || (state.thread?.id === threadId ? state.thread : null);
  if (!thread) return;
  renameThreadId = threadId;
  els.renameInput.value = thread.name || thread.preview?.split("\n")[0] || "";
  els.renameDialog.showModal();
  setTimeout(() => els.renameInput.select(), 60);
}

function toggleMoreMenu() {
  if (!els.moreMenu.classList.contains("hidden")) return hideMoreMenu();
  const rect = els.moreBtn.getBoundingClientRect();
  els.moreMenu.style.top = `${rect.bottom + 6}px`;
  els.moreMenu.style.right = `${Math.max(12, window.innerWidth - rect.right)}px`;
  els.moreMenu.classList.remove("hidden");
}

function hideMoreMenu() {
  els.moreMenu.classList.add("hidden");
}

function showAttachMenu() {
  const existing = $("#attachMenu");
  if (existing) {
    existing.remove();
    return;
  }
  const menu = document.createElement("div");
  menu.id = "attachMenu";
  menu.className = "popover";
  const rect = els.attachBtn.getBoundingClientRect();
  menu.style.left = `${Math.max(10, rect.left)}px`;
  menu.style.top = `${Math.max(10, rect.top - 96)}px`;
  menu.innerHTML = `
    <button data-pick="photo"><svg class="icon"><use href="#i-image" /></svg>照片图库</button>
    <button data-pick="camera"><svg class="icon"><use href="#i-camera" /></svg>拍照</button>`;
  menu.addEventListener("click", (event) => {
    const pick = event.target.closest("[data-pick]")?.dataset.pick;
    if (pick === "photo") els.photoInput.click();
    if (pick === "camera") els.cameraInput.click();
    menu.remove();
  });
  document.body.appendChild(menu);
  setTimeout(() => {
    document.addEventListener("pointerdown", function close(event) {
      if (!menu.contains(event.target)) {
        menu.remove();
        document.removeEventListener("pointerdown", close);
      }
    });
  }, 0);
}

/* ------------------------------------------------------------------ */
/* Hosts                                                               */
/* ------------------------------------------------------------------ */

function connectionFor(hostId) {
  let connection = state.connections.get(hostId);
  if (!connection) {
    connection = {
      rpc: null,
      status: "idle",
      message: "",
      reconnectAttempt: 0,
      reconnectTimer: null,
    };
    state.connections.set(hostId, connection);
  }
  return connection;
}

function disconnectHost(hostId, { clearRuntime = false } = {}) {
  const connection = connectionFor(hostId);
  clearTimeout(connection.reconnectTimer);
  connection.reconnectTimer = null;
  connection.rpc?.close();
  connection.rpc = null;
  connection.status = "idle";
  connection.message = "";
  connection.reconnectAttempt = 0;
  if (clearRuntime) state.runtimes.delete(hostId);
}

function ensureHostRuntime(hostId) {
  let runtime = state.runtimes.get(hostId);
  if (!runtime) {
    runtime = {
      info: null,
      health: null,
      hostConfig: null,
      apiHasKey: false,
      threads: [],
      thread: null,
      turns: [],
      threadReadOnly: false,
      resumedThreadId: null,
      threadBlockedReason: "",
      activeTurnId: null,
      activeThreads: new Map(),
      threadCache: new Map(),
      threadPrefetching: new Map(),
      prefetchToken: 0,
      pending: [],
      currentRequest: null,
      models: [],
      attachments: [],
      imagePreview: new Map(),
      sending: false,
      booted: false,
    };
    state.runtimes.set(hostId, runtime);
  }
  return runtime;
}

function captureActiveRuntime() {
  const host = activeHost();
  if (!host) return;
  const runtime = ensureHostRuntime(host.id);
  if (state.thread) {
    runtime.threadCache.set(state.thread.id, {
      thread: state.thread,
      turns: state.turns,
      loadedAt: Date.now(),
    });
  }
  Object.assign(runtime, {
    info: state.info,
    health: state.health,
    hostConfig: state.hostConfig,
    apiHasKey: state.apiHasKey,
    threads: state.threads,
    thread: state.thread,
    turns: state.turns,
    threadReadOnly: state.threadReadOnly,
    resumedThreadId: state.resumedThreadId,
    threadBlockedReason: state.threadBlockedReason,
    activeTurnId: state.activeTurnId,
    activeThreads: state.activeThreads,
    pending: state.pending,
    currentRequest: state.currentRequest,
    models: state.models,
    attachments: state.attachments,
    imagePreview: state.imagePreview,
    sending: state.sending,
    booted: state.booted,
  });
}

function restoreHostRuntime(hostId) {
  const host = state.settings.hosts.find((entry) => entry.id === hostId);
  if (!host) return;
  const runtime = ensureHostRuntime(hostId);
  const connection = connectionFor(hostId);
  closeApproval();
  state.host = host;
  state.rpc = connection.rpc;
  state.info = runtime.info;
  state.health = runtime.health;
  state.hostConfig = runtime.hostConfig;
  state.apiHasKey = runtime.apiHasKey;
  state.threads = runtime.threads;
  state.thread = runtime.thread;
  state.turns = runtime.turns;
  state.threadReadOnly = runtime.threadReadOnly;
  state.resumedThreadId = runtime.resumedThreadId;
  state.threadBlockedReason = runtime.threadBlockedReason;
  state.itemEls.clear();
  state.activeTurnId = runtime.activeTurnId;
  state.activeThreads = runtime.activeThreads;
  state.pending = runtime.pending;
  state.currentRequest = runtime.currentRequest;
  state.models = runtime.models;
  state.attachments = runtime.attachments;
  state.imagePreview = runtime.imagePreview;
  state.sending = runtime.sending;
  state.booted = runtime.booted;
  state.refreshingThreads = null;
  state.connection = connection.status;
  stopMetricsPolling();
  clearTimeout(state.librarySaveTimer);
  state.libraryItems = [];
  state.librarySelectedId = null;
  state.librarySearch = "";
  state.libraryEnriching.clear();
  if (els.libraryDialog.open) els.libraryDialog.close();
  updateLibraryCount();
  renderSidebar();
  renderTimeline();
  updateHeader();
  updateComposerMeta();
  updateThreadNotice();
  updateApprovalHint();
  renderHostList();
  if (state.currentRequest || state.pending[0]) {
    const request = state.currentRequest || state.pending[0];
    setTimeout(() => {
      if (activeHost()?.id === hostId && !els.approvalDialog.open) showApproval(request);
    }, 80);
  }
}

function renderHostList() {
  const hosts = state.settings.hosts;
  for (const [container, compact] of [[els.hostList, false], [els.gateHosts, true]]) {
    if (!container) continue;
    container.innerHTML = "";
    if (compact) container.classList.toggle("hidden", hosts.length === 0);
    if (!hosts.length && !compact) {
      const empty = document.createElement("div");
      empty.className = "thread-empty";
      empty.textContent = "还没有保存的主机";
      container.appendChild(empty);
      continue;
    }
    for (const host of hosts) {
      const active = host.id === state.settings.activeHostId;
      const connection = connectionFor(host.id);
      const statusClass = connection.status === "ready"
        ? "ok"
        : connection.status === "connecting"
          ? "warn"
          : ["offline", "error"].includes(connection.status) ? "bad" : "";
      const statusText = connection.status === "ready"
        ? "已连接"
        : connection.status === "connecting"
          ? "连接中"
          : connection.status === "error"
            ? "连接错误"
            : connection.status === "offline" ? "离线" : "未连接";
      const approvalText = ensureHostRuntime(host.id).pending.length ? " · 待审批" : "";
      const row = document.createElement("div");
      row.className = `host-row${active ? " active" : ""}`;
      row.dataset.hostId = host.id;
      row.innerHTML = `
        <button class="host-main" data-host-action="switch" type="button">
          <span class="dot ${statusClass}"></span>
          <span class="host-text">
            <strong>${esc(host.name || hostNameFromUrl(host.url))}</strong>
            <small>${esc(host.url)} · ${statusText}${approvalText}</small>
          </span>
        </button>
        ${compact ? "" : `
          <button class="icon-btn" data-host-action="edit" aria-label="编辑"><svg class="icon"><use href="#i-pencil" /></svg></button>
          <button class="icon-btn" data-host-action="remove" aria-label="移除"><svg class="icon"><use href="#i-trash" /></svg></button>`}`;
      container.appendChild(row);
    }
  }
  updateHostChip();
}

function updateHostChip() {
  if (!els.hostChipText || !els.hostOnlineCount) return;
  const host = activeHost();
  const online = state.settings.hosts.filter((entry) => connectionFor(entry.id).status === "ready").length;
  els.hostChipText.textContent = host?.name || (host ? hostNameFromUrl(host.url) : "未连接");
  els.hostOnlineCount.textContent = String(online);
  els.hostOnlineCount.classList.toggle("partial", online > 1);
  els.hostBtn.title = `${online}/${state.settings.hosts.length} 台主机在线 · 点击切换`;
}

function switchHost(id) {
  const host = state.settings.hosts.find((entry) => entry.id === id);
  if (!host) return;
  const same = state.settings.activeHostId === id;
  if (!same) {
    const previous = activeHost();
    if (previous) {
      saveSettings();
      captureActiveRuntime();
      closeApproval();
    }
    state.settings.activeHostId = id;
    hydrateHostSettings(host);
    restoreHostRuntime(id);
  }
  saveSettings();
  closeHostUi();
  const connection = connectionFor(id);
  if (same && connection.status === "ready") return;
  if (connection.status === "ready") {
    hideGate();
    setConnection("ready");
    onReady(id).catch((error) => toast(error.message, "bad"));
  } else {
    setConnection(connection.status, connection.message);
    connect({ hostId: id, manual: connection.status !== "connecting" });
  }
}

function closeHostUi() {
  if (els.settingsDialog.open) els.settingsDialog.close();
  hideGate();
}

function resetSessionState() {
  state.threads = [];
  state.thread = null;
  state.turns = [];
  state.threadReadOnly = false;
  state.resumedThreadId = null;
  state.threadBlockedReason = "";
  state.itemEls.clear();
  state.activeTurnId = null;
  state.activeThreads.clear();
  state.pending = [];
  state.currentRequest = null;
  state.models = [];
  state.attachments = [];
  state.imagePreview = new Map();
  state.sending = false;
  state.hostConfig = null;
  state.apiHasKey = false;
  state.health = null;
  state.info = null;
  state.booted = false;
  closeApproval();
  renderSidebar();
  renderTimeline();
  updateHeader();
  updateComposerMeta();
  updateThreadNotice();
  updateApprovalHint();
}

function openHostDialog(host = null) {
  els.hostId.value = host?.id || "";
  els.hostDialogTitle.textContent = host ? "编辑主机" : "添加远程主机";
  els.hostName.value = host?.name || "";
  els.hostUrl.value = host?.url || "";
  els.hostToken.value = host?.token || "";
  if (!els.hostDialog.open) els.hostDialog.showModal();
}

function saveHostFromDialog(event) {
  event.preventDefault();
  if (event.submitter?.value === "cancel") {
    els.hostDialog.close();
    return;
  }
  const token = els.hostToken.value.trim();
  if (!token) {
    toast("请填写 Access Token", "bad");
    return;
  }
  let url;
  try {
    url = normalizeBaseUrl(els.hostUrl.value);
  } catch (error) {
    toast(error.message, "bad");
    return;
  }
  if (location.protocol === "https:" && url.startsWith("http://")) {
    toast("HTTPS 页面不能连接 http:// 主机，请给远程主机配置 HTTPS", "bad");
    return;
  }
  const id = els.hostId.value;
  let host = id ? state.settings.hosts.find((entry) => entry.id === id) : null;
  const isNew = !host;
  const wasActive = host && state.settings.activeHostId === host.id;
  const previousUrl = host?.url;
  const previousToken = host?.token;
  if (!host) {
    host = createHost("", url, token);
    state.settings.hosts.push(host);
  }
  host.url = url;
  host.token = token;
  host.name = els.hostName.value.trim() || hostNameFromUrl(url);
  els.hostDialog.close();
  const endpointChanged = host.url !== previousUrl || host.token !== previousToken;

  if (isNew) {
    switchHost(host.id);
    return;
  }
  if (endpointChanged) disconnectHost(host.id, { clearRuntime: true });
  if (wasActive) {
    hydrateHostSettings(host);
    if (endpointChanged) connect({ hostId: host.id, manual: true });
    saveSettings();
    renderHostList();
    return;
  }
  saveSettings();
  renderHostList();
  if (endpointChanged || !connectionFor(host.id).rpc) {
    connect({ hostId: host.id, manual: true });
  }
}

async function removeHost(id) {
  await removeSavedHost(id, { ask: true });
}

async function removeSavedHost(id, { ask = false } = {}) {
  const host = state.settings.hosts.find((entry) => entry.id === id);
  if (!host) return;
  if (ask && !await askConfirm({
    title: "移除主机？",
    message: `“${host.name || hostNameFromUrl(host.url)}”只会从这台 iPad 上移除。`,
    confirmLabel: "移除",
    danger: true,
  })) return;
  const wasActive = state.settings.activeHostId === id;
  const nextHost = state.settings.hosts.find((entry) => entry.id !== id);
  if (wasActive && nextHost) switchHost(nextHost.id);
  disconnectHost(id, { clearRuntime: true });
  state.connections.delete(id);
  state.settings.hosts = state.settings.hosts.filter((entry) => entry.id !== id);
  if (wasActive && !nextHost) {
    state.settings.activeHostId = null;
    hydrateHostSettings(null);
    state.host = null;
    state.rpc = null;
    resetSessionState();
    setConnection("idle");
    showGate();
  }
  saveSettings();
  renderHostList();
}

/* ------------------------------------------------------------------ */
/* Host API configuration                                              */
/* ------------------------------------------------------------------ */

async function loadHostConfig() {
  if (state.connection !== "ready") {
    els.apiSummary.textContent = "未连接";
    els.apiDetail.textContent = "连接主机后可读取配置";
    return;
  }
  const hostId = activeHost()?.id;
  const rpc = connectionFor(hostId).rpc;
  if (!rpc) return;
  const response = await rpc.request("config/read", { cwd: state.settings.cwd || undefined });
  if (activeHost()?.id !== hostId) return;
  const config = response.config || {};
  state.hostConfig = config;
  const providers = config.model_providers && typeof config.model_providers === "object" ? config.model_providers : {};
  const providerId = config.model_provider || Object.keys(providers)[0] || "openai";
  const provider = providers[providerId] || {};
  state.apiHasKey = Boolean(provider.experimental_bearer_token);

  els.apiProviderId.value = providerId;
  els.apiProviderName.value = provider.name || (providerId === "openai" ? "OpenAI" : providerId);
  els.apiBaseUrl.value = provider.base_url || "";
  els.apiKey.value = "";
  els.apiKey.placeholder = state.apiHasKey ? "已配置（留空则不修改）" : "sk-…";
  els.apiWire.value = "responses";
  els.apiModel.value = config.model || "";
  els.apiSummary.textContent = `${provider.name || providerId} · ${config.model || "默认模型"}`;
  els.apiDetail.textContent = `${provider.base_url || "官方/默认地址"} · wire ${provider.wire_api || "responses"} · API Key ${state.apiHasKey ? "已配置" : "未配置"}`;

  els.providerIdOptions.innerHTML = [...new Set([...Object.keys(providers), "openai"])]
    .map((id) => `<option value="${esc(id)}"></option>`)
    .join("");
  els.apiModelOptions.innerHTML = [...new Set([...state.models.map((model) => model.model), config.model].filter(Boolean))]
    .map((model) => `<option value="${esc(model)}"></option>`)
    .join("");
  setApiNote("修改只影响新会话。当前会话可以新建一个继续使用新 API。");
}

async function saveHostConfig() {
  const host = activeHost();
  if (!host || state.connection !== "ready") {
    toast("请先连接主机", "bad");
    return;
  }
  const rpc = connectionFor(host.id).rpc;
  if (!rpc) return;
  const providerId = els.apiProviderId.value.trim();
  if (!/^[A-Za-z0-9._-]+$/.test(providerId)) {
    setApiNote("Provider ID 只能包含字母、数字、点、下划线和连字符", true);
    return;
  }
  const model = els.apiModel.value.trim();
  if (!model) {
    setApiNote("请填写默认模型", true);
    return;
  }
  const name = els.apiProviderName.value.trim() || providerId;
  const baseUrl = els.apiBaseUrl.value.trim();
  if (baseUrl) {
    try {
      const parsed = new URL(baseUrl);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") throw new Error();
    } catch {
      setApiNote("Base URL 需要是 http(s):// 地址", true);
      return;
    }
  }
  const wire = "responses";
  const key = els.apiKey.value.trim();

  let backup = null;
  try {
    const response = await fetch(apiUrlFor(host.url, "/api/config/backup"), {
      method: "POST",
      headers: { "x-codexpad-token": host.token },
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || `HTTP ${response.status}`);
    backup = body;
  } catch (error) {
    setApiNote(`备份失败，未保存：${error.message}`, true);
    return;
  }

  const edits = [
    { keyPath: "model", value: model, mergeStrategy: "upsert" },
    { keyPath: "model_provider", value: providerId, mergeStrategy: "upsert" },
  ];
  if (providerId !== "openai") {
    edits.push(
      { keyPath: `model_providers.${providerId}.name`, value: name, mergeStrategy: "upsert" },
      { keyPath: `model_providers.${providerId}.wire_api`, value: wire, mergeStrategy: "upsert" },
      { keyPath: `model_providers.${providerId}.requires_openai_auth`, value: false, mergeStrategy: "upsert" },
    );
    if (baseUrl) edits.push({ keyPath: `model_providers.${providerId}.base_url`, value: baseUrl, mergeStrategy: "upsert" });
    if (key) edits.push({ keyPath: `model_providers.${providerId}.experimental_bearer_token`, value: key, mergeStrategy: "upsert" });
  }

  try {
    await rpc.request("config/batchWrite", { edits, reloadUserConfig: true }, { timeout: 45000 });
    if (activeHost()?.id !== host.id) return;
    state.settings.model = model;
    saveSettings();
    els.apiKey.value = "";
    await loadModels().catch(() => {});
    await loadHostConfig().catch(() => {});
    updateModelChip();
    setApiNote(`已保存${backup?.name ? `，备份：${backup.name}` : ""}。新会话将使用 ${model}。`);
    toast("主机 API 配置已保存", "ok");
  } catch (error) {
    setApiNote(`保存失败：${error.message}`, true);
    toast(error.message, "bad");
  }
}

function setApiNote(text, bad = false) {
  els.apiNote.textContent = text;
  els.apiNote.style.color = bad ? "var(--bad)" : "";
}

/* ------------------------------------------------------------------ */
/* Misc                                                                */
/* ------------------------------------------------------------------ */

function openDrawer() {
  if (window.matchMedia("(max-width: 920px)").matches) {
    els.app.classList.add("drawer-open");
  }
  updateSidebarToggleState();
}

function closeDrawer() {
  els.app.classList.remove("drawer-open");
  updateSidebarToggleState();
}

function toggleSidebar() {
  if (window.matchMedia("(max-width: 920px)").matches) {
    els.app.classList.toggle("drawer-open");
  } else {
    els.app.classList.toggle("sidebar-collapsed");
  }
  updateSidebarToggleState();
}

function sidebarIsVisible() {
  return window.matchMedia("(max-width: 920px)").matches
    ? els.app.classList.contains("drawer-open")
    : !els.app.classList.contains("sidebar-collapsed");
}

function setSidebarVisible(visible) {
  if (window.matchMedia("(max-width: 920px)").matches) {
    els.app.classList.toggle("drawer-open", visible);
  } else {
    els.app.classList.toggle("sidebar-collapsed", !visible);
  }
  updateSidebarToggleState();
}

function beginSidebarTouch(event) {
  if (event.touches.length !== 1 || sidebarTouchGesture) return;
  const touch = event.touches[0];
  if (event.target.closest("button, input, textarea, select, a")) return;
  const visible = sidebarIsVisible();
  if (visible) {
    const rect = els.sidebar.getBoundingClientRect();
    if (
      touch.clientX < rect.left ||
      touch.clientX > rect.right ||
      touch.clientY < rect.top ||
      touch.clientY > rect.bottom
    ) return;
    if (event.target.closest(".thread-swipe")) return;
  } else if (touch.clientX > 32) {
    return;
  }
  sidebarTouchGesture = {
    startX: touch.clientX,
    startY: touch.clientY,
    visible,
    handled: false,
  };
}

function moveSidebarTouch(event) {
  const gesture = sidebarTouchGesture;
  if (!gesture || event.touches.length !== 1) return;
  const touch = event.touches[0];
  const deltaX = touch.clientX - gesture.startX;
  const deltaY = touch.clientY - gesture.startY;
  if (Math.abs(deltaY) > 20 && Math.abs(deltaY) > Math.abs(deltaX)) {
    sidebarTouchGesture = null;
    return;
  }
  if (Math.abs(deltaX) < 12 || Math.abs(deltaX) <= Math.abs(deltaY) + 4) return;
  if (event.cancelable) event.preventDefault();
  if (gesture.handled) return;
  if (gesture.visible && deltaX < -60) {
    gesture.handled = true;
    setSidebarVisible(false);
  } else if (!gesture.visible && deltaX > 60) {
    gesture.handled = true;
    setSidebarVisible(true);
  }
}

function endSidebarTouch() {
  sidebarTouchGesture = null;
}

function updateSidebarToggleState() {
  const compact = window.matchMedia("(max-width: 920px)").matches;
  const expanded = compact
    ? els.app.classList.contains("drawer-open")
    : !els.app.classList.contains("sidebar-collapsed");
  els.menuBtn.setAttribute("aria-expanded", String(expanded));
}

function collapseSidebarFromContent(event) {
  if (window.innerWidth <= 920 || !sidebarIsVisible()) return;
  if (event.target.closest("button, a, input, textarea, select, video, audio, dialog")) return;
  setSidebarVisible(false);
}

function resizeInput() {
  els.input.style.height = "auto";
  els.input.style.height = `${Math.min(els.input.scrollHeight, 190)}px`;
}

function scrollToBottom(force = false) {
  const element = els.timeline;
  if (force || isNearBottom()) {
    if (force) els.scrollBottomBtn.classList.add("hidden");
    requestAnimationFrame(() => {
      element.scrollTop = element.scrollHeight;
      requestAnimationFrame(updateScrollButton);
    });
  }
}

function maybeScroll() {
  if (isNearBottom()) scrollToBottom();
}

function isNearBottom() {
  const element = els.timeline;
  return element.scrollHeight - element.scrollTop - element.clientHeight < 160;
}

function updateScrollButton() {
  const element = els.timeline;
  const hasHistory = Boolean(state.thread && element.scrollHeight > element.clientHeight + 24);
  const awayFromBottom = element.scrollHeight - element.scrollTop - element.clientHeight > 120;
  els.scrollBottomBtn.classList.toggle("hidden", !(hasHistory && awayFromBottom));
}

function showGate(message = "") {
  els.gate.classList.remove("hidden");
  els.gateUrl.value = activeHost()?.url || location.origin;
  els.gateToken.value = activeHost()?.token || "";
  els.gateError.textContent = message;
  els.gateError.classList.toggle("hidden", !message);
  renderHostList();
}

function hideGate() {
  els.gate.classList.add("hidden");
  els.gateError.classList.add("hidden");
}

function toast(message, kind = "") {
  const element = document.createElement("div");
  element.className = `toast ${kind}`.trim();
  element.textContent = message;
  els.toasts.appendChild(element);
  setTimeout(() => {
    element.style.opacity = "0";
    element.style.transition = "opacity .2s ease";
    setTimeout(() => element.remove(), 240);
  }, 3200);
}

async function copyText(value) {
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    const area = document.createElement("textarea");
    area.value = value;
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }
}

function readTokenFromHash() {
  const params = new URLSearchParams(location.hash.replace(/^#/, ""));
  const token = params.get("t") || params.get("token");
  if (!token) return null;
  history.replaceState(null, "", `${location.pathname}${location.search}`);
  return token;
}

function normalizeSettings(raw) {
  const settings = { ...defaultSettings, ...raw };
  if (settings.theme === "light" || settings.theme === "system") settings.theme = "cream";
  if (!["white", "cream", "dark"].includes(settings.theme)) settings.theme = "cream";
  settings.fontScale = Number(settings.fontScale);
  if (!Number.isFinite(settings.fontScale)) settings.fontScale = 1;
  settings.fontScale = Math.max(0.85, Math.min(1.35, settings.fontScale));
  if (!Array.isArray(settings.hosts)) settings.hosts = [];
  if (!settings.hosts.length && settings.token) {
    settings.hosts.push(createHost(hostNameFromUrl(location.origin), location.origin, settings.token));
  }
  if (settings.hosts.length && !settings.hosts.some((host) => host.id === settings.activeHostId)) {
    settings.activeHostId = settings.hosts[0].id;
  }
  const legacySession = {
    model: settings.model || "",
    effort: settings.effort || "",
    approvalPolicy: settings.approvalPolicy || defaultSession().approvalPolicy,
    sandbox: settings.sandbox || defaultSession().sandbox,
    cwd: settings.cwd || "",
    lastThreadId: settings.lastThreadId || null,
  };
  for (const host of settings.hosts) {
    host.pinnedThreadIds = Array.isArray(host.pinnedThreadIds)
      ? [...new Set(host.pinnedThreadIds)]
      : [];
    if (!host.session || typeof host.session !== "object") {
      host.session = host.id === settings.activeHostId ? { ...legacySession } : defaultSession();
    } else {
      host.session = { ...defaultSession(), ...host.session };
    }
  }
  const active = settings.hosts.find((host) => host.id === settings.activeHostId);
  if (active) Object.assign(settings, defaultSession(), active.session);
  delete settings.token;
  return settings;
}

function activeHost() {
  return state.settings.hosts.find((host) => host.id === state.settings.activeHostId) || null;
}

function sessionSnapshot() {
  return {
    model: state.settings.model || "",
    effort: state.settings.effort || "",
    approvalPolicy: state.settings.approvalPolicy || defaultSession().approvalPolicy,
    sandbox: state.settings.sandbox || defaultSession().sandbox,
    cwd: state.settings.cwd || "",
    lastThreadId: state.settings.lastThreadId || null,
  };
}

function hydrateHostSettings(host) {
  Object.assign(state.settings, defaultSession(), host?.session || {});
}

function createHost(name, url, token) {
  return { id: uid(), name, url, token, pinnedThreadIds: [], session: defaultSession() };
}

function applyPairingToken(token) {
  let host = state.settings.hosts.find((entry) => entry.url === location.origin);
  if (!host) {
    host = createHost(hostNameFromUrl(location.origin), location.origin, token);
    state.settings.hosts.push(host);
  } else {
    host.token = token;
  }
  state.settings.activeHostId = host.id;
  hydrateHostSettings(host);
  saveSettings();
}

function uid() {
  return `h-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function hostNameFromUrl(value) {
  try {
    return new URL(value).hostname.replace(/\.local$/i, "");
  } catch {
    return "Codex 主机";
  }
}

function normalizeBaseUrl(value) {
  let text = String(value || "").trim();
  if (!text) return location.origin;
  if (!/^https?:\/\//i.test(text)) text = `http://${text}`;
  const url = new URL(text);
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("地址必须以 http:// 或 https:// 开头");
  url.hash = "";
  url.search = "";
  return url.toString().replace(/\/+$/, "");
}

function wsUrlFor(base) {
  const url = new URL(base);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.pathname = `${url.pathname.replace(/\/+$/, "")}/ws`;
  url.search = "";
  url.hash = "";
  return url.toString();
}

function apiUrlFor(base, path) {
  const root = String(base || location.origin).replace(/\/+$/, "");
  return `${root}${path.startsWith("/") ? path : `/${path}`}`;
}

function loadSettings() {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveSettings() {
  const host = activeHost();
  if (host) host.session = sessionSnapshot();
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));
}

function approvalLabel(value) {
  if (value === "never") return "无需审批";
  if (value === "untrusted") return "仅可信自动";
  return "按需审批";
}

function sandboxLabel(value) {
  if (value === "read-only") return "只读";
  if (value === "danger-full-access") return "完全访问";
  return "读写沙箱";
}

function effortLabel(value) {
  const labels = { minimal: "极简", low: "低", medium: "中", high: "高", xhigh: "很高", max: "最大", ultra: "Ultra" };
  return labels[value] || value || "默认";
}

function shortPath(value) {
  if (!value) return "未设置";
  const parts = String(value).split("/").filter(Boolean);
  if (parts.length <= 2) return value;
  return `…/${parts.slice(-2).join("/")}`;
}

function relativeTime(timestamp) {
  if (!timestamp) return "刚刚";
  const date = new Date(Number(timestamp) * 1000);
  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "刚刚";
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} 天前`;
  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

function dateGroup(timestamp) {
  if (!timestamp) return "更早";
  const date = new Date(Number(timestamp) * 1000);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const time = date.getTime();
  if (time >= startOfToday) return "今天";
  if (time >= startOfToday - 86400000) return "昨天";
  if (time >= startOfToday - 7 * 86400000) return "最近 7 天";
  return "更早";
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  if (location.protocol !== "https:" && location.hostname !== "localhost" && location.hostname !== "127.0.0.1") return;
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
