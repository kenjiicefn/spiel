#!/usr/bin/env bash
# Run from any directory with Godot and its matching Windows templates installed.
set -euo pipefail
cd "$(dirname "$0")/.."
dest=$(mktemp -d)
trap 'rm -rf "$dest"' EXIT
version=$(sed -nE 's/^config\/version="(0\.[0-9]+\.[0-9]+)(-test)?"/\1/p' projekt/project.godot)
[[ "$version" =~ ^0\.[0-9]{1,3}\.[0-9]{1,3}$ ]]
godot --version | grep '^4\.7\.2\.'
check_godot() {
  # A failed assert leaves the game running. Stop it instead of the whole job.
  timeout 300 godot --headless --path projekt "$@" 2>&1 | tee "$dest/check.log"
  if grep -Eq 'SCRIPT ERROR:|ERROR:' "$dest/check.log"; then exit 1; fi
}
check_godot --import
for test in solo atelier97 viertel92; do
  XDG_DATA_HOME="$dest/test-$test" check_godot --script "../tests/$test.gd"
  grep -q 'OK' "$dest/check.log"
done
out="$dest/package"
mkdir "$out"
exe="Atelier-$version.exe"
check_godot --export-release Windows "$out/$exe"
[[ $(stat -c %s "$out/$exe") -gt 1000000 && $(head -c 2 "$out/$exe") == MZ ]]
cp projekt/{Anleitung,Lizenzen,Holz-Lizenz}.txt "$out/"
printf '%s\n' "$version" > "$out/Version.txt"
git rev-parse HEAD > "$out/Commit.txt"
(cd "$out"; sha256sum "$exe" | cut -d' ' -f1 > Atelier.sha256)
mkdir -p build
(cd "$out"; zip -q -1 "$OLDPWD/build/Kiezkaffee-Windows.tmp.zip" ./*)
mv build/Kiezkaffee-Windows{.tmp,}.zip
unzip -tq build/Kiezkaffee-Windows.zip
