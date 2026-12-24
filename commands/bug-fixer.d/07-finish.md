# Finish: refill, questions, cleanup, report

You are here when no entry is `queued`, `in_progress` or `parked`.

## 1. Is it really empty?
Unless the scope was given (`--issue`, `--limit`, a list):

- Look at every `skipped` entry again: is its PR merged or closed?
- Read the open `confirmed-bug` issues again (`00-start.md`, section 4). New workable ones are added, and the loop goes on. The goal is every open confirmed bug, not the list from this morning.

## 2. Open questions
Ask every `needs-decision` entry now, one `AskUserQuestion` at a time, each understandable on its own. An answer that unblocks an issue puts it back to `queued`, and the loop goes on. The run ends only when each has an answer or the
owner puts it off; then the entry stays `needs-decision`.

## 3. Clean up
Everything that lasts is on GitHub or in the journal. The rest goes, folders included.

1. **Leave the issue worktrees**: `cd` to MAIN, or `ExitWorktree({action: "keep"})`.
2. **Stop what you started**: background tasks and agents by their id, and your own test runs that are still going (`gsd-test-verify`, step 7). Nothing else.
3. **Dry run, then apply**, in two calls. The second can take minutes: run it in the background.
   ```zsh
   zsh /Users/trekkie/projects/skills-from-the-artificer/claude-guards/bin/bug-cleanup.zsh
   ```
   ```zsh
   zsh /Users/trekkie/projects/skills-from-the-artificer/claude-guards/bin/bug-cleanup.zsh --apply
   ```
4. Memtrace available → `cleanup_worktrees({repo_id})` once.

| Removed | Kept, with the reason |
|---|---|
| worktrees and branches whose work is merged, or that never had any | anything uncommitted, unpushed, locked, or in use |
| `probe/<N>-*` branches of finished issues | branches the run did not record |
| the artifact folders of finished issues, earlier runs included | the ones of a `needs-decision` issue or an open PR |
| `queue.json`, `HALT.md`, counters and reports, when nothing is open | the whole run, while an issue is still being worked |
| this run's scratch folder `SCRATCH`, with everything in it | another live session's files |

| It says | Then |
|---|---|
| `run is not finished` | An entry is still open. Back to the loop. `--abandon` is only for a run the owner ended. |
| a worktree with uncommitted work | Look at it. Yours and not needed → remove it, run again. Otherwise leave it and name it. |
| `CLEANUP: partial` | Read the `FAILED` lines, run it once more. Fails again → report it. |

Never finish the job with `rm`. If the script is missing or stops with an error, say so.

## 4. Report
Once, from `queue.json`, before the numbers are gone (read the file before you run cleanup). Short:

- merged: issue and PR; skipped: issue and the PR it waits for; still open: issue and question;
- defects that were fixed on the way and were not in the issue;
- anything not checked or not done, plainly;
- the `CLEANUP:` line word for word, with each `kept:` and `FAILED:` line of this run.
