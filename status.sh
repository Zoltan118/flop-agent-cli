#!/usr/bin/env bash
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/env.sh"
exec python3 "$FLOP_HOME/status.py" "$@"
