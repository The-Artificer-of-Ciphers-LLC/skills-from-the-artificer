#!/usr/bin/env bash
# PreToolUse hook for cost-routing.
# Counts lookups made in the main conversation and reminds Claude, once per
# prompt, to hand the rest to a Haiku scout.
#
# What counts as a lookup: Read, Grep, Glob, and Bash commands that start with
# a search or file-print command. On macOS and Linux current Claude Code has no
# Grep or Glob tool by default; those searches arrive here as Bash calls.
#
# Never fires inside a subagent (the hook input carries agent_id there), or
# when the main conversation already runs on Haiku.
#
# Modes (via env vars, none required):
#   COST_ROUTING_FREE_LOOKUPS=N → lookups allowed per prompt before the
#                                 reminder (default 3)
#   COST_ROUTING_BLOCK=1        → deny every main-conversation lookup
#   COST_ROUTING_BYPASS=1       → silence the hook entirely

set -euo pipefail

if [ "${COST_ROUTING_BYPASS:-0}" = "1" ]; then
  exit 0
fi

input="$(cat)"

field() { printf '%s' "$input" | jq -r "$1 // empty"; }

# A subagent doing lookups is the remedy, not the problem.
if [ -n "$(field '.agent_id')" ]; then
  exit 0
fi

case "$(field '.model')" in
  *haiku*) exit 0 ;;
esac

tool_name="$(field '.tool_name')"

case "$tool_name" in
  Read|Grep|Glob) ;;
  Bash)
    command_text="$(field '.tool_input.command')"
    # Heredocs and `cat > file` write; they are not lookups.
    case "$command_text" in
      *'<<'*) exit 0 ;;
    esac
    lookup='(^|&&|;)[[:space:]]*(rg|grep|egrep|fgrep|git[[:space:]]+grep|find|fd|cat|head|tail)[[:space:]]+[^>]'
    if ! printf '%s' "$command_text" | grep -Eq "$lookup"; then
      exit 0
    fi
    ;;
  *) exit 0 ;;
esac

if [ "${COST_ROUTING_BLOCK:-0}" = "1" ]; then
  jq -n --arg msg "cost-routing: ${tool_name} lookup denied in the main conversation (COST_ROUTING_BLOCK=1). Dispatch haiku-scout, or general-purpose with model haiku, with the exact question and paths." '{
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "deny",
      permissionDecisionReason: $msg
    }
  }'
  exit 0
fi

free="${COST_ROUTING_FREE_LOOKUPS:-3}"
case "$free" in
  ''|*[!0-9]*) free=3 ;;
esac

# Count per session and prompt. Any failure to keep state means no reminder.
key="$(field '.session_id')-$(field '.prompt_id')"
key="$(printf '%s' "$key" | tr -c 'A-Za-z0-9._-' '_')"
state_dir="${TMPDIR:-/tmp}/cost-routing-$(id -u)"
mkdir -p "$state_dir" 2>/dev/null || exit 0
printf '.' >> "$state_dir/$key.count" 2>/dev/null || exit 0
count="$(wc -c < "$state_dir/$key.count" | tr -d '[:space:]')"

if [ "$count" -le "$free" ]; then
  exit 0
fi

# mkdir succeeds for exactly one caller, so parallel lookups remind once.
mkdir "$state_dir/$key.reminded" 2>/dev/null || exit 0

# additionalContext reaches Claude; stderr from a hook that exits 0 does not.
jq -n --arg msg "cost-routing: ${count} lookups in the main conversation for this prompt. If a lot of searching or bulk reading is left, send it to haiku-scout (or general-purpose with model haiku) as one brief. Carry on directly if you are nearly done, reading a file you are about to edit, or following one trail where each step decides the next." '{
  hookSpecificOutput: {
    hookEventName: "PreToolUse",
    additionalContext: $msg
  }
}'
exit 0
