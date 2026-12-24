#!/bin/zsh
# Tests for bug-cleanup.zsh. Everything runs against fixtures under mktemp -d;
# the real scratch base, ~/.claude and repositories are never touched.
emulate -L zsh
setopt null_glob no_unset

typeset script="${0:A:h}/bug-cleanup.zsh"
typeset -a tmps pids
typeset -i fails=0 rc
cleanup() {
  local x
  for x in "${pids[@]}"; do kill "$x" 2>/dev/null; done
  for x in "${tmps[@]}"; do chmod -R u+w "$x" 2>/dev/null; rm -rf -- "$x"; done
}
trap cleanup EXIT INT TERM

check() { # check <name> <command...>
  local name="$1"; shift
  if "$@"; then print "PASS $label$name"; else print "FAIL $label$name"; fails+=1; fi
}
there() { [[ -e "$1" || -L "$1" ]]; }
gone() { [[ ! -e "$1" && ! -L "$1" ]]; }
says() { [[ "$out" == *${~1}* ]]; }
silent() { [[ "$out" != *${~1}* ]]; }
last() { [[ "${out##*$'\n'}" == "$1" ]]; }
has_branch() { git -C "$repo" rev-parse --verify --quiet "refs/heads/$1" >/dev/null; }
no_branch() { ! has_branch "$1"; }

export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@example.invalid GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@example.invalid
unset CLAUDE_CODE_SESSION_ID CLAUDE_SESSION_ID GIT_DIR GIT_WORK_TREE

typeset F base home repo T Q sc out fakebin me
# the suite runs once as a bug run (feature="") and once as feature run $feature
typeset feature="" label=""
typeset -a entries
typeset -i seq=0

