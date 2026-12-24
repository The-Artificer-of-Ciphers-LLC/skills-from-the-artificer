#!/bin/zsh
# Tests for triage-cleanup.zsh section 4. Everything runs against fixtures under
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

print -- "---"
if (( fails )); then print "$fails FAILED"; exit 1; fi
print "all passed"
