#!/usr/bin/env bash
# Behavioral suite for memtrace-quota-state.cjs (until rules, reasons, cooldownInfo, probes).
#   bash claude-guards/hooks/memtrace-quota-state.test.sh
set -uo pipefail
cd "$(dirname "$0")" || exit 1
HERE="$(pwd)"
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
export HOME="$WORK/home"; mkdir -p "$HOME"
export MEMTRACE_QUOTA_STATE="$WORK/quota.json"
N=0; F=0
expect() { N=$((N+1)); if [ "$3" = "$2" ]; then echo "PASS  $1"; else F=$((F+1)); echo "FAIL  $1 -> got [$3], want [$2]"; fi; }
has() { case "$3" in *"$2"*) N=$((N+1)); echo "PASS  $1";; *) N=$((N+1)); F=$((F+1)); echo "FAIL  $1 -> [$3] lacks [$2]";; esac; }
js() { node -e "const q=require('$HERE/memtrace-quota-state.cjs');$1"; }
st() { node -e "const s=JSON.parse(require('fs').readFileSync('$MEMTRACE_QUOTA_STATE','utf8'));console.log($1)"; }
mark() { js "q.markBlocked($1)"; }
MONTH='{"error":"quota_exceeded","message":"Monthly query limit reached (21806)","quota":{"blocked":true,"monthlyLimit":20000,"monthlyUsed":21841,"periodEnd":"2099-01-01T00:00:00.000Z","plan":"pro_plus","throttleMode":false,"upgradeUrl":"https://www.memtrace.io/pricing"}}'
DAILY='{"error":"quota_exceeded","message":"Daily query limit reached (50)","quota":{"blocked":true,"periodEnd":"2099-01-01T00:00:00.000Z","throttleMode":true}}'

expect "no state -> not blocked" false "$(js 'console.log(q.isBlocked())')"
expect "no state -> cooldownInfo null" null "$(js 'console.log(JSON.stringify(q.cooldownInfo()))')"

mark "$MONTH"
expect "monthly reason" monthly "$(st s.reason)"
expect "monthly untilSource periodEnd" periodEnd "$(st s.untilSource)"
expect "monthly until capped at 24h" true "$(st 's.until-Date.now()<=24*3600e3+5000&&s.until-Date.now()>23*3600e3')"
expect "plan stored" pro_plus "$(st s.plan)"
expect "upgradeUrl stored" https://www.memtrace.io/pricing "$(st s.upgradeUrl)"
expect "monthlyUsed stored" 21841 "$(st s.monthlyUsed)"
expect "monthlyLimit stored" 20000 "$(st s.monthlyLimit)"
expect "isBlocked true" true "$(js 'console.log(q.isBlocked())')"
expect "cooldownInfo shape" "monthly:periodEnd:true" "$(js 'const c=q.cooldownInfo();console.log(c.reason+":"+c.untilSource+":"+(Number.isInteger(c.minutesLeft)&&c.untilIso.endsWith("Z")))')"
has "codegraphRoute has return time + codegraph_explore" "until 20" "$(js 'console.log(q.codegraphRoute())')"
has "codegraphRoute names codegraph_explore" codegraph_explore "$(js 'console.log(q.codegraphRoute())')"
has "CODEGRAPH_ROUTE still exported" Memtrace "$(js 'console.log(q.CODEGRAPH_ROUTE)')"

mark "$DAILY"
expect "daily reason" daily "$(st s.reason)"
expect "daily untilSource nextUtcMidnight" nextUtcMidnight "$(st s.untilSource)"
expect "daily until = next UTC midnight" true "$(st 'new Date(s.until).getUTCHours()===0&&s.until>Date.now()&&s.until-Date.now()<=24*3600e3')"

mark '"Authentication expired. Run memtrace auth login"'
expect "auth reason" auth "$(st s.reason)"
expect "auth ~5 min" true "$(st 's.until-Date.now()<=5*60e3+5000&&s.until-Date.now()>4*60e3')"
mark '"connect ECONNREFUSED 127.0.0.1:3030"'
expect "unreachable reason" unreachable "$(st s.reason)"

mark '{"error":"quota_exceeded","message":"Monthly query limit reached (1)"}'
expect "no periodEnd -> fallback 1h" fallback "$(st s.untilSource)"
expect "fallback ~1h" true "$(st 's.until-Date.now()>55*60e3&&s.until-Date.now()<=3600e3+5000')"

LONG="$(node -e 'console.log(JSON.stringify({results:"x".repeat(700)+" Authentication expired unreachable"}))')"
expect "long result mentioning auth is not a block" null "$(js "console.log(q.blockReasonOf($LONG))")"

