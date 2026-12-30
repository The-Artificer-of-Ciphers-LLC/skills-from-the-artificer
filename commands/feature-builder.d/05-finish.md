# Finish: coverage, epic, cleanup, report

You reach this phase when no part is `queued`, `in_progress`, or `parked`.

## 1. Was everything delivered?
Check `promises` from the run file (excluding `skipped` parts) against `origin/next` as it stands now. If nothing was built (`--plan-only` or stopped in research), run only sections 5 and 6.

1. For **each promise**, record the merged PR and the test or command that verifies it on `next`. Run cheap checks directly; "the phase is merged" is not evidence.
2. If there were multiple parts, run `adr-phase-coverage` again against what actually merged.
3. If anything is missing, add it as a new part and return to the loop. Never dismiss it as "minor" or a follow-up. If it cannot be delivered, ask the owner.

## 2. Several parts: look at the whole once
Each PR was reviewed in isolation, so integration faults between parts appear only now. Rationale: an earlier epic review found integration faults between parts that every individual PR review had passed.

Run one fresh `maintainer-reviewer` (`agents.md`) with the promises, the ADR, and the list of merged PRs. Ask whether the parts fit together and whether old code remains in use. Also ask whether docs match the end state and whether any code is unreachable.
Verify every finding against the code. Fix valid findings together in one final PR through the loop. That PR needs an issue: ask the owner once, with the findings in the question.

## 3. Open questions
Ask every `needs-decision` entry now, one `AskUserQuestion` at a time, making each self-contained. If an answer unblocks a part, set it back to `queued`. If the owner postpones an item, leave it `needs-decision`.

## 4. Close
- Verify that every part's PR closed its issue. If any issue remains open, investigate why.
- **Close the epic once every promise is verified**, adding one comment that lists all parts and their PRs. If the plan included this, close it; otherwise ask the owner.
- If Memtrace is available, record the chosen design and the rejected alternatives (`memtrace-skills:memtrace-decision-memory`). Then add one journal entry (`<MAIN>/.claude/hooks/gsd-journal.sh add`).

## 5. Clean up
Everything durable lives on GitHub or in the journal. Remove everything else, including folders, without waiting for the owner to ask.

1. **Read the run file and `SCRATCH/research.md` for the report first**, because cleanup deletes them below.
2. **Leave the parts' worktrees**: `cd` to MAIN, or run `ExitWorktree({action: "keep"})`.
3. **Stop what you started**: terminate background tasks, waiters, and agents by ID. Also stop any of your own running tests (`gsd-test-verify` skill, step 7). Stop nothing else.
4. **Dry run, then apply** in two separate calls. Run the second call in the background because it can take minutes:
   ```zsh
   zsh /Users/trekkie/projects/skills-from-the-artificer/claude-guards/bin/bug-cleanup.zsh --feature <N>
   ```
   ```zsh
   zsh /Users/trekkie/projects/skills-from-the-artificer/claude-guards/bin/bug-cleanup.zsh --feature <N> --apply
   ```
5. If Memtrace is available, run `cleanup_worktrees({repo_id})` once.

| Removed | Kept, with the reason |
|---|---|
| worktrees and branches of merged parts, and `probe/<part>-*` branches | anything uncommitted, unpushed, locked, or in use; branches the run did not record |
| artifact folders of merged parts, and older folders whose PR is merged or closed | folders of an open PR or question, and those of **other feature runs** |
| `run-<N>.json` and its counter, when nothing is open | the whole run, while a part is still in progress |
| `SCRATCH`, with everything inside it | another live session's files |

| It says | Then |
|---|---|
| `run is not finished` | A part is still open; return to the loop. Use `--abandon` only when the owner ended the run. |
| a worktree with uncommitted work | Inspect it. If yours and unneeded, remove it and re-run; otherwise keep it and report it. |
| `CLEANUP: partial` | Read the `FAILED` lines and run it once more. If it fails again, report it. |

Cleanup keeps any worktree that the **session itself** lives in; report that path. Cleanup also leaves work from an earlier run that had no run file; name it in the report and ask whether to remove it.

Never finish cleanup with `rm`. If the script is missing or exits with an error, report it.

## 6. Report
Write one concise summary:

- what a user can do now in one or two sentences, linking the explanatory page;
- each part (issue, PR, merged status), all promises (verified or not), and any `skipped` parts with reasons;
- defects fixed along the way, and differences from the original issue;
- anything not checked or not done, stated plainly;
- the `CLEANUP:` line word for word, including every `kept:` and `FAILED:` line of this run.
