#!/usr/bin/env bash
# Zuzo Server — one-command installer for Linux and macOS.
# Usage: curl -fsSL https://raw.githubusercontent.com/Mohammad-amin-sabouhi/Zuzo/main/install-server.sh | bash
set -euo pipefail

REPO="${ZUZO_REPO:-Mohammad-amin-sabouhi/Zuzo}"
BRANCH="${ZUZO_BRANCH:-main}"
HOME_DIR="${ZUZO_HOME:-$HOME/.zuzo-server}"
APP_DIR="${ZUZO_INSTALL_DIR:-$HOME_DIR/app}"
NO_START="${ZUZO_NO_START:-0}"

say() { printf '\033[36m%s\033[0m\n' "$*"; }
ok() { printf '\033[32m✓ %s\033[0m\n' "$*"; }
err() { printf '\033[31m✗ %s\033[0m\n' "$*" >&2; }

if [ -z "${ZUZO_BIN_DIR:-}" ]; then
  if [ -w /usr/local/bin ] 2>/dev/null; then BIN_DIR=/usr/local/bin; else BIN_DIR="$HOME/.local/bin"; fi
else
  BIN_DIR="$ZUZO_BIN_DIR"
fi

if command -v curl >/dev/null 2>&1; then
  fetch_to() { curl -fsSL "$1" -o "$2"; }
  fetch_out() { curl -fsSL "$1"; }
elif command -v wget >/dev/null 2>&1; then
  fetch_to() { wget -qO "$2" "$1"; }
  fetch_out() { wget -qO- "$1"; }
else
  err 'curl or wget is required.'; exit 1
fi
command -v tar >/dev/null 2>&1 || { err 'tar is required.'; exit 1; }

say 'Zuzo Server installer'

NODE_BIN="$(command -v node || true)"
if [ -n "$NODE_BIN" ]; then
  major="$("$NODE_BIN" -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)"
  if [ "$major" -lt 18 ] 2>/dev/null; then NODE_BIN=''; fi
fi
if [ -z "$NODE_BIN" ]; then
  say 'Node.js 18+ not found; downloading a portable Node.js runtime…'
  os="$(uname -s | tr '[:upper:]' '[:lower:]')"
  arch="$(uname -m)"
  case "$os-$arch" in
    linux-x86_64) node_platform='linux-x64' ;;
    linux-aarch64|linux-arm64) node_platform='linux-arm64' ;;
    darwin-x86_64) node_platform='darwin-x64' ;;
    darwin-arm64) node_platform='darwin-arm64' ;;
    *) err "Unsupported platform: $os-$arch. Install Node.js 18+ manually and re-run."; exit 1 ;;
  esac
  node_dir="$HOME_DIR/node"
  mkdir -p "$node_dir"
  shasums="$(fetch_out https://nodejs.org/dist/latest-v22.x/SHASUMS256.txt)"
  filename="$(printf '%s\n' "$shasums" | awk -v p="$node_platform" '$2 ~ ("-" p "[.]tar[.]gz$") {print $2; exit}')"
  [ -n "$filename" ] || { err 'Could not find a Node.js download for this platform.'; exit 1; }
  ( cd "$HOME_DIR" && fetch_to "https://nodejs.org/dist/latest-v22.x/$filename" 'node.tar.gz' && tar -xzf 'node.tar.gz' -C "$node_dir" --strip-components=1 && rm -f 'node.tar.gz' )
  NODE_BIN="$node_dir/bin/node"
  ok "Portable Node.js installed: $("$NODE_BIN" -v)"
fi

say "Downloading Zuzo from GitHub ($REPO@$BRANCH)…"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
( cd "$tmp" && fetch_to "https://github.com/$REPO/archive/refs/heads/$BRANCH.tar.gz" 'zuzo.tar.gz' && tar -xzf 'zuzo.tar.gz' -C "$tmp" )
src="$(find "$tmp" -maxdepth 1 -type d -name 'Zuzo-*' | head -n 1)"
[ -n "$src" ] && [ -d "$src/server" ] || { err 'Downloaded archive did not contain server/.'; exit 1; }

mkdir -p "$APP_DIR" "$BIN_DIR"
rm -rf "$APP_DIR/server"
cp -R "$src/server" "$APP_DIR/server"
[ -f "$src/README.md" ] && cp "$src/README.md" "$APP_DIR/README.md" || true
[ -f "$src/install-server.sh" ] && cp "$src/install-server.sh" "$APP_DIR/install-server.sh" || true

cat > "$BIN_DIR/zuzo-server" <<EOF
#!/usr/bin/env bash
exec "$NODE_BIN" "$APP_DIR/server/index.js" "\$@"
EOF
chmod +x "$BIN_DIR/zuzo-server"

ok "Zuzo Server installed at $APP_DIR"
ok "Command: $BIN_DIR/zuzo-server"
"$BIN_DIR/zuzo-server" setup --auto || true
case ":$PATH:" in
  *":$BIN_DIR:"*) ;;
  *) printf 'Add it to PATH: export PATH="%s:$PATH"\n' "$BIN_DIR" ;;
esac

echo
if [ "$NO_START" = "1" ]; then
  echo "Start the server:  $BIN_DIR/zuzo-server serve"
  echo "Open the menu:    $BIN_DIR/zuzo-server"
  exit 0
fi
if [ "${ZUZO_MENU:-0}" = "1" ] && [ -t 0 ]; then
  exec "$BIN_DIR/zuzo-server"
fi
say 'Starting Zuzo Server…'
exec "$BIN_DIR/zuzo-server" serve --open
