# Two reviewers

Nobody approves their own work: the longest run shipped 139 issues without calling either review skill, while some of its review files said otherwise.

## 1. Start both, at the same time
Two agents, `subagent_type: "maintainer-reviewer"`, `model: "opus"`, each new to the change (`agents.md` has the brief). Give them the worktree, the commit, the issue and `10-diagnosis.md`. **Do not give them your
opinion of the fix.**

| Reviewer | Skill it calls | Looks for |
|---|---|---|
| A | `code-review`, fixed point `origin/next` | Standards and Spec: must-haves, wrong logic, broken callers, missed inputs, a new helper beside an existing one, tests that cannot fail, text that is not true |
| B | `security-review` | Input it now trusts, paths, argv, secrets, prompt text, what a guard newly allows |

They read. They do not run tests, change files or write to GitHub.

Meanwhile run the graph pass yourself on `git diff origin/next...HEAD`: `find_cross_module_issues` and `find_code_review_issues`, and `get_cochange_context` for each changed file: something that always changes with
it and is not in the diff is a question to answer. Without Memtrace: `codegraph impact` on each changed symbol.

## 2. Findings
- **Check each one against the code first.** Reviewers are wrong sometimes. A reviewer's claim is a lead.
- True, any severity → fix it now, in this PR. Also when it is older than your change. No question.
- Not true → write down the proof, not the opinion.
- It means a different behavior than the issue settles → that is a question.

After fixes, the **same reviewer** looks at the new part only (`SendMessage`, with the new commit and the list of what changed). New logic outside the findings → a new reviewer.

## 3. When to stop patching
Past fixes went through as many as 26 rounds, each closing one more variant of the same hole.

**When a second round finds the same kind of case again, stop adding cases.** The design is wrong, not the list. Use the `fix-regression-guard` skill and pick another shape: decide by what is allowed instead of
what is forbidden, use the real parser, move the check to the place that knows the answer, or remove the special case. If the new shape changes behavior the issue settled, ask.

## 4. Write `60-review.json`
Only what really ran, with who ran it.

```json
{ "reviewed_sha": "<40 hex>",
  "engines": [
    { "name": "code-review", "isolated": true, "agent": "<source_id or agent name>", "skill_called": true, "rounds": 1,
      "findings": [ { "severity": "major", "summary": "…", "disposition": "fixed <sha>" } ] },
    { "name": "security-review", "isolated": true, "agent": "…", "skill_called": true, "rounds": 1, "findings": [] } ],
  "graph_pass": { "tool": "memtrace | codegraph", "ran": ["find_cross_module_issues"], "issues": 0 } }
```

`disposition` is `fixed <sha>` or `not a defect: <proof>`. `skill_called: false` is allowed when the skill could not run, with the reason beside it. A clean review of an older commit still counts when only docs, the
changeset or a clean rebase came after it. New code needs a look.

Next: `05-ship.md`.
