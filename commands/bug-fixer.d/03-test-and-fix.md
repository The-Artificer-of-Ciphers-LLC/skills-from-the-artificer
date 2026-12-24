# Failing test first, the fix, the test machines

## 1. The test matrix
Write `50-test-matrix.md` before any test, with the `qa-test-architect` skill when the input space is not obvious.

`| # | Input class | Category | Expected | Test name | RED proven (sha) | Covered? |`

- **Row 1 is the regression test**: the reproduction, through the path that production uses.
- One row for each must-have that can be tested, and one for each item under *Not the bug*.
- Limits: one below, at, one above. Parsers, budgets and two-way mappings: at least one `fast-check` property.
- The rows that people forget: valid JSON that is not an object, an empty file, CRLF, the second occurrence, the default-argument caller, Windows paths.

Test rules are in `TESTING-STANDARDS.md` and `CONTRIBUTING.md`. What bites most:
- test behavior, never source text (`readFileSync` + `includes`);
- no elapsed time and no longer timeout: wait for a signal, inject the clock;
- make file errors with a patched `fs` method, restored in `finally`, not `chmod` (root ignores it);
- a bare `return` counts as a pass. Use `t.skip()`.

## 2. Write it
Give the work to an agent (`agents.md`) with the diagnosis and the matrix. One agent writes per worktree. In order:

1. The tests of row 1 and the must-haves. **Commit.** That commit is the RED sha.
2. The fix, at the seam that the diagnosis names. **Commit.**
3. Everything the change drags along: generated files, baselines, docs, changeset with `pr: 0` (`changeset-author` skill). List in *Before the test run*.

Then read the diff yourself, in full: `git diff origin/next...HEAD`. An agent's report is a claim. Check that each hunk serves the diagnosis and that nothing is larger than it must be.

**Everything else you find gets one of two ends:**
- **fixed here** (the default): old bugs next to it, a bad test, a wrong comment;
- **its own issue**, when it is separate, large and older than your change, so that it would bury this fix. Filing is a question. After the yes, its number goes into `findings_not_fixed`.

## 3. Before the test run
A run takes long, and these are known to fail it. Do them all first, in one command where you can:

- `npm run build:lib`, then `npm run lint:ci`. **Check the exit code**, not the text. (`lint` is a different, smaller set.) With odd results, delete `node_modules/.cache/eslint` first.
- Shipped text, a workflow or an agent file changed → `node scripts/benchmark-compact-content.cjs --write`, the size baseline, and the `Emitted-Drift-Ack-Growth` trailer the lint asks for.
- A new test file → the tier lists for platform and macOS.
- `GITHUB_BASE_REF=next node scripts/changeset/lint.cjs`. Without the variable it passes without looking at your branch. Its only complaint may be `pr: 0`.
- `npm run regen:derived` when a lint names a generated file.
- New shipped files, hooks or platform code → the `ci-preflight` skill.
- `git diff --stat origin/next...HEAD` shows only your files, and `git status` is clean. **The run tests commits, not the working tree.**

A size or drift limit is raised with a reason, as its ADR says. Never split a string or hide a word to get past a check.

## 4. Run
Read the `gsd-test-verify` skill once per run of this command. Two points here are newer than its text: `--bench` is required, and `run_in_background` is denied. In short:

1. `git rev-parse HEAD` in its own call.
2. From the issue's worktree, with that commit written out:
   ```bash
   nohup node <MAIN>/.claude/hooks/gsd-verify-and-record.cjs --head <40 hex> --bench plex2 > <SCRATCH>/<N>/green.log 2>&1 &
   ```
   No `--base` (it would use the old local `next`), no `timeout`, no `run_in_background`, no pipe.
3. Give the log to `bug-watch.cjs wait` and work on something else.

- **Two machines, two runs.** A worktree can have one run per machine, so the RED commit can run on one while the fixed commit runs on the other. Keep both machines busy; a run for another issue goes to whichever is free.
  Free means that none of your runs is on it. Load average says nothing: it counts tasks that wait for the disk, and it led to the slower machine twice.
- **RED must fail for the right reason**: row 1 fails, with the assertion you wrote, and nothing else does. Put the sha in the matrix. If it passes, the test does not show the bug.
- **The review can run at the same time** as the GREEN run when a machine is free (`04-review.md`). When it changes code, end the old run at once: `gsd-test-verify`, step 7. Only a run you started, by exact pid.
  Then stop the waiter that watches its log and start one without it. `LOG … quiet for 60 minutes` means: look whether that run is still alive.
- `npm test` and `node --test` are blocked here. `gsd-test` is the only runner.

## 5. Read the verdict
The last line with `"type":"verdict"` counts, and it must name your commit.

| Outcome | Do |
|---|---|
| `passed`, and the log says `recorded pass` | Add a journal entry for this commit (`<MAIN>/.claude/hooks/gsd-journal.sh add`, text on stdin with the lines `**Decision:**`, `**Evidence:**`, `**Gates:**`, `**Open:**`), then the next section. |
| `failed` | Read every failure. Yours → fix it. Looks like it is not yours → prove that (`06-queue.md`, *Proof of a cause*) and fix the cause here anyway. |
| `infra_error`, `reaped` | Read why. Machine full or slow → `bench-orphan-sweep` skill: only the owner develops here, so containers that are days old are orphans; remove them by exact name. Cause removed → a new run is right. No cause found, or the same again → `needs-decision` with the verdict line word for word. |

**A failure that is gone in the next run is not solved.** It is a race, a shared temp folder, load order or a wall-clock limit. Find it and fix the test or the code.

**Any new commit needs its own pass**, except when only docs or the changeset changed: the same command then carries the pass over in seconds.

Next: `04-review.md`, or `05-ship.md` when the review is already clean.
