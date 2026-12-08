#!/usr/bin/env bash
# Scheduler loop: runs daily.sh about every 10 minutes (min gap 600 s from the last round start).
# If a round is still running it just waits - it never starts a second one and never kills a mid-session daily.py.
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/env.sh"
exec 8>"$FLOP_HOME/.scheduler.lock"
flock -n 8 || exit 0
LAST="$FLOP_HOME/state/last_run_epoch"
DAILY_LOCK="$FLOP_HOME/.daily.lock"
HB="$FLOP_HOME/state/scheduler.heartbeat"
LOG="$FLOP_HOME/logs/scheduler.out"
INTERVAL="${FLOP_INTERVAL:-600}"; (( INTERVAL < 300 )) && INTERVAL=300  # be polite to the faucet
echo $$ > "$FLOP_HOME/state/scheduler.pid"
slog() { echo "$(date '+%Y-%m-%dT%H:%M:%S%z') $*" >> "$LOG"; }
slog "SCHEDULER_START pid=$$ interval=${INTERVAL}s home=$FLOP_HOME"
trap 'slog "SCHEDULER_STOP pid=$$"; rm -f "$FLOP_HOME/state/scheduler.pid"; exit 0' TERM INT
busy_logged=0
while true; do
  now=$(date +%s)
  last=$(cat "$LAST" 2>/dev/null || echo 0)
  echo "$now last=$last" > "$HB"
  if ! flock -n "$DAILY_LOCK" true 2>/dev/null; then
    if (( busy_logged == 0 )); then slog "SKIP already_running last_ago_s=$((now - last))"; busy_logged=1; fi
    sleep 10; continue
  fi
  busy_logged=0
  if (( now - last >= INTERVAL )); then
    slog "RUN reason=interval last_ago_s=$((now - last))"
    "$FLOP_HOME/daily.sh"
    slog "DONE rc=$?"
  fi
  sleep 10
done