new_fixture() { # a repo (path with spaces) on main with origin/next, a live unrelated session, a fake gh
  F="$(mktemp -d)"; F="${F:A}"; tmps+=("$F")
  base="$F/scratch base"; home="$F/claude"; repo="$F/the repo"; fakebin="$F/bin"
  T="$repo/.gsd/bug"; Q="$T/queue.json"
  [[ -z "$feature" ]] || { T="$repo/.gsd/phase"; Q="$T/run-$feature.json"; }
  mkdir -p "$base" "$home/sessions" "$fakebin" "$F/prs"
  git init -q --bare -b main "$F/remote.git"
  git init -q -b main "$repo"
  print -l '.gsd/' '.claude/' > "$repo/.git/info/exclude"
  git -C "$repo" commit -q --allow-empty -m init
  git -C "$repo" remote add origin "$F/remote.git"
  git -C "$repo" push -q origin main main:next
  mkdir -p "$T"
  uuid; me=$REPLY; export CLAUDE_CODE_SESSION_ID=$me
  sc="$base/-slug/$me/scratchpad/${${feature:+feature-$feature}:-bug}"; mkdir -p "$sc"; print data > "$sc/a file"
  live_pid; register $REPLY 99999999-0000-4000-8000-999999999999
  entries=()
  # PR_DIR/<n> holds "STATE oid"; a missing file is a PR that does not exist
  cat > "$fakebin/gh" <<'STUB'
#!/bin/zsh
setopt extended_glob
print -r -- "$*" >> "$PR_DIR/calls"
read -t 1 line && print -r -- stdin-open >> "$PR_DIR/calls"
[[ -n "${GH_FAIL:-}" ]] && { print -u2 offline; exit 1; }
if [[ "$1 $2" == "repo view" ]]; then print '{"owner":{"login":"o"},"name":"r"}'; exit 0; fi
typeset q="$*" out="" n state oid
typeset -i missing=0 count=0
for n in ${(f)"$(print -r -- "$q" | grep -o 'pullRequest(number:[0-9]*' | grep -o '[0-9]*$')"}; do
  count+=1
  if [[ -f "$PR_DIR/$n" ]]; then
    read -r state oid < "$PR_DIR/$n"
    out+="\"p$n\":{\"state\":\"$state\",\"headRefOid\":\"$oid\"},"
  else out+="\"p$n\":null,"; missing=1; fi
done
print -r -- "batch $count" >> "$PR_DIR/batches"
print -r -- "{\"data\":{\"repository\":{${out%,}}}}"
exit $missing
STUB
  chmod +x "$fakebin/gh"
  export PR_DIR="$F/prs"
}
uuid() { seq+=1; REPLY="$(printf '%08d-0000-4000-8000-%012d' $seq $seq)"; }
register() { # register <pid> <sessionId>
  jq -n --argjson pid "$1" --arg s "$2" --arg c "$F" --arg st "$(TZ=UTC LC_ALL=C ps -o lstart= -p $1)" \
    '{pid:$pid,sessionId:$s,cwd:$c,procStart:$st}' > "$home/sessions/$1.json"
}
live_pid() { sleep 300 >/dev/null 2>&1 </dev/null & pids+=($!); REPLY=$!; }
pr() { print -r -- "$2 $3" > "$PR_DIR/$1"; } # pr <number> <state> <oid>
entry() { # entry <issue> <branch> <worktree> <state> <pr>   ("" = null)
  entries+=("$(jq -cn --argjson i $1 --arg b "$2" --arg w "$3" --arg s "$4" --arg p "$5" \
    'def n: if . == "" then null else . end; {issue:$i,branch:($b|n),worktree:($w|n),state:$s,pr:(if $p=="" then null else ($p|tonumber) end)}')")
}
queue() { # queue [session] [scratch]
  print -r -- "[${(j:,:)entries}]" | jq --arg s "${1-$me}" --arg c "${2-$sc}" \
    '{session:$s,scratch:$c,base_branch:"next",issues:.}' > "$Q"
}
# work <issue> [branch] -> a worktree on the branch with one commit, a lane and nothing else
typeset wt tip br lane
work() {
  br="${2:-fix/$1-x}"; wt="$repo/.claude/worktrees/w $1"; lane="$T/${br//[^A-Za-z0-9._-]/-}"
  git -C "$repo" worktree add -q -b "$br" "$wt" main
  git -C "$wt" commit -q --allow-empty -m "work $1"
  tip="$(git -C "$wt" rev-parse HEAD)"
  mkdir -p "$lane"; print x > "$lane/00-run.json"
}
merged() { work $1; pr $(( $1 + 1000 )) MERGED $tip; entry $1 "$br" "$wt" merged $(( $1 + 1000 )); }
run() {
  local -a f=(); [[ -z "$feature" ]] || f=(--feature $feature)
  out="$(cd "${RUN_CWD:-$F}" && PATH="$fakebin:$PATH" BUG_SCRATCH_BASE="$base" BUG_CLAUDE_HOME="$home" zsh "$script" --repo "$repo" "${f[@]}" "$@" 2>&1)"; rc=$?
}
# HALT.md goes in a bug run; a feature run has no rule for it
halted() { if [[ -z "$feature" ]]; then gone "$T/HALT.md"; else there "$T/HALT.md"; fi; }
listing() { { find "$repo" "$base" -not -path '*/.git/*' -print | sort; git -C "$repo" for-each-ref --format='%(refname) %(objectname)'; git -C "$repo" worktree list --porcelain; } }

