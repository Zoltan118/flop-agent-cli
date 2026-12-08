#!/usr/bin/env bash
# One-time setup (WSL2 Ubuntu / Debian / Ubuntu; on macOS install python3 + node 22 yourself). Safe to re-run.
set -e
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/env.sh"
echo "== system packages"
sudo apt-get update -y && sudo apt-get install -y python3 python3-pip curl ca-certificates util-linux git build-essential
echo "== node (nvm, Node 22 LTS or newer)"
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
  curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
  export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"
  nvm install 22 && nvm alias default 22
fi
node --version
echo "== flop CLI 0.11.1 + SDK 0.16.0 (official @flop-labs packages, global npm)"
npm install -g @flop-labs/cli@0.11.1 @flop-labs/sdk@0.16.0
flop --version
echo "== checks"
python3 --version
chmod +x *.sh *.py 2>/dev/null || true
[ -f "$FLOP_WALLETS_FILE" ] && echo "wallets.json found" || echo "No wallet yet -> run ./setup_wallet.sh"
echo "Done. Next: ./setup_wallet.sh   then   ./once.sh --dry-run   then   ./start.sh"
