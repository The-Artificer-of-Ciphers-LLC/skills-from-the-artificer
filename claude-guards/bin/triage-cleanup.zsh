#!/bin/zsh
# triage-cleanup.zsh — end-of-run cleanup for /triage-review (macOS, zsh).
#
#   triage-cleanup.zsh [--apply] [--repo PATH] [--size-limit-mb N]
#
# Default is a DRY RUN that prints what would be removed and the bytes it would
# free. --apply performs it. Always exits 0 on a partial failure so a cleanup
# problem never masks the run's real result; failures are listed at the end.
#
# What it removes (in this order):
#   1. the run's artifacts under <repo>/.gsd/triage/ (named files only; helpers
#      and anything else in that directory are kept)
#   2. dead worktree registrations (`git worktree prune`)
#   3. scratch worktrees registered under /private/tmp or /tmp that are CLEAN,
#      have no live process inside them, and whose work is already pushed
#      (detached HEAD contained in a remote branch, or branch tip == remote tip,
#      or branch merged into origin's default branch). Anything else is KEPT
#      and listed, never deleted.
#   4. session scratch under /private/tmp/claude-<uid>/, decided by WHO OWNS a
#      folder, never by its age. Layouts: <project-slug>/<session-uuid>/ and
#      s/<number>/scratchpad (number -> session via the transcripts under
#      ~/.claude/projects). A session is live when ~/.claude/sessions/<pid>.json
#      names a running pid with the same start time; its formerNames session ids
#      (left behind by /clear) are live too. A numbered folder created within 5 s
#      of a live process's start is also owned by that process's session.
#        - current session, or a folder holding a registered worktree: kept
#        - owner unknown: kept
#        - ended (no owner live): contents removed however new they are
#        - running: only for a session in this same repository, only direct
#          children of scratchpad/ whose names carry issue numbers that are ALL
#          closed/merged on GitHub
#        - always kept: git repos with uncommitted, stashed or unpushed work,
#          or with a remote inside the scratch base, any git failure, and anything with a process cwd or open file inside
#        - loose top-level entries: no known owner, kept (listed from 50 MB)
#      If the sessions registry or the lsof snapshot cannot be read, section 4
#      removes nothing. Sessions of --size-limit-mb (default 2048) or more are
#      reported on LARGE: lines (what remains after --apply; a dry run also says
#      what would remain).
#
# --max-age-days is retired: accepted and ignored.
# Test hooks: TRIAGE_SCRATCH_BASE, TRIAGE_CLAUDE_HOME (default ~/.claude),
# TRIAGE_BIRTH_WINDOW_S (default 5; negative disables the creation-time signal).
#
# zsh note: globs below use (N) so an empty match is not a "no matches found"
# abort, which is the exact failure the previous inline `rm … archive-*` hit.

emulate -L zsh
setopt null_glob pipe_fail no_unset

typeset apply=0 repo="" size_limit=2048
while (( $# )); do
  case "$1" in
    --apply) apply=1 ;;
    --repo) repo="$2"; shift ;;
    --max-age-days) print "note: --max-age-days is retired and ignored; scratch is decided by owner"; shift ;;
    --size-limit-mb)
      [[ "${2:-}" == <-> ]] || { print -u2 "--size-limit-mb needs a number"; exit 2; }
      size_limit="$2"; shift ;;
    *) print -u2 "unknown arg: $1"; exit 2 ;;
  esac
  shift
done

[[ -n "$repo" ]] || repo="$(git rev-parse --show-toplevel 2>/dev/null)"
[[ -n "$repo" && -d "$repo" ]] || { print -u2 "triage-cleanup: not in a git repo and no --repo"; exit 2; }

typeset -a failures
typeset freed=0
typeset mode="DRY-RUN"; (( apply )) && mode="APPLY"
print "triage-cleanup [$mode] repo=$repo"

bytes_of() { du -sk "$1" 2>/dev/null | awk '{print $1*1024}'; }

