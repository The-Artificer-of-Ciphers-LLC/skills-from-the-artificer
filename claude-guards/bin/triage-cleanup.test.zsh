#!/bin/zsh
# Tests for triage-cleanup.zsh. Everything runs against fixtures under
# mktemp -d; the real scratch base, ~/.claude and repositories are never touched.
emulate -L zsh
setopt null_glob no_unset

typeset script="${0:A:h}/triage-cleanup.zsh"
typeset -a tmps pids
typeset -i fails=0
cleanup() {
  local x
  for x in "${pids[@]}"; do kill "$x" 2>/dev/null; done
  for x in "${tmps[@]}"; do rm -rf -- "$x"; done
}
trap cleanup EXIT INT TERM

check() { # check <name> <command...>
  local name="$1"; shift
  if "$@"; then print "PASS $name"; else print "FAIL $name"; fails+=1; fi
}
there() { [[ -e "$1" || -L "$1" ]]; }
gone() { [[ ! -e "$1" && ! -L "$1" ]]; }
says() { [[ "$out" == *${~1}* ]]; }

export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@example.invalid GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@example.invalid
unset CLAUDE_CODE_SESSION_ID CLAUDE_SESSION_ID GIT_DIR GIT_WORK_TREE

typeset T base home repo other out fakebin
typeset -i seq=0

new_fixture() {
  T="$(mktemp -d)"; T="${T:A}"; tmps+=("$T")
  base="$T/scratch base"; home="$T/claude"; repo="$T/repo"; other="$T/other"; fakebin="$T/bin"
  mkdir -p "$base/s" "$home/sessions" "$home/projects/p" "$fakebin"
  git init -q --bare -b main "$T/remote.git"
  git init -q -b main "$repo"
  git -C "$repo" commit -q --allow-empty -m init
  git -C "$repo" remote add origin "$T/remote.git"
  git -C "$repo" push -q origin main
  git init -q -b main "$other"; git -C "$other" commit -q --allow-empty -m init
  cat > "$fakebin/gh" <<'STUB'
#!/bin/zsh
[[ -n "${ON_GH_FROM:-}" ]] && cp "$ON_GH_FROM" "$ON_GH_TO"
[[ -n "${GH_FAIL:-}" ]] && { print -u2 offline; exit 1; }
if [[ "$1 $2" == "repo view" ]]; then print o/r; exit 0; fi
# pr view <n>: $PR_DIR/<n> holds "STATE oid"; a missing file is a gh failure
if [[ "$1 $2" == "pr view" ]]; then
  [[ -f "$PR_DIR/$3" ]] || exit 1
  read -r state oid < "$PR_DIR/$3"
  print -r -- "{\"state\":\"$state\",\"headRefOid\":\"$oid\"}"; exit 0
fi
# 7001 closed issue, 7002 open, 7003 merged PR; anything else is missing
typeset q="$*" out="" n
for n in 7001 7002 7003 7999; do
  [[ "$q" == *"n$n:"* ]] || continue
  case $n in
    7001) out+="\"n$n\":{\"state\":\"CLOSED\"}," ;;
    7002) out+="\"n$n\":{\"state\":\"OPEN\"}," ;;
    7003) out+="\"n$n\":{\"state\":\"MERGED\"}," ;;
    *) out+="\"n$n\":null," ;;
  esac
done
print -r -- "{\"data\":{\"repository\":{${out%,}}}}"
[[ "$q" == *"n7999:"* ]] && exit 1
exit 0
STUB
  chmod +x "$fakebin/gh"
}

