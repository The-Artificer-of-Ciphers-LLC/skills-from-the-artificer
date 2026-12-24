# cleanup-lib.zsh — sourced by triage-cleanup.zsh and bug-cleanup.zsh, never run.
# The sourcing script sets apply, repo, verb, freed, failures and calls set_bases.

# live cwd map: every directory a running process is sitting in
typeset live_cwds
live_cwds="$(lsof -a -d cwd -Fn 2>/dev/null | sed -n 's/^n//p')"

typeset base="" claude_home=""
set_bases() { # set_bases <scratch base override> <claude home override>
  base="${1:-/private/tmp/claude-$UID}"
  base="${base:A}"
  claude_home="${2:-$HOME/.claude}"
}
unset GIT_DIR GIT_WORK_TREE GIT_COMMON_DIR GIT_INDEX_FILE

typeset -A live_sid sid_name sid_cwd busy wt_on wt_locked
typeset -a live_starts live_current run_hold
typeset reg_reason="" snap_failed=""

bytes_of() { du -sk "$1" 2>/dev/null | awk '{print $1*1024}'; }

remove_path() { # remove_path <path> <label>; adds to freed, fails when rm does
  local p="$1" label="$2" b
  b=$(bytes_of "$p"); [[ -n "$b" ]] || b=0
  if (( apply )); then
    rm -rf -- "$p" || { failures+=("rm $p"); return 1; }
  fi
  freed=$(( freed + b ))
  print -r -- "  ${verb}  $label: $p"
}

in_use() { # in_use <dir>  -> 0 when some process cwd is inside it
  local d="${1%/}"
  print -r -- "$live_cwds" | awk -v d="$d" 'index($0, d)==1 && (length($0)==length(d) || substr($0, length(d)+1, 1)=="/") {f=1} END{exit f?0:1}'
}

