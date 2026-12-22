#!/usr/bin/env bash
# Behavioral suite for memtrace-capable-dispatch-guard.cjs.
#   bash ~/.claude/hooks/memtrace-capable-dispatch-guard.test.sh
set -uo pipefail
cd "$(dirname "$0")" || exit 1
GUARD="$(pwd)/memtrace-capable-dispatch-guard.cjs"

N=0; F=0

# Self-contained fixture: a git repo standing in for the scoped root, a real
# worktree under it, and a sibling "<root>-other" directory.
TMP=$(mktemp -d)
CORE="$TMP/gsd-core"
WT="$CORE/.claude/worktrees/ci-timeout-rolling-pr"
OTHER="$TMP/gsd-core-other"
cleanup() {
  git -C "$CORE" worktree prune >/dev/null 2>&1
  rm -rf "$TMP"
  [ -n "${CORE:-}" ] && git -C "$CORE" worktree prune >/dev/null 2>&1
}
trap cleanup EXIT
mkdir -p "$CORE" "$OTHER" || exit 1
git -C "$CORE" init -q || exit 1
git -C "$CORE" -c user.email=t@example.com -c user.name=t commit -q --allow-empty -m init || exit 1
mkdir -p "$CORE/.claude/worktrees"
git -C "$CORE" worktree add -q "$WT" -b fixture-wt || exit 1
export MEMTRACE_DISPATCH_GUARD_ROOT="$CORE"
export MEMTRACE_QUOTA_STATE="$TMP/quota.json"  # absent = not blocked
# Never read the real ~/.claude.json: a machine without Memtrace would (rightly) change the answers.
export MEMTRACE_CLAUDE_JSON="$TMP/claude.json"
echo '{"mcpServers":{"memtrace":{"command":"memtrace"}}}' >"$MEMTRACE_CLAUDE_JSON"
unset GSD_MEMTRACE_AVAILABLE

decision() { # decision <stdin-text>
  printf '%s' "$1" | node "$GUARD" 2>/dev/null | python3 -c 'import json,sys
try:
    print(json.load(sys.stdin)["hookSpecificOutput"].get("permissionDecision",""))
except Exception:
    print("none")'
}
expect() { # expect <name> <want> <stdin-text>
  local got; got=$(decision "$3"); N=$((N+1))
  if [ "$got" = "$2" ]; then echo "PASS  $1"; else F=$((F+1)); echo "FAIL  $1 -> got $got, want $2"; fi
}
payload() { printf '{"tool_name":"Agent","tool_input":{"subagent_type":"%s"},"cwd":"%s"}' "$1" "$2"; }

for T in sonnet-coder haiku-scout haiku-importer; do
  expect "$T in gsd-core cwd -> deny" deny "$(payload $T $CORE)"
  expect "$T in gsd-core worktree cwd -> deny" deny "$(payload $T $WT)"