uuid() { seq+=1; REPLY="$(printf '%08d-0000-4000-8000-%012d' $seq $seq)"; }
register() { # register <pid> <sessionId> <cwd> [procStart]
  local start="${4-$(TZ=UTC LC_ALL=C ps -o lstart= -p $1)}"
  jq -n --argjson pid "$1" --arg s "$2" --arg c "$3" --arg st "$start" \
    '{pid:$pid,sessionId:$s,cwd:$c,procStart:$st,name:"fixture session"}' > "$home/sessions/$1.json"
}
live_pid() { sleep 300 >/dev/null 2>&1 </dev/null & pids+=($!); REPLY=$!; }
owns() { print -r -- "{\"text\":\"Scratchpad directory: $base/s/$2/scratchpad\"}" >> "$home/projects/p/$1.jsonl"; }
numbered() { # numbered <number> <sessionId...>  -> REPLY = scratchpad dir
  local num="$1" id; shift
  mkdir -p "$base/s/$num/scratchpad"
  for id in "$@"; do owns "$id" "$num"; done
  REPLY="$base/s/$num/scratchpad"
}
fill() { mkdir -p "$1"; print data > "$1/a file"; }
typeset window=-1 # creation-time signal off unless a case asks for it
run() { out="$(PATH="$fakebin:$PATH" TRIAGE_BIRTH_WINDOW_S=$window TRIAGE_SCRATCH_BASE="$base" TRIAGE_CLAUDE_HOME="$home" zsh "$script" --repo "$repo" "$@" 2>&1)"; rc=$?; }
typeset -i rc
# a live but unrelated session, so the registry is readable
anchor() { live_pid; register $REPLY 99999999-0000-4000-8000-999999999999 "$T"; }

# ---------------------------------------------------------------- ended/unknown
new_fixture; anchor
uuid; ended=$REPLY
fill "$base/-slug/$ended/tasks"
uuid; live=$REPLY; live_pid; register $REPLY $live "$repo"
fill "$base/-slug/$live/tasks"; touch -t 202001010000 "$base/-slug/$live/tasks/a file" "$base/-slug/$live/tasks"
uuid; reused=$REPLY; live_pid; register $REPLY $reused "$repo" "Mon Jan  1 00:00:00 2001"
fill "$base/-slug/$reused/tasks"
uuid; nostart=$REPLY; live_pid; register $REPLY $nostart "$repo" ""
fill "$base/-slug/$nostart/tasks"
numbered 100000000001; unknown=$REPLY; fill "$unknown/x"
numbered 100000000002 $ended $live; both=$REPLY; fill "$both/x"
numbered 100000000003 $ended; e3=$REPLY; fill "$e3/dir with space"
fill "$T/outside"; ln -s "$T/outside" "$e3/link"
numbered 100000000004 $ended; e4=$REPLY
git clone -q "$T/remote.git" "$e4/dirty"; print x > "$e4/dirty/untracked"
git clone -q "$T/remote.git" "$e4/unpushed"; git -C "$e4/unpushed" commit -q --allow-empty -m local
git clone -q "$T/remote.git" "$e4/detached"; git -C "$e4/detached" checkout -q --detach; git -C "$e4/detached" commit -q --allow-empty -m d
git clone -q "$T/remote.git" "$e4/stashed"; print x > "$e4/stashed/f"; git -C "$e4/stashed" stash push -q -u
git clone -q "$T/remote.git" "$e4/clean"
fill "$e4/deep/nest"; git init -q "$e4/deep/nest/inner"
mkdir -p "$e4/broken/.git"
fill "$e4/sibling"
numbered 100000000005 $ended; e5=$REPLY; fill "$e5/busy"; fill "$e5/open"; fill "$e5/idle"
(cd "$e5/busy" && exec sleep 300 >/dev/null 2>&1 </dev/null) & pids+=($!)
sleep 300 < "$e5/open/a file" >/dev/null 2>&1 & pids+=($!)
uuid; cur=$REPLY; numbered 100000000006 $cur; e6=$REPLY; fill "$e6/x"
numbered 100000000007 $ended; e7=$REPLY; fill "$e7/wt"
git -C "$repo" worktree add -q --detach "$e7/wt/reg" 2>/dev/null
fill "$base/bash-edit-diff"
sleep 1

