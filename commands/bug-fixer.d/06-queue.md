# PRs that need you, and a red base

`bug-watch.cjs status` marks PRs needing action with `[!]`. Move any entry you work on back to `in_progress`.

| Status line | Action |
|---|---|
| `MERGED` | Follow *After a merge* below |
| `RED <checks>` | Follow *Red check* below (the PR stays armed but will not enter the queue) |
| `COMMENT by <login>` | Follow *What people say* below |
| `NOT QUEUED last removal: <reason>` | Follow *Removed from the queue* below |
| `NOT QUEUED` without a removal | Enqueue never ran (`05-ship.md`, section 4). If it also names a failed non-required check, treat it as a red check |
| `HELD (base is red)` | Do nothing. It regains its mark when the base is green |
| `BASE RED` | Follow *Red base* below |
| `GREEN BUT NOT QUEUED` | GitHub armed it without queueing. Enqueue it again. If the line names a cancelled run, a push and a text edit probably overlapped. Confirm that, then run `gh run rerun <id>` for each cancelled run |
| `CONFLICT` | Dequeue if needed, rebase on `origin/next`, resolve, re-test, push, and enqueue (ask if a product decision is needed) |
| `DRAFT` | Run `GSD_PR_GATES_OK=1 gh pr ready <n>` from its worktree, then enqueue |
| `CLOSED` | Check who closed it and why: if by the owner, set `closed` with the reason. If by a bot, fix the cause and reopen |
| `UNKNOWN` | Inspect the PR directly |

## What people say
Read comments, reviews, and inline threads on GitHub, then set `comment_seen` to the latest timestamp.

- If someone says "Do not merge" or reports a confirmed fault, dequeue the PR first, then resolve it.
- If a comment identifies a confirmed code issue, fix it in this PR. If unconfirmed, leave the code unchanged.
- If a comment requests behavior different from the issue specification, ask the owner unless the owner wrote it.
- Ask the owner before posting a reply on GitHub. The code fix itself needs no question.

## After a merge
1. Set `merged` in `queue.json` and verify the issue closed. If not, ask to close it.
2. **Fast-forward local `next`** because test runs compare against it. In `MAIN`, run `git branch --show-current`: on `next`, run `git pull --ff-only origin next`. On another branch, run `git fetch origin next:next` to preserve the owner checkout. If refused, leave it and report it.
3. Run `zsh $ARTIFICER_DIR/claude-guards/bin/bug-cleanup.zsh --apply --issue <N>` from outside that worktree. Any `kept:` line states the reason.
4. Inspect `skipped` entries waiting for this PR, and inspect open branches touching the same files.
5. If Memtrace is available, run one incremental re-index of `MAIN` for all merges in this round (`memtrace.md`).

## Red check
1. Open the failed job log and read the actual failure.
2. Run `git fetch origin next` and read recent merges in the affected files to check if another run already fixed it.
3. Reproduce the failure, fix the cause **in this PR**, run tests, and review the new changes. Push the commit. The PR remains armed.
4. If the failure is outside your code, follow *Proof of a cause*. Fix any fragile test your PR encountered here too.

Do not re-run a failed job. Only two cases are not failure re-runs: a **canceled** metadata check, and a `Base branch health` failure during a red base. For the second case, set `hold: "base"`, then close and reopen your PR once the base is green. If the owner tells you to re-run something, do it.

## Removed from the queue
Run `node $ARTIFICER_DIR/claude-guards/bin/bug-watch.cjs why <PR>` to print the removal reason, failed jobs, and failures. Because the queue is **the first place where Windows and macOS run**, failures there are usually real and yours.

1. Dequeue the PR if it re-entered (*Dequeue* below).
2. Compare against the last group where the same job passed to find what changed.
3. Inspect your diff for platform differences. Check paths, line endings, permissions, symlinks, process exits, tier lists, shared temp folders, and load order.
4. Fix, test, review the new changes, push, update `80-ship.json`, and **enqueue again without asking**.

| Reason | Action |
|---|---|
| Another PR in the group failed | Prove your jobs passed and the failure is in the other diff, then enqueue the same commit once |
| Only `Base branch health` failed | Follow *Red base*. Your commit is fine: set `hold: "base"`, then remove the hold and enqueue when the mark returns |
| Merge conflict | Rebase as described above |
| Timeout or unreported job | Treat a hang as a defect, find what waits, and do not raise the limit |
| Removed by a person | Set `needs-decision` and ask whether to re-enqueue |

Re-enqueue an unchanged commit only with a proven external cause. If it fails twice in a row without one, set `needs-decision`.

**Dequeue** (required before fixing an already queued PR so it does not merge with the fault):
```bash
ID=$(gh pr view <n> --repo <repo> --json id --jq .id); gh api graphql -f query='mutation($i:ID!){dequeuePullRequest(input:{id:$i}){mergeQueueEntry{state}}}' -f i="$ID"
```
For an `ARMED` PR, use `disablePullRequestAutoMerge(input:{pullRequestId:$i}){clientMutationId}`. Verify with `bug-watch.cjs status`.

After dequeuing or reordering PRs, cancel replaced merge-group runs **of your own PRs** (`gh run cancel <id>`) so they do not hold macOS machines.

## Red base
Nothing merges until the base is green, so prioritize this before other fixes. Send one message to the owner stating what is red and your action.

1. **Find the cause:** Compare the last green push run with the first red one. Run `git log --oneline <green>..<red>` and inspect the failed job log.
2. If someone opened a fix-forward PR, help it if it is yours. Otherwise, leave it and continue work that needs no merge.
3. If it is yours to fix, create a worktree, add a failing test, and fix it. Run standard tests and reviews. Because the PR needs an issue, ask to file one if none exists. Prepare everything, record the question, continue other issues, and ask when nothing else can proceed.
4. Run `gh pr edit <n> --add-label fix-next` on your fix-forward PR so the health check re-runs automatically.
5. **Ensure it is alone in its merge group** so the label applies. Dequeue your other PRs first, give them `hold: "base"`, and enqueue the fix. Wait for any other PR in the queue to drop out.
6. When the base is green, remove the hold and enqueue each held PR.

Continue diagnosing and reviewing other issues meanwhile, but start no test runs known to fail.

## Proof of a cause
"Unrelated", "flaky", and "the machine" are conclusions. Each requires one of these proofs with command and output:

- **Fails without your change:** The same failure occurs at the same place on the base or on a PR without your code.
- **Last green against first red:** The commits, lockfile, workflow files, and runner image between them.
- **The seed:** Replay the failure and shrink it to a case without repo code.
- **A probe:** Run a throwaway commit on `probe/<N>-<what>` through `gsd-test` that prints the container fact, without pushing.

Otherwise write: `UNPROVEN: measured …, inferred …`.

Fix any proven external cause here or file it as its own issue.