central() {
# ------------------------------------------------------------------- shipped run
new_fixture
merged 1; w1="$wt" l1="$lane" b1="$br"
mkdir -p "$wt/.codegraph" "$wt/node_modules" "$wt/.gsd"; print x > "$wt/.codegraph/i"; print x > "$wt/node_modules/m"; print x > "$wt/.gsd/g"
git -C "$repo" branch probe/1-a main
# squash merge: the PR head is the tip, and the tip is on no other branch
# tip is an ancestor of the PR head (the PR got one more commit)
work 2; w2="$wt" b2="$br"; newer="$(git -C "$wt" commit-tree -m more -p HEAD HEAD^{tree})"; pr 12 MERGED $newer; entry 2 "$br" "$wt" parked 12
# no worktree field: found by branch
work 3; w3="$wt" b3="$br"; pr 13 MERGED $tip; entry 3 "$br" "" merged 13
# skipped without a PR, already on origin/next
work 4; w4="$wt" b4="$br"; git -C "$wt" reset -q --hard main; entry 4 "$br" "$wt" skipped ""
# closed with an open PR, branch and worktree never there: lane only
mkdir -p "$T/fix-5-x"; entry 5 fix/5-x "" closed 15; pr 15 OPEN 0
if [[ -z "$feature" ]]; then
  print x > "$T/HALT.md"; print x > "$T/.stop-guard-count"; print x > "$T/final-report.md"
else print x > "$T/.stop-guard-count-$feature"; fi
git -C "$repo" worktree add -q --detach "$sc/det wt" main
git init -q "$sc/fixture clone"; git -C "$sc/fixture clone" commit -q --allow-empty -m c
queue
before="$(listing)"
run
check "dry run exits 0" [ $rc -eq 0 ]
check "dry run changes nothing" [ "$before" = "$(listing)" ]
check "dry: worktree" says "would remove  worktree: $w1"
check "dry: branch" says "would remove  branch: $b1"
check "dry: probe" says "would remove  branch: probe/1-a"
check "dry: lane" says "would remove  lane: $l1"
check "dry: scratch" says "would remove  run scratch: $sc"
check "dry: run files and T" says "would remove  directory: $T"
check "dry: last line" last "CLEANUP: dry run"
run --apply
check "apply exits 0" [ $rc -eq 0 ]
check "squash merge: worktree with .gsd .codegraph node_modules removed" gone "$w1"
check "squash merge: branch removed" no_branch $b1
check "squash merge: lane removed" gone "$l1"
check "probe removed" no_branch probe/1-a
check "tip ancestor of the merged head: removed" gone "$w2"
check "tip ancestor of the merged head: branch removed" no_branch $b2
check "worktree found by branch: removed" gone "$w3"
check "skipped, on origin/next: worktree removed" gone "$w4"
check "skipped, on origin/next: branch removed" no_branch $b4
check "scratch with detached worktree and clone removed" gone "$sc"
check "run files and T removed" gone "$T"
check "main branch survives" has_branch main
check "last line done" last "CLEANUP: done"
check "gh stdin is closed" [ "$(grep -c stdin-open $PR_DIR/calls)" = 0 ]
before="$(listing)"
run --apply
if [[ -z "$feature" ]]; then check "second apply: nothing recorded" says "nothing recorded"
else check "second apply: no run file" says "no run file: $Q"; fi
check "second apply changes nothing" [ "$before" = "$(listing)" ]
check "second apply: done" last "CLEANUP: done"

# -------------------------------------------------------------------- keep rules
new_fixture
work 1; w=("$wt"); b=("$br"); l=("$lane"); pr 11 OPEN $tip; entry 1 "$br" "$wt" merged 11
work 2; w+=("$wt"); b+=("$br"); l+=("$lane"); pr 12 MERGED $tip; git -C "$wt" commit -q --allow-empty -m after; entry 2 "$br" "$wt" merged 12
work 3; w+=("$wt"); b+=("$br"); l+=("$lane"); entry 3 "$br" "$wt" merged 13 # missing PR
merged 4; w+=("$wt"); b+=("$br"); l+=("$lane"); print x > "$wt/untracked"
merged 5; w+=("$wt"); b+=("$br"); l+=("$lane"); git -C "$repo" worktree lock "$wt"
merged 6; w+=("$wt"); b+=("$br"); l+=("$lane"); (cd "$wt" && exec sleep 300 >/dev/null 2>&1 </dev/null) & pids+=($!)
merged 7; w+=("$wt"); b+=("$br"); l+=("$lane"); print x > "$wt/.gsd-open"; mkdir -p "$wt/.gsd"; print x > "$wt/.gsd/f"; rm "$wt/.gsd-open"
sleep 300 < "$wt/.gsd/f" >/dev/null 2>&1 & pids+=($!)
# outside .claude/worktrees
br=fix/8-x; wt="$F/outside wt"; git -C "$repo" worktree add -q -b $br "$wt" main; pr 18 MERGED "$(git -C "$wt" rev-parse HEAD)"; entry 8 $br "$wt" merged 18
w+=("$wt"); b+=("$br"); l+=("")
# nested below .claude/worktrees
br=fix/9-x; wt="$repo/.claude/worktrees/a/b"; git -C "$repo" worktree add -q -b $br "$wt" main; pr 19 MERGED "$(git -C "$wt" rev-parse HEAD)"; entry 9 $br "$wt" merged 19
w+=("$wt"); b+=("$br"); l+=("")
# the worktree is on another branch than the entry
work 10; w+=("$wt"); b+=("$br"); l+=("$lane"); pr 20 MERGED $tip; git -C "$wt" checkout -q -b fix/10-other; entry 10 "$br" "$wt" merged 20
# prefix not allowed: the branch and lane stay, the shipped worktree does not
work 21 wip/21-x; wipwt="$wt"; w+=(""); b+=("$br"); l+=("$lane"); pr 31 MERGED $tip; entry 21 "$br" "$wt" merged 31
for s in parked needs-decision queued in_progress; do
  n=$(( 22 + ${#entries} )); work $n; w+=("$wt"); b+=("$br"); l+=("$lane"); entry $n "$br" "$wt" $s ""
done
# closed, not on origin/next
work 40; w+=("$wt"); b+=("$br"); l+=("$lane"); entry 40 "$br" "$wt" closed ""
# merged state without any PR
work 41; w+=("$wt"); b+=("$br"); l+=("$lane"); git -C "$wt" reset -q --hard main; entry 41 "$br" "$wt" merged ""
git -C "$repo" branch probe/1-a main
queue
before="$(listing)"
run --apply
check "unfinished: whole run kept" [ "$before" = "$(listing)" ]
check "unfinished: says how many" says "kept: $T \(run is not finished: 2 issues open\)"
check "unfinished: not partial" last "CLEANUP: done"
RUN_CWD="${w[1]}" run --apply --abandon
check "abandon exits 0" [ $rc -eq 0 ]
for i in {1..${#w}}; do
  [[ -n "${w[i]}" ]] && check "keep rule $i: worktree kept (${b[i]})" there "${w[i]}/.git"
  check "keep rule $i: branch kept" has_branch "${b[i]}"
  [[ -n "${l[i]}" ]] && check "keep rule $i: lane kept" there "${l[i]}"
done
check "other prefix: clean shipped worktree still removed" gone "$wipwt"
check "reason: open PR" says "PR #11 is OPEN, not merged"
check "reason: tip ahead" says "tip differs from the head of merged PR #12"
check "reason: missing PR" says "PR #13 state unknown"
check "reason: dirty" says "#4: uncommitted changes"
check "reason: locked" says "worktree is locked"
check "reason: process cwd" says "process cwd inside"
check "reason: open file" says "open file inside"
check "reason: not directly under" says "not directly under"
check "reason: other branch" says "not on branch fix/10-x"
check "reason: prefix" says "not a branch name this script deletes"
check "reason: needs-decision" says "needs-decision, no merged PR"
check "reason: not on origin/next" says "not on origin/next"
check "unshipped entry keeps its probe" has_branch probe/1-a
check "scratch kept, names the issues" says "kept: $sc \(entries kept: #1, #2, #3,"
check "scratch is there" there "$sc/a file"
check "run files kept" there "$Q"
check "deliberate keeps are not partial" last "CLEANUP: done"

new_fixture
merged 1; queue
RUN_CWD="$wt" run --apply
check "cwd worktree kept" there "$wt/.git"
check "cwd worktree: reason" says "current directory*worktree"

new_fixture # base branch and next are never deleted, even when merged
for br in next main; do git -C "$repo" branch -f next main; done
pr 11 MERGED "$(git -C "$repo" rev-parse main)"; entry 1 next "" merged 11; entry 2 main "" merged 11; queue
run --apply
check "next is never deleted" has_branch next
check "main is never deleted" has_branch main

new_fixture # probe checked out somewhere
merged 1; git -C "$repo" worktree add -q -b probe/1-b "$F/probe wt" main; queue
run --apply
check "checked-out probe kept" has_branch probe/1-b
check "checked-out probe: entry otherwise removed" gone "$wt"
check "checked-out probe: keeps scratch" there "$sc"

new_fixture; merged 1; git -C "$repo" worktree add -q --force "$F/second" "$br"; queue
run --apply
check "branch checked out elsewhere is kept" has_branch "$br"
check "branch checked out elsewhere: reason" says "checked out in $F/second"
check "branch checked out elsewhere: lane kept" there "$lane"

# ------------------------------------------------------------- whole-run keeps
new_fixture; merged 1; uuid; other=$REPLY; live_pid; register $REPLY $other; queue $other
before="$(listing)"
run --apply --abandon
check "live other session: nothing removed" [ "$before" = "$(listing)" ]
check "live other session: reason" says "still running"
run --apply --issue 1
check "live other session: --issue removes nothing" there "$wt"
rm -rf -- "$home/sessions"
run --apply
check "no registry, other session: kept" there "$wt"
check "no registry: reason" says "sessions registry"
queue $me
run --apply
check "no registry, own session: cleaned" gone "$wt"

new_fixture; merged 1
for bad in '{"issues":[' '[]' '{"issues":[{"issue":"1"}]}' '{"issues":[{"issue":1,"pr":"5"}]}' ''; do
  print -r -- "$bad" > "$Q"
  run --apply --abandon
  check "malformed queue [$bad]: kept" there "$wt"
  check "malformed queue [$bad]: reason" says "${Q:t} is unreadable or malformed"
done

new_fixture; merged 1; queue
GH_FAIL=1 run --apply
check "gh down: worktree kept" there "$wt"
check "gh down: branch kept" has_branch "$br"
check "gh down: lane kept" there "$lane"
check "gh down: run files kept" there "$Q"
check "gh down: not partial" last "CLEANUP: done"

# -------------------------------------------------------------- open questions
asked() { # asked <label> <state> <pr state or ""> <expect kept: 1|0>
  new_fixture
  [[ -z "$3" ]] || pr 61 $3 0
  entry 7 "" "" $2 "${3:+61}"; queue; print x > "$T/HALT.md"
  run
  check "$1: dry run keeps HALT.md" there "$T/HALT.md"
  if [[ -z "$feature" ]]; then check "$1: dry run would remove HALT.md" says "would remove  artifact: $T/HALT.md"
  else check "$1: HALT.md is not a run file" says "kept: $T/HALT.md \(not a run file\)"; fi
  run --apply
  check "$1: HALT.md" halted
  if (( $4 )); then
    if [[ "$2" == parked ]]; then check "$1: reason" says "kept: #7 \(pull request still open or unknown\)"
    else check "$1: reason" says "kept: #7 \(question not answered\)"; fi
    check "$1: queue.json kept" there "$Q"
    check "$1: scratch kept, names it" says "kept: $sc \(entries kept: #7\)"
  else
    check "$1: queue.json removed" gone "$Q"
    check "$1: scratch removed" gone "$sc"
  fi
}
asked needs-decision needs-decision "" 1
asked "needs-decision, merged PR" needs-decision MERGED 1
asked "parked, no PR" parked "" 1
asked "parked, open PR" parked OPEN 1
asked "parked, merged PR" parked MERGED 0
asked "parked, closed PR" parked CLOSED 0
new_fixture; pr 61 MERGED 0; entry 7 "" "" parked 61; queue; GH_FAIL=1 run --apply
check "parked, PR unknown: queue.json kept" there "$Q"
new_fixture; entry 7 "" "" queued ""; queue; print x > "$T/HALT.md"
run --apply
check "unfinished own run: HALT.md" halted
check "unfinished own run: queue.json kept" there "$Q"
new_fixture; uuid; other=$REPLY; live_pid; register $REPLY $other; queue $other; print x > "$T/HALT.md"
run --apply
check "live other session: HALT.md kept" there "$T/HALT.md"
queue 11111111-0000-4000-8000-000000000000
run --apply
check "ended session: HALT.md" halted

# ------------------------------------------------------------------------ lanes
new_fixture
mkdir -p "$F/target"; print x > "$F/target/keep"; ln -s "$F/target" "$T/fix-1-x"; entry 1 fix/1-x "" closed ""
entry 2 .. "" closed ""
queue
run --apply
check "symlinked lane: target intact" there "$F/target/keep"
check "symlinked lane: link kept" there "$T/fix-1-x"
check "symlinked lane: reason" says "not a real directory"
check "slug ..: .gsd intact" there "$Q"
check "slug ..: reason" says "not a usable lane name"

new_fixture
old() { mkdir -p "$T/$1"; [[ -z "${2:-}" ]] || print -r -- "{\"pr\":$2}" > "$T/$1/80-ship.json"; }
old m 71; pr 71 MERGED a; old c 72; pr 72 CLOSED a; old o 73; pr 73 OPEN a; old none; old bad '"7"'; old gone 74
old fix-9-x 71; git -C "$repo" branch fix/9-x
for i in {1..22}; do old z$i; done
print x > "$T/stray file"
queue
run --apply
check "older lane, merged PR: removed" gone "$T/m"
check "older lane, closed PR: removed" gone "$T/c"
check "older lane, open PR: kept" there "$T/o"
check "older lane, no record: kept" there "$T/none"
check "older lane, string pr: kept" there "$T/bad"
check "older lane, missing PR: kept" there "$T/gone"
check "older lane with a local branch: kept" there "$T/fix-9-x"
check "older lanes counted" says "kept: 27 older lanes \(no shipped PR on record\)"
check "older lanes: 20 names" [ "$(print -r -- "$out" | grep -c '^      ')" = 20 ]
check "stray file kept and listed" says "kept: $T/stray file \(not a run file\)"
check "run files removed" gone "$Q"
check "T not empty: kept" there "$T"

# ---------------------------------------------------------------------- scratch
for bad in branch dirty locked process openfile outside link; do
  new_fixture; s="$sc"
  case $bad in
    branch) git -C "$repo" worktree add -q -b feat/y "$sc/wt" main ;;
    dirty) git -C "$repo" worktree add -q --detach "$sc/wt" main; print x > "$sc/wt/u" ;;
    locked) git -C "$repo" worktree add -q --detach "$sc/wt" main; git -C "$repo" worktree lock "$sc/wt" ;;
    process) (cd "$sc" && exec sleep 300 >/dev/null 2>&1 </dev/null) & pids+=($!); sleep 1 ;;
    openfile) sleep 300 < "$sc/a file" >/dev/null 2>&1 & pids+=($!); sleep 1 ;;
    outside) s="$F/x/scratchpad/${sc:t}"; mkdir -p "$s"; print data > "$s/a file" ;;
    link) mv "$sc" "$F/real"; ln -s "$F/real" "$sc" ;;
  esac
  queue $me "$s"
  run --apply
  check "scratch $bad: kept" there "$s/a file"
  check "scratch $bad: said" says "kept: $s \(*\)"
  check "scratch $bad: run files kept" there "$Q"