export CLAUDE_CODE_SESSION_ID=$cur
run
check "dry run exits 0" [ $rc -eq 0 ]
check "dry run removes nothing (ended folder)" there "$base/-slug/$ended/tasks/a file"
check "dry run removes nothing (scratch child)" there "$e4/sibling/a file"
check "dry run reports would-remove" says "would"
run --apply --max-age-days 2
check "apply exits 0" [ $rc -eq 0 ]
check "retired --max-age-days is announced" says "retired"
check "new but ended is removed" gone "$base/-slug/$ended"
check "old but live is kept" there "$base/-slug/$live/tasks/a file"
check "reused pid counts as ended" gone "$base/-slug/$reused"
check "live pid with no procStart is kept" there "$base/-slug/$nostart/tasks/a file"
check "unknown number is kept" there "$unknown/x/a file"
check "number with an ended and a live owner is kept" there "$both/x/a file"
check "name with spaces removed" gone "$e3"
check "symlink target outside is intact" there "$T/outside/a file"
check "dirty repo is kept" there "$e4/dirty/untracked"
check "sibling of dirty repo is removed" gone "$e4/sibling"
check "unpushed commit is kept" there "$e4/unpushed"
check "detached unpushed commit is kept" there "$e4/detached"
check "stash is kept" there "$e4/stashed"
check "clean pushed clone is removed" gone "$e4/clean"
check "nested repo protects its top-level child" there "$e4/deep/nest/inner"
check "broken repo (git failure) is kept" there "$e4/broken"
check "kept reason is listed" says "uncommitted changes in"
check "unpushed reason is listed" says "commits not on any remote in"
check "stash reason is listed" says "stashed changes in"
check "child with a process cwd is kept" there "$e5/busy/a file"
check "child with an open file is kept" there "$e5/open/a file"
check "idle sibling is removed" gone "$e5/idle"
check "current session is kept" there "$e6/x/a file"
check "folder holding a registered worktree is kept" there "$e7/wt/reg/.git"
check "loose top-level entry is kept" there "$base/bash-edit-diff/a file"
unset CLAUDE_CODE_SESSION_ID

# ---------------------------------------------------------------- running
new_fixture
uuid; run_id=$REPLY; live_pid; register $REPLY $run_id "$repo"
uuid; far_id=$REPLY; live_pid; register $REPLY $far_id "$other"
numbered 200000000001 $run_id; s=$REPLY
for n in "fix-7001" "pr 7003 work" "open-7002" "mixed-7001-7002" "missing-7999" "notes-2026" "year-2026-7001" "plain" "long-700100"; do fill "$s/$n"; done
git clone -q "$T/remote.git" "$s/dirty-7001"; print x > "$s/dirty-7001/untracked"
fill "$base/-slug/$run_id/tasks-7001"
numbered 200000000002 $far_id; f=$REPLY; fill "$f/fix-7001"

GH_FAIL=1 run --apply
unset GH_FAIL
check "gh failure keeps all" there "$s/fix-7001/a file"
run --apply
check "running: closed issue child removed" gone "$s/fix-7001"
check "running: merged PR child removed" gone "$s/pr 7003 work"
check "running: year plus closed number removed" gone "$s/year-2026-7001"
check "running: open issue child kept" there "$s/open-7002"
check "running: mixed numbers kept" there "$s/mixed-7001-7002"
check "running: missing number kept" there "$s/missing-7999"
check "running: year-only name kept" there "$s/notes-2026"
check "running: name without number kept" there "$s/plain"
check "running: 6-digit run ignored" there "$s/long-700100"
check "running: dirty repo with closed number kept" there "$s/dirty-7001"
check "running: project-slug folder kept" there "$base/-slug/$run_id/tasks-7001"
check "running session of another repository kept" there "$f/fix-7001/a file"

# ------------------------------------------- ended session goes live mid-run
new_fixture
uuid; run_id=$REPLY; live_pid; register $REPLY $run_id "$repo"
numbered 300000000001 $run_id; fill "$REPLY/fix-7001"
uuid; back=$REPLY; fill "$base/-slug/$back/tasks"
dd if=/dev/urandom of="$base/-slug/$back/tasks/big" bs=1048576 count=3 2>/dev/null
# the gh stub runs between classification and removal: register the session then
live_pid; register $REPLY $back "$repo"
mv "$home/sessions/$REPLY.json" "$T/late.json"
export ON_GH_FROM="$T/late.json" ON_GH_TO="$home/sessions/$REPLY.json"
run --apply --size-limit-mb 2
unset ON_GH_FROM ON_GH_TO
check "a skipped removal counts as remaining" says "LARGE: 3 MB id=$back "
check "session that became live before removal is skipped" there "$base/-slug/$back/tasks/a file"
check "other removals still happen in that run" gone "$base/s/300000000001/scratchpad/fix-7001"

