# Start: earlier run, base, run file

## 1. Where the session stands
`git worktree list` gives MAIN (first line). Compare it with your own folder:

- **You are in MAIN.** Stay there for the whole run and begin every git, push, PR or enqueue command with `cd <part's worktree> && …`. The gates follow that `cd`.
- **You are in a linked worktree.** Then the session is tied to it and git in any other worktree is refused. Use `EnterWorktree({path})` once per visit, and leave with `ExitWorktree({action: "keep"})`.
  Do not move while an agent is working: agents share the tie, and their Bash stops working. Mention in the report that a run started in MAIN does not have this limit.
  This folder is often the worktree of an older feature whose branch was squash-merged. Never build in it.

## 2. An earlier run of this feature?
Look for `MAIN/.gsd/phase/run-<N>.json`. Its absence does not mean that nothing happened: runs before 2026-12-24 left no such file.

First run `zsh $ARTIFICER_DIR/claude-guards/bin/bug-cleanup.zsh --feature <N>` without `--apply`. It removes nothing, and says whether the run belongs to a session that is still live.

| Found | Do |
|---|---|
| Run file, its session is live | Another run is building this. Tell the owner and stop. |
| Run file, its session has ended | It is your run now. Move what is in its old `scratch` folder into yours, put your session id and your path in, check every entry against GitHub and correct it. A half-built part keeps its worktree and branch. An approved plan stays approved; do not ask for it again. |
| No run file, but branches, worktrees, PRs or merged parts of this issue or its sub-issues | Search: `git branch -a --list "*<N>*"`, `gh pr list --state all --search "<N>"`, and the same for each sub-issue. Unmerged work is continued, not rebuilt. Merged parts go in as `merged`. |
| Nothing | A new run |

A contributor's open PR for the issue: read it and its reviews. Taking it over is a question; so is leaving it and building your own.

## 3. Is the base healthy?
```bash
git fetch origin next
gh run list --repo <repo> --branch next --event push --workflow test.yml --limit 3 --json conclusion,status,headSha,databaseId
```
The newest finished run is not `success` → the base is red, and nothing can merge. Research and design can go on. Fixing the base: `06-queue.md`, *Red base*. Look again before each test run.

## 4. Write the run file
Now, with the session, the scratch folder and the one issue you were given as its only entry, `in_progress`. `02-plan.md` puts the parts in its place. From here on the Stop hook knows about this run.

Then `01-research.md`.