done

new_fixture; merged 1; queue "" ""
run --apply
check "null session and scratch: cleaned" gone "$T"

# ------------------------------------------------------------------------ issue
new_fixture
merged 1; w1="$wt" b1="$br" l1="$lane"; git -C "$repo" branch probe/1-a main
merged 2; w2="$wt" b2="$br" l2="$lane"
work 3; entry 3 "$br" "$wt" queued ""
mkdir -p "$T/old"; print '{"pr":71}' > "$T/old/80-ship.json"; pr 71 MERGED a; print x > "$T/HALT.md"
queue
before="$(listing)"
run --issue 1
check "--issue dry run changes nothing" [ "$before" = "$(listing)" ]
check "--issue dry run does not prune" silent "would: "
run --apply --issue 99
check "--issue unknown: said" says "issue #99 is not in the queue"
check "--issue unknown: exit 0" [ $rc -eq 0 ]
run --apply --issue 1
check "--issue: its worktree removed" gone "$w1"
check "--issue: its branch removed" no_branch $b1
check "--issue: its probe removed" no_branch probe/1-a
check "--issue: its lane removed" gone "$l1"
check "--issue: other entry untouched" there "$w2"
check "--issue: older lane untouched" there "$T/old"
check "--issue: run files untouched" there "$T/HALT.md"
check "--issue: scratch untouched" there "$sc/a file"

