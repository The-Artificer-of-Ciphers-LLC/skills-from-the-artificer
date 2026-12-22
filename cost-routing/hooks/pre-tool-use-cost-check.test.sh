#!/usr/bin/env bash
# Behavioral tests for pre-tool-use-cost-check.sh. Run after any edit to it:
#   bash cost-routing/hooks/pre-tool-use-cost-check.test.sh
# State is isolated in a temp dir and removed on exit.
set -uo pipefail
cd "$(dirname "$0")" || exit 1

HOOK=./pre-tool-use-cost-check.sh
D=$(mktemp -d); trap 'rm -rf "$D"' EXIT
N=0; F=0

# run <payload> [ENV=val ...] -> OUT, ERR, RC
run() {
  local payload="$1"; shift
  OUT=$(printf '%s' "$payload" | env -u COST_ROUTING_BLOCK -u COST_ROUTING_BYPASS \
    -u COST_ROUTING_FREE_LOOKUPS TMPDIR="$D" "$@" bash "$HOOK" 2>"$D/err")
  RC=$?; ERR=$(cat "$D/err")
}
ok()   { N=$((N+1)); echo "PASS  $1"; }
bad()  { N=$((N+1)); F=$((F+1)); echo "FAIL  $1 -> rc=$RC out=$OUT err=$ERR"; }
silent() { if [ "$RC" = 0 ] && [ -z "$OUT" ] && [ -z "$ERR" ]; then ok "$1"; else bad "$1"; fi; }
denies() { if [ "$RC" = 0 ] && [ "$(printf '%s' "$OUT" | jq -r '.hookSpecificOutput.permissionDecision')" = deny ]; then ok "$1"; else bad "$1"; fi; }
reminds() {
  if [ "$RC" = 0 ] && printf '%s' "$OUT" | jq -e '.hookSpecificOutput | (.additionalContext | contains("haiku-scout")) and (has("permissionDecision") | not)' >/dev/null 2>&1
  then ok "$1"; else bad "$1"; fi
}
# pay <session> <prompt> <tool> [extra top-level json fields]
pay() { printf '{"session_id":"%s","prompt_id":"%s","model":"claude-opus-5-6","tool_name":"%s","tool_input":{}%s}' "$1" "$2" "$3" "${4:-}"; }
bash_pay() { jq -cn --arg s "$1" --arg c "$2" '{session_id:$s,prompt_id:"p",model:"claude-opus-5-6",tool_name:"Bash",tool_input:{command:$c}}'; }

for i in 1 2 3; do run "$(pay s1 p1 Read)"; silent "lookup $i of 3 is free"; done
run "$(pay s1 p1 Grep)"; reminds "4th lookup reminds Claude without a permission decision"
run "$(pay s1 p1 Read)"; silent "only one reminder per prompt"
run "$(pay s1 p2 Read)"; silent "a new prompt starts a new count"
run "$(pay s2 p1 Read)" COST_ROUTING_FREE_LOOKUPS=0; reminds "FREE_LOOKUPS=0 reminds on the first"
run "$(pay s3 p1 Read)" COST_ROUTING_FREE_LOOKUPS=abc; silent "bad FREE_LOOKUPS falls back to 3"

run "$(pay s4 p1 Read ',"agent_id":"a1","agent_type":"haiku-scout"')" COST_ROUTING_FREE_LOOKUPS=0; silent "silent inside a subagent"
run "$(pay s4 p1 Read ',"agent_id":"a1","agent_type":"haiku-scout"')" COST_ROUTING_BLOCK=1; silent "block mode does not block a subagent"
run '{"session_id":"s5","prompt_id":"p","model":"claude-haiku-5-5","tool_name":"Read"}' COST_ROUTING_BLOCK=1; silent "silent on a Haiku session"
run '{"session_id":"s6","tool_name":"Read"}' COST_ROUTING_FREE_LOOKUPS=0; reminds "works with no model or prompt_id field"

run "$(pay s7 p1 Read)" COST_ROUTING_BLOCK=1; denies "block mode denies Read"
run "$(pay s7 p1 Read)" COST_ROUTING_BLOCK=1 COST_ROUTING_BYPASS=1; silent "bypass wins over block"
run "$(pay s7 p1 Edit)" COST_ROUTING_BLOCK=1; silent "Edit is not a lookup"

n=0
while IFS= read -r c; do n=$((n+1)); run "$(bash_pay "b$n" "$c")" COST_ROUTING_BLOCK=1; denies "Bash lookup: $c"; done <<'EOF'
grep -rn legacyAuth src
rg -n "TODO" .
cd app && find . -name '*.swift'
git grep parseDate
cat README.md
head -50 src/a.ts
EOF
while IFS= read -r c; do n=$((n+1)); run "$(bash_pay "b$n" "$c")" COST_ROUTING_BLOCK=1; silent "Bash non-lookup: $c"; done <<'EOF'
npm test -- auth | grep FAIL
git status
gh pr view 12
cat > out.txt
echo "find this"
EOF
run "$(bash_pay heredoc $'cat <<X > f.txt\nhi\nX')" COST_ROUTING_BLOCK=1; silent "Bash non-lookup: heredoc write"

for i in 1 2 3 4 5 6 7 8; do
  pay s8 p1 Read | TMPDIR="$D" COST_ROUTING_FREE_LOOKUPS=3 bash "$HOOK" > "$D/par.$i" 2>/dev/null &
done; wait
RC=0; ERR=; OUT="$(cat "$D"/par.* | jq -s length)"
if [ "$OUT" = 1 ]; then ok "8 parallel lookups give exactly one reminder"; else bad "8 parallel lookups give exactly one reminder"; fi

echo; echo "cost-routing hook suite: $((N-F))/$N passed"
[ "$F" = 0 ]
