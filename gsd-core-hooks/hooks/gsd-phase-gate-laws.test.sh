#!/usr/bin/env bash
export GSD_CORE_SCOPE_ANY=1
# Behavioral suite for gsd-phase-gate.cjs: Artificer-laws honesty check and the triage confirmed-bug gate.
#   bash gsd-core-hooks/hooks/gsd-phase-gate-laws.test.sh
set -uo pipefail
cd "$(dirname "$0")" || exit 1
HOOK=$PWD/gsd-phase-gate.cjs
D=$(mktemp -d); trap 'rm -rf "$D"' EXIT
R=$D/repo; mkdir -p "$R/src"
git -C "$R" init -q -b main
git -C "$R" -c user.name=t -c user.email=t@t commit -q --allow-empty -m init
git -C "$R" checkout -q -b fix/1-x
BUG=$R/.gsd/bug/fix-1-x; mkdir -p "$BUG"; echo '{}' > "$BUG/00-run.json"
N=0; F=0
pass() { N=$((N+1)); echo "PASS  $1"; }
fail() { N=$((N+1)); F=$((F+1)); echo "FAIL  $1 -> $2"; }

diag() { # laws-section-body ("" => omit section)
  { printf '## Root cause\nx\n\n'
    [ -n "$1" ] && printf '## Laws that apply\n%s\n' "$1"
    printf '\n## Not-the-bug\ny\n'; } > "$BUG/10-diagnosis.md"
}
tx_with() { printf '%s\n' '{"message":{"content":[{"type":"tool_use","name":"Skill","input":{"skill":"skills-from-the-artificer","args":"a"}}]}}' > "$D/t.jsonl"; }
tx_without() { printf '%s\n' '{"message":{"content":[{"type":"tool_use","name":"Skill","input":{"skill":"postels-law"}}]}}' > "$D/t.jsonl"; }
run() { # file_path transcript_path|-
  local tp=""; [ "$2" != "-" ] && tp=$2
  OUT=$(python3 -c 'import json,sys;d={"tool_name":"Edit","tool_input":{"file_path":sys.argv[1]},"cwd":sys.argv[2]}
if sys.argv[3]: d["transcript_path"]=sys.argv[3]
print(json.dumps(d))' "$1" "$R" "$tp" | node "$HOOK")
}
denied() { printf '%s' "$OUT" | grep -q '"permissionDecision":"deny"'; }

GOOD='Subject: x
- **hyrums-law** — fired: changes exit code of foo. Action: keep old code.
Considered and cleared: postels-law (no parsing)'

diag "$GOOD"; tx_with; run "$R/src/a.ts" "$D/t.jsonl"
[ -z "$OUT" ] && pass "honest block + real Skill call: allowed" || fail "honest" "$OUT"

diag '- **Law of the Smallest Sufficient Change** — the defect is in data.'; tx_with; run "$R/src/a.ts" "$D/t.jsonl"
denied && printf '%s' "$OUT" | grep -q 'names no law' && pass "coined law: denied" || fail "coined" "$OUT"

diag ""; tx_with; run "$R/src/a.ts" "$D/t.jsonl"
denied && printf '%s' "$OUT" | grep -q 'missing or empty' && pass "no Laws section: denied" || fail "nosection" "$OUT"

diag 'None fire — pure data fix, no boundary touched.'; tx_with; run "$R/src/a.ts" "$D/t.jsonl"
[ -z "$OUT" ] && pass "'None fire' block: allowed" || fail "nonefire" "$OUT"

diag "$GOOD"; tx_without; run "$R/src/a.ts" "$D/t.jsonl"
denied && printf '%s' "$OUT" | grep -q 'no `Skill` call' && pass "section present but dispatcher never called: denied" || fail "nocall" "$OUT"

diag "$GOOD"; run "$R/src/a.ts" "$D/does-not-exist.jsonl"
[ -z "$OUT" ] && pass "unreadable transcript: only the transcript arm is skipped" || fail "unreadable" "$OUT"

diag "$GOOD"; run "$R/src/a.ts" -
[ -z "$OUT" ] && pass "no transcript_path in payload: content check only, allowed" || fail "notp" "$OUT"

diag "$GOOD
- **murphys-law** — coined."; tx_with; run "$R/src/a.ts" "$D/t.jsonl"
denied && printf '%s' "$OUT" | grep -q 'murphys-law' && pass "valid law + foreign *-law name: denied" || fail "foreign" "$OUT"

diag '- **chestertons-fence** — fired: removes the retry in foo without its reason. Action: find it.
- **brooks-law** — fired: x. Action: y.
- **amdahls-law** — fired: x. Action: y.'; tx_with; run "$R/src/a.ts" "$D/t.jsonl"
[ -z "$OUT" ] && pass "brooks-law, chestertons-fence and amdahls-law are accepted" || fail "newlaws" "$OUT"

diag '- **Law of X** — nope.'; tx_without; run "$R/README.md" "$D/t.jsonl"
[ -z "$OUT" ] && pass "non-src edit is never gated by the laws check" || fail "nonsrc" "$OUT"

diag '- **Law of X** — nope.'; tx_without; run "$BUG/10-diagnosis.md" "$D/t.jsonl"
[ -z "$OUT" ] && pass "writing the diagnosis itself is never blocked" || fail "selfwrite" "$OUT"

# The gate keeps its own copy of the law names. It must match the law skills in this repository and
# the dispatcher's table, or an honest block is refused (or a removed law accepted).
drift=$(python3 - "$HOOK" ../.. <<'PY'
import os, re, sys
hook, root = sys.argv[1], sys.argv[2]
gate = set(re.findall(r"'([a-z-]+)'", re.search(r"ARTIFICER_LAWS = new Set\(\[(.*?)\]\)", open(hook).read(), re.S)[1]))
disp = open(f"{root}/skills-from-the-artificer/SKILL.md").read()
table = set()
for line in disp.split("## Presets")[0].splitlines():
    if line.startswith("|") and line.count("|") >= 4:
        table |= set(re.findall(r"`([a-z-]+)`", line.split("|")[-3]))
presets = set(re.findall(r"`([a-z]+(?:-[a-z]+)+)`", disp.split("## Presets")[1].split("## Output format")[0]))
presets = {p for p in presets if not p.endswith("-review")}
missing = {d for d in gate if not os.path.isfile(f"{root}/{d}/SKILL.md")}
readme = open(f"{root}/README.md").read()
listed = set(re.findall(r"\[`([a-z-]+)/`\]", readme.split("### Laws of software")[1].split("\n### ")[0]))
# Every Markdown file that states how many laws there are, wherever it is. The research notes describe
# past states, so they keep their old numbers. Two digits or more: "1 to 4 laws" is not a total.
bad, seen = set(), set()
for d, dirs, files in os.walk(root):
    rel = os.path.relpath(d, root)
    dirs[:] = [x for x in dirs if x not in (".git", "node_modules") and os.path.normpath(os.path.join(rel, x)) != "docs/research"]
    for name in files:
        if not name.endswith(".md"): continue
        f = os.path.normpath(os.path.join(rel, name))
        said = re.findall(r"\b(\d\d+)(?:-law\b| (?:named |Artificer |software )*(?:laws|law skills)\b| reference skills\b)", open(os.path.join(d, name), encoding="utf-8").read())
        if said: seen.add(f)
        bad |= {f"{f} says {n}" for n in said if int(n) != len(gate)}
want = {"README.md", "skills-from-the-artificer/SKILL.md", "commands/bug-fixer.md", "commands/review-open-prs.d/03a-bugfix-track.md"}
bad |= {f"{f} gives no number" for f in want - seen}
print("; ".join(f"{n}: {sorted(s)}" for n, s in [
    ("gate vs table", gate ^ table), ("preset not in gate", presets - gate), ("no such skill", missing),
    ("README list vs gate", listed ^ gate), (f"count is {len(gate)}", bad)] if s))
PY
)
[ -z "$drift" ] && pass "gate, dispatcher table, presets, README and law skills name the same laws, and the counts agree" || fail "drift" "$drift"

# ---------------------------------------------------------------- triage: confirmed-bug gate
TR=$D/triage-repo; G=$TR/.gsd/triage; mkdir -p "$G/20-diagnosis"
git -C "$TR" init -q -b main
git -C "$TR" -c user.name=t -c user.email=t@t commit -q --allow-empty -m init
echo '{}' > "$G/00-run.json"; echo x > "$G/10-worklist.md"
cmd() { # bash command
  OUT=$(python3 -c 'import json,sys;print(json.dumps({"tool_name":"Bash","tool_input":{"command":sys.argv[1]},"cwd":sys.argv[2]}))' "$1" "$TR" | node "$HOOK")
}
dg() { printf '## Root cause\nx\n%s' "$2" > "$G/20-diagnosis/$1.md"; }
V=$'## Verified by the orchestrator\nread src/a.ts:1, saw x\n'
allowed() { cmd "$2"; [ -z "$OUT" ] && pass "$1: allowed" || fail "$1" "$OUT"; }
refused() { cmd "$2"; denied && printf '%s' "$OUT" | grep -qF -- "$3" && pass "$1: denied" || fail "$1" "$OUT"; }
ADD='--add-label confirmed-bug'
LOOP='a loop variable cannot be checked'

dg 1 "$V"; dg 2 "$V"
refused "loop variable" "for n in 1 2; do gh issue edit \$n $ADD; done" "$LOOP"
refused "quoted loop variable with a numeric flag value" "gh issue edit \"\$n\" --milestone 1 $ADD" "$LOOP"
refused "one literal and one variable write" "gh issue edit 1 $ADD && gh issue comment \$n --body hi" "$LOOP"
refused "api path with a variable" "gh api repos/o/r/issues/\$n/labels -f 'labels[]=confirmed-bug'" "$LOOP"
allowed "two issues, both diagnosed and verified" "gh issue edit 1 $ADD && gh issue edit 2 $ADD"
allowed "quoted body with shell syntax and a gh mention" "gh issue comment 1 --body 'confirmed-bug; then gh issue reopen it' 2>&1 | tail -1"
allowed "heredoc body" "gh issue comment 1 --body-file - <<'EOF'
confirmed-bug: don't run gh issue edit here
EOF"
allowed "api write with a literal number" "gh api repos/o/r/issues/2/labels -f 'labels[]=confirmed-bug'"
rm "$G/20-diagnosis/2.md"
refused "second issue has no diagnosis" "gh issue edit 1 $ADD; gh issue edit 2 $ADD" 'Missing: .gsd/triage/20-diagnosis/2.md'
refused "second positional has no diagnosis" "gh issue edit 1 2 $ADD" '20-diagnosis/2.md'
refused "second api path has no diagnosis" "gh api repos/o/r/issues/1/labels -f a=confirmed-bug && gh api repos/o/r/issues/2/labels -f a=confirmed-bug" '20-diagnosis/2.md'
refused "write inside bash -c" "bash -c 'gh issue edit 2 $ADD'" '20-diagnosis/2.md'
dg 1 ""
refused "no Verified section" "gh issue edit 1 $ADD" 'report is not verification'
dg 1 $'## Verified by the orchestrator\n\n   \n## Blast radius\ny\n'
refused "empty Verified section" "gh issue edit 1 $ADD" 'report is not verification'
allowed "close on a diagnosis needs no Verified section" "gh issue close 1 --comment 'not confirmed-bug'"
allowed "other label needs no Verified section" "gh issue edit 1 --add-label needs-info"
dg 1 "$V"
allowed "filled Verified section" "gh issue edit 1 $ADD"

echo "$N checks, $F failed"; [ "$F" -eq 0 ]