# --------------------------------------------------------- failures and usage
new_fixture; merged 1; queue; chmod 500 "$lane"
run --apply
chmod 700 "$lane"
check "failed removal: exit 0" [ $rc -eq 0 ]
check "failed removal: partial" last "CLEANUP: partial"
check "failed removal: listed" says "FAILED:*rm $lane"
check "failed removal: run files kept" there "$Q"

}
central
feature=7 label="feature: "; central
feature="" label=""

# --------------------------------------------------------------------- batching
new_fixture
tip="$(git -C "$repo" rev-parse main)"
for i in {1..51}; do git -C "$repo" branch fix/$i-x; pr $i MERGED $tip; entry $i fix/$i-x "" merged $i; done
queue
run --apply
check "51 PRs: two calls" [ "$(<$PR_DIR/batches)" = $'batch 50\nbatch 1' ]
check "51 PRs: first branch removed" no_branch fix/1-x
check "51 PRs: last branch removed" no_branch fix/51-x

new_fixture; merged 1; queue; jq '.repo="own/name"' "$T/queue.json" > "$F/q" && mv "$F/q" "$T/queue.json"
run --apply
check "queue repo is used" grep -q 'owner: "own", name: "name"' "$PR_DIR/calls"
check "queue repo: no repo view" [ "$(grep -c 'repo view' $PR_DIR/calls)" = 0 ]

