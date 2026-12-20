#!/usr/bin/env bash
# Workflow 413 follows the last 0.9.7 exports. Retrying a run keeps its version.
set -eu
n=${1:?Workflow-Nummer fehlt}
[[ $n =~ ^[0-9]+$ && $n -ge 413 ]]
serial=$((9008+n-413))
(( serial < 1000000 ))
printf '0.%d.%d\n' "$((serial/1000))" "$((serial%1000))"
