<!-- Part of /review-open-prs (commands/review-open-prs.md). Read this file in full when the run reaches this section. -->

### 11. Clean up after the run
**[BLOCKING]** *The last step of every queue run, dry runs included. Run by the session that started the queue, after the questions
have been asked and answered. Never by a per-PR session.*

1. **Stop what this session started**: delete the progress tick (`CronDelete`), and stop its own background tasks by their task id. Leave every other
   process alone.
2. **Run the cleanup** from the gsd-core checkout, adding `--dry-run` after a dry run:
   ```bash
   node <ARTIFICER_DIR, expanded>/commands/review-open-prs.d/run-queue.cjs cleanup
   ```
   It knows what each session of the run made, because the queue wrote it down at the time. `--list` shows it without removing anything.

   | Removed | Kept |
   |---|---|
   | the `wt-<PR>` and `regen-<PR>` worktrees, and their registrations | any worktree on a branch, locked, or not made by this run |
   | `refs/review/<PR>` | |
   | the scratchpad and task-output folders of the per-PR sessions, folders included | their transcripts, which are the audit trail |
   | this PR's files in a scratchpad that is shared with other work | everything else in that scratchpad |
   | `pr-<PR>.log` in the state folder | the queue state and `summary.md` |
   | | all working files of a PR that is still `blocked` or `failed` and open: finishing it needs them. A later run removes them. |

3. **Memtrace**, if it is available: `cleanup_worktrees({repo_id})` once, so the overlays of the removed worktrees go too.
4. **Read the last line and report it.**
   - `CLEANUP: done` → report the counts, and each `kept` line with its reason.
   - `CLEANUP: partial` → report every `FAILED` line. Run it once more; if it fails again, leave it and say so. Never finish the job with `rm`.
   - `RUN: stopped — the run is not finished` → finish the queue first (*Working the queue*, item 2), then come back.
   - `RUN: stopped — another run is already working` → a second queue is live. Do not touch its files; report it and stop.

Never widen this to files the script did not list: another session may be using them. Scratch left by other sessions is
`triage-cleanup.zsh`'s job, which decides by owner.
