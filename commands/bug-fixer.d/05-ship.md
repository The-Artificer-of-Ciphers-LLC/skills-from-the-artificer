# Ship: one stretch, no pause

Start this step with a recorded pass for the current commit and a clean review. Complete all actions below in one visit to the worktree and in one turn, ending with the PR in the merge queue.

## 1. Final checks
- Verify that **every must-have** in the diagnosis has a passing test or command output. If one is missing, build it. If it cannot be met, set `needs-decision` and open no PR.
- Run `git fetch origin next`, then `git merge-tree --write-tree origin/next HEAD`. **Being behind is fine** because the queue builds the merge itself. Rebase only on a conflict: run `git rebase origin/next`, resolve conflicts, regenerate derived files instead of merging them manually, and re-test.
- Never run `git reset --soft` onto a moved base, because it reverts others' merged work. Before pushing, verify `git diff --stat origin/next...HEAD` lists only your files.
- Verify `npm run lint:ci` exited 0 **on this commit**.
- If behavior changed, update the matching page under `docs/` in American English using the `writing-docs-with-diataxis` skill.

## 2. Write the PR body
Fill all sections of `.github/PULL_REQUEST_TEMPLATE/fix.md` using the Write tool into `SCRATCH/<N>/pr.md`.

- Format the title as **`fix(#<N>): <what is right now>`**. The issue number is required. A scope alone fails a check and delays the queue.
- Include `Fixes #<N>`. Using `Refs` alone fails when product code changed. A partial slice requires its own issue and owner approval.
- Name this commit and real numbers in the self-test report. List anything that did not run as not run.
- State only what was done. Omit open questions, unticked must-haves, and "follow-up on request", because the gate rejects them and nobody reads merged PRs.

Use simple words and short sentences, because the reader has not seen the diagnosis.

## 3. Push, open, backfill
Set `GSD_PR_GATES_OK=1` when hard rule 1 of the main file is satisfied:

```bash
git push -u origin fix/<N>-<slug>
GSD_PR_GATES_OK=1 gh pr create --repo <repo> --base next --head fix/<N>-<slug> --title "fix(#<N>): …" --body-file <SCRATCH>/<N>/pr.md
```

**Immediately** replace `pr: 0` with the new PR number in the changeset, and commit. Carry the pass over using the verify command from `03-test-and-fix.md` with the new commit. Because only the changeset changed, it finishes in seconds. Push the commit, and update `head_sha` in the self-test report if required. (Rationale: backfill the PR number as soon as it exists.)

## 4. Record and enqueue
Write `80-ship.json` in the issue artifact folder:

```json
{ "pr": 456, "checks": { "green": false, "failing": [], "pending": ["Tests"] }, "mergeable": "MERGEABLE", "verdict_sha": "<40 hex>",
  "merge": { "method": "squash", "admin": false, "admin_reason": null }, "findings_not_fixed": [] }
```

Record the current GitHub status. If checks are still running or unlisted, set `green: false` and list their names in `pending` (`["Tests"]` if none are listed). If all finished successfully, set `green: true`. A failed check stops the merge. Each entry in `findings_not_fixed` requires a filed issue number.

```bash
GSD_PR_GATES_OK=1 gh pr merge 456 --repo <repo> --squash
```

Run the merge command with the literal PR number from the issue worktree. If checks are running, GitHub arms the PR and queues it later. If checks are done, GitHub queues it immediately. Ignore the normal `gh` note about the merge strategy. Never use `--admin`.

Set the queue entry to `parked` with `pr`, and run `bug-watch.cjs status` to verify the line says `ARMED` or `IN QUEUE`.

If a guard denies the command, fix the reported GitHub issue instead of rewording the command.

**Return to the loop immediately.** Do not wait for checks, poll, update the branch, or re-run the merge command.