# ---------------------------------------------------------- /clear: formerNames
formers() { # formers <pid> <jq value for .formerNames>
  local f="$home/sessions/$1.json"
  jq --argjson v "$2" '.formerNames=$v' "$f" > "$f.tmp" && mv "$f.tmp" "$f"
}
new_fixture
uuid; old=$REPLY; uuid; new=$REPLY; live_pid; clear_pid=$REPLY
register $clear_pid $new "$other"; formers $clear_pid "[{\"name\":\"n\",\"sessionId\":\"$old\"}]"
numbered 400000000001 $old; c=$REPLY; fill "$c/fix-7001"
fill "$base/-slug/$old/tasks"
dd if=/dev/urandom of="$c/fix-7001/big" bs=1048576 count=2 2>/dev/null
uuid; old2=$REPLY; uuid; new2=$REPLY; live_pid; register $REPLY $new2 "$repo"; formers $REPLY "[{\"sessionId\":\"$old2\"}]"
numbered 400000000002 $old2; c2=$REPLY; fill "$c2/fix-7001"; fill "$c2/open-7002"
for v in null '"text"' '[null,3,{}]'; do
  uuid; odd=$REPLY; live_pid; register $REPLY $odd "$T"; formers $REPLY "$v"
done
run --apply
check "apply with odd formerNames exits 0" [ $rc -eq 0 ]
check "odd formerNames values do not freeze section 4" test "${out/KEEPING ALL/}" = "$out"
check "cleared session's old folder is kept while its process lives" there "$c/fix-7001/a file"
check "cleared session's project folder is kept" there "$base/-slug/$old/tasks/a file"
check "cleared session takes the process cwd for the repository rule" gone "$c2/fix-7001"
check "cleared session's open-issue child is kept" there "$c2/open-7002"
check "cleared session takes the process name" says "name=fixture session"
kill $clear_pid; wait $clear_pid 2>/dev/null
run --apply
check "cleared session's folder is removed once the process is gone" gone "$base/s/400000000001"
check "cleared session's project folder is removed then too" gone "$base/-slug/$old"

new_fixture
uuid; run_id=$REPLY; live_pid; register $REPLY $run_id "$repo"
numbered 410000000001 $run_id; fill "$REPLY/fix-7001"
uuid; back=$REPLY; fill "$base/-slug/$back/tasks"
uuid; cur2=$REPLY; live_pid; register $REPLY $cur2 "$repo"; formers $REPLY "[{\"sessionId\":\"$back\"}]"
mv "$home/sessions/$REPLY.json" "$T/late.json"
export ON_GH_FROM="$T/late.json" ON_GH_TO="$home/sessions/$REPLY.json"
run --apply
unset ON_GH_FROM ON_GH_TO
check "former id that goes live mid-run is skipped" there "$base/-slug/$back/tasks/a file"

# -------------------------------------------------- creation time as an owner
new_fixture
uuid; gone_id=$REPLY
numbered 500000000003 $gone_id; fill "$REPLY/x"; touch -t 202001010000 "$base/s/500000000003"
uuid; now_id=$REPLY; live_pid; register $REPLY $now_id "$other"
numbered 500000000001 $gone_id; fill "$REPLY/x"
numbered 500000000002; fill "$REPLY/x"
window=5 run
check "birth match turns a quoted-only folder into running" says "running: 2 session"
window=5 run --apply
window=-1
check "birth match keeps a folder whose transcripts name only an ended session" there "$base/s/500000000001/scratchpad/x/a file"
check "birth match keeps a folder with no transcript" there "$base/s/500000000002/scratchpad/x/a file"
check "no birth match still removes an ended folder" gone "$base/s/500000000003"
run --apply
check "a negative window disables the signal" gone "$base/s/500000000001"

