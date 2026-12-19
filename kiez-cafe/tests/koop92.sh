#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../projekt"
logs=$(mktemp -d)
echo "Koop-Testprotokolle $logs"
XDG_DATA_HOME="$logs/host" timeout 50 godot --headless --script ../tests/koop92.gd -- --server-test >"$logs/server.log" 2>&1 &
pid=$!
for i in {1..240}; do
    if grep -q 'HOST READY' "$logs/server.log"; then break; fi
    sleep .1
done
grep -q 'HOST READY' "$logs/server.log"
XDG_DATA_HOME="$logs/client" timeout 40 godot --headless --script ../tests/koop92.gd >"$logs/client.log" 2>&1
wait "$pid"
grep 'HOST OK' "$logs/server.log"
grep 'CLIENT OK' "$logs/client.log"
if grep 'ERROR:' "$logs"/*.log; then exit 1; fi
