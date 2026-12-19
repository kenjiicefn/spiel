#!/usr/bin/env bash
# Reserve a remote branch only when it does not exist. Never replace another checkout.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
base=cafe-weiterentwicklung
area=${1:-}
branch=team/$area
python3 kiez-cafe/team/pruefen.py "$branch" </dev/null
git diff --quiet && git diff --cached --quiet || { echo "Erst laufende Änderungen sichern."; exit 1; }
if git show-ref --verify --quiet "refs/heads/$branch"; then
  echo "Lokaler Branch $branch vorhanden. Prüfe, ob er zu deiner laufenden Aufgabe gehört."
  exit 1
fi
git fetch origin "refs/heads/$base:refs/remotes/origin/$base"
ref="refs/heads/$branch"
if [[ -n $(git ls-remote --heads origin "$ref") ]]; then
  echo "$area ist belegt. Andere Kategorie wählen oder mit der anderen Person abstimmen."
  exit 1
fi
git switch --no-track -c "$branch" "origin/$base"
# Empty expected value means create-only. Check the actual result even on 'up to date'.
log=$(git push --porcelain --force-with-lease="$ref:" -u origin "HEAD:$ref")
if ! grep -q '^\*' <<<"$log"; then
  echo "Reservierung fehlgeschlagen. Hier nicht weiterarbeiten."
  exit 1
fi
echo "Reserviert: $branch. Ziel für den Pull Request: $base"