# ----------------------------------------------------- remotes inside scratch
new_fixture; anchor
uuid; ended=$REPLY; numbered 600000000001 $ended; s=$REPLY
git clone -q --bare "$T/remote.git" "$s/bare.git"
for n in abs rel url enc; do git clone -q "$s/bare.git" "$s/$n"; done
git -C "$s/rel" remote set-url origin ../bare.git
git -C "$s/url" remote set-url origin "file://$s/bare.git"
git -C "$s/enc" remote set-url origin "file://${s// /%20}/bare.git"
git clone -q "$T/remote.git" "$s/second"; git -C "$s/second" remote add local "$s/bare.git"
git clone -q "$T/remote.git" "$s/outside"; git -C "$s/outside" remote add host git@example.invalid:o/r.git
run --apply
check "clone whose only remote is a bare repo in scratch is kept" there "$s/abs/.git"
check "relative remote into scratch is kept" there "$s/rel/.git"
check "file:// remote into scratch is kept" there "$s/url/.git"
check "percent-encoded file:// remote into scratch is kept" there "$s/enc/.git"
check "any one remote inside scratch protects the repo" there "$s/second/.git"
check "clone with remotes outside scratch is removed" gone "$s/outside"
check "scratch remote reason is listed" says "remote is inside scratch"

# ---------------------------------------------------------------- frozen + LARGE
new_fixture
uuid; ended=$REPLY
fill "$base/-slug/$ended/tasks"
dd if=/dev/urandom of="$base/-slug/$ended/tasks/big" bs=1048576 count=3 2>/dev/null
rm -rf -- "$home/sessions"
run --apply --size-limit-mb 2
check "missing registry removes nothing" there "$base/-slug/$ended/tasks/a file"
check "missing registry is announced" says "KEEPING ALL"
check "LARGE line under apply" says "LARGE: <-> MB id=$ended name=- unknown"
mkdir -p "$home/sessions"
run --apply
check "registry with no readable json removes nothing" there "$base/-slug/$ended/tasks/a file"
anchor
print '#!/bin/sh\nexit 1' > "$fakebin/lsof"; chmod +x "$fakebin/lsof"
run --apply
check "failed lsof removes nothing" there "$base/-slug/$ended/tasks/a file"
rm -- "$fakebin/lsof"
run --size-limit-mb 2
check "LARGE line under dry run" says "LARGE: <-> MB id=$ended name=- ended"

# ------------------------------------------------- LARGE reports what remains
big() { mkdir -p "$1"; dd if=/dev/urandom of="$1/big" bs=1048576 count=$2 2>/dev/null; }
new_fixture; anchor
uuid; small=$REPLY; big "$base/-slug/$small/gone" 3
uuid; still=$REPLY; big "$base/-slug/$still/gone" 3
git init -q "$base/-slug/$still/kept"; big "$base/-slug/$still/kept" 3
uuid; stuck=$REPLY; big "$base/-slug/$stuck/locked" 3; chmod 500 "$base/-slug/$stuck/locked"
run --size-limit-mb 2
check "dry run shows current and remaining size" says "LARGE: 6 MB id=$still * \(3 MB after cleanup\)"
check "dry run shows zero remaining for a session to be emptied" says "LARGE: 3 MB id=$small * \(0 MB after cleanup\)"
run --apply --size-limit-mb 2
chmod 700 "$base/-slug/$stuck/locked" 2>/dev/null
check "after apply a session trimmed below the limit has no LARGE line" test "${out/LARGE: <-> MB id=$small/}" = "$out"
check "after apply a session still above prints the remaining size" says "LARGE: 3 MB id=$still "
check "after apply there is no after-cleanup note" test "${out/after cleanup/}" = "$out"
check "a failed removal counts as remaining" says "LARGE: 3 MB id=$stuck "

