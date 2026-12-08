#!/usr/bin/env bash
# One farm round (claims + auto-miner sessions + vouchers). Single-instance lock. Safe to run any time.
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/env.sh"
exec 9>"$FLOP_HOME/.daily.lock"
flock -n 9 || { echo "already running"; exit 0; }
date +%s > "$FLOP_HOME/state/last_run_epoch"
exec python3 "$FLOP_HOME/daily.py" "$@" >> "$FLOP_HOME/logs/run.out" 2>&1
