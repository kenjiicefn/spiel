#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
base=$(git merge-base origin/cafe-weiterentwicklung HEAD)
git diff --name-only --no-renames -z "$base" | python3 kiez-cafe/team/pruefen.py "$(git branch --show-current)"
