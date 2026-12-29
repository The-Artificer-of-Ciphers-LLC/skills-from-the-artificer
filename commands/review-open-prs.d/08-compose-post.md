<!-- Part of /review-open-prs (commands/review-open-prs.md). Read this file in full when the run reaches this section. -->

### 8. Compose and post the GitHub review
**[BLOCKING]**
**ZERO-TOLERANCE APPROVAL POLICY:** Minor issues are not approvable. Every issue, including nits, must be resolved. Merge conflicts block approval immediately.

**REVIEW-PASSES LEDGER (BLOCKING — every row is mandatory per hard rule 9):**

Before composing a full-review verdict, build this ledger from tool results of THIS run for THIS head SHA. (The §1.5 conflict-only review uses its own steps.) Include it in the review body as `### Review passes`, one line per row, citing the required evidence. If any row lacks evidence, do not post. Run the missing step now. Only if the call fails after you attempt it, end this PR with `OUTCOME: blocked` and the failed call verbatim.
   1. Every numbered step of the track (§3A for bug fixes, §3B for features/enhancements), citing its `Skill`, file, or tool result.
   2. `/qa-test-architect` — the `Skill` call and its output.
   3. `/skills-from-the-artificer` — the `Skill` call and the returned `## Laws that apply` block.
   4. `/code-review` — the subagent run and the `FILE:` path it returned.
   5. `/security-review` — the subagent run and the `FILE:` path it returned.
   6. Isolated adversarial pass — the fresh-subagent run and the `FILE:` path it returned.
   7. Deterministic Review Pass (§3D) — the commands run, their results, and `diff: whole, <bytes> of <bytes>` or `diff: CodeGraph, <n> of <n> changed symbols`. Mismatched numbers mean the step did not run.
   8. Every other step the track names (`/diagnose`, `/root-cause-analysis` or manual comparison, `/rubber-duck`, `/codebase-design`, `/writing-documentation-with-diataxis`, ADR and documentation gates).
   Never include a "not run", "skipped", "not needed", or "covered by" row. Never add an "Other passes" paragraph excusing an omitted pass. Posting without a complete ledger is a violation. Correct it per hard rule 9.

Use this structure:
1. `AI-assisted review by @trek-e.`
2. Summary
3. Classification & gate compliance
4. Functional checklist / Root-cause verdict
5. Blast radius (§1.11) + risk tier (§1.11b)
6. Co-change completeness (§4C)
7. **`### Graph Evidence`**
8. Findings by severity (Blocker/Major/Minor/Nit)
9. Verdict

Place deterministic findings (§3D) and judgment findings (`/code-review`, `/security-review`, isolated adversarial pass) in the severity list.

**Attribute each finding to its source.** A §3D.2 `removed-symbol-still-referenced` is a graph fact, whereas a style or design objection is a judgment call. Attributing each finding prevents hard facts from being debated away.

Assemble the body by reading the `FILE:` paths returned by each spawned agent (per core step 4), not from agent reply text.

#### 8.1 `### Graph Evidence` is MACHINE-ENFORCED — posts fail without it
`require-memtrace-evidence.sh` (from `gsd-core-hooks`, retaining its legacy name) is a PreToolUse Bash hook. It intercepts `gh pr review … --approve` and `--request-changes`, denying the call unless the body includes **`### Graph Evidence`** (or legacy `### Memtrace Evidence` / `### CodeGraph Evidence`) naming `get_impact` or fallback `codegraph impact`.

Under that heading, document target and finding for:
- The blast radius and which tool produced it (`get_impact` or `codegraph impact`).
- Callers and callees of the changed symbols.
- The recorded-decision check: what §2 `recall_decision` returned, or that Memtrace was unavailable and what was read instead.
- Each §3D deterministic check and its result, including any that could not run.

The hook verifies only that a blast-radius call is named. Never cite a call that did not run.

`gh pr review --comment` bypasses this gate, but a comment is never a verdict (hard rule 11). Post a comment only as a stale nudge (§1.8).

#### 8.2 Posting mechanics — `--body-file` must be a literal, expanded path
The hook extracts the body path via `sed` from the **raw command text** (`.tool_input.command`), not from shell-expanded `argv`. Any shell expansion is invisible to the hook and fails with *"No body found"*:

- Correct: `--body-file /abs/path/review.md` (unquoted literal path)
- Correct: `--body-file "/abs/path/review.md"` and `'/abs/path/review.md'` (quoted literal paths)
- Incorrect: `--body-file "$BODY"` · `--body-file $(mktemp)` · `--body-file <(...)` (never expand, because the hook always denies these)

Write the body to the scratchpad, then paste the literal absolute path into the command:

```bash
gh pr review 2412 --request-changes --body-file /abs/path/to/scratchpad/pr-2412-review.md
```

#### 8.3 Approve only on green CI for this head SHA — never wait for CI
An empty finding list proves only that the review found nothing, not that the commit builds and passes.
Rationale: in the #4599 incident, only CI caught a real defect.
Treat an empty list as a **tentative** Approve per core step 6.
Post `--approve` only when CI for this exact head SHA is complete and green. If CI is queued, pending, or running, release it if §9 allows, record `waiting-on-ci` in the ledger, and end this PR. The next look reads the finished CI and posts the verdict. If CI fails due to this PR's diff, add the failure as a Blocker and post `changes-requested`.

If the verdict carries any finding, post `changes-requested` immediately. Under §9, release CI only when every finding is a Nit. With any Blocker, Major, or Minor finding, leave CI queued so the fix push triggers it once.

After posting `--approve`, proceed directly to §9B and merge. Apply labels afterward in core step 7, because adding a label restarts CI checks and delays the merge.