# ----------------------------------------------------------------- this run
# run_fixture: a finished run of the current session with its scratch and .gsd files
run_fixture() {
  new_fixture; anchor
  uuid; me=$REPLY; export CLAUDE_CODE_SESSION_ID=$me
  sp="$base/-slug/$me/scratchpad"; sc="$sp/triage"; G="$repo/.gsd/triage"
  fill "$sc/1"; fill "$sp/keep"; fill "$G/20-diagnosis"; fill "$G/unknown helper"; print x > "$G/.hidden"
  print x > "$repo/.gsd/other"
  run_json "$me" "$sc"; print done > "$G/90-summary.md"
  export PR_DIR="$T/prs"; mkdir -p "$PR_DIR"
}
run_json() { jq -n --arg s "$1" --arg c "$2" --arg w "${3:-}" '{session:$s,scratch:$c,source_worktree:(if $w=="" then null else $w end)}' > "$G/00-run.json"; }
queue() { # queue <pr json value> [worktree] [branch]
  jq -n --argjson pr "$1" --arg w "${2:-}" --arg b "${3:-}" \
    '{entries:[{issue:1,slug:"a.md",written:true,pr:$pr}],worktree:(if $w=="" then null else $w end),branch:(if $b=="" then null else $b end)}' > "$G/40-oos-queue.json"
}
kb() { # kb  -> a docs/ worktree with one commit; sets kbw kbb kbh
  kbw="$T/kb wt"; kbb=docs/1-out-of-scope-a
  git -C "$repo" worktree add -q -b $kbb "$kbw"; git -C "$kbw" commit -q --allow-empty -m kb
  kbh="$(git -C "$kbw" rev-parse HEAD)"
}
has_branch() { git -C "$repo" rev-parse --verify --quiet "refs/heads/$1" >/dev/null; }
no_branch() { ! has_branch "$1"; }
last() { [[ "${out##*$'\n'}" == ${~1} ]]; }
typeset me sp sc G kbw kbb kbh srcw

run_fixture
run
check "run dry: scratch kept on disk" there "$sc/1/a file"
check "run dry: .gsd/triage kept on disk" there "$G/unknown helper"
check "run dry: says scratch would go" says "would remove  run scratch: $sc"
check "run dry: says unknown file would go" says "would remove  artifact: $G/unknown helper"
check "run dry: final line" last "CLEANUP: dry run — <-> MB reclaimable"
run --apply
check "run: scratch removed" gone "$sc"
check "run: .gsd/triage removed" gone "$G"
check "run: other .gsd files survive" there "$repo/.gsd/other"
check "run: rest of the session folder kept" there "$sp/keep/a file"
check "run: no leftover line" test "${out/leftover in/}" = "$out"
check "run: final line done" last "CLEANUP: done — <-> MB freed"

run_fixture
for i in {1..45}; do print x > "$G/f$i"; done
run --apply
check "run: long listing is cut" says "and <-> more"

run_fixture; rm "$G/90-summary.md"
run --apply
check "unfinished: scratch kept" there "$sc/1/a file"
check "unfinished: .gsd kept" there "$G/unknown helper"
check "unfinished: says why" says "kept: $G \(run is not finished\)"
check "unfinished: partial" last "CLEANUP: partial — *run is not finished"
run
check "unfinished dry: final line" last "CLEANUP: dry run — <-> MB reclaimable; this run would be kept: run is not finished"
run --apply --abandon
check "abandon: scratch removed" gone "$sc"
check "abandon: .gsd removed" gone "$G"

run_fixture; uuid; oth=$REPLY; live_pid; register $REPLY $oth "$repo"; run_json $oth "$sc"
run --apply --abandon
check "live other session: scratch kept" there "$sc/1/a file"
check "live other session: .gsd kept" there "$G/unknown helper"
check "live other session: partial" last "CLEANUP: partial — *run of a session that is still running"
run_json 11111111-0000-4000-8000-000000000000 "$sc"
run --apply
check "ended session: scratch removed" gone "$sc"
check "ended session: .gsd removed" gone "$G"

