#!/data/data/com.termux/files/usr/bin/bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PORT="${TERMUX_DEMO_PORT:-8765}"
HOST="${TERMUX_DEMO_HOST:-127.0.0.1}"
STATIC="$ROOT/frontend/dist"

for arg in "$@"; do
  case "$arg" in
    --lan) HOST="0.0.0.0" ;;
    --host=*) HOST="${arg#*=}" ;;
    --port=*) PORT="${arg#*=}" ;;
    -h|--help)
      cat <<'EOF'
Usage: termux_demo.sh [--lan] [--host=HOST] [--port=PORT]

  --lan         Bind to 0.0.0.0 so other devices on the same Wi-Fi can connect.
  --host=HOST   Explicit bind address (default: 127.0.0.1).
  --port=PORT   Preferred port (default: 8765). A free port is chosen if busy.

Environment: TERMUX_DEMO_HOST, TERMUX_DEMO_PORT
EOF
      exit 0
      ;;
    *) echo "Unknown option: $arg (try --help)" >&2; exit 2 ;;
  esac
done

PORT="$(python3 - "$HOST" "$PORT" <<'PY'
import socket
import sys

host = sys.argv[1]
start = int(sys.argv[2])
for candidate in range(start, start + 25):
    with socket.socket() as sock:
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            sock.bind((host, candidate))
        except OSError:
            continue
        print(candidate)
        break
else:
    print(start)
PY
)"
if [ "$HOST" = "0.0.0.0" ] || [ "$HOST" = "::" ] || [ "$HOST" = "127.0.0.1" ]; then
  OPEN_HOST="127.0.0.1"
else
  OPEN_HOST="$HOST"
fi
URL="http://$OPEN_HOST:$PORT/"

if [ ! -f "$STATIC/index.html" ] || ! grep -q "demo@agent-civilization.local" "$STATIC"/assets/*.js 2>/dev/null; then
  echo "Собираю frontend в Termux demo-режиме (auto-login)…"
  (cd "$ROOT/frontend" && npm run build:termux)
fi

if command -v termux-open-url >/dev/null 2>&1; then
  (sleep 1; termux-open-url "$URL" >/dev/null 2>&1 || true) &
fi

exec python3 -u "$ROOT/scripts/termux_demo.py" --host "$HOST" --port "$PORT" --static "$STATIC"
