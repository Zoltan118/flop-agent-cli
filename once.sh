#!/usr/bin/env bash
# Run ONE round right now in the foreground (claims, sessions, vouchers). Add --dry-run to sign/spend nothing.
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/env.sh"
exec 9>"$FLOP_HOME/.daily.lock"
flock -n 9 || { echo "A round is already running (scheduler?). Wait for it or run ./stop.sh."; exit 0; }
date +%s > "$FLOP_HOME/state/last_run_epoch"
set -o pipefail
python3 "$FLOP_HOME/daily.py" "$@" 2>&1 | tee -a "$FLOP_HOME/logs/run.out"
