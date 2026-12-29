# Start: earlier run, base, run file

## 1. Where the session stands
Run `git worktree list` to find MAIN (the first line). Compare MAIN with your current folder:

- **You are in MAIN.** Stay in MAIN for the entire run. Begin every git, push, PR, or enqueue command with `cd <part's worktree> && …`; the gates follow that `cd`.
- **You are in a linked worktree.** The session is tied to that worktree, and git commands in any other worktree fail. Use `EnterWorktree({path})` once per visit, and leave with `ExitWorktree({action: "keep"})`.
  Do not switch worktrees while an agent is working: agents share the tie, and their Bash calls stop working. Note in the report that a run started in MAIN does not have this limit.
  This folder is often the worktree of an older feature whose branch was squash-merged. Never build in it.

## 2. An earlier run of this feature?
Check for `MAIN/.gsd/phase/run-<N>.json`. Its absence does not prove that nothing happened: runs before 2026-12-24 created no such file.

First run `zsh $ARTIFICER_DIR/claude-guards/bin/bug-cleanup.zsh --feature <N>` without `--apply`. It removes nothing and reports whether the run belongs to a live session.

| Found | Do |
|---|---|
| Run file, its session is live | Another run is building this feature. Inform the owner and stop. |
| Run file, its session has ended | Take over the run. Move files from its old `scratch` folder into yours, update your session ID and path, and reconcile every entry against GitHub. Keep any half-built part's worktree and branch. Keep an approved plan approved; do not ask for approval again. |
| No run file, but branches, worktrees, PRs, or merged parts of this issue or its sub-issues | Search with `git branch -a --list "*<N>*"`, `gh pr list --state all --search "<N>"`, and the same for each sub-issue. Continue unmerged work instead of rebuilding it. Record merged parts as `merged`. |
| Nothing | Start a new run |

If a contributor has an open PR for the issue, read the PR and its reviews. Ask the owner whether to take it over or leave it and build your own.

## 3. Is the base healthy?
```bash
git fetch origin next
gh run list --repo <repo> --branch next --event push --workflow test.yml --limit 3 --json conclusion,status,headSha,databaseId
```
If the newest finished run is not `success`, the base is red and nothing can merge. Continue research and design. To fix the base, follow `06-queue.md`, *Red base*. Check again before each test run.

## 4. Write the run file
Write the run file now with the session ID, scratch folder, and given issue (`in_progress`). `02-plan.md` replaces it with the planned parts. From this point on, the Stop hook tracks this run.

Proceed to `01-research.md`.
