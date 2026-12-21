#!/usr/bin/env bash
# Linux, Godot 4.7.2. Isolate all profiles and coordinate exits through a fresh directory.
# KIEZ_SIX_OBSERVER=1 keeps one guest connected until four peers leave.
set -euo pipefail
cd "$(dirname "$0")/../../projekt"
export KIEZ_SIX_DIR=$(mktemp -d)
echo "Protokolle $KIEZ_SIX_DIR"
pids=()
start_player() {
    XDG_DATA_HOME="$KIEZ_SIX_DIR/$1" timeout 210 godot --headless --max-fps 30 --script ../tests/kern/sechs.gd -- "$1" >"$KIEZ_SIX_DIR/$1.log" 2>&1 &
    pids+=("$!")
}
start_player host
for i in {1..120}; do
    if grep -q 'HOST READY' "$KIEZ_SIX_DIR/host.log"; then break; fi
    kill -0 "${pids[0]}" || break
    sleep .5
done
grep -q 'HOST READY' "$KIEZ_SIX_DIR/host.log"
for i in {1..5}; do start_player "$i"; done
result=0
for pid in "${pids[@]}"; do wait "$pid" || result=1; done
for log in "$KIEZ_SIX_DIR"/*.log; do
    grep 'SECHS OK' "$log" || result=1
    grep 'AUSSTIEG OK' "$log" || result=1
    if grep 'ERROR:' "$log"; then result=1; fi
done
exit "$result"
