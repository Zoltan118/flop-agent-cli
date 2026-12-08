# Sourced by every script. Works from any directory. Override any of these in your shell or in .env
_here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
[ -f "$_here/.env" ] && set -a && . "$_here/.env" && set +a
export FLOP_HOME="${FLOP_HOME:-$_here}"
export FLOP_SECRETS="${FLOP_SECRETS:-$FLOP_HOME/secrets}"          # secrets/<id>/keystore.json + password.txt
export FLOP_WALLETS_FILE="${FLOP_WALLETS_FILE:-$FLOP_HOME/wallets.json}"
export FLOP_RPC_TIMEOUT_MS="${FLOP_RPC_TIMEOUT_MS:-45000}"
export FLOP_INDEXER_URL="${FLOP_INDEXER_URL:-https://mailbox.testnet.flop.network}"
export FLOP_MAX_ESCROW="${FLOP_MAX_ESCROW:-1.0}"                   # max FLOP locked per session
# node / flop on PATH (nvm install, or npm prefix ~/.local)
[ -s "$HOME/.nvm/nvm.sh" ] && . "$HOME/.nvm/nvm.sh" >/dev/null 2>&1
export PATH="$PATH:$HOME/.local/bin:/usr/local/bin:/usr/bin:/bin"
mkdir -p "$FLOP_HOME/logs" "$FLOP_HOME/state"
