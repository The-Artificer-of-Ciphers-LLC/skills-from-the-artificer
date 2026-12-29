# Two reviewers

No author approves their own work. (Rationale: an earlier run shipped 139 issues without calling either review skill while some review files claimed otherwise.)

## 1. Start both reviewers in parallel
Start two fresh `maintainer-reviewer` agents with `model: "opus"` (`agents.md` provides the brief). Pass each agent the worktree, the commit, the issue, and `10-diagnosis.md`. **Do not share your opinion of the fix.**

| Reviewer | Skill | Focus |
|---|---|---|
| A | `code-review`, fixed point `origin/next` | Standards and Spec: must-haves, wrong logic, broken callers, missed inputs, duplicate helpers, untestable assertions, false text |
| B | `security-review` | Newly trusted input, paths, argv, secrets, prompt text, newly permitted guard cases |

Reviewers only read files. They do not run tests, modify files, or write to GitHub.

Meanwhile, run the graph pass yourself on `git diff origin/next...HEAD`: call `find_cross_module_issues`, `find_code_review_issues`, and `get_cochange_context` for each changed file. If a co-changing file is missing from the diff, verify whether it needs an update. Without Memtrace, run `codegraph impact` on each changed symbol.

## 2. Process findings
- **Verify each finding against the code first.** Reviewers make mistakes; treat each claim as a lead.
- If a finding is valid at any severity, fix it in this PR even if it predates your change.
- If a finding is invalid, record the proof rather than an opinion.
- If a finding requires behavior different from the issue specification, ask the owner.

After fixes, send the **same reviewer** only the new changes via `SendMessage` with the new commit and change list. If you add new logic outside the findings, start a new reviewer.

## 3. When to stop patching
Rationale: past fixes ran up to 26 rounds, closing one variant at a time.

**If a second round finds the same class of issue, stop adding cases.** The design is flawed rather than the list. Use `fix-regression-guard` and pick a better structure. Use an allowlist, use the real parser, move the check to the owning layer, or remove the special case. If the new structure changes behavior settled by the issue, ask the owner.

## 4. Write `60-review.json`
Record only what actually ran and who ran it:

```json
{ "reviewed_sha": "<40 hex>",
  "engines": [
    { "name": "code-review", "isolated": true, "agent": "<source_id or agent name>", "skill_called": true, "rounds": 1,
      "findings": [ { "severity": "major", "summary": "…", "disposition": "fixed <sha>" } ] },
    { "name": "security-review", "isolated": true, "agent": "…", "skill_called": true, "rounds": 1, "findings": [] } ],
  "graph_pass": { "tool": "memtrace | codegraph", "ran": ["find_cross_module_issues"], "issues": 0 } }
```

Set `disposition` to `fixed <sha>` or `not a defect: <proof>`. Use `skill_called: false` only when the skill could not run, and record the reason beside it. A clean review of an older commit still counts if only docs, the changeset, or a clean rebase followed. New code requires a new review.

Next: `05-ship.md`.