# ------------------------------------------------------------ feature run files
feature=7 label="feature: "
new_fixture
merged 1; own="$lane"
old() { mkdir -p "$T/$1"; print -r -- "{\"pr\":$2}" > "$T/$1/80-ship.json"; }
old theirs 71; old free 71; pr 71 MERGED a
print -r -- '{"session":"x","issues":[{"issue":3,"branch":"theirs"},{"issue":4,"branch":null}]}' > "$T/run-8.json"
print x > "$T/.stop-guard-count-8"; print x > "$T/.stop-guard-count-7"; print x > "$T/HALT.md"
queue
run --apply
check "own lane removed" gone "$own"
check "unclaimed older lane removed" gone "$T/free"
check "older lane of another run kept" there "$T/theirs"
check "own run file removed" gone "$Q"
check "own counter removed" gone "$T/.stop-guard-count-7"
check "other run file kept" there "$T/run-8.json"
check "other counter kept" there "$T/.stop-guard-count-8"
check "other run files not reported" silent "run-8.json \(not a run file\)"
check "other counter not reported" silent "stop-guard-count-8"
check "HALT.md reported" says "kept: $T/HALT.md \(not a run file\)"
check "HALT.md kept" there "$T/HALT.md"
check "phase not empty: kept" there "$T"

