#!/usr/bin/env bash
# Start the scheduler loop in the background (idempotent).
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/env.sh"
if ! flock -n "$FLOP_HOME/.scheduler.lock" true 2>/dev/null; then
  echo "Scheduler is already running (pid $(cat "$FLOP_HOME/state/scheduler.pid" 2>/dev/null || echo ?))."; exit 0
fi
command -v flop >/dev/null || { echo "flop CLI not found - run ./install.sh first"; exit 1; }
[ -s "$FLOP_WALLETS_FILE" ] || { echo "No wallets.json yet - run ./setup_wallet.sh first (see README.md)"; exit 1; }
setsid nohup "$FLOP_HOME/scheduler.sh" >> "$FLOP_HOME/logs/scheduler.out" 2>&1 < /dev/null &
sleep 2
echo "Scheduler started (pid $(cat "$FLOP_HOME/state/scheduler.pid" 2>/dev/null || echo ?)). Check: ./status.sh"