# --- sessions registry
pid_live() { # pid_live <pid> <procStart>  -> 0 when live, or when it cannot be told apart
  local pid="$1" start="$2" now
  local -a a b
  [[ "$pid" == <1-> ]] || return 0
  kill -0 "$pid" 2>/dev/null || return 1
  b=(${=start})
  (( ${#b} == 5 )) || return 0
  now="$(TZ=UTC LC_ALL=C ps -o lstart= -p "$pid" 2>/dev/null)"
  a=(${=now})
  (( ${#a} == 5 )) || return 0
  [[ "${a[*]}" == "${b[*]}" ]]
}
load_registry() { # fills live_sid/sid_name/sid_cwd; fails when liveness cannot be known
  live_sid=() sid_name=() sid_cwd=() live_starts=() live_current=() reg_reason=""
  local rdir="$claude_home/sessions" f out id epoch good=0
  local -a files row words
  if [[ ! -d "$rdir" || ! -r "$rdir" || ! -x "$rdir" ]]; then reg_reason="sessions registry missing or unreadable: $rdir"; return 1; fi
  command -v jq >/dev/null 2>&1 || { reg_reason="jq not found, cannot read the sessions registry"; return 1; }
  files=("$rdir"/*.json(ND))
  for f in "${files[@]}"; do
    out="$(jq -r '[.pid, .sessionId, .name, .cwd, .procStart,
        (.formerNames | if type == "array" then [.[] | objects | .sessionId | strings] | join(" ") else "" end)] | map((. // "") | tostring | gsub("[\n\u001f]"; " ")) | join("\u001f")' "$f" 2>/dev/null)" || out=""
    row=("${(@ps:\x1f:)out}")
    if [[ -z "$out" || ${#row} -ne 6 || -z "${row[2]}" ]]; then
      # an unreadable entry of a running process could belong to any session
      if [[ "${f:t:r}" == <1-> ]] && kill -0 "${f:t:r}" 2>/dev/null; then
        reg_reason="unreadable registry file of a running process: $f"; return 1
      fi
      continue
    fi
    good=$(( good + 1 ))
    if ! pid_live "${row[1]}" "${row[5]}"; then
      [[ -n "${row[3]}" && -z "${live_sid[${row[2]}]:-}" ]] && sid_name[${row[2]}]="${row[3]}"
      continue
    fi
    # the process's current session, and every session it left behind with /clear
    for id in "${row[2]}" ${=row[6]}; do
      live_sid[$id]=1
      sid_cwd[$id]+="${row[4]}"$'\n'
      [[ -n "${row[3]}" ]] && sid_name[$id]="${row[3]}"
    done
    words=(${=row[5]})
    epoch="$(LC_ALL=C date -j -u -f '%a %b %d %T %Y' "${words[*]}" +%s 2>/dev/null)" || epoch=""
    if [[ "$epoch" == <-> ]]; then live_starts+=("$epoch"); live_current+=("${row[2]}"); fi
  done
  (( good )) || { reg_reason="sessions registry has no readable json: $rdir"; return 1; }
  return 0
}

load_snapshot() { # fills busy[] with every cwd and open file under base; sets snap_failed
  local snap line
  busy=() snap_failed=""
  snap="$(LC_ALL=en_US.UTF-8 lsof -n -P -w -u $UID -Fn 2>/dev/null)" || snap=""
  if [[ -z "$snap" ]]; then snap_failed="lsof snapshot failed or is empty"; return; fi
  while IFS= read -r line; do
    while [[ "$line" == "$base"/* ]]; do busy[$line]=1; line="${line:h}"; done
  done < <(print -r -- "$snap" | B="n$base/" awk 'index($0, ENVIRON["B"])==1 {print substr($0,2)}')
}
open_reason() { # open_reason <dir>  -> REPLY empty when no process has a file open inside
  local open
  REPLY=""
  open="$(LC_ALL=en_US.UTF-8 lsof -n -P -w -u $UID -Fn 2>/dev/null)" || open=""
  if [[ -z "$open" ]]; then REPLY="lsof snapshot failed or is empty"
  elif print -r -- "$open" | P="n$1/" awk 'index($0, ENVIRON["P"])==1 {f=1} END{exit f?0:1}'; then REPLY="open file inside"
  fi
}

json_string() { [[ -f "$1" ]] && jq -r "$2 | strings" "$1" 2>/dev/null; }
run_scratch() { # run_scratch <path> <folder name>  -> REPLY resolved; fails for anything that is not a run scratch folder
  local q="${1%/}" name="$2"
  REPLY="${q:A}"
  [[ "$q" == /* && "$q/" != */../* ]] || return 1
  [[ "$REPLY" == "$base"/?* && "${REPLY:t}" == "$name" && "${REPLY:h:t}" == scratchpad ]] || return 1
  while [[ "$q" != / && "${q:A}" != "$base" ]]; do
    [[ -L "$q" ]] && return 1
    q="${q:h}"
  done
  return 0
}
held() { # held <path>  -> 0 when it belongs to a part of this run listed in run_hold
  local x h="${1:A}"
  for x in "${run_hold[@]}"; do [[ "$h" == "$x" || "$h" == "$x"/* ]] && return 0; done
  return 1
}
load_worktrees() { # fills wt_on[dir]=branch ("" when detached) and wt_locked
  local line w=""
  wt_on=() wt_locked=()
  while IFS= read -r line; do
    case "$line" in
      "worktree "*) w="${${line#worktree }:A}"; wt_on[$w]="" ;;
      "branch "*) wt_on[$w]="${line#branch refs/heads/}" ;;
      locked*) wt_locked[$w]=1 ;;
    esac
  done < <(git -C "$repo" worktree list --porcelain)
}
dirty() { # dirty <worktree> <untracked mode>  -> 0 when changed, or when git cannot tell
  local out
  out="$(git -C "$1" -c core.fsmonitor=false status --porcelain --untracked-files="$2" 2>/dev/null)" || return 0
  [[ -n "$out" ]]
}
