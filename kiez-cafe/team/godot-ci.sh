#!/usr/bin/env bash
set -euo pipefail
cd "$RUNNER_TEMP"
base=https://github.com/godotengine/godot/releases/download/4.7.2-stable/Godot_v4.7.2-stable
curl -fsSL --retry 3 "${base}_linux.x86_64.zip" -o godot.zip
curl -fsSL --retry 3 "${base}_export_templates.tpz" -o templates.zip
sha256sum -c <<'HASH'
cadd3204e728a35d3f13adb7fd0d7902636b79f6b95c40c265eb73b6c35329e4  godot.zip
f298490b8d44d934be425a5a65a51bf15f422428b229a06a6e11d9ffea248011  templates.zip
HASH
mkdir -p bin "$HOME/.local/share/godot/export_templates/4.7.2.stable"
unzip -jo godot.zip Godot_v4.7.2-stable_linux.x86_64 -d bin
mv bin/Godot_v4.7.2-stable_linux.x86_64 bin/godot
chmod +x bin/godot
echo "$RUNNER_TEMP/bin" >> "$GITHUB_PATH"
unzip -jo templates.zip templates/windows_release_x86_64.exe -d "$HOME/.local/share/godot/export_templates/4.7.2.stable"
