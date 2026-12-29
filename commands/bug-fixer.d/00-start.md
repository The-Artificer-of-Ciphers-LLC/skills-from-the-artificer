# Start: earlier run, base, queue

## 1. Where the session stands
Run `git worktree list` to find `MAIN` on the first line. Compare `MAIN` with your current folder:

- **You are in MAIN.** Stay in `MAIN` for the whole run. Begin every git, push, PR, or enqueue command with `cd <issue worktree> && …`. The gates follow that `cd`.
- **You are in a linked worktree.** The session is tied to that worktree, and git commands in any other worktree fail. Use `EnterWorktree({path})` once per visit, and leave with `ExitWorktree({action: "keep"})`. Do not move while an agent works, because agents share the tie and their Bash calls fail. Note in the report that a run started in `MAIN` avoids this limit.

## 2. Clear what an earlier run left
Inspect `MAIN/.gsd/bug/`.

First run `zsh $ARTIFICER_DIR/claude-guards/bin/bug-cleanup.zsh` without options. It removes nothing and reports whether an active session owns the run.

- **`queue.json` has `queued`, `in_progress`, `parked`, or `needs-decision` entries, and its session ended:** Assume ownership of this run. Put your session ID in `session` and your path in `scratch`. Verify every entry against GitHub (issue state and PR state) and correct it. Section 4 adds to this queue without dropping existing entries. Ask any open `needs-decision` entry.
- **The session is still active:** Another run is in progress. Notify the owner and stop, because two runs conflict over test machines and the queue.
- **`HALT.md` exists:** This file silences the Stop hook for every later run. Read it. If its reason no longer applies, delete it.
- **Nothing is open:** Run the cleanup command with `--apply`.

## 3. Is the base healthy?
```bash
git fetch origin next
gh run list --repo <repo> --branch next --event push --workflow test.yml --limit 3 --json conclusion,status,headSha,databaseId
gh pr list --repo <repo> --author app/dependabot --state open --json number,title,mergeStateStatus
```

- **Newest finished run is not `success`:** The base is red. Follow `06-queue.md`, *Red base*, before any other work.
- **An advisory has no merged bump:** `npm-integrity-gate` fails in every test run regardless of the diff. If a Dependabot PR for the advisory is queued, wait for it to merge. Otherwise, include the lockfile-only bump as a separate commit in your PR without asking.

Verify base health again before each test run. A base that turns red during a run resembles a regression in your branch.

## 4. Build the queue
```bash
gh issue list --repo <repo> --label confirmed-bug --state open --limit 500 --json number,title,labels,createdAt,url
gh pr list --repo <repo> --state open --limit 500 --json number,title,author,body,headRefName,closingIssuesReferences
```

Omit issues labeled `enhancement` or `feature`. For the remaining issues, determine the state from the two lists:

| Condition | State |
|---|---|
| An **open PR names the issue** (closing keyword, title, or branch) | `skipped`, reason `open PR #N`. Inspect again at the end of the run. |
| An open PR only touches the same file | Workable (skip only if a PR names the issue) |
| A contributor PR for the issue closed as stale and no PR is open | Workable: assume the PR, build on the author commits, and keep the author attribution |
| The fix is already in `origin/next` (`git log origin/next --oneline --grep "#<N>"`) | Verify that the bug is gone, set state to `closed`, and ask to close the issue |
| The fix requires an unmerged PR | `skipped`, reason names the PR (do not skip merely because it is easier after that PR) |
| `needs-maintainer-review` appears beside `confirmed-bug` | Workable: a bot adds that label, and only a comment from the owner overrides it |
| A `Coupled:` line appears in the Agent Brief | Inspect the named issues too, and fix them together when they share one defect |
| Several defects appear in one issue | If the owner filed it, fix all defects in one PR; otherwise ask whether to split it |

Order the queue by priority or severity label, then oldest first. Write `queue.json`, including any `needs-decision` entries from an earlier run.

If `--issue N` or an explicit scope is given, include only that scope in the queue.

## 5. Report the plan
Send one short message with the queued count, the skipped count and reasons, the base health, and the session location. Ask no questions, then start the loop.