typeset -A cat_count cat_bytes
remove_path() { # remove_path <path> <label>; scratch dirs are summarised, artifacts listed
  typeset p="$1" label="$2" b
  b=$(bytes_of "$p"); [[ -n "$b" ]] || b=0
  if (( apply )); then
    if rm -rf -- "$p"; then
      freed=$(( freed + b ))
      [[ "$label" == artifact ]] && print "  removed  $label: $p"
    else failures+=("rm $p"); return; fi
  else
    freed=$(( freed + b ))
    [[ "$label" == artifact ]] && print "  would remove  $label: $p"
  fi
  cat_count[$label]=$(( ${cat_count[$label]:-0} + 1 ))
  cat_bytes[$label]=$(( ${cat_bytes[$label]:-0} + b ))
}

# live cwd map: every directory a running process is sitting in
typeset live_cwds
live_cwds="$(lsof -a -d cwd -Fn 2>/dev/null | sed -n 's/^n//p')"
in_use() { # in_use <dir>  -> 0 when some process cwd is inside it
  typeset d="${1%/}"
  print -r -- "$live_cwds" | awk -v d="$d" 'index($0, d)==1 && (length($0)==length(d) || substr($0, length(d)+1, 1)=="/") {f=1} END{exit f?0:1}'
}

# --- 1. run artifacts --------------------------------------------------------
print "1. run artifacts"
typeset T="$repo/.gsd/triage"
typeset f
for f in 00-run.json 10-worklist.md 20-diagnosis 30-decisions.json 40-oos-queue.json 90-summary.md _raw _memtrace.lock; do
  [[ -e "$T/$f" ]] && remove_path "$T/$f" "artifact"
done
for f in "$T"/archive-*(N); do remove_path "$f" "artifact"; done

# --- 2. dead registrations ---------------------------------------------------
print "2. git worktree prune"
if (( apply )); then git -C "$repo" worktree prune -v 2>&1 | sed 's/^/  /'; else git -C "$repo" worktree prune --dry-run -v 2>&1 | sed 's/^/  would: /'; fi

# --- 3. scratch worktrees under /tmp ----------------------------------------
print "3. scratch worktrees under /private/tmp"
typeset default_branch
default_branch="$(git -C "$repo" symbolic-ref --quiet --short refs/remotes/origin/HEAD 2>/dev/null)"
[[ -n "$default_branch" ]] || default_branch="origin/next"
typeset -a kept
typeset wt_path="" wt_head="" wt_branch="" line
typeset -a entries
while IFS= read -r line; do
  case "$line" in
    "worktree "*) wt_path="${line#worktree }"; wt_head=""; wt_branch="" ;;
    "HEAD "*) wt_head="${line#HEAD }" ;;
    "branch "*) wt_branch="${line#branch refs/heads/}" ;;
    "")
      [[ -n "$wt_path" ]] && entries+=("$wt_path|$wt_head|$wt_branch")
      wt_path=""
      ;;
  esac
done < <(git -C "$repo" worktree list --porcelain; print)

