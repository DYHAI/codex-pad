#!/usr/bin/env bash
set -euo pipefail

TARGET=""
LOCAL_PORT=8787
REMOTE_PORT=8787
BIND=0.0.0.0

usage() {
  cat <<'EOF'
Usage: ./scripts/ssh-tunnel.sh <user@host> [options]

Forward a remote Codex Pad bridge to this Mac so an iPad on the same LAN can use it.

  --local-port <port>    Port opened on this Mac (default: 8787)
  --remote-port <port>   Bridge port on the remote host (default: 8787)
  --bind <addr>          Local bind address (default: 0.0.0.0; use 127.0.0.1 for local-only)
  -h, --help             Show this help
EOF
}

if [[ $# -gt 0 && "$1" != --* ]]; then
  TARGET="$1"
  shift
fi
while [[ $# -gt 0 ]]; do
  case "$1" in
    --local-port) LOCAL_PORT="$2"; shift 2 ;;
    --remote-port) REMOTE_PORT="$2"; shift 2 ;;
    --bind) BIND="$2"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Unknown option: $1" >&2; usage >&2; exit 1 ;;
  esac
done

if [[ -z "$TARGET" ]]; then
  usage >&2
  exit 1
fi

echo "Forwarding ${BIND}:${LOCAL_PORT} -> ${TARGET}:127.0.0.1:${REMOTE_PORT}"
echo "Keep this terminal open. Press Ctrl-C to stop."
echo "Remote token: ssh $TARGET 'cat ~/.ipad-codex/token'"
echo
exec ssh -N -o ExitOnForwardFailure=yes -L "${BIND}:${LOCAL_PORT}:127.0.0.1:${REMOTE_PORT}" "$TARGET"