# probes
mark "$MONTH"
expect "fresh cooldown: probe not due" false "$(js 'console.log(q.probeDue())')"
expect "claimProbe refuses when not due" false "$(js 'console.log(q.claimProbe())')"
js 'const f=process.env.MEMTRACE_QUOTA_STATE,s=JSON.parse(require("fs").readFileSync(f));s.probeAfter=Date.now()-1;require("fs").writeFileSync(f,JSON.stringify(s))'
expect "probeAfter past -> probeDue" true "$(js 'console.log(q.probeDue())')"
R="$( (js 'console.log("a"+q.claimProbe())' & js 'console.log("b"+q.claimProbe())' & wait) | sort | tr -d '\n')"
expect "concurrent claim: exactly one winner" 1 "$(printf '%s' "$R" | grep -o true | wc -l | tr -d ' ')"
expect "claim bumped probes" 1 "$(st s.probes)"
expect "after claim probe not due" false "$(js 'console.log(q.probeDue())')"
expect "after claim still blocked" true "$(js 'console.log(q.isBlocked())')"
mark "$MONTH"
expect "failed probe re-mark keeps probes" 1 "$(st s.probes)"
js 'q.clearBlocked()'
expect "clearBlocked -> not blocked" false "$(js 'console.log(q.isBlocked())')"
expect "expired state -> probeDue false" false "$(echo '{"blocked":true,"until":1,"probeAfter":0}' >"$MEMTRACE_QUOTA_STATE"; js 'console.log(q.probeDue())')"
expect "corrupt state fails open" false "$(echo 'garbage' >"$MEMTRACE_QUOTA_STATE"; js 'console.log(q.isBlocked())')"

# availability() (issue #41): marker -> transcript -> MCP configuration -> unknown = available
js 'q.clearBlocked()'
export MEMTRACE_CLAUDE_JSON="$WORK/claude.json"; unset GSD_MEMTRACE_AVAILABLE
av() { js "const a=q.availability({transcripts:[${1:-}],dirs:['$WORK/repo']});console.log(a.available+':'+a.reason+':'+a.source)"; }
expect "no config file -> unknown -> available" "true:null:default" "$(av)"
echo '{"mcpServers":{"other":{}}}' >"$MEMTRACE_CLAUDE_JSON"
expect "configured nowhere -> not-installed" "false:not-installed:config" "$(av)"
echo "{\"projects\":{\"$WORK/repo\":{\"mcpServers\":{\"memtrace\":{}}}}}" >"$MEMTRACE_CLAUDE_JSON"
expect "local scope counts as configured" "true:null:default" "$(av)"
echo '{"mcpServers":{}}' >"$MEMTRACE_CLAUDE_JSON"; mkdir -p "$WORK/repo"; echo '{"mcpServers":{"memtrace":{}}}' >"$WORK/repo/.mcp.json"
expect "project .mcp.json counts as configured" "true:null:default" "$(av)"
rm "$WORK/repo/.mcp.json"
expect "GSD_MEMTRACE_AVAILABLE=1 overrides" "true:null:env" "$(GSD_MEMTRACE_AVAILABLE=1 av)"
row() { # row <tool> <text> <is_error> [age ms]
  node -e 'const [f,n,t,e,a]=process.argv.slice(1);const id="i"+Math.random();require("fs").appendFileSync(f,[
    {type:"assistant",message:{content:[{type:"tool_use",id,name:n,input:{query:"select:mcp__memtrace__get_impact"}}]}},
    {type:"user",timestamp:new Date(Date.now()-Number(a||0)).toISOString(),message:{content:[{type:"tool_result",tool_use_id:id,is_error:e==="1",content:[{type:"text",text:t}]}]}}
  ].map(x=>JSON.stringify(x)).join("\n")+"\n")' "$WORK/t.jsonl" "$@"
}
T="'$WORK/t.jsonl'"
row mcp__memtrace__find_code '{"symbols":[]}' 0
expect "a working call beats a config that cannot see the server" "true:null:transcript" "$(av "$T")"
row ToolSearch 'No matching deferred tools found' 0
expect "ToolSearch finds no Memtrace tool -> absent" "false:absent:transcript" "$(av "$T")"
row mcp__memtrace__get_impact 'MCP error -32001: Request timed out' 1
expect "timeout -> unreachable" "false:unreachable:transcript" "$(av "$T")"
row mcp__memtrace__get_impact '{"refused_because":"wait_budget_spent","retryable":true,"message":"graph lane busy"}' 0
expect "graph lane busy is not an outage (keeps the last verdict)" "false:unreachable:transcript" "$(av "$T")"
row mcp__memtrace__find_code '{"results":[1]}' 0
expect "the last word wins: it answered again" "true:null:transcript" "$(av "$T")"
row mcp__memtrace__find_code 'Error: missing required parameter repo_id' 1
expect "a bad-arguments error is not an outage" "true:null:transcript" "$(av "$T")"
rm "$WORK/t.jsonl"; row mcp__memtrace__get_impact 'MCP error -32000: Connection closed' 1 600000
echo '{"mcpServers":{"memtrace":{}}}' >"$MEMTRACE_CLAUDE_JSON"
expect "a 10-minute-old connection error has expired" "true:null:default" "$(av "$T")"
expect "short success that mentions unreachable code is not a block" null "$(js 'console.log(q.blockReasonOf("{\"dead\":[],\"note\":\"request timed out branch\"}"))')"

echo; echo "$((N-F))/$N passed"; [ "$F" -eq 0 ]