typeset e p h br pushed rtip b
for e in "${entries[@]}"; do
  p="${e%%|*}"; h="${${e#*|}%%|*}"; br="${e##*|}"
  [[ "$p" == /private/tmp/* || "$p" == /tmp/* ]] || continue
  [[ -d "$p" ]] || continue
  if in_use "$p"; then kept+=("$p (process inside)"); continue; fi
  if [[ -n "$(git -C "$p" status --porcelain 2>/dev/null)" ]]; then kept+=("$p (uncommitted changes)"); continue; fi
  pushed=0
  if [[ -z "$br" ]]; then
    [[ -n "$(git -C "$repo" branch -r --contains "$h" 2>/dev/null)" ]] && pushed=1
  else
    rtip="$(git -C "$repo" rev-parse --verify --quiet "refs/remotes/origin/$br" 2>/dev/null)"
    [[ -n "$rtip" && "$rtip" == "$h" ]] && pushed=1
    git -C "$repo" merge-base --is-ancestor "$h" "$default_branch" 2>/dev/null && pushed=1
  fi
  if (( ! pushed )); then kept+=("$p (work not on a remote: ${br:-detached $h[1,10]})"); continue; fi
  b=$(bytes_of "$p"); [[ -n "$b" ]] || b=0
  if (( apply )); then
    if git -C "$repo" worktree remove "$p" 2>/dev/null; then freed=$(( freed + b )); print "  removed  worktree: $p"
    else failures+=("worktree remove $p"); fi
  else
    freed=$(( freed + b )); print "  would remove  worktree: $p ($(( b / 1048576 )) MB)"
  fi
done
(( apply )) && git -C "$repo" worktree prune
for p in "${kept[@]}"; do print "  kept: $p"; done

# --- 4. session scratch, by owner -------------------------------------------
typeset base="${TRIAGE_SCRATCH_BASE:-/private/tmp/claude-$UID}"
base="${base:A}"
typeset claude_home="${TRIAGE_CLAUDE_HOME:-$HOME/.claude}"
print "4. session scratch under $base (by owning session)"
typeset -a registered large_lines
registered=("${(@f)$(git -C "$repo" worktree list --porcelain | sed -n 's/^worktree //p')}")
registered=("${(@)registered:A}")
holds_worktree() { local w; for w in "${registered[@]}"; do [[ "$w" == "$1"/* || "$w" == "$1" ]] && return 0; done; return 1; }

# --- sessions registry
typeset -A live_sid sid_name sid_cwd
typeset -a live_starts live_current
typeset reg_reason=""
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

# --- git checks
unset GIT_DIR GIT_WORK_TREE GIT_COMMON_DIR GIT_INDEX_FILE
git_at() { # git_at <worktree dir> <git args...>; never walks up to a parent repo
  local r="$1"; shift
  GIT_OPTIONAL_LOCKS=0 git --no-pager -c core.fsmonitor=false -c core.hooksPath=/dev/null --git-dir="$r/.git" --work-tree="$r" "$@"
}
repo_reason() { # repo_reason <dir>  -> REPLY empty when nothing in the repo would be lost
  local r="$1" out rc
  REPLY=""
  out="$(git_at "$r" log --max-count=1 --format=%H --branches HEAD --not --remotes -- 2>/dev/null)" || { REPLY="git failed in $r"; return; }
  [[ -z "$out" ]] || { REPLY="commits not on any remote in $r"; return; }
  out="$(git_at "$r" status --porcelain --untracked-files=normal --ignore-submodules=none 2>/dev/null)" || { REPLY="git failed in $r"; return; }
  [[ -z "$out" ]] || { REPLY="uncommitted changes in $r"; return; }
  git_at "$r" rev-parse --quiet --verify refs/stash >/dev/null 2>&1; rc=$?
  if (( rc == 0 )); then REPLY="stashed changes in $r"; return
  elif (( rc != 1 )); then REPLY="git failed in $r"; return; fi
  # "pushed" to a repository that this cleanup may delete is not pushed
  out="$(git_at "$r" remote -v 2>/dev/null)" || { REPLY="git failed in $r"; return; }
  local line url
  for line in "${(@f)out}"; do
    [[ "$line" == *$'\t'* ]] || continue
    url="${line#*$'\t'}"; url="${url% \(fetch\)*}"; url="${url% \(push\)}"
    if url_in_scratch "$r" "$url"; then REPLY="remote is inside scratch, repo $r"; return; fi
  done
}
url_in_scratch() { # url_in_scratch <repo dir> <remote url>  -> 0 for a local path under the base
  local r="$1" u="$2" t
  local -a forms
  if [[ "$u" == file://* ]]; then
    u="${u#file://}"; u="${u#localhost}"
    forms=("$u")
    [[ "$u" == *%* ]] && forms+=("$(printf '%b' "${u//\%/\\x}")")
  else
    [[ "${u%%/*}" == *:* ]] && return 1 # a URL or host:path, not a local path
    forms=("$u")
  fi
  for t in "${forms[@]}"; do
    [[ "$t" == /* ]] || t="$r/$t"
    t="${t:A}"
    [[ "$t" == "$base" || "$t" == "$base"/* ]] && return 0
  done
  return 1
}
typeset -A checked
check_repos() { # check_repos <dir...>  -> checked[dir]="=<reason>", 8 at a time
  checked=()
  (( $# )) || return 0
  local tmp f data
  local -a pairs
  local -i j
  tmp="$(mktemp -d "${TMPDIR:-/tmp}/triage-cleanup.XXXXXX")" || return 0
  printf '%s\0' "$@" | xargs -0 -P 8 -n 20 zsh -f -c "$(functions git_at repo_reason url_in_scratch)"'
    out="$1"; base="$2"; shift 2
    for r in "$@"; do repo_reason "$r"; print -rN -- "$r" "$REPLY"; done >> "$out/$$"' worker "$tmp" "$base"
  for f in "$tmp"/*(N); do
    data="$(<"$f")"
    pairs=("${(@0)data}")
    for (( j = 1; j < ${#pairs}; j += 2 )); do checked[${pairs[j]}]="=${pairs[j+1]}"; done
    rm -f -- "$f"
  done
  rmdir "$tmp" 2>/dev/null
}
common_dir() { # common_dir <dir>  -> resolved git common dir, empty when not a repo
  local c
  c="$(env -u GIT_DIR -u GIT_COMMON_DIR git -C "$1" -c core.fsmonitor=false rev-parse --path-format=absolute --git-common-dir 2>/dev/null)" && print -r -- "${c:A}"
}

# --- snapshot of every cwd and open file under the scratch base
typeset -A busy
typeset snap="" frozen="" p4=""
snap="$(LC_ALL=en_US.UTF-8 lsof -n -P -w -u $UID -Fn 2>/dev/null)" || snap=""
if [[ -z "$snap" ]]; then
  frozen="lsof snapshot failed or is empty"
else
  while IFS= read -r p4; do
    while [[ "$p4" == "$base"/* ]]; do busy[$p4]=1; p4="${p4:h}"; done
  done < <(print -r -- "$snap" | B="n$base/" awk 'index($0, ENVIRON["B"])==1 {print substr($0,2)}')
fi
snap=""
load_registry || frozen="$reg_reason"
[[ -n "$frozen" ]] && print "  KEEPING ALL of section 4: $frozen"

# --- enumerate sessions and loose entries
typeset -a s_dir s_ids loose units all_units
typeset d sess
if [[ -d "$base" ]]; then
  for d in "$base"/*(ND); do
    if [[ -d "$d" && ! -L "$d" && "${d:t}" == -* ]]; then
      for sess in "$d"/*(ND); do
        if [[ -d "$sess" && ! -L "$sess" && ${#sess:t} -eq 36 && "${sess:t}" == *-*-*-*-* ]]; then
          s_dir+=("$sess"); s_ids+=("${sess:t}")
        else loose+=("$sess"); fi
      done
    elif [[ -d "$d" && ! -L "$d" && "${d:t}" == s ]]; then
      for sess in "$d"/*(ND); do
        if [[ -d "$sess" && ! -L "$sess" && "${sess:t}" == <-> ]]; then s_dir+=("$sess"); s_ids+=("")
        else loose+=("$sess"); fi
      done
    else
      loose+=("$d")
    fi
  done
fi

# --- number -> owning session ids, from every transcript that names the folder
typeset -A num_owners
if [[ -d "$base/s" && -d "$claude_home/projects" ]]; then
  typeset esc hit sid num
  esc="$(print -r -- "$base" | sed 's/[][\.*^$+?(){}|]/\\&/g')"
  while IFS= read -r hit; do
    sid="${${hit%%.jsonl:*}:t}"
    num="${${hit%/scratchpad}##*/}"
    [[ " ${num_owners[$num]:-} " == *" $sid "* ]] || num_owners[$num]+="${num_owners[$num]:+ }$sid"
  done < <(find "$claude_home/projects" -mindepth 2 -maxdepth 2 -name '*.jsonl' -print0 2>/dev/null |
    LC_ALL=C xargs -0 -P 6 -n 20 grep --line-buffered -aoHE "Scratchpad directory: $esc/s/[0-9]+/scratchpad" /dev/null 2>/dev/null)
fi

# units = the things that can be removed one by one inside a session folder
session_units() { # session_units <index>  -> sets units
  local sdir="${s_dir[$1]}" u
  units=()
  if [[ "${sdir:h:t}" == s && "${sdir:h:h}" == "$base" && -d "$sdir/scratchpad" && ! -L "$sdir/scratchpad" ]]; then
    units=("$sdir"/scratchpad/*(ND))
    for u in "$sdir"/*(ND); do [[ "$u" == "$sdir/scratchpad" ]] || units+=("$u"); done
  else
    units=("$sdir"/*(ND))
  fi
}

# --- sizes: one du over every path (the paths are disjoint)
typeset -i i
for (( i = 1; i <= ${#s_dir}; i++ )); do
  [[ "${s_dir[i]:h}" == "$base/s" ]] && s_ids[i]="${num_owners[${s_dir[i]:t}]:-}"
  session_units $i
  all_units+=("${units[@]}")
done
all_units+=("${loose[@]}")
typeset -A kb_of
typeset kb
if (( ${#all_units} )); then
  while IFS=$'\t' read -r kb p4; do kb_of[$p4]="$kb"; done < <(printf '%s\0' "${all_units[@]}" | xargs -0 du -sk 2>/dev/null)
fi

# --- second owner signal: a numbered folder is created as its process starts
typeset window="${TRIAGE_BIRTH_WINDOW_S:-5}"
[[ "$window" == (-|)<-> ]] || window=5
typeset -a numbered
numbered=()
for (( i = 1; i <= ${#s_dir}; i++ )); do [[ "${s_dir[i]:h}" == "$base/s" ]] && numbered+=("${s_dir[i]}"); done
if (( window >= 0 && ${#numbered} && ${#live_starts} )); then
  typeset -A born_at
  typeset born
  typeset -i j gap
  while read -r born p4; do born_at[$p4]="$born"; done < <(stat -f '%B %N' "${numbered[@]}" 2>/dev/null)
  for (( i = 1; i <= ${#s_dir}; i++ )); do
    born="${born_at[${s_dir[i]}]:-}"
    [[ "$born" == <-> ]] || continue
    for (( j = 1; j <= ${#live_starts}; j++ )); do
      gap=$(( born - live_starts[j] ))
      (( gap < 0 )) && gap=$(( -gap ))
      (( gap <= window )) || continue
      [[ " ${s_ids[i]} " == *" ${live_current[j]} "* ]] || s_ids[i]+="${s_ids[i]:+ }${live_current[j]}"
    done
  done
fi

# --- state of each session, and the issue numbers running sessions ask about
typeset current=" ${CLAUDE_CODE_SESSION_ID:-} ${CLAUDE_SESSION_ID:-} "
typeset repo_common="$(common_dir "$repo")"
typeset -a s_state s_name s_sweep ids words
typeset -A want
typeset id cwd u r
numbers_of() { # numbers_of <name>  -> reply = the 4-5 digit runs that are not years
  local n
  reply=()
  for n in ${=1//[^0-9]/ }; do
    (( ${#n} == 4 || ${#n} == 5 )) || continue
    (( 10#$n >= 2020 && 10#$n <= 2039 )) && continue
    (( 10#$n > 0 )) && reply+=($(( 10#$n )))
  done
}
for (( i = 1; i <= ${#s_dir}; i++ )); do
  ids=(${=s_ids[i]})
  s_state[i]=ended; s_name[i]="-"; s_sweep[i]=0
  for id in "${ids[@]}"; do
    [[ -n "${sid_name[$id]:-}" ]] && s_name[i]="${sid_name[$id]}"
    if [[ -n "${live_sid[$id]:-}" ]]; then s_state[i]=running; fi
  done
  for id in "${ids[@]}"; do
    [[ -n "${live_sid[$id]:-}" && -n "${sid_name[$id]:-}" ]] && s_name[i]="${sid_name[$id]}"
  done
  (( ${#ids} )) || s_state[i]=unknown
  [[ -n "$reg_reason" ]] && s_state[i]=unknown
  [[ "${s_state[i]}" == running && "${s_dir[i]:h}" == "$base/s" && -n "$repo_common" ]] || continue
  s_sweep[i]=1
  for id in "${ids[@]}"; do
    [[ -n "${live_sid[$id]:-}" ]] || continue
    for cwd in "${(@f)sid_cwd[$id]}"; do
      [[ -n "$cwd" ]] || continue
      [[ -d "$cwd" && "$(common_dir "$cwd")" == "$repo_common" ]] || s_sweep[i]=0
    done
  done
  (( s_sweep[i] )) || continue
  for u in "${s_dir[i]}"/scratchpad/*(ND); do
    numbers_of "${u:t}"
    for r in "${reply[@]}"; do want[$r]=1; done
  done
done

# --- which of those numbers are closed or merged (missing or failing = unknown)
typeset -A done_num
lookup_numbers() {
  local nwo q n out key state
  local -a nums batch
  nums=(${(k)want})
  (( ${#nums} )) || return 0
  nwo="$(cd "$repo" && GH_PROMPT_DISABLED=1 gh repo view --json nameWithOwner -q .nameWithOwner </dev/null 2>/dev/null)"
  if [[ "$nwo" != [A-Za-z0-9._-]##/[A-Za-z0-9._-]## ]]; then
    print "  gh repo view failed: keeping everything in running sessions"; return 0
  fi
  while (( ${#nums} )); do
    batch=("${(@)nums[1,100]}"); nums=("${(@)nums[101,-1]}")
    q="query { repository(owner: \"${nwo%/*}\", name: \"${nwo#*/}\") {"
    for n in "${batch[@]}"; do q+=" n$n: issueOrPullRequest(number: $n) { ... on Issue { state } ... on PullRequest { state } }"; done
    q+=" } }"
    # gh exits non-zero when any number is missing but still returns the others
    out="$(GH_PROMPT_DISABLED=1 gh api graphql -f query="$q" </dev/null 2>/dev/null)"
    while read -r key state; do
      [[ "$state" == (CLOSED|MERGED) ]] && done_num[${key#n}]=1
    done < <(print -r -- "$out" | jq -r '.data.repository // {} | to_entries[] | select(.value.state != null) | "\(.key) \(.value.state)"' 2>/dev/null)
  done
}
setopt extended_glob
lookup_numbers

# --- decide, remove, report
safe_rm() { # safe_rm <path>  -> only strictly inside the scratch base
  local t="${1:h:A}/${1:t}"
  [[ "$t" == "$1" && "$t" == "$base"/?* && "${t:t}" != (.|..) ]] || return 1
  rm -rf -- "$t"
}
became_live() { # became_live <state> <ids...>  -> 0 when a removal must be skipped
  local st="$1" rdir="$claude_home/sessions" id f data hit=0; shift
  [[ -d "$rdir" && -r "$rdir" && -x "$rdir" ]] || return 0
  [[ "$st" == ended ]] || return 1
  # cheap look first (no processes): parse only if a registry file names an owner
  for f in "$rdir"/*.json(ND); do
    data="$(<"$f")" 2>/dev/null || data=""
    [[ "$data" == *\} ]] || hit=1
    for id in "$@"; do [[ "$data" == *"$id"* ]] && hit=1; done
  done
  (( hit )) || return 1
  load_registry || return 0
  for id in "$@"; do [[ -n "${live_sid[$id]:-}" ]] && return 0; done
  return 1
}
typeset -A why hard tiny_n tiny_rm tiny_keep
typeset -a cand keep_hard keep_soft found repos
typeset whole raw label action idtext nwhy
typeset -i rm_kb keep_kb total_kb large_kb gone n shown
typeset after
typeset -A isunit iscand
unit_of() { # unit_of <dir>  -> REPLY = the unit of this session holding <dir>, or empty
  local x="$1"
  while [[ "$x" == "$sess"/* ]]; do
    [[ -n "${isunit[$x]:-}" ]] && { REPLY="$x"; return; }
    x="${x:h}"
  done
  REPLY=""
}
protect() { # protect <dir> <reason>  -> marks the unit holding <dir>, or all units under it
  local x
  unit_of "$1"
  if [[ -n "$REPLY" ]]; then why[$REPLY]="$2"; hard[$REPLY]=1; return; fi
  for x in "${units[@]}"; do
    if [[ "$x" == "$1"/* ]]; then why[$x]="$2"; hard[$x]=1; fi
  done
}
for (( i = 1; i <= ${#s_dir}; i++ )); do
  sess="${s_dir[i]}"; ids=(${=s_ids[i]})
  session_units $i
  why=() hard=() cand=() keep_hard=() keep_soft=() whole="" gone=0

  if [[ -n "$frozen" ]]; then whole="section 4 frozen"
  else
    for id in "${ids[@]}"; do [[ "$current" == *" $id "* ]] && whole="current session"; done
    if [[ -z "$whole" ]] && holds_worktree "$sess"; then whole="holds a registered worktree"; fi
    if [[ -z "$whole" && "${s_state[i]}" == unknown ]]; then whole="owner unknown"; fi
    if [[ -z "$whole" && "${s_state[i]}" == running ]] && (( ! s_sweep[i] )); then whole="session is running"; fi
  fi

  if [[ -z "$whole" ]]; then
    for u in "${units[@]}"; do
      if [[ "${s_state[i]}" == running ]]; then
        if [[ "${u:h}" != "$sess/scratchpad" ]]; then why[$u]="session is running"; continue; fi
        numbers_of "${u:t}"
        if (( ! ${#reply} )); then why[$u]="running session, no issue number in the name"; continue; fi
        nwhy=""
        for r in "${reply[@]}"; do [[ -n "${done_num[$r]:-}" ]] || nwhy+=" #$r"; done
        if [[ -n "$nwhy" ]]; then why[$u]="running session, open or unknown:$nwhy"; continue; fi
      fi
      if [[ -n "${busy[$u]:-}" ]]; then why[$u]="process cwd or open file inside"; hard[$u]=1; continue; fi
      cand+=("$u")
    done
  fi

  if (( ${#cand} )); then
    if raw="$(find "$sess" -name .git -print0 -prune 2>/dev/null)"; then
      found=(${(0)raw})
      isunit=() iscand=() repos=()
      for u in "${units[@]}"; do isunit[$u]=1; done
      for u in "${cand[@]}"; do iscand[$u]=1; done
      for p4 in "${found[@]}"; do
        r="${p4:h}"
        unit_of "$r"
        # a unit kept anyway only matters when it is a linked worktree (.git file)
        [[ -n "$REPLY" && -z "${iscand[$REPLY]:-}" && ! -f "$p4" ]] && continue
        repos+=("$r")
      done
      check_repos "${repos[@]}"
      for r in "${repos[@]}"; do
        if [[ -n "${checked[$r]:-}" ]]; then nwhy="${checked[$r]#=}"; else nwhy="git check did not complete in $r"; fi
        [[ -n "$nwhy" ]] || continue
        protect "$r" "$nwhy"
        # a kept linked worktree also needs the repository that holds its data
        [[ -f "$r/.git" ]] || continue
        cwd="$(common_dir "$r")"
        [[ -n "$cwd" && "$cwd" == "$sess"/* ]] && protect "$cwd" "git data of: $nwhy"
      done
    else
      for u in "${cand[@]}"; do why[$u]="could not search for git repos"; hard[$u]=1; done
    fi
  fi

  rm_kb=0 keep_kb=0
  for u in "${units[@]}"; do
    n=${kb_of[$u]:-0}
    if [[ -n "$whole" || -n "${why[$u]:-}" ]]; then
      keep_kb+=n
      [[ -n "$whole" ]] && continue
      if [[ -n "${hard[$u]:-}" ]]; then keep_hard+=("$u (${why[$u]})"); else keep_soft+=("$u (${why[$u]})"); fi
      continue
    fi
    if (( apply )); then
      if became_live "${s_state[i]}" "${ids[@]}"; then keep_kb+=n; keep_hard+=("$u (skipped: session became live or registry unreadable)"); continue; fi
      if ! safe_rm "$u"; then failures+=("rm $u"); keep_kb+=n; continue; fi
    fi
    rm_kb+=n; gone+=1
    freed=$(( freed + n * 1024 ))
    label="session scratch"
    cat_count[$label]=$(( ${cat_count[$label]:-0} + 1 ))
    cat_bytes[$label]=$(( ${cat_bytes[$label]:-0} + n * 1024 ))
  done

  # an ended session with nothing left goes away as a whole
  action=keep
  if [[ -z "$whole" && "${s_state[i]}" == ended ]] && (( ${#keep_hard} + ${#keep_soft} == 0 )) && [[ -z "${busy[$sess]:-}" && -z "${busy[$sess/scratchpad]:-}" ]]; then
    action=remove
    if (( apply )); then
      if became_live ended "${ids[@]}"; then action=keep
      else
        [[ -d "$sess/scratchpad" && ! -L "$sess/scratchpad" ]] && rmdir "$sess/scratchpad" 2>/dev/null
        rmdir "$sess" 2>/dev/null || action=keep
        [[ "${sess:h:t}" == -* ]] && rmdir "${sess:h}" 2>/dev/null
      fi
    fi
  fi
  if (( gone )) && [[ "$action" == keep ]]; then action=trim; fi
  if (( apply )); then
    case "$action" in remove) action=removed ;; trim) action=trimmed ;; esac
  else
    [[ "$action" == keep ]] || action="would-$action"
  fi

  total_kb=$(( rm_kb + keep_kb ))
  if [[ "${sess:h}" == "$base/s" ]]; then idtext="s/${sess:t} ${(j:,:)ids}"; else idtext="${ids[1]}"; fi
  # after --apply only what remains counts (failed and skipped removals are in keep_kb)
  large_kb=$total_kb after=""
  if (( apply )); then large_kb=$keep_kb
  elif (( rm_kb )); then after=" ($(( keep_kb / 1024 )) MB after cleanup)"; fi
  if (( large_kb / 1024 >= size_limit )); then
    large_lines+=("LARGE: $(( large_kb / 1024 )) MB id=$idtext name=${s_name[i]} ${s_state[i]} $sess$after")
  fi
  label="${s_state[i]}"
  if (( total_kb < 1024 && ! ${#keep_hard} )); then
    tiny_n[$label]=$(( ${tiny_n[$label]:-0} + 1 ))
    tiny_rm[$label]=$(( ${tiny_rm[$label]:-0} + rm_kb ))
    tiny_keep[$label]=$(( ${tiny_keep[$label]:-0} + keep_kb ))
    continue
  fi
  print -r -- "  $action $label remove=$(( rm_kb / 1024 ))MB keep=$(( keep_kb / 1024 ))MB id=$idtext name=${s_name[i]}${whole:+ [$whole]}"
  shown=0
  for r in "${keep_hard[@]}" "${keep_soft[@]}"; do
    (( shown < 20 )) || break
    print -r -- "      kept: $r"; shown+=1
  done
  n=$(( ${#keep_hard} + ${#keep_soft} - shown ))
  (( n > 0 )) && print "      and $n more"
done
for label in ${(ko)tiny_n}; do
  print "  $label: ${tiny_n[$label]} session(s) under 1 MB (remove $(( tiny_rm[$label] / 1024 )) MB, keep $(( tiny_keep[$label] / 1024 )) MB)"
done
for u in "${loose[@]}"; do
  (( ${kb_of[$u]:-0} >= 51200 )) && print -r -- "  kept (no known owner): $(( ${kb_of[$u]} / 1024 )) MB $u"
done

# --- report ------------------------------------------------------------------
print "---"
typeset k
for k in ${(k)cat_count}; do
  [[ "$k" == artifact ]] && continue
  print "  $k: ${cat_count[$k]} dir(s), $(( ${cat_bytes[$k]} / 1048576 )) MB"
done
for k in "${large_lines[@]}"; do print -r -- "$k"; done
print "$mode: $(( freed / 1048576 )) MB $( (( apply )) && print freed || print reclaimable )"
if (( ${#failures} )); then print "FAILED:"; printf '  %s\n' "${failures[@]}"; fi
print "leftover in $T:"; ls -A "$T" 2>/dev/null | sed 's/^/  /'
exit 0
