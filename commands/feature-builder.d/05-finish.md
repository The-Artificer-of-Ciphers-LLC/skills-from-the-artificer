# Finish: coverage, epic, cleanup, report

You are here when no part is `queued`, `in_progress` or `parked`.

## 1. Was everything delivered?
Take `promises` from the run file, without those of `skipped` parts, and `origin/next` as it is now. Nothing was built (`--plan-only`, or stopped in research) → sections 5 and 6 only.

1. For **each promise**: the merged PR, and the test or command that shows it on `next`. Run what is cheap to run. "The phase is merged" is not evidence for the promise.
2. More than one part → call `adr-phase-coverage` again, this time against what merged.
3. Something is missing → it is a new part: back to the loop. Not "minor", not a follow-up. It cannot be delivered → a question.

## 2. Several parts: look at the whole once
Each PR was reviewed alone. Faults between the parts show only now; a review of a finished epic on 2026-12-10 found some that every single review had passed.

One new `maintainer-reviewer` (`agents.md`), with the promises, the ADR and the list of merged PRs: do the parts fit together, is anything from the old way still in use, do the docs describe the end state, is there code that nothing calls?
Check each finding against the code. True ones are fixed together in one last PR, through the loop. It needs an issue: ask once, with the findings in the question.

## 3. Open questions
Ask every `needs-decision` entry now, one `AskUserQuestion` at a time, each understandable on its own. An answer that unblocks a part puts it back to `queued`. One that the owner puts off stays `needs-decision`.

## 4. Close
- Every part's issue is closed by its PR. If one is not, find out why.
- **The epic is closed when every promise is shown**, with one comment that names the parts and their PRs. When the plan listed this, do it. Otherwise it is a question.
- Memtrace available → keep the reasons: the design that was chosen and the ones that were not (`memtrace-skills:memtrace-decision-memory`). Then one journal entry (`<MAIN>/.claude/hooks/gsd-journal.sh add`).

## 5. Clean up
Everything that lasts is on GitHub or in the journal. The rest goes, folders included. This is part of the run; the owner should not have to ask for it.

1. **Read the run file and `SCRATCH/research.md` for the report first.** They are removed below.
2. **Leave the parts' worktrees**: `cd` to MAIN, or `ExitWorktree({action: "keep"})`.
3. **Stop what you started**: background tasks, waiters and agents by their id, and your own test runs that are still going (`gsd-test-verify` skill, step 7). Nothing else.
4. **Dry run, then apply**, in two calls. The second can take minutes: run it in the background.
   ```zsh
   zsh /Users/trekkie/projects/skills-from-the-artificer/claude-guards/bin/bug-cleanup.zsh --feature <N>
   ```
   ```zsh
   zsh /Users/trekkie/projects/skills-from-the-artificer/claude-guards/bin/bug-cleanup.zsh --feature <N> --apply
   ```
5. Memtrace available → `cleanup_worktrees({repo_id})` once.

| Removed | Kept, with the reason |
|---|---|
| worktrees and branches of merged parts, and `probe/<part>-*` branches | anything uncommitted, unpushed, locked or in use; branches the run did not record |
| the artifact folders of merged parts, and older ones whose PR is merged or closed | the ones of an open PR or question, and those of **other feature runs** |
| `run-<N>.json` and its counter, when nothing is open | the whole run, while a part is still being worked |
| `SCRATCH`, with everything in it | another live session's files |

| It says | Then |
|---|---|
| `run is not finished` | A part is still open. Back to the loop. `--abandon` is only for a run the owner ended. |
| a worktree with uncommitted work | Look at it. Yours and not needed → remove it, run again. Otherwise leave it and name it. |
| `CLEANUP: partial` | Read the `FAILED` lines, run it once more. Fails again → report it. |

A worktree the **session itself** lives in is kept; say so, with its path. Work that an earlier run left without a run file is not touched either: name it in the report, and removing it is a question.

Never finish the job with `rm`. If the script is missing or stops with an error, say so.

## 6. Report
Once, short:

- what a user can do now, in one or two sentences, with the page that explains it;
- each part: issue, PR, merged; the promises, all shown or which not; what was `skipped` and why;
- defects fixed on the way; what turned out different from the issue;
- anything not checked or not done, plainly;
- the `CLEANUP:` line word for word, with each `kept:` and `FAILED:` line of this run.
