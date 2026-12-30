# Failing test first, the fix, the test machines

## 1. The test matrix
Write `50-test-matrix.md` before writing any test. Use the `qa-test-architect` skill when the input space is not obvious.

`| # | Input class | Category | Expected | Test name | RED proven (sha) | Covered? |`

- **Row 1 is the regression test:** Use the reproduction through the production path.
- Add one row for each testable must-have and one row for each item under *Not the bug*.
- Test boundary limits: one below, at, and one above. For parsers, budgets, and two-way mappings, add at least one `fast-check` property.
- Include commonly missed cases: valid non-object JSON, an empty file, CRLF, a second occurrence, a default-argument caller, and Windows paths.

Follow the test rules in `TESTING-STANDARDS.md` and `CONTRIBUTING.md`:
- Test behavior, never source text (`readFileSync` + `includes`).
- Do not use elapsed time or a longer timeout. Wait for a signal and inject the clock.
- Simulate file errors by patching an `fs` method and restoring it in `finally`, not with `chmod` (which root ignores).
- Do not use a bare `return` to skip a test because it counts as a pass. Use `t.skip()`.

## 2. Write the test and fix
Assign the work to an agent (`agents.md`) with the diagnosis and the matrix. Use one writer agent per worktree in this order:

1. Write the tests for row 1 and the must-haves, then **commit**. This commit is the RED SHA.
2. Write the fix at the seam named in the diagnosis, then **commit**.
3. Update everything the change affects: generated files, baselines, docs, and a changeset with `pr: 0` (`changeset-author` skill). See *Before the test run*.

Read the full diff yourself with `git diff origin/next...HEAD`. Treat an agent report as a claim. Verify that every hunk serves the diagnosis and stays minimal.

**Handle every other finding in one of two ways:**
- **Fix it here (default):** Fix adjacent old bugs, bad tests, and wrong comments in this PR.
- **File a separate issue:** If the finding is separate, large, and older, so that it would bury this fix, ask to file an issue. After approval, record its number in `findings_not_fixed`.

## 3. Before the test run
Test runs take a long time, and these checks catch common failures. Run them first, combined in one command where possible:

- Run `npm run build:lib`, then `npm run lint:ci`, and **check the exit code** rather than the text (`lint` runs a smaller set). If you get odd results, delete `node_modules/.cache/eslint` first.
- If shipped text, a workflow, or an agent file changed, run `node scripts/benchmark-compact-content.cjs --write`, update the size baseline, and add the `Emitted-Drift-Ack-Growth` trailer required by lint.
- If you added a test file, update the tier lists for platform and macOS.
- Run `GITHUB_BASE_REF=next node scripts/changeset/lint.cjs`. Without `GITHUB_BASE_REF`, it passes without checking your branch. Its only allowed complaint is `pr: 0`.
- Run `npm run regen:derived` if a lint names a generated file.
- If you added shipped files, hooks, or platform code, run the `ci-preflight` skill.
- Verify that `git diff --stat origin/next...HEAD` lists only your files and `git status` is clean. **The runner tests commits, not the working tree.**

Raise a size or drift limit only with a reason as described in its ADR. Never split a string or hide a word to bypass a check.

## 4. Run the tests
Read the `gsd-test-verify` skill once per run of this command. Note two newer requirements: `--bench` is required, and `run_in_background` is denied.

1. Run `git rev-parse HEAD` in its own call.
2. From the issue worktree, run with the literal commit SHA:
   ```bash
   nohup node <MAIN>/.claude/hooks/gsd-verify-and-record.cjs --head <40 hex> --bench plex2 > <SCRATCH>/<N>/green.log 2>&1 &
   ```
   Omit `--base` (which uses the old local `next`), `timeout`, `run_in_background`, and pipes.
3. Pass the log to `bug-watch.cjs wait` and work on another task.

- **Use both machines:** A worktree allows one run per machine, so run the RED commit on one machine and the fixed commit on the other. Keep both machines busy by assigning another issue to a free machine. A machine is free when none of your runs is on it. Ignore load average, which counts disk-wait tasks and previously misrouted runs to the slower machine.
- **Verify RED fails for the right reason:** Row 1 must fail with your assertion, and all other tests must pass. Record the SHA in the matrix. If RED passes, the test does not demonstrate the bug.
- **Run review in parallel:** Start the review (`04-review.md`) during the GREEN run when a machine is free. If review changes code, stop the old run immediately (`gsd-test-verify` step 7). Stop only a run that you started, by exact PID. Stop the waiter, then start a new waiter without that log. If `LOG … quiet for 60 minutes` appears, check whether that run is still alive.
- Do not use `npm test` or `node --test`, because they are blocked here. `gsd-test` is the only allowed runner.

## 5. Read the verdict
The last line containing `"type":"verdict"` is authoritative and must name your commit.

| Outcome | Action |
|---|---|
| `passed`, and the log contains `recorded pass` | Add a journal entry for this commit (`<MAIN>/.claude/hooks/gsd-journal.sh add` with `**Decision:**`, `**Evidence:**`, `**Gates:**`, and `**Open:**` lines on stdin), then proceed. |
| `failed` | Inspect every failure. Fix your own failures. If a failure appears unrelated, prove the cause (`06-queue.md`, *Proof of a cause*) and still fix it here. |
| `infra_error`, `reaped` | Inspect the reason. If the machine is full or slow, run the `bench-orphan-sweep` skill to remove multi-day-old orphan containers by exact name. Once the cause is removed, start a new run. If no cause is found or it repeats, set state to `needs-decision` with the verbatim verdict line. |

**A failure that disappears on the next run is not solved.** It indicates a race, shared temp folder, load order issue, or wall-clock limit. Find and fix the test or code.

**Every new commit requires its own pass**, except when only docs or the changeset changed. In that case, the same verify command carries the pass over in seconds.

Next: `04-review.md`, or `05-ship.md` if the review is already clean.
