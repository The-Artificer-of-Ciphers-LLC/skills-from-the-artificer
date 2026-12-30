<!-- Part of /review-open-prs (commands/review-open-prs.md). Read this file in full when the run reaches this section. -->

### 11. Clean up after the run
**[BLOCKING]** *The final step of every queue run, including dry runs. Run by the queue-starting session after questions are answered, never by a per-PR session.*

1. **Stop session tasks:** Delete the progress tick (`CronDelete`) and stop this session's background tasks by task ID. Leave all other processes untouched.
2. **Run cleanup** from the `gsd-core` checkout, adding `--dry-run` after a dry run:
   ```bash
   node <ARTIFICER_DIR, expanded>/commands/review-open-prs.d/run-queue.cjs cleanup
   ```
   The script removes only resources recorded by this run (`--list` previews without deleting).

   | Removed | Kept |
   |---|---|
   | `wt-<PR>` and `regen-<PR>` worktrees and registrations | Any worktree on a branch, locked, or created outside this run |
   | `refs/review/<PR>` | |
   | Per-PR session scratchpad and task-output folders | Session transcripts (audit trail) |
   | This PR's files in a shared scratchpad | All other files in that shared scratchpad |
   | `pr-<PR>.log` in the state folder | Queue state and `summary.md` |
   | | Working files of open `blocked` or `failed` PRs (cleaned by a later run) |

3. **Clean Memtrace overlays** if available by running `cleanup_worktrees({repo_id})` once.
4. **Read the final output line and report it:**
   - `CLEANUP: done`: report the counts and each `kept` line with its reason.
   - `CLEANUP: partial`: report every `FAILED` line and retry once. If it fails again, leave it and report without running `rm`.
   - `RUN: stopped — the run is not finished`: finish the queue first (*Working the queue*, item 2), then re-run cleanup.
   - `RUN: stopped — another run is already working`: another queue is active. Leave its files untouched, report it, and stop.

Never delete files outside the script's list, because another session may use them. `triage-cleanup.zsh` handles scratch left by other sessions by owner.