new_fixture; merged 2; queue
print -r -- '{"issues":[{"issue":2,"branch":"fix/2-x"}]}' > "$T/run-8.json"
run --apply
check "own entry lane another run claims: kept" there "$lane"
check "own entry lane another run claims: reason" says "run-8.json has an entry for it"
check "own entry lane another run claims: worktree still removed" gone "$wt"
check "own entry lane another run claims: run file kept" there "$Q"

for bad in malformed dangling unreadable fifo; do
  new_fixture; merged 1
  old free 71; pr 71 MERGED a
  case $bad in
    malformed) print '{"issues":[' > "$T/run-9.json" ;;
    dangling) ln -s "$F/nowhere" "$T/run-9.json" ;;
    unreadable) print '{"issues":[]}' > "$T/run-9.json"; chmod 000 "$T/run-9.json" ;;
    fifo) mkfifo "$T/run-9.json" ;;
  esac
  queue
  run --apply
  check "$bad other run: older lane kept" there "$T/free"
  check "$bad other run: said once" [ "$(print -r -- "$out" | grep -c "kept: all older lanes (unreadable or malformed run file: $T/run-9.json)")" = 1 ]
  check "$bad other run: own lane still removed" gone "$lane"
done

new_fixture; merged 1; old free 71; pr 71 MERGED a; queue; mv "$Q" "$T/run-8.json"
before="$(listing)"
run --apply --abandon
check "no run file: said" says "no run file: $Q \(nothing removed\)"
check "no run file: nothing removed" [ "$before" = "$(listing)" ]
check "no run file: exit 0" [ $rc -eq 0 ]

