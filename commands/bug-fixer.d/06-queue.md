# PRs that need you, and a red base

`bug-watch.cjs status` marks them with `[!]`. An entry you work on goes back to `in_progress`.

| Line | Do |
|---|---|
| `MERGED` | *After a merge*, below |
| `RED <checks>` | *Red check*, below. The PR stays armed but will never enter the queue. |
| `COMMENT by <login>` | *What people say*, below |
| `NOT QUEUED last removal: <reason>` | *Removed from the queue*, below |
| `NOT QUEUED` without a removal | The enqueue never happened. `05-ship.md`, section 4. If the line also names a failed check that is not required: the guard refuses that too, so it is a red check. |
| `HELD (base is red)` | Nothing. It gets its mark back when the base is green. |
| `BASE RED` | *Red base*, below |
| `GREEN BUT NOT QUEUED` | GitHub armed it but did not queue it. Enqueue it again. |
| `CONFLICT` | Dequeue if needed, rebase on `origin/next`, resolve, new test run, push, enqueue. A conflict that needs a product decision is a question. |
| `DRAFT` | `GSD_PR_GATES_OK=1 gh pr ready <n>` from its worktree, then enqueue |
| `CLOSED` | Read who closed it and why. By the owner → `closed` with the reason. By a bot → fix the cause and reopen. |
| `UNKNOWN` | Read the PR directly |

## What people say
Read it on GitHub: comments, reviews and inline threads. Then set `comment_seen` to its time.

- "Do not merge", or a fault that you can confirm → take the PR out of the queue first, then deal with it.
- A point you can confirm in the code → fix it in this PR. A point you cannot confirm → it does not change the code.
- It asks for other behavior than the issue settles → a question, unless the owner wrote it.
- Writing an answer on GitHub is a question too. The fix itself needs none.

## After a merge
1. `merged` in `queue.json`. Check that the issue closed. If not, closing it is a question.
2. **Bring the local `next` forward.** Test runs compare with it. In MAIN, look at `git branch --show-current`: on `next` → `git pull --ff-only origin next`; on another branch → `git fetch origin next:next`,
   which leaves the owner's checkout alone. Refused → leave it and say so.
3. `zsh $ARTIFICER_DIR/claude-guards/bin/bug-cleanup.zsh --apply --issue <N>`, from outside that worktree. A `kept:` line names the reason.
4. Look at `skipped` entries that waited for this PR, and at your open branches that touch the same files.
5. Memtrace available → one incremental re-index of MAIN for all merges of this round (`memtrace.md`).

## Red check
1. Open the log of the failed job and read the failure itself.
2. `git fetch origin next`, then read what merged since your base in the files concerned. Another run may have fixed it already; two fixes were once built twice.
3. Reproduce it, fix the cause **in this PR**, new test run, review of the new part, push. The PR is still armed.
4. It is not your code? See *Proof of a cause*. A fragile test that your PR ran into is fixed here too.

Do not re-run a failed job. Two cases are not re-runs of a failure: a metadata check that was **cancelled**, and a `Base branch health` result from a time when the base was red. For the second, set `hold: "base"`;
once the base is green, close and reopen your own PR. When the owner tells you to re-run something, do it.

## Removed from the queue
`node $ARTIFICER_DIR/claude-guards/bin/bug-watch.cjs why <PR>` prints the reason, the group's failed jobs and their failures. The queue is **the first place where Windows and macOS run**, so a failure there is usually real and
yours.

1. Out of the queue, if it is in it again (*Dequeue*, below).
2. Compare with the last group in which the same job passed: what differs?
3. Look at your diff for what that platform does differently: paths, line endings, permissions, symlinks, process ends, tier lists, shared temp folders, load order.
4. Fix, test, review the new part, push, update `80-ship.json`, **enqueue again without asking**.

| Reason | Special |
|---|---|
| another PR in the group failed | Prove it: your jobs passed, the failure is in the other diff. Then enqueue the same commit, once. |
| only `Base branch health` failed | *Red base*. Your commit is fine: `hold: "base"`. When the mark comes back, remove the hold and enqueue it. |
| merge conflict | rebase, as above |
| timeout, a job that never reported | A hang is a defect. Find what waits. Do not raise the limit. |
| removed by a person | `needs-decision`: ask whether it goes back |

An unchanged commit goes back only with a proven cause outside it. Twice in a row without one → `needs-decision`.

**Dequeue** (needed before you fix a PR of yours that is already queued, or it merges with the fault in it):
```bash
ID=$(gh pr view <n> --repo <repo> --json id --jq .id); gh api graphql -f query='mutation($i:ID!){dequeuePullRequest(input:{id:$i}){mergeQueueEntry{state}}}' -f i="$ID"
```
For one that is only `ARMED`: the same with `disablePullRequestAutoMerge(input:{pullRequestId:$i}){clientMutationId}`. Check with `bug-watch.cjs status`.

After you dequeue or reorder PRs, cancel the merge-group runs **of your own PRs** that were replaced (`gh run cancel <id>`). They hold the few macOS machines.

## Red base
Nothing merges until it is green, so this comes before other fixes. Tell the owner in one message what is red and what you do about it.

1. **Find the cause**: last green push run against first red one. `git log --oneline <green>..<red>`, the failed job, its log.
2. Someone already has a fix-forward PR open → help it through if it is yours. Otherwise leave it, and go on with work that needs no merge.
3. Yours to fix: a worktree, a failing test, the fix, the same tests and reviews as always. The PR needs an issue to close. None exists → filing one is a question. Get everything ready first, record the question, and go on with
   other issues; ask when nothing else can proceed.
4. `gh pr edit <n> --add-label fix-next`. This is yours to do on your own fix-forward PR. The health check runs again by itself.
5. **It must be alone in its merge group**, or the label does not count. Take your other PRs out of the queue first and give them `hold: "base"`, then enqueue it. Someone else's PR
   in the queue cannot pass either while the base is red: wait until it has dropped out.
6. Green again → the held PRs get their mark back. Remove the hold and enqueue each.

Until then keep diagnosing and reviewing other issues, but start no test runs that you know will fail.

## Proof of a cause
"Unrelated", "flaky" and "the machine" are conclusions. Each needs one of these, with command and output:

- **It fails without your change**: the same failure in a run of the base or of a PR with none of your code, at the same place.
- **Last green against first red**: the commits, lockfile, workflow files and runner image between them.
- **The seed**: replay it, and shrink it to a case without repo code.
- **A probe**: a throwaway commit on `probe/<N>-<what>` that prints the fact about the container, run through `gsd-test`. Not pushed.

Otherwise write: `UNPROVEN: measured …, inferred …`.

A proven cause outside your diff still gets fixed: here, or as its own issue.
