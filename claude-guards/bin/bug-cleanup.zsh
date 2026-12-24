#!/bin/zsh
# bug-cleanup.zsh — cleanup for one /bug-fixer or /feature-builder run (macOS, zsh).
#
#   bug-cleanup.zsh [--feature N] [--apply] [--abandon] [--issue M] [--repo PATH]
#
# Default is a DRY RUN. Exit 0 also on partial failure, 2 on bad usage. The last
# line is CLEANUP: done | partial | dry run; partial means a removal was tried and
# failed, a deliberate keep does not count.
#
# Reads <main checkout>/.gsd/bug/queue.json and removes, for what has shipped
# (merged PR whose head holds the local tip; or skipped/closed without a PR and
# already on origin/<base>): the worktree under .claude/worktrees/, the branch,
# probe/<issue>-* branches and the lane .gsd/bug/<branch-slug>. Then the run
# scratch folder, lanes of earlier runs whose PR is merged or closed, and the run
# files. --abandon only lifts the "not finished" stop; it never removes more.
#
# A needs-decision entry, and a parked one whose PR is not merged or closed, holds
# an open question: it counts as kept (so queue.json and scratch stay). HALT.md
# goes whenever the run is this session's or an ended one, even if the run is kept.
#
# --feature N is the /feature-builder run .gsd/phase/run-N.json, with lanes in
# .gsd/phase and the scratch folder feature-N. Same keep rules, except: no HALT.md
# rule, only run-N.json and .stop-guard-count-N are removed, a lane of an entry of
# any other run-*.json is never touched (one unreadable one keeps all older
# lanes), and .gsd/phase goes only when empty.
#
# Test hooks: BUG_SCRATCH_BASE, BUG_CLAUDE_HOME (default ~/.claude).

emulate -L zsh
setopt null_glob pipe_fail no_unset
exec </dev/null # no git or gh child ever waits for input

typeset -i apply=0 abandon=0 freed=0
typeset repo="" only="" feature=""
while (( $# )); do
  case "$1" in
    --apply) apply=1 ;;
    --abandon) abandon=1 ;;
    --issue)
      [[ "${2:-}" == <1-> ]] || { print -u2 "--issue needs a number"; exit 2; }
      only="$2"; shift ;;
    --feature)
      [[ "${2:-}" == <1-> ]] || { print -u2 "--feature needs a number"; exit 2; }
      feature="$2"; shift ;;
    --repo)
      [[ -n "${2:-}" ]] || { print -u2 "--repo needs a path"; exit 2; }
      repo="$2"; shift ;;
    *) print -u2 "unknown arg: $1"; exit 2 ;;
  esac
  shift
done

typeset lib="${0:A:h}/cleanup-lib.zsh"
[[ -r "$lib" ]] || { print -u2 "bug-cleanup: missing $lib"; exit 2; }
source "$lib"
set_bases "${BUG_SCRATCH_BASE:-}" "${BUG_CLAUDE_HOME:-}"

[[ -n "$repo" ]] || repo="$PWD"
typeset main
main="$(git -C "$repo" worktree list --porcelain 2>/dev/null | sed -n '1s/^worktree //p')"
[[ -n "$main" && -d "$main" ]] || { print -u2 "bug-cleanup: not a git repo: $repo"; exit 2; }
command -v jq >/dev/null 2>&1 || { print -u2 "bug-cleanup: jq not found"; exit 2; }
typeset cwd_wt="$(git rev-parse --show-toplevel 2>/dev/null)"
[[ -n "$cwd_wt" ]] && cwd_wt="${cwd_wt:A}"
repo="${main:A}"
typeset T="$repo/.gsd/bug" scratch_name=bug
typeset Q="$T/queue.json"
typeset -a run_files=(queue.json HALT.md .stop-guard-count final-report.md)
if [[ -n "$feature" ]]; then
  T="$repo/.gsd/phase" scratch_name="feature-$feature"
  Q="$T/run-$feature.json"
  run_files=("${Q:t}" ".stop-guard-count-$feature")
fi
typeset verb="would remove"; (( apply )) && verb="removed"
typeset -a failures

