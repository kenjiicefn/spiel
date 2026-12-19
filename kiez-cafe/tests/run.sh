#!/usr/bin/env bash
# Linux, Godot 4.7.2. Keep test profiles separate from normal saves.
set -euo pipefail
cd "$(dirname "$0")/../projekt"
export XDG_DATA_HOME="$(mktemp -d)"
echo "Isoliertes Testverzeichnis $XDG_DATA_HOME"
godot --headless --import
for test in solo atelier geraete sortiment buero neu ausbau modelle lounge viertel92 atelier93 atelier94 atelier95 atelier96 atelier97; do
    log="$XDG_DATA_HOME/$test.log"
    timeout 60 godot --headless --script "../tests/$test.gd" 2>&1 | tee "$log"
    if grep -q 'ERROR:' "$log" || ! grep -q 'OK' "$log"; then
        echo "Test fehlgeschlagen: $test" >&2
        exit 1
    fi
done
