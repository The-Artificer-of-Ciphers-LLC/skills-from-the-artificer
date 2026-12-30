# Finish: refill, questions, cleanup, report

Enter this step when no entry is `queued`, `in_progress`, or `parked`.

## 1. Verify the queue is empty
Unless a scope was given (`--issue`, `--limit`, or a list):

- Inspect every `skipped` entry again to check whether its PR merged or closed.
- Query open `confirmed-bug` issues again (`00-start.md`, section 4), add new workable issues, and continue the loop. The goal is every open confirmed bug, not only the morning list.

## 2. Open questions
Ask every `needs-decision` entry now, one `AskUserQuestion` at a time, each understandable on its own. If an answer unblocks an issue, set it back to `queued` and continue the loop. The run ends only when each question has an answer or the owner postpones it, leaving the entry in `needs-decision`.

## 3. Clean up
Everything durable is on GitHub or in the journal. Remove the rest, including folders.

1. **Leave issue worktrees:** Change directory to `MAIN`, or call `ExitWorktree({action: "keep"})`.
2. **Stop what you started:** Stop your background tasks and agents by ID. Stop your running test jobs (`gsd-test-verify`, step 7), and stop nothing else.
3. **Dry run, then apply** in two calls, running the second in the background because it can take minutes:
   ```zsh
   zsh /Users/trekkie/projects/skills-from-the-artificer/claude-guards/bin/bug-cleanup.zsh
   ```
   ```zsh
   zsh /Users/trekkie/projects/skills-from-the-artificer/claude-guards/bin/bug-cleanup.zsh --apply
   ```
4. If Memtrace is available, run `cleanup_worktrees({repo_id})` once.

| Removed | Kept with reason |
|---|---|
| Worktrees and branches whose work merged or never started | Anything uncommitted, unpushed, locked, or in use |
| `probe/<N>-*` branches of finished issues | Branches not recorded by the run |
| Artifact folders of finished issues, including earlier runs | Folders of `needs-decision` issues or open PRs |
| `queue.json`, `HALT.md`, counters, and reports when nothing is open | The whole run while an issue remains active |
| This run's `SCRATCH` folder and its contents | Files belonging to another live session |

| Output | Action |
|---|---|
| `run is not finished` | An entry is still open. Return to the loop (`--abandon` is only for runs ended by the owner) |
| A worktree with uncommitted work | Inspect it. If yours and unneeded, remove it and re-run. Otherwise keep and report it |
| `CLEANUP: partial` | Read the `FAILED` lines and run once more. If it fails again, report it |

Never clean up manually with `rm`. If the script is missing or fails, report it.

## 4. Report
Read `queue.json` before cleanup removes the numbers, then write one short report:

- Merged issues and PRs, skipped issues and blocking PRs, and still-open issues with questions.
- Adjacent defects fixed along the way that were outside the original issue.
- Anything not checked or not done, stated plainly.
- The `CLEANUP:` line verbatim, with each `kept:` and `FAILED:` line from this run.