for s in bug feature-8; do
  new_fixture; s="${sc:h}/$s"; mkdir -p "$s"; print data > "$s/a file"; queue $me "$s"
  run --apply
  check "scratch ${s:t}: not this run's folder, kept" there "$s/a file"
done

feature="" label="bug run: "
new_fixture; merged 1; queue
mkdir -p "$repo/.gsd/phase/free"; print '{"pr":71}' > "$repo/.gsd/phase/free/80-ship.json"; pr 71 MERGED a
print x > "$repo/.gsd/phase/run-7.json"; print x > "$repo/.gsd/phase/HALT.md"
before="$(find "$repo/.gsd/phase" | sort)"
run --apply
check ".gsd/phase untouched" [ "$before" = "$(find "$repo/.gsd/phase" | sort)" ]
check ".gsd/phase not mentioned" silent ".gsd/phase"
label=""

new_fixture; rmdir "$T" "$repo/.gsd"
run
check "no .gsd/bug: said" says "nothing recorded"
check "no .gsd/bug: last line" last "CLEANUP: dry run"
for args in --bogus --issue "--issue x" --repo --feature "--feature x" "--feature 0" "--feature -1"; do
  out="$(zsh "$script" --repo "$repo" ${=args} 2>&1)"; rc=$?
  check "bad usage ($args): exit 2" [ $rc -eq 2 ]
done
mkdir "$F/alone"; cp "$script" "$F/alone/"
out="$(zsh "$F/alone/bug-cleanup.zsh" 2>&1)"; rc=$?
check "missing library: exit 2" [ $rc -eq 2 ]
check "missing library: said" says "missing $F/alone/cleanup-lib.zsh"
cp "${script:h}/triage-cleanup.zsh" "$F/alone/"
out="$(zsh "$F/alone/triage-cleanup.zsh" --repo "$repo" 2>&1)"; rc=$?
check "missing library (triage): exit 2" [ $rc -eq 2 ]
check "missing library (triage): said" says "missing $F/alone/cleanup-lib.zsh"

print -- "---"
if (( fails )); then print "$fails FAILED"; exit 1; fi
print "all passed"
