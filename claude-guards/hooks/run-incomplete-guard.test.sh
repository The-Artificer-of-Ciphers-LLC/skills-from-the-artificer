#!/usr/bin/env bash
# Behavioral suite for run-incomplete-guard.cjs, bug lane: queue in the cwd and in the main checkout.
#   bash claude-guards/hooks/run-incomplete-guard.test.sh
set -uo pipefail
unset GIT_DIR GIT_WORK_TREE GIT_COMMON_DIR
cd "$(dirname "$0")" || exit 1
HOOK=$PWD/run-incomplete-guard.cjs
D=$(mktemp -d); D=$(cd "$D" && pwd -P); trap 'rm -rf "$D"' EXIT
export GIT_CEILING_DIRECTORIES=$D
R=$D/repo; W=$D/wt; mkdir -p "$R"
git -C "$R" init -q -b main
git -C "$R" -c user.name=t -c user.email=t@t commit -q --allow-empty -m init
git -C "$R" worktree add -q -b fix/1-x "$W"
B=$R/.gsd/bug; mkdir -p "$B"
N=0; F=0
pass() { N=$((N+1)); echo "PASS  $1"; }
fail() { N=$((N+1)); F=$((F+1)); echo "FAIL  $1 -> $2"; }

stop() { # cwd [session_id, "" omits it]
  OUT=$(python3 -c 'import json,sys;d={"cwd":sys.argv[1]}
if sys.argv[2]: d["session_id"]=sys.argv[2]
print(json.dumps(d))' "$1" "${2-mine}" | node "$HOOK")
}
reset() { rm -f "$B/.stop-guard-count" "$B/HALT.md"; rm -rf "$W/.gsd" "$R/.gsd/bug/fix-1-x"; }
queue() { # dir session-json state...
  local dir=$1 s=$2 items="" head="" i=0; shift 2
  for st in "$@"; do i=$((i+1)); items="$items${items:+,}{\"issue\":$i,\"state\":\"$st\"}"; done
  [ -n "$s" ] && head="\"session\":$s,"
  mkdir -p "$dir"; printf '{%s"issues":[%s]}\n' "$head" "$items" > "$dir/queue.json"
}
blocked() { printf '%s' "$OUT" | grep -q '"decision":"block"' && printf '%s' "$OUT" | grep -qF -- "$2" && pass "$1: blocked" || fail "$1" "${OUT:-allowed}"; }
allowed() { [ -z "$OUT" ] && pass "$1: allowed" || fail "$1" "$OUT"; }

reset; queue "$B" '"mine"' merged queued; stop "$W"; blocked "worktree, own session" "$B/queue.json"
[ -f "$B/.stop-guard-count" ] && [ ! -e "$W/.gsd" ] && pass "counter is beside the main queue" || fail "counter" "not in $B"
reset; stop "$W" other; allowed "other session"
reset; stop "$W" ""; allowed "input without session_id"
reset; queue "$B" '' queued; stop "$W"; allowed "queue without a session field"
reset; stop "$W" ""; allowed "neither has a session"
reset; queue "$B" '""' queued; stop "$W" ""; allowed "empty session on both sides"
reset; queue "$B" 7 queued; stop "$W" 7; allowed "non-string session"
reset; queue "$B" '"mine"' queued; touch "$B/HALT.md"; stop "$W"; allowed "HALT.md beside the main queue"
reset; queue "$B" '"mine"' merged parked skipped closed needs-decision; stop "$W"; allowed "all terminal"
reset; printf 'not json' > "$B/queue.json"; stop "$W"; allowed "malformed main queue"
reset; queue "$B" '"mine"' in_progress; mkdir -p "$W/.gsd"; stop "$W"; blocked "worktree with a .gsd folder and no queue" "#1"

reset; queue "$B" '' queued; stop "$R" other; blocked "cwd queue, no session field" 'Take the next issue off .gsd/bug/queue.json and'
reset; queue "$B" '"mine"' queued; stop "$R" other; blocked "cwd queue ignores the session" "#1"
reset; queue "$W/.gsd/bug" '' merged; queue "$B" '"mine"' queued; stop "$W"; allowed "cwd queue wins over the main one"

reset; queue "$B" '"mine"' queued
stop "$W"; blocked "first stop" "#1"; stop "$W"; blocked "second stop" "#1"; stop "$W"; allowed "third stop in a row"

reset; queue "$B" '"mine"' queued; mkdir -p "$W/.gsd/bug/fix-1-x"; echo '{}' > "$W/.gsd/bug/fix-1-x/00-run.json"
stop "$W"; blocked "per-branch check comes first" 'Missing artifact: 10-diagnosis.md'
reset; queue "$B" '"mine"' merged; mkdir -p "$W/.gsd/bug/fix-1-x"; echo '{}' > "$W/.gsd/bug/fix-1-x/00-run.json"
stop "$W" other; blocked "per-branch block needs no session" 'Missing artifact: 10-diagnosis.md'

reset; mkdir -p "$D/plain"; stop "$D/plain"; allowed "not a git repo"

echo "$N checks, $F failed"; [ "$F" -eq 0 ]
