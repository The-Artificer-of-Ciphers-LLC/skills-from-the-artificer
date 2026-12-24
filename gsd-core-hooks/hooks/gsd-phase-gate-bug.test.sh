#!/usr/bin/env bash
export GSD_CORE_SCOPE_ANY=1
unset GSD_PHASE_GATE_OVERRIDE
# Behavioral suite for gsd-phase-gate.cjs, bug lane: the merge gate and the next-issue gate.
#   bash gsd-core-hooks/hooks/gsd-phase-gate-bug.test.sh
set -uo pipefail
cd "$(dirname "$0")" || exit 1
HOOK=$PWD/gsd-phase-gate.cjs
D=$(mktemp -d); trap 'rm -rf "$D"' EXIT
R=$D/repo; mkdir -p "$R"
git -C "$R" init -q -b main
git -C "$R" -c user.name=t -c user.email=t@t commit -q --allow-empty -m init
git -C "$R" checkout -q -b fix/1-x
BUG=$R/.gsd/bug/fix-1-x; mkdir -p "$BUG"; echo '{"issue":1}' > "$BUG/00-run.json"
N=0; F=0
pass() { N=$((N+1)); echo "PASS  $1"; }
fail() { N=$((N+1)); F=$((F+1)); echo "FAIL  $1 -> $2"; }

cmd() { # bash command
  OUT=$(python3 -c 'import json,sys;print(json.dumps({"tool_name":"Bash","tool_input":{"command":sys.argv[1]},"cwd":sys.argv[2]}))' "$1" "$R" | node "$HOOK")
}
denied() { printf '%s' "$OUT" | grep -q '"permissionDecision":"deny"'; }
allowed() { cmd "$2"; [ -z "$OUT" ] && pass "$1: allowed" || fail "$1" "$OUT"; }
refused() { cmd "$2"; denied && printf '%s' "$OUT" | grep -qF -- "$3" && pass "$1: denied" || fail "$1" "$OUT"; }

# ---------------------------------------------------------------- merge gate
ship() { # checks-json [extra top-level fields]
  printf '{"pr":1,"checks":%s,"mergeable":"MERGEABLE"%s}\n' "$1" "${2:+,$2}" > "$BUG/80-ship.json"
}
M='gh pr merge 1 --squash'
RED='neither a green CI nor honestly pending'
ADMIN='"merge":{"method":"squash","admin":true,"admin_reason":"missing-secondary-reviewer"}'
PEND='{"green":false,"failing":[],"pending":["Tests"]}'

rm -f "$BUG/80-ship.json"
refused "no 80-ship.json, pending form is shown" "$M" '\"checks\":{\"green\":false,\"failing\":[],\"pending\":[\"Tests\"]}'
ship '{"green":true,"failing":[]}'; allowed "green" "$M"
ship '{"green":true}'; allowed "green without failing" "$M"
ship "$PEND"; allowed "pending" "$M"
ship '{"green":false,"failing":["Lint"],"pending":["Tests"]}'; refused "failing with pending" "$M" "$RED"
ship '{"green":true,"failing":["Lint"]}'; refused "green with failing" "$M" "$RED"
ship '{"green":false,"failing":[]}'; refused "green false without pending, pending form is shown" "$M" '\"pending\":[\"Tests\"]'
ship '{"failing":[],"pending":["Tests"]}'; refused "green missing with pending" "$M" "$RED"
ship '{"failing":[]}'; refused "green missing without pending" "$M" "$RED"
ship '{"green":false,"failing":[],"pending":[]}'; refused "pending empty" "$M" "$RED"
ship '{"green":false,"failing":[],"pending":"Tests"}'; refused "pending a string" "$M" "$RED"
ship '{"green":false,"failing":[],"pending":{"length":1}}'; refused "pending an object" "$M" "$RED"
ship '{"green":false,"failing":[],"pending":["  "]}'; refused "pending blank string" "$M" "$RED"
ship '{"green":false,"failing":[],"pending":["Tests",3]}'; refused "pending non-string" "$M" "$RED"
ship '{"green":false,"pending":["Tests"]}'; refused "pending without failing" "$M" "$RED"
ship '{"green":false,"failing":"","pending":["Tests"]}'; refused "pending with failing not an array" "$M" "$RED"
ship "$PEND" "$ADMIN"; refused "--admin with pending" "$M --admin" "$RED"
refused "--admin=true with pending" "$M --admin=true" "$RED"
ship '{"green":true,"failing":[]}' "$ADMIN"; allowed "--admin with green and reason" "$M --admin"
ship '{"green":true,"failing":[]}'; refused "--admin without reason" "$M --admin" 'does not justify an admin merge'
ship "$PEND"; printf '{"pr":1,"checks":%s,"mergeable":"CONFLICTING"}\n' "$PEND" > "$BUG/80-ship.json"
refused "pending but CONFLICTING" "$M" 'CONFLICTING'
ship "$PEND" '"findings_not_fixed":[{"summary":"s"}]'; refused "pending with an unfiled finding" "$M" 'no tracked issue'

# ---------------------------------------------------------------- next-issue gate
queue() { printf '{"issues":[%s]}\n' "$1" > "$R/.gsd/bug/queue.json"; }
CO='git checkout -b fix/2-y'
rm -f "$R/.gsd/bug/queue.json"; refused "no queue, shape lists needs-decision" "$CO" 'closed|needs-decision'
for s in merged parked skipped closed; do
  queue "{\"issue\":1,\"state\":\"$s\"}"; allowed "state $s" "$CO"
done
queue '{"issue":1,"state":"needs-decision","decision":{"question":"keep the flag?"}}'; allowed "needs-decision with question" "$CO"
MISS='the question is missing'
for d in '' ',"decision":{}' ',"decision":{"question":""}' ',"decision":{"question":"   "}' ',"decision":{"question":7}' ',"decision":"q"' ',"question":"q"'; do
  queue "{\"issue\":1,\"state\":\"needs-decision\"$d}"; refused "needs-decision [$d]" "$CO" "$MISS"
done
queue '{"issue":1,"state":"in_progress"}'; refused "in_progress, states listed" "$CO" 'closed | needs-decision'

echo "$N checks, $F failed"; [ "$F" -eq 0 ]
