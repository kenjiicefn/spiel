#!/usr/bin/env bash
# Build a temporary commit from the fetched snapshot without moving any branch.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
base=refs/remotes/origin/cafe-weiterentwicklung
tip=$(git rev-parse --verify "$base^{commit}")
manifest=${1:?Pfad für die Liste der Quellstände fehlt}
printf 'cafe-weiterentwicklung %s\n' "$tip" > "$manifest"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
git show "$tip:kiez-cafe/team/pruefen.py" > "$tmp/pruefen.py"
git for-each-ref --sort=refname --format='%(objectname) %(refname:strip=3)' refs/remotes/origin/team/ > "$tmp/refs"
while read -r sha name; do
  if git merge-base --is-ancestor "$sha" "$tip"; then
    printf '%s %s (bereits enthalten)\n' "$name" "$sha" >> "$manifest"
    continue
  fi
  echo "Prüfe $name $sha" >&2
  if ! git merge-tree --write-tree "$tip" "$sha" > "$tmp/merge"; then
    echo "Konflikt mit $name. Kein gemeinsamer Build." >&2
    cat "$tmp/merge" >&2
    exit 1
  fi
  tree=$(head -n1 "$tmp/merge")
  git diff --no-renames --name-only -z "$tip" "$tree" > "$tmp/diff"
  python3 "$tmp/pruefen.py" "$name" < "$tmp/diff" >&2
  tip=$(git -c user.name=Kiezkaffee -c user.email=build@example.invalid commit-tree "$tree" -p "$tip" -p "$sha" -m "Vorschau $name")
  printf '%s %s\n' "$name" "$sha" >> "$manifest"
done < "$tmp/refs"
printf '%s\n' "$tip"
