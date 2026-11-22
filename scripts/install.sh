#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PORT=8787
HOST=0.0.0.0
WORKSPACE="${HOME}"
INSTALL_SERVICE=0
ROTATE_TOKEN=0

usage() {
  cat <<'EOF'
Usage: ./scripts/install.sh [options]

  --service              Install and start a user background service
  --cwd <dir>            Default workspace for new Codex threads (default: $HOME)
  --host <addr>          Bind address for the bridge (default: 0.0.0.0)
  --port <port>          Bridge port (default: 8787)
  --rotate-token         Replace the saved access token
  -h, --help             Show this help
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --service) INSTALL_SERVICE=1; shift ;;
    --cwd) WORKSPACE="$2"; shift 2 ;;
    --host) HOST="$2"; shift 2 ;;
    --port) PORT="$2"; shift 2 ;;
    --rotate-token) ROTATE_TOKEN=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Unknown option: $1" >&2; usage >&2; exit 1 ;;
  esac
done

if ! command -v node >/dev/null 2>&1; then
  echo "error: Node.js 20 or newer is required" >&2
  exit 1
fi

NODE_MAJOR="$(node -p 'Number(process.versions.node.split(".")[0])')"
if [[ "$NODE_MAJOR" -lt 20 ]]; then
  echo "error: Node.js 20 or newer is required (found $(node -v))" >&2
  exit 1
fi

CODEX_BIN="$(command -v codex || true)"
if [[ -z "$CODEX_BIN" && -x "/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex" ]]; then
  CODEX_BIN="/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex"
fi
if [[ -z "$CODEX_BIN" ]]; then
  echo "error: codex CLI not found in PATH. Install Codex CLI first." >&2
  exit 1
fi

mkdir -p "$WORKSPACE"
cd "$ROOT"
npm install --omit=dev

TOKEN="$(ROTATE_TOKEN="$ROTATE_TOKEN" node --input-type=module -e '
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const home = process.env.CODEX_PAD_HOME ? path.resolve(process.env.CODEX_PAD_HOME) : path.join(os.homedir(), ".ipad-codex");
fs.mkdirSync(home, { recursive: true, mode: 0o700 });
const file = path.join(home, "token");
let token = fs.existsSync(file) ? fs.readFileSync(file, "utf8").trim() : "";
if (!token || process.env.ROTATE_TOKEN === "1") {
  token = crypto.randomBytes(24).toString("base64url");
  fs.writeFileSync(file, token, { mode: 0o600 });
}
process.stdout.write(token);
')"

if [[ "$INSTALL_SERVICE" -eq 1 ]]; then
  node "$ROOT/scripts/install-service.mjs" install \
    --root "$ROOT" \
    --node "$(command -v node)" \
    --codex "$CODEX_BIN" \
    --cwd "$WORKSPACE" \
    --host "$HOST" \
    --port "$PORT"
fi

echo
echo "Codex Pad is installed."
echo "Access Token: $TOKEN"
echo "Next: node scripts/link.mjs --port $PORT"
if [[ "$INSTALL_SERVICE" -eq 0 ]]; then
  echo "Start now: cd \"$ROOT\" && npm start -- --cwd \"$WORKSPACE\" --port $PORT"
fi