run_fixture; run_json 11111111-0000-4000-8000-000000000000 "$sc"; rm -rf -- "$home/sessions"
run --apply
check "no registry, other session: kept" there "$G/unknown helper"
check "no registry: registry reason" says "kept: $G \(sessions registry"

run_fixture; uuid; e=$REPLY; sp="$base/-slug/$e/scratchpad"; fill "$sp/triage"; run_json $e "$sp/triage"; rm "$G/90-summary.md"
run --apply
check "unfinished run of an ended session survives section 4" there "$sp/triage/a file"

for case in 'OPEN 5 #5' 'CLOSED 5 #5' 'NONE 5 #5' 'MERGED null not' 'MERGED bad not'; do
  for flag in "" --abandon; do
    words=(${=case})
    run_fixture; kb
    [[ ${words[1]} == NONE ]] || print "${words[1]} $kbh" > "$PR_DIR/5"
    if [[ ${words[2]} == bad ]]; then print '{"entries":[' > "$G/40-oos-queue.json"
    else queue ${words[2]} "$kbw" $kbb; fi
    run --apply $flag
    n="${words[1]} ${words[2]} $flag"
    check "unshipped $n: scratch removed" gone "$sc"
    check "unshipped $n: .gsd kept" there "$G/40-oos-queue.json"
    check "unshipped $n: KB worktree kept" there "$kbw"
    check "unshipped $n: branch kept" has_branch $kbb
    check "unshipped $n: reason" says "out-of-scope PR not merged: ${words[3]}"
    check "unshipped $n: partial" last "CLEANUP: partial — *"
  done
done

run_fixture; kb; print "MERGED $kbh" > "$PR_DIR/5"; queue 5 "$kbw" $kbb
run
check "merged dry: worktree stays" there "$kbw"
check "merged dry: says branch" says "would remove  branch: $kbb"
run --apply
check "merged: KB worktree removed" gone "$kbw"
check "merged: branch removed" no_branch $kbb
check "merged: .gsd removed" gone "$G"
check "merged: done" last "CLEANUP: done — *"

run_fixture; kb; print "MERGED $kbh" > "$PR_DIR/5"; queue 5 "$kbw" $kbb
git -C "$repo" worktree remove "$kbw"
run --apply
check "worktree already gone: branch removed" no_branch $kbb

run_fixture; kb; print "MERGED 0123456789012345678901234567890123456789" > "$PR_DIR/5"; queue 5 "$kbw" $kbb
run --apply
check "tip differs: worktree kept" there "$kbw"
check "tip differs: branch kept" has_branch $kbb
check "tip differs: .gsd kept" there "$G"
check "tip differs: partial" last "CLEANUP: partial — *differs*"

run_fixture; kb; print "MERGED $kbh" > "$PR_DIR/5"; queue 5 "$kbw" $kbb; print x > "$kbw/untracked"
run --apply
check "dirty KB: kept" there "$kbw/untracked"
check "dirty KB: branch kept" has_branch $kbb

run_fixture; print "MERGED $(git -C "$repo" rev-parse HEAD)" > "$PR_DIR/5"; git -C "$repo" branch feat/x; queue 5 "" feat/x
run --apply
check "non docs/ branch is never deleted" has_branch feat/x

run_fixture; kbw="$sc/kbw"; kbb=docs/2-x; git -C "$repo" worktree add -q -b $kbb "$kbw"
print "MERGED $(git -C "$kbw" rev-parse HEAD)" > "$PR_DIR/5"; queue 5 "$kbw" $kbb
run --apply
check "merged KB inside scratch: scratch removed" gone "$sc"
check "merged KB inside scratch: branch removed" no_branch $kbb

# --- source worktree
src_fixture() { # src_fixture <path under the repo>  -> srcw, detached at the pushed tip, with a tracked file
  run_fixture
  print a > "$repo/tracked"; git -C "$repo" add tracked; git -C "$repo" commit -q -m t; git -C "$repo" push -q origin main
  srcw="$repo/$1"; git -C "$repo" worktree add -q --detach "$srcw"
  run_json $me "$sc" "$srcw"
}
src_fixture .claude/worktrees/triage-src-1; fill "$srcw/node_modules"
run
check "source dry: stays" there "$srcw"
check "source dry: announced" says "would remove  worktree: $srcw"
run --apply
check "source: detached, clean, untracked files: removed" gone "$srcw"
check "source: .gsd removed" gone "$G"
check "source: done" last "CLEANUP: done — *"