finish() {
  print "---"
  print "$( (( apply )) && print APPLY || print DRY-RUN ): $(( freed / 1048576 )) MB $( (( apply )) && print freed || print reclaimable )"
  if (( ${#failures} )); then print "FAILED:"; printf '  %s\n' "${failures[@]}"; fi
  if (( ! apply )); then print "CLEANUP: dry run"
  elif (( ${#failures} )); then print "CLEANUP: partial"
  else print "CLEANUP: done"; fi
  exit 0
}
keep_run() { print -r -- "  kept: $T ($1)"; finish; }

print -r -- "bug-cleanup [$( (( apply )) && print APPLY || print DRY-RUN )] repo=$repo"
[[ -z "$feature" || -e "$Q" || -L "$Q" ]] || { print -r -- "no run file: $Q (nothing removed)"; finish; }
[[ -e "$T" || -L "$T" ]] || { print "nothing recorded"; finish; }
[[ -d "$T" && ! -L "$T" && "${T:A}" == "$T" ]] || keep_run "${T#$repo/} is not a real directory"

# =============================================================== read everything
typeset session="" scratch="" base_branch="" nwo=""
typeset -a e_issue e_branch e_wt e_state e_pr rows row
valid_run() { # valid_run <file>  -> 0 when it has the shape of a run file
  [[ -f "$1" ]] && jq -es 'length == 1 and (.[0] | type == "object"
      and all(.session, .scratch, .base_branch, .repo; . == null or (type == "string" and (test("[\n\u001f]") | not)))
      and (.issues | type == "array" and all(.[]; type == "object"
        and (.issue | type == "number" and . > 0 and floor == .)
        and all(.branch, .worktree, .state; . == null or (type == "string" and (test("[\n\u001f]") | not)))
        and (.pr == null or (.pr | type == "number" and . > 0 and floor == .)))))' "$1" >/dev/null 2>&1
}
if [[ -e "$Q" || -L "$Q" ]]; then
  valid_run "$Q" || keep_run "${Q:t} is unreadable or malformed"
  session="$(json_string "$Q" '.session')"
  scratch="$(json_string "$Q" '.scratch')"
  base_branch="$(json_string "$Q" '.base_branch')"
  nwo="$(json_string "$Q" '.repo')"
  rows=(${(f)"$(jq -r '.issues[] | [.issue, .branch, .worktree, .state, .pr] | map(if . == null then "" else tostring end) | join("\u001f")' "$Q")"})
  for p in "${rows[@]}"; do
    row=("${(@ps:\x1f:)p}")
    e_issue+=("${row[1]}"); e_branch+=("${row[2]}"); e_wt+=("${row[3]}"); e_state+=("${row[4]}"); e_pr+=("${row[5]}")
  done
fi
[[ -n "$base_branch" ]] || base_branch=next

typeset current=" ${CLAUDE_CODE_SESSION_ID:-} ${CLAUDE_SESSION_ID:-} "
if [[ -n "$session" && "$current" != *" $session "* ]]; then
  load_registry || keep_run "$reg_reason"
  [[ -z "${live_sid[$session]:-}" ]] || keep_run "run of a session that is still running"
fi

typeset -A planned
# HALT.md silences the run-incomplete guard, so it never outlives a cleanup
if [[ -z "$feature$only" && -e "$Q" ]] && [[ -f "$T/HALT.md" || -L "$T/HALT.md" ]]; then
  remove_path "$T/HALT.md" artifact && planned[$T/HALT.md]=1
fi

typeset -i i n=${#e_issue} open_n=0
typeset -a sel
for (( i = 1; i <= n; i++ )); do
  [[ "${e_state[i]}" == (queued|in_progress) ]] && open_n+=1
  [[ -z "$only" || "${e_issue[i]}" == "$only" ]] && sel+=($i)
done
if [[ -n "$only" ]]; then
  (( ${#sel} )) || { print "  issue #$only is not in the queue"; finish; }
elif (( open_n && ! abandon )); then
  keep_run "run is not finished: $open_n issues open"
fi

slug_of() { REPLY="${1//[^A-Za-z0-9._-]/-}"; }
tip_of() { git -C "$repo" rev-parse --verify --quiet "refs/heads/$1" 2>/dev/null; }

# worktree, tip and lane slug per entry
load_worktrees
typeset -a e_tip e_slug
typeset w br
for (( i = 1; i <= n; i++ )); do
  br="${e_branch[i]}"; e_tip[i]=""; e_slug[i]=""
  if [[ -n "$br" ]]; then
    e_tip[i]="$(tip_of "$br")"
    slug_of "$br"; e_slug[i]="$REPLY"
    if [[ -z "${e_wt[i]}" ]]; then
      for w in "${(@k)wt_on}"; do [[ "$w" != "$repo" && "${wt_on[$w]}" == "$br" ]] && e_wt[i]="$w"; done
    fi
  fi
  [[ -n "${e_wt[i]}" ]] && e_wt[i]="${e_wt[i]:A}"
done

# lanes that another feature run owns: that run may be live
typeset -A foreign
typeset other_bad="" f
if [[ -n "$feature" ]]; then
  for f in "$T"/run-*.json(ND); do
    [[ "$f" == "$Q" ]] && continue
    if ! valid_run "$f"; then other_bad="$f"; continue; fi
    for br in ${(f)"$(jq -r '.issues[].branch | strings' "$f")"}; do
      slug_of "$br"; foreign[$REPLY]="${f:t}"
    done
  done
fi

# lanes of earlier runs, and the PR each one shipped
typeset -a old_lanes
typeset -A old_pr
typeset d pr
if [[ -z "$only" && -z "$other_bad" ]]; then
  for br in "${(@k)foreign}"; do [[ "$br" != (.|..) ]] && run_hold+=("$T/$br"); done
  for (( i = 1; i <= n; i++ )); do
    [[ -n "${e_slug[i]}" && "${e_slug[i]}" != (.|..) ]] && run_hold+=("$T/${e_slug[i]}")
  done
  for d in "$T"/*(ND/); do
    held "$d" && continue
    old_lanes+=("$d")
    pr="$(jq -r '.pr | numbers | select(. > 0 and floor == .)' "$d/80-ship.json" 2>/dev/null)" || pr=""
    [[ "$pr" == <1-> ]] && old_pr[$d]="$pr"
  done
  run_hold=()
fi

# PR states, 50 per call; anything not answered stays unknown
typeset -A want pr_state pr_head
for i in "${sel[@]}"; do [[ -n "${e_pr[i]}" ]] && want[${e_pr[i]}]=1; done
for pr in "${(@v)old_pr}"; do want[$pr]=1; done
lookup_prs() {
  local -a nums batch
  local q out num state oid
  nums=(${(k)want})
  (( ${#nums} )) || return 0
  if [[ -z "$nwo" ]]; then
    nwo="$(cd "$repo" && GH_PROMPT_DISABLED=1 gh repo view --json owner,name 2>/dev/null | jq -r '"\(.owner.login)/\(.name)"' 2>/dev/null)"
  fi
  if [[ "$nwo" != [A-Za-z0-9._-]##/[A-Za-z0-9._-]## ]]; then
    print "  repository owner/name unknown: every PR state is unknown"; return 0
  fi
  while (( ${#nums} )); do
    batch=("${(@)nums[1,50]}"); nums=("${(@)nums[51,-1]}")
    q="query { repository(owner: \"${nwo%/*}\", name: \"${nwo#*/}\") {"
    for num in "${batch[@]}"; do q+=" p$num:pullRequest(number:$num) { state headRefOid }"; done
    q+=" } }"
    # gh exits non-zero when any number is missing but still returns the others
    out="$(cd "$repo" && GH_PROMPT_DISABLED=1 gh api graphql -f query="$q" 2>/dev/null)"
    while read -r num state oid; do
      pr_state[${num#p}]="$state"; pr_head[${num#p}]="$oid"
    done < <(print -r -- "$out" | jq -r '.data.repository // {} | to_entries[] | select(.value.state != null) | "\(.key) \(.value.state) \(.value.headRefOid)"' 2>/dev/null)
  done
}
setopt extended_glob
lookup_prs

# ======================================================================= entries
ship_reason() { # ship_reason <index>  -> REPLY empty when the entry's work is shipped
  local i=$1
  local pr="${e_pr[i]}" st="${e_state[i]}" tip="${e_tip[i]}" state head
  REPLY=""
  if [[ -n "$pr" ]]; then
    state="${pr_state[$pr]:-}" head="${pr_head[$pr]:-}"
    if [[ -z "$state" ]]; then REPLY="PR #$pr state unknown"
    elif [[ "$state" != MERGED ]]; then REPLY="PR #$pr is $state, not merged"
    elif [[ -n "$tip" && "$tip" != "$head" ]] && ! git -C "$repo" merge-base --is-ancestor "$tip" "$head" 2>/dev/null; then
      REPLY="branch tip differs from the head of merged PR #$pr"
    fi
  elif [[ "$st" != (skipped|closed) ]]; then REPLY="${st:-no state}, no merged PR"
  elif [[ -z "$tip" ]]; then REPLY="$st, no branch to compare with origin/$base_branch"
  elif ! git -C "$repo" merge-base --is-ancestor "$tip" "refs/remotes/origin/$base_branch" 2>/dev/null; then
    REPLY="branch is not on origin/$base_branch"
  fi
}
worktree_reason() { # worktree_reason <dir> <branch>  -> REPLY empty when it may be removed
  local w="$1" br="$2" out line
  load_worktrees
  REPLY=""
  if (( ! ${+wt_on[$w]} )); then REPLY="not a worktree of this repository"
  elif [[ "$w" == "$repo" ]]; then REPLY="it is the main checkout"
  elif [[ "${w:h}" != "$repo/.claude/worktrees" ]]; then REPLY="not directly under $repo/.claude/worktrees"
  elif [[ -z "$br" || "${wt_on[$w]}" != "$br" ]]; then REPLY="not on branch ${br:-(none recorded)}"
  elif [[ -n "${wt_locked[$w]:-}" ]]; then REPLY="worktree is locked"
  elif [[ "$w" == "$cwd_wt" ]]; then REPLY="it is the current directory's worktree"
  elif [[ ! -e "$w" ]]; then return
  elif in_use "$w"; then REPLY="process cwd inside"
  else
    open_reason "$w"
    [[ -z "$REPLY" ]] || return
    out="$(git -C "$w" -c core.fsmonitor=false status --porcelain --untracked-files=normal 2>/dev/null)" || { REPLY="git status failed"; return; }
    for line in "${(@f)out}"; do
      [[ -z "$line" || "$line" == '?? .gsd/'* || "$line" == '?? .codegraph/'* || "$line" == '?? node_modules'(|/) ]] && continue
      REPLY="uncommitted changes"; return
    done
  fi
}
checked_out() { # checked_out <branch>  -> REPLY a worktree that has it, ignoring ones removed here
  local w
  load_worktrees
  REPLY=""
  for w in "${(@k)wt_on}"; do
    [[ "${wt_on[$w]}" == "$1" && -z "${planned[$w]:-}" ]] && { REPLY="$w"; return 0; }
  done
  return 1
}
delete_branch() { # delete_branch <branch> <tip read earlier>
  if (( apply )); then
    [[ "$(tip_of "$1")" == "$2" ]] || { print -r -- "  kept: branch $1 (it moved during cleanup)"; return 1; }
    git -C "$repo" branch -q -D "$1" 2>/dev/null || { failures+=("branch -D $1"); return 1; }
  fi
  print -r -- "  ${verb}  branch: $1"
}

typeset -a kept_issues probes
typeset why ship wt slug lane tip probe ptip
typeset -i has_wt has_br has_lane wt_left br_left kept asked
for i in "${sel[@]}"; do
  br="${e_branch[i]}" wt="${e_wt[i]}" tip="${e_tip[i]}" slug="${e_slug[i]}"
  lane="$T/$slug"
  load_worktrees
  has_wt=0 has_br=0 has_lane=0
  [[ -n "$wt" ]] && { [[ -e "$wt" ]] || (( ${+wt_on[$wt]} )); } && has_wt=1
  [[ -n "$tip" ]] && has_br=1
  [[ -n "$slug" ]] && [[ -e "$lane" || -L "$lane" ]] && has_lane=1
  probes=(${(f)"$(git -C "$repo" for-each-ref --format='%(refname:short)' "refs/heads/probe/${e_issue[i]}-*")"})
  asked=0
  [[ "${e_state[i]}" == needs-decision ]] && asked=1
  [[ "${e_state[i]}" == parked && "${pr_state[${e_pr[i]:-0}]:-}" != (MERGED|CLOSED) ]] && asked=1
  if (( asked )); then
    [[ "${e_state[i]}" == parked ]] && why="pull request still open or unknown" || why="question not answered"
    print "  kept: #${e_issue[i]} ($why)"
  fi
  if ! (( has_wt || has_br || has_lane || ${#probes} )); then
    (( asked )) && kept_issues+=("#${e_issue[i]}")
    continue
  fi
  ship_reason $i; ship="$REPLY"
  wt_left=$has_wt br_left=$has_br kept=$asked

  if (( has_wt )); then
    if [[ -n "$ship" ]]; then why="$ship"; else worktree_reason "$wt" "$br"; why="$REPLY"; fi
    if [[ -z "$why" ]]; then
      typeset -i size=$(( $(bytes_of "$wt") + 0 ))
      if (( apply )) && ! git -C "$repo" worktree remove --force "$wt" 2>/dev/null; then
        failures+=("worktree remove $wt"); why="removal failed"
      else
        freed+=size; planned[$wt]=1; wt_left=0
        print -r -- "  ${verb}  worktree: $wt"
      fi
    fi
    [[ -n "$why" ]] && { print -r -- "  kept: $wt (#${e_issue[i]}: $why)"; kept=1; }
  fi

  if (( has_br )); then
    why="$ship"
    if [[ -z "$why" ]]; then
      if (( wt_left )); then why="its worktree is kept"
      elif checked_out "$br"; then why="checked out in $REPLY"
      elif [[ "$br" == -* || "$br" != (feat|fix|chore|docs|refactor|test|perf|ci|revert)/* || "$br" == (next|main|"$base_branch") ]]; then
        why="not a branch name this script deletes"
      fi
    fi
    if [[ -z "$why" ]] && delete_branch "$br" "$tip"; then br_left=0
    else kept=1; [[ -n "$why" ]] && print -r -- "  kept: branch $br (#${e_issue[i]}: $why)"; fi
  fi

  for probe in "${probes[@]}"; do
    if [[ -n "$ship" ]]; then why="$ship"
    elif checked_out "$probe"; then why="checked out in $REPLY"
    else
      why=""; ptip="$(tip_of "$probe")"
      delete_branch "$probe" "$ptip" || kept=1
    fi
    [[ -n "$why" ]] && { print -r -- "  kept: branch $probe (#${e_issue[i]}: $why)"; kept=1; }
  done

  if (( has_lane )); then
    if [[ "$slug" == (.|..) ]]; then why="not a usable lane name"
    elif [[ -L "$lane" || ! -d "$lane" ]]; then why="lane is not a real directory"
    elif [[ -n "${foreign[$slug]:-}" ]]; then why="${foreign[$slug]} has an entry for it"
    elif (( wt_left || br_left )); then why="its branch or worktree is kept"
    elif [[ -n "$ship" && "${e_state[i]}" != (skipped|closed) ]]; then why="$ship"
    else why=""; remove_path "$lane" lane && planned[$lane]=1 || kept=1
    fi
    [[ -n "$why" ]] && { print -r -- "  kept: $lane (#${e_issue[i]}: $why)"; kept=1; }
  fi
  (( kept )) && kept_issues+=("#${e_issue[i]}")
done

prune() {
  if (( apply )); then git -C "$repo" worktree prune -v 2>&1 | sed 's/^/  /'
  else git -C "$repo" worktree prune --dry-run -v 2>&1 | sed 's/^/  would: /'; fi
}
if [[ -n "$only" ]]; then
  (( apply )) && prune
  finish
fi

# ======================================================================= scratch
typeset sc_why=""
remove_scratch() { # sets sc_why when the run scratch folder must stay
  local sc w on
  [[ -n "$scratch" ]] && [[ -e "$scratch" || -L "$scratch" ]] || return 0
  if ! run_scratch "$scratch" "$scratch_name" || [[ ! -d "$REPLY" ]]; then sc_why="not a run scratch folder under $base"; return; fi
  sc="$REPLY"
  if (( ${#kept_issues} )); then sc_why="entries kept: ${(j:, :)kept_issues}"; return; fi
  if [[ "$repo/" == "$sc"/* ]]; then sc_why="holds the repository"; return; fi
  load_snapshot
  if [[ -n "$snap_failed" ]]; then sc_why="$snap_failed"
  elif [[ -n "${busy[$sc]:-}" ]] || in_use "$sc"; then sc_why="process cwd or open file inside"
  fi
  [[ -z "$sc_why" ]] || return
  load_worktrees
  local -a inside
  for w in "${(@k)wt_on}"; do
    [[ "$w" == "$sc" || "$w" == "$sc"/* ]] && [[ -d "$w" ]] || continue
    on="${wt_on[$w]}"
    if [[ -n "${wt_locked[$w]:-}" ]]; then sc_why="holds locked worktree $w"
    elif [[ -n "$on" ]]; then sc_why="holds worktree $w on branch $on"
    elif [[ "$w" == "$cwd_wt" ]]; then sc_why="holds the current directory's worktree $w"
    elif dirty "$w" normal; then sc_why="holds worktree $w with uncommitted changes"
    else inside+=("$w"); fi
  done
  [[ -z "$sc_why" ]] || return
  local -i size=$(( $(bytes_of "$sc") + 0 ))
  for w in "${inside[@]}"; do
    if (( apply )); then
      git -C "$repo" worktree remove --force "$w" 2>/dev/null || { failures+=("worktree remove $w"); sc_why="could not remove worktree $w"; return; }
    fi
    print -r -- "  ${verb}  worktree: $w"
  done
  if (( apply )) && ! rm -rf -- "$sc"; then failures+=("rm $sc"); sc_why="removal failed"; return; fi
  freed+=size
  print -r -- "  ${verb}  run scratch: $sc"
}
remove_scratch
[[ -n "$sc_why" ]] && print -r -- "  kept: $scratch ($sc_why)"

# ============================================================== older lanes
typeset -A local_slug
typeset -a unshipped
for br in ${(f)"$(git -C "$repo" for-each-ref --format='%(refname:short)' refs/heads)"}; do
  slug_of "$br"; local_slug[$REPLY]=1
done
for d in "${old_lanes[@]}"; do
  pr="${old_pr[$d]:-}"
  if [[ -n "$pr" && "${pr_state[$pr]:-}" == (MERGED|CLOSED) && -z "${local_slug[${d:t}]:-}" && -d "$d" && ! -L "$d" ]] && ! in_use "$d"; then
    remove_path "$d" lane && planned[$d]=1
  else unshipped+=("${d:t}"); fi
done
[[ -n "$other_bad" ]] && print -r -- "  kept: all older lanes (unreadable or malformed run file: $other_bad)"
if (( ${#unshipped} )); then
  print "  kept: ${#unshipped} older lanes (no shipped PR on record)"
  for d in "${(@)unshipped[1,20]}"; do print -r -- "      $d"; done
fi

# ================================================================= run files
# without a queue there is no record that the run files belong to a finished run
if [[ -e "$Q" ]] && (( ! ${#kept_issues} )) && [[ -z "$sc_why" ]]; then
  for f in "${run_files[@]}"; do
    [[ -z "${planned[$T/$f]:-}" ]] && [[ -f "$T/$f" || -L "$T/$f" ]] || continue
    remove_path "$T/$f" artifact && planned[$T/$f]=1
  done
fi
typeset -i left=0
for f in "$T"/*(ND); do
  [[ -n "${planned[$f]:-}" ]] && continue
  left+=1
  [[ -d "$f" && ! -L "$f" ]] && continue # lanes are reported above
  [[ -n "$feature" && "${f:t}" == (run-*.json|.stop-guard-count-*) ]] && (( ! ${run_files[(Ie)${f:t}]} )) && continue
  (( ${run_files[(Ie)${f:t}]} )) || print -r -- "  kept: $f (not a run file)"
done
if (( ! left )); then
  if (( apply )) && ! rmdir "$T" 2>/dev/null; then failures+=("rmdir $T")
  else print -r -- "  ${verb}  directory: $T"; fi
fi
prune
finish
