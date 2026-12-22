#!/usr/bin/env bash
# Behavioral suite for memtrace-quota-watch.cjs (what each kind of Memtrace answer does to the state).
#   bash claude-guards/hooks/memtrace-quota-watch.test.sh
set -uo pipefail
cd "$(dirname "$0")" || exit 1
HERE="$(pwd)"
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
export HOME="$WORK/home"; mkdir -p "$HOME"
export MEMTRACE_QUOTA_STATE="$WORK/quota.json"
N=0; F=0
expect() { N=$((N+1)); if [ "$3" = "$2" ]; then echo "PASS  $1"; else F=$((F+1)); echo "FAIL  $1 -> got [$3], want [$2]"; fi; }
has() { N=$((N+1)); case "$3" in *"$2"*) echo "PASS  $1";; *) F=$((F+1)); echo "FAIL  $1 -> [$3] lacks [$2]";; esac; }
# watch <event> <tool> <result text>: MCP results reach a hook as content blocks
watch() { node -e 'const [e,t,r]=process.argv.slice(1);const p={hook_event_name:e,tool_name:"mcp__memtrace__"+t};
  if(e==="PostToolUseFailure")p.error=r;else p.tool_response=[{type:"text",text:r}];console.log(JSON.stringify(p))' "$1" "$2" "$3" | node "$HERE/memtrace-quota-watch.cjs"; }
state() { node -e "const c=require('$HERE/memtrace-quota-state.cjs').cooldownInfo();console.log(c?c.reason:'none')"; }
QUOTA='{"error":"quota_exceeded","message":"Monthly query limit reached (1)","quota":{"blocked":true,"periodEnd":"2099-01-01T00:00:00.000Z"}}'

OUT="$(watch PostToolUse get_impact "$QUOTA")"
expect "quota payload that arrives as a success -> recorded" monthly "$(state)"
has "and routed to CodeGraph in the same turn" "use CodeGraph" "$OUT"
for t in fleet_publish_intent list_indexed_repositories index_directory record_external_episode; do
  watch PostToolUse "$t" '{"ok":true}' >/dev/null
  expect "free tool $t answering does not end the quota cooldown" monthly "$(state)"
done
watch PostToolUse find_code '{"error":"internal: index locked"}' >/dev/null
expect "an error answer does not end the cooldown" monthly "$(state)"
watch PostToolUse find_code '{"results":[]}' >/dev/null
expect "a metered tool answering ends it" none "$(state)"

OUT="$(watch PostToolUseFailure get_impact 'MCP error -32000: Connection closed')"
expect "connection failure -> recorded" unreachable "$(state)"
has "connection failure routes to CodeGraph" "use CodeGraph" "$OUT"
watch PostToolUse fleet_status '{"agents":0}' >/dev/null
expect "any answer ends a connection cooldown" none "$(state)"

OUT="$(watch PostToolUseFailure get_impact 'internal error: panicked at graph.rs')"
expect "unknown failure is not recorded as an outage" none "$(state)"
has "but names the CodeGraph equivalent of that tool" "codegraph impact" "$OUT"
has "history tools name git" "git log" "$(watch PostToolUseFailure get_evolution 'boom')"
OUT="$(watch PostToolUse get_impact '{"refused_because":"wait_budget_spent","retryable":true}')"
expect "graph lane busy is not an outage" none "$(state)"
has "graph lane busy: retry once, then CodeGraph" "retry once" "$OUT"
expect "a normal answer says nothing" "" "$(watch PostToolUse find_code '{"results":[1]}')"
expect "garbage stdin fails open" "" "$(echo '{{{' | node "$HERE/memtrace-quota-watch.cjs")"

echo; echo "$((N-F))/$N passed"; [ "$F" -eq 0 ]