src_fixture .claude/worktrees/triage-src-1; queue null
run --apply
check "source: removed although the PR is not merged" gone "$srcw"
check "source: .gsd kept for the queue" there "$G/40-oos-queue.json"

src_fixture .claude/worktrees/triage-src-1; git -C "$repo" worktree remove "$srcw"
run --apply
check "source already gone counts as removed" gone "$G"

src_kept() { # src_kept <name> <reason glob>
  run --apply
  check "source $1: kept" there "$srcw/tracked"
  check "source $1: reason" says "kept: $srcw \(*$2*\)"
  check "source $1: .gsd kept" there "$G"
  check "source $1: partial" last "CLEANUP: partial — *"
}
src_fixture .claude/worktrees/triage-src-1; git -C "$srcw" checkout -q -b feat/z
src_kept "on a branch" "on branch feat/z"
src_fixture .claude/worktrees/triage-src-1; print b > "$srcw/tracked"
src_kept "modified tracked file" "tracked files"
src_fixture .claude/worktrees/triage-src-1; git -C "$srcw" commit -q --allow-empty -m local
src_kept "HEAD on no remote" "no remote branch"
src_fixture .claude/worktrees/other-1
src_kept "other name" "triage-src"
src_fixture elsewhere/triage-src-1
src_kept "other parent" "triage-src"
src_fixture .claude/worktrees/triage-src-1; sleep 300 < "$srcw/tracked" >/dev/null 2>&1 & pids+=($!); sleep 1
src_kept "open file" "open file inside"

for bad in outside name link parentlink; do
  run_fixture
  case $bad in
    outside) v="$T/elsewhere/scratchpad/triage"; fill "$v"; t="$v/a file" ;;
    name) v="$sp/keep"; t="$v/a file" ;;
    link) fill "$sp/x/scratchpad/triage"; rm -rf -- "$sc"; ln -s "$sp/x/scratchpad/triage" "$sc"; v="$sc"; t="$sp/x/scratchpad/triage/a file" ;;
    parentlink) ln -s "$sp" "$base/-slug/scratchpad"; v="$base/-slug/scratchpad/triage"; t="$sc/1/a file" ;;
  esac
  run_json $me "$v"
  run --apply
  check "scratch $bad: never removed" there "$t"
  check "scratch $bad: .gsd kept" there "$G/unknown helper"
done

run_fixture; git -C "$repo" worktree add -q -b feat/y "$sc/wt"
run --apply
check "scratch worktree on a branch: kept" there "$sc/wt/.git"
check "scratch worktree on a branch: named" says "holds worktree $sc/wt on branch feat/y"
check "scratch worktree on a branch: .gsd kept" there "$G"

run_fixture; git -C "$repo" worktree add -q --detach "$sc/wt"
run --apply
check "clean detached worktree in scratch: removed" gone "$sc"

run_fixture; fill "$sc/busy"; (cd "$sc/busy" && exec sleep 300 >/dev/null 2>&1 </dev/null) & pids+=($!); sleep 1
run --apply
check "process inside scratch: kept" there "$sc/1/a file"
check "process inside scratch: said" says "process cwd or open file inside"

run_fixture; git init -q "$sc/fx"; git -C "$sc/fx" commit -q --allow-empty -m local
run --apply
check "scratch repo with unpushed commits is removed" gone "$sc"

run_fixture; print '{}' > "$G/00-run.json"
run --apply
check "old 00-run.json still cleans .gsd/triage" gone "$G"
check "old 00-run.json leaves the scratch" there "$sc/1/a file"
unset CLAUDE_CODE_SESSION_ID PR_DIR

print -- "---"
if (( fails )); then print "$fails FAILED"; exit 1; fi
print "all passed"
