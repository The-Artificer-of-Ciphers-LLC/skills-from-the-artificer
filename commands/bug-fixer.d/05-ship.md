# Ship: one stretch, no pause

You are here with a recorded pass for the current commit and a clean review. Everything below happens in one visit to the worktree, in one turn. It ends with the PR in the merge queue.

## 1. Last look
- **Every must-have** in the diagnosis has a passing test or evidence (command and output). One is missing → build it. It cannot be met → `needs-decision`, no PR.
- `git fetch origin next`, then `git merge-tree --write-tree origin/next HEAD`. **Behind is fine**: the queue builds the merge itself. Only a conflict needs a rebase:
  `git rebase origin/next`, resolve, regenerate generated files instead of merging them by hand, test again.
- Never `git reset --soft` onto a moved base: that takes back what others merged. Before the push, `git diff --stat origin/next...HEAD` lists only your files.
- `npm run lint:ci` ended with 0 **on this commit**.
- Behavior changed → the matching page under `docs/` is changed too, in American English (`writing-docs-with-diataxis` skill).

## 2. The PR text
Fill `.github/PULL_REQUEST_TEMPLATE/fix.md`, all sections, with the Write tool into `SCRATCH/<N>/pr.md`.

- Title: **`fix(#<N>): <what is right now>`**. The number is required; a scope alone fails a check and holds up the queue.
- `Fixes #<N>`. For part of an issue, `Refs` alone fails when product code changed: the slice needs its own issue, and that is a question.
- The self-test report names this commit and real numbers. What did not run is listed as not run.
- It says what was done. No open questions, no unticked must-have, no "follow-up on request": the gate refuses them, and nobody reads a merged PR.

Simple words, short sentences: the reader has not seen the diagnosis.

## 3. Push, open, backfill
Set `GSD_PR_GATES_OK=1` when hard rule 1 of the main file is met.

```bash
git push -u origin fix/<N>-<slug>
GSD_PR_GATES_OK=1 gh pr create --repo <repo> --base next --head fix/<N>-<slug> --title "fix(#<N>): …" --body-file <SCRATCH>/<N>/pr.md
```

**At once** put the PR number in the changeset (`pr: 0` → the number), commit, and carry the pass over: the command from `03-test-and-fix.md` with the new commit. It sees that only the changeset changed and takes seconds. Then
push. Correct `head_sha` in the self-test report if the template asks for the head. (Owner, 2026-11-19: the backfill goes out the moment the number exists.)

## 4. Record and enqueue
`80-ship.json` in the issue's artifact folder:

```json
{ "pr": 456, "checks": { "green": false, "failing": [], "pending": ["Tests"] }, "mergeable": "MERGEABLE", "verdict_sha": "<40 hex>",
  "merge": { "method": "squash", "admin": false, "admin_reason": null }, "findings_not_fixed": [] }
```

Write what GitHub says now. Checks still running, or not listed yet → `green: false` and their names in `pending` (`["Tests"]` when none is listed). All finished well → `green: true`. A failed check stops the merge, and should. Each entry in `findings_not_fixed` needs
the number of a filed issue.

```bash
GSD_PR_GATES_OK=1 gh pr merge 456 --repo <repo> --squash
```

The literal number, from the issue's worktree. With checks running, GitHub arms the PR and queues it by itself later; with checks done, it goes straight in. `gh` prints a note about the merge strategy: that is normal.
Never `--admin`.

Set the entry to `parked` with `pr`, and run `bug-watch.cjs status`: the line must say `ARMED` or `IN QUEUE`. Anything else is not done yet.

Denied by a guard? It names what is wrong on GitHub right now. Fix that; do not send the command in another form.

**Then go back to the loop.** Do not wait for the checks, do not poll, do not update the branch, do not run the merge command again.