done
expect "case-insensitive Sonnet-Coder -> deny" deny "$(payload Sonnet-Coder $CORE)"
expect "general-purpose in gsd-core -> allow" allow "$(payload general-purpose $CORE)"
expect "sonnet-coder outside gsd-core -> allow" allow "$(payload sonnet-coder /tmp)"
expect "sonnet-coder in sibling path gsd-core-other -> allow" allow "$(payload sonnet-coder $OTHER)"
expect "malformed stdin -> allow" allow "not json {"
expect "empty stdin -> allow" allow ""
expect "no subagent_type -> allow" allow "{\"tool_name\":\"Agent\",\"tool_input\":{},\"cwd\":\"$CORE\"}"
# Default (no env var) resolves to $HOME/projects/gsd-core; pure path resolution,
# the fake HOME directory tree is intentionally never created.
FAKEHOME="$TMP/fakehome"
dec_default=$(printf '%s' "$(payload sonnet-coder "$FAKEHOME/projects/gsd-core/sub")" | env -u MEMTRACE_DISPATCH_GUARD_ROOT HOME="$FAKEHOME" node "$GUARD" 2>/dev/null | python3 -c 'import json,sys
print(json.load(sys.stdin)["hookSpecificOutput"].get("permissionDecision",""))')
dec_sib=$(printf '%s' "$(payload sonnet-coder "$FAKEHOME/projects/gsd-core-other")" | env -u MEMTRACE_DISPATCH_GUARD_ROOT HOME="$FAKEHOME" node "$GUARD" 2>/dev/null | python3 -c 'import json,sys
print(json.load(sys.stdin)["hookSpecificOutput"].get("permissionDecision",""))')
N=$((N+1))
if [ "$dec_default" = deny ] && [ "$dec_sib" = allow ]; then echo "PASS  default root resolves to \$HOME/projects/gsd-core"; else F=$((F+1)); echo "FAIL  default root -> in=$dec_default sibling=$dec_sib"; fi

# Quota-blocked: cheap agent types are allowed (CodeGraph CLI has no quota).
node -e 'require("fs").writeFileSync(process.env.MEMTRACE_QUOTA_STATE, JSON.stringify({blocked:true,ts:Date.now(),until:Date.now()+3600e3}))'
for T in sonnet-coder haiku-scout haiku-importer; do
  expect "$T in gsd-core while Memtrace blocked -> allow" allow "$(payload $T $CORE)"
done
rm -f "$MEMTRACE_QUOTA_STATE"
expect "sonnet-coder after state cleared -> deny" deny "$(payload sonnet-coder $CORE)"
N=$((N+1))
if printf '%s' "$(payload haiku-scout $CORE)" | node "$GUARD" 2>/dev/null | grep -q 'codegraph query'; then echo "PASS  deny text carries CodeGraph CLI brief"; else F=$((F+1)); echo "FAIL  deny text lacks CodeGraph CLI brief"; fi
node -e 'require("fs").writeFileSync(process.env.MEMTRACE_QUOTA_STATE, JSON.stringify({blocked:true,ts:Date.now(),until:Date.now()-1000}))'
expect "expired block state -> deny" deny "$(payload sonnet-coder $CORE)"
rm -f "$MEMTRACE_QUOTA_STATE"

# Issue #41: Memtrace can be unusable with no quota marker at all. Each way must let the CodeGraph-only
# agents through instead of demanding Memtrace tools nobody has.
echo '{"mcpServers":{"codegraph":{"command":"codegraph"}}}' >"$MEMTRACE_CLAUDE_JSON"
expect "Memtrace not installed -> allow" allow "$(payload sonnet-coder $CORE)"
echo '{"mcpServers":{"memtrace":{"command":"memtrace"}}}' >"$MEMTRACE_CLAUDE_JSON"
tr() { # tr <result text> <is_error>
  node -e 'const [f,t,e]=process.argv.slice(1);require("fs").writeFileSync(f,[
    {type:"assistant",message:{content:[{type:"tool_use",id:"m1",name:"mcp__memtrace__find_code",input:{}}]}},
    {type:"user",timestamp:new Date().toISOString(),message:{content:[{type:"tool_result",tool_use_id:"m1",is_error:e==="1",content:[{type:"text",text:t}]}]}}
  ].map(x=>JSON.stringify(x)).join("\n")+"\n")' "$TMP/t.jsonl" "$1" "$2"
}
tpayload() { printf '{"tool_name":"Agent","tool_input":{"subagent_type":"haiku-scout"},"cwd":"%s","transcript_path":"%s"}' "$CORE" "$TMP/t.jsonl"; }
tr 'Error: No such tool available: mcp__memtrace__find_code' 1
expect "configured but not connected (no such tool) -> allow" allow "$(tpayload)"
tr 'MCP error -32000: Connection closed' 1
expect "server error -> allow" allow "$(tpayload)"
tr '{"error":"quota_exceeded","message":"Monthly query limit reached (1)","quota":{"blocked":true}}' 0
expect "quota payload that arrived as a success, no marker -> allow" allow "$(tpayload)"
tr '{"symbols":[]}' 0
expect "Memtrace answered normally -> deny as before" deny "$(tpayload)"

echo
echo "memtrace-capable-dispatch-guard suite: $((N-F))/$N passed"
[ $F -eq 0 ] && exit 0 || exit 1
