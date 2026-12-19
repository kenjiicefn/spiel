#!/bin/sh
set -eu
cd "$(dirname "$0")/../projekt"
HOME=$(mktemp -d)
export HOME XDG_DATA_HOME="$HOME/data" XDG_CONFIG_HOME="$HOME/config" XDG_CACHE_HOME="$HOME/cache"
trap 'rm -rf "$HOME"' EXIT
godot --headless --import
timeout 45 godot --headless --script ../tests/solo.gd
