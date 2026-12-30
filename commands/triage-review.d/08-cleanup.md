# Step 8: clean up

Everything durable now lives on the tracker, in `.out-of-scope/`, or in the chat summary. Remove all remaining local files and folders from this run.

1. **Stop background tasks started by this run**, including watches and subagents, using their task IDs. Stop nothing else.
2. **Verify that `90-summary.md` exists.** Even a run that ends early needs this file listing every unresolved row and why. Unresolved issues keep `needs-triage` so the next run picks them up.
3. **Run a dry run, then apply cleanup** in two separate calls from the worktree containing `.gsd/triage/`. Run the second call in the background because it can take several minutes.
   ```zsh
   zsh /Users/trekkie/projects/skills-from-the-artificer/claude-guards/bin/triage-cleanup.zsh
   ```
   ```zsh
   zsh /Users/trekkie/projects/skills-from-the-artificer/claude-guards/bin/triage-cleanup.zsh --apply
   ```
4. **Report the last line (`CLEANUP: …`) verbatim**, along with any `FAILED:` and `kept:` lines from this run.

The cleanup script removes:
- this run's scratch folder `<scratchpad>/triage/` with all reproductions and drafts.
- the source worktree and the out-of-scope worktree and branch recorded by the run.
- the entire `.gsd/triage/` folder and its contents.
- dead worktree registrations and scratch folders from ended sessions.

If the script keeps items, handle them as follows:

| It says | Then |
|---|---|
| `out-of-scope PR not merged` | Complete step 6 and re-run cleanup. If the PR cannot merge now, end the run as `partial` for the next run. |
| `run is not finished` | `90-summary.md` is missing. Return to step 2. Use `--abandon` only in step 0. |
| worktree has uncommitted or unpushed work, or a file is in use | Inspect it. If it is yours and unneeded, finish or remove it and re-run. Otherwise leave it and name it. |

Report `CLEANUP: partial` as partial. If the script is missing or fails, report the error and never substitute `rm`.
