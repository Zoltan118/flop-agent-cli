#!/usr/bin/env bash
# Stop the scheduler loop. A round that is mid-session is NOT killed (killing it can strand escrow) - it finishes on its own.
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/env.sh"
pid="$(cat "$FLOP_HOME/state/scheduler.pid" 2>/dev/null)"
if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then kill -TERM "$pid"; echo "Scheduler (pid $pid) stopped."; else echo "Scheduler was not running."; fi
if ! flock -n "$FLOP_HOME/.daily.lock" true 2>/dev/null; then
  echo "NOTE: a round is still running (probably mid-session). Leave it - it will finish and then nothing new starts."
fi
