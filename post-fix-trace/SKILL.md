---
name: post-fix-trace
description: >-
  Run a second-pass regression trace after a bug fix to catch side effects. Triggers: 'verify the
  fix did not break anything', 'regression check', 'second trace', 'check for side effects'. Use
  after you complete a fix from your debug workflow (trace-based debugging, systematic debugging)
  and before you mark the session done. Run it especially when the fix touches shared code, changes
  control flow, modifies model relationships, alters sync or persistence behavior, or moves work
  between threads or actors. Maps the blast radius, checks adjacent user flows, and runs impacted
  tests.
---

# Post-Fix Regression Trace

After you fix a bug, you change the system. That change can fix the original problem and silently break another behavior. Examples include a calculation that stops recomputing, a field that no longer persists, a query that includes soft-deleted records, or a new main-thread bottleneck. The first trace finds the bug; this trace verifies that the fix did not break adjacent paths.

## When This Runs

Run this skill after you apply a fix. Activate it after your debug fix gate or a bug-fix commit. Complete this trace before you mark the debug session done.

### Precondition: Is the Debug Session Done?

Check whether the user is still supplying diagnostic input. If the user shares logs, crash reports, new symptoms, or questions, the session is still active. Do not run this trace yet because your fix is still a hypothesis. Wait for the user to finish, or ask: "Are there more symptoms to look at before I verify this fix?"

Do not treat a single fix commit as final while the user is still sending crash logs. More fixes usually follow, and intermediate changes rely on an incomplete diagnosis.

## Progress Checklist

- [ ] Precondition: the user stopped supplying diagnostic input
- [ ] Step 1: blast radius written as a `file:line` list (callers, callees, shared state)
- [ ] Step 2: every blast-radius path checked (data integrity, threading, persistence and sync, control flow)
- [ ] Step 3: adjacent user flows listed and traced; state pollution checked
- [ ] Step 3.5: deletion verification completed (only if more than ~50 lines of view or feature code were deleted)
- [ ] Step 4: zero-warning build completed on every target platform; impacted and adjacent suites run
- [ ] Step 5: report written with a CLEAN or BLOCKED verdict
- [ ] Step 6: any secondary issue fixed, then this trace re-run until CLEAN
- [ ] Step 7: `debug-test-capture` run

## The Second Trace

### Step 1: Map the Blast Radius

Read the diff of the fix. For every changed line, answer these three questions:

1. **What else calls this code?** Trace callers up to find which views, view models, and services call the changed function.
2. **What does this code feed into?** Trace callees down to see where changed values are displayed, persisted, exported, or aggregated.
3. **What shares state with this code?** Check context objects, singletons, observable properties, and stored record types.

Write the blast radius as a list of `file:line` references. Name every file and line instead of writing "various views use this".

### Step 2: Check Each Blast Radius Path

For each path from Step 1, verify that the fix did not break it.

**Data integrity:**
- Verify that derived or cached values still recalculate everywhere they are needed.
- Verify that soft-delete or visibility filters remain present on every query that touches this model.
- Verify that every persisted or synced field still has its mapping or registry entry.
- Verify that sensitive fields still store through the protected path.

**Threading:**
- If the fix moved work off the main thread or actor, verify that data-store access did not follow it.
- If the fix added a task or async hop, verify that no non-sendable model objects cross the boundary.
- If the fix added `await`, verify that callers handle the new asynchrony.

**Persistence and sync:**
- If the fix changed how a model saves, verify that code still uses the designated save path instead of a direct write.
- If the fix changed a field, verify that the sync mapping exists and has the correct protection.
- If the fix changed conflict resolution, verify that the strategy remains appropriate.

**Control flow:**
- If the fix added an early return, check what code below it no longer runs and verify that skipped code is not needed.
- If the fix changed a guard or condition, check which cases now take the other branch.
- If the fix changed error handling, check what errors used to propagate that no longer do.

### Step 3: Identify Adjacent User Flows

Fixes cascade when you retest only the original symptom. A fix for one bug can create an infinite loop elsewhere. Fixing that loop can leave stuck pending state that causes UI flicker.

For the subsystem your fix touches, list all user-facing flows that pass through it, not only the broken flow. Use a table like this and add your own subsystems:

| If you touched... | Also verify these flows |
|---|---|
| Sync / replication | Import then sync, reset then sync, derived values after sync, sync status UI, no infinite loop (watch status for 30s) |
| Import pipeline | Totals correct after import, no duplicate records, sync triggers correctly, search works on imported data |
| Reset / wipe | Sync state clears, re-import works, no orphaned records, no crash on next launch |
| Financial or aggregate calculations | Every account/record type shows the right total, dependent summaries and exports match |
| Schema or model changes | Field mapping exists, round trip through the backend works, existing data migrates, sync does not drop the field |
| Dedup / merge | No sync loop, discarded record cached state handled, derived values recalculated on survivor, children re-parented |
| Sharing / multi-user | Owner and member both see data, permission changes propagate, invite flow completes |

For each adjacent flow, trace the code path and confirm that it still works. Do not assume unchanged code is safe. Unchanged code (such as a framework retry) can enter a sync loop when it reacts to state left by changed code.

Check specifically for state pollution. Verify whether your fix leaves flags, cached records, pending operations, or session guards that a later operation can misinterpret. For example, a pending save without a cached counterpart can cause a framework to retry forever.

### Step 3.5: Code Deletion Verification

If the fix or refactor deleted more than about 50 lines of view or feature code, complete this step. Consolidations can leave services working and entry points present while the user-facing flow changes or disappears.

1. **User capability:** Identify what a user could do before that is now missing.
2. **Alternative path:** Trace the full user journey through any replacement path to confirm task completion.
3. **Extra steps:** Document any UX regression, such as one click becoming three clicks plus a sheet.
4. **Test coverage:** If the surviving path lacks tests, add a smoke test for the end-to-end flow.

If `git diff --stat` shows more than 50 deletions in view files, run this step even when the change looks small.

### Step 4: Build With Zero Warnings and Run Impacted Tests

First, build every platform that the project targets and read all compiler warnings. Do not ignore warnings in untouched files. Deprecation warnings can cause crashes, conversion warnings can corrupt data, and concurrency warnings become hard errors in newer language modes.

```bash
# Example: build each target platform and list unique warnings
xcodebuild -project App.xcodeproj -scheme App -destination 'platform=iOS Simulator,name=iPhone 15' build 2>&1 | grep "warning:" | sort -u
xcodebuild -project App.xcodeproj -scheme App -destination 'platform=macOS' build 2>&1 | grep "warning:" | sort -u
```

If warnings exist, fix them and list each one under a "Compiler Warnings" section of the report.

Next, run impacted tests. Run tests for every blast-radius path and adjacent flow from Step 3. Do not run only the original bug test.

```
# Fix was in a service: run that service's tests
xcodebuild test ... -only-testing:AppTests/ServiceTests

# Fix touched sync: also run the sync tests
xcodebuild test ... -only-testing:AppTests/SyncTests

# Fix changed a model: run the model tests
xcodebuild test ... -only-testing:AppTests/ModelTests
```

If no test suite exists for a blast radius path, record it as a gap and verify the path by reading the code.

### Step 5: Report

```
## Post-Fix Regression Trace

### Fix applied
[one-line summary of the fix, with file:line]

### Blast radius
- [path 1]: [file:line] - [status: clean | concern | regression]
- [path 2]: [file:line] - [status]

### Adjacent flows checked
- [flow name]: [status: verified | concern | broken]
  - [what was checked and how]

### State pollution check
- Flags/guards introduced: [list any new flags, session guards, caches]
- Pending operations: [does the fix leave state that survives beyond the immediate operation?]
- Cleanup paths: [are flags reset on wipe, logout, relaunch?]

### Code deletion verification (if >50 lines deleted)
- Lines deleted: [count from git diff --stat]
- Capabilities removed from user perspective: [list or "None - internal refactor only"]
- Surviving path verified: [yes/no - did you trace the full user journey?]
- Test coverage for surviving path: [existing tests | new tests added | NO TESTS - gap]

### Tests run
- [test suite]: [pass/fail count]

### Secondary issues found
- [issue description, or "None"]

### Verdict
[CLEAN - fix is verified | BLOCKED - secondary issues must be fixed first]

### Release status (CLEAN verdicts only)
- Fix commits in this session: [count]
- Same-subsystem fixes in the last 24h: [count] - if 3 or more, stop and reconsider the approach
- A clean verdict means the fix is verified. It does not authorize a release or build; that needs the user's explicit go-ahead and your normal release checks.
```

### Step 6: If Secondary Issues Are Found

If the second trace finds a regression, follow these steps:

1. **Fix the regression immediately.** Do not defer it or open a ticket, because that leaves a known break in place.
2. After you fix it, run this trace again on the secondary fix, including Step 3 (adjacent flows).
3. Repeat until the trace returns a CLEAN verdict.

Each secondary fix usually has a smaller blast radius than the previous one. If you reach a third cycle, reconsider the original fix approach.

**Two-fix rule:** If one debug session produces two or more secondary fixes, stop before you commit. Re-read the original fix and check whether you are treating the root cause or patching symptoms. A chain of fixes that each patch a previous side effect usually indicates an unaddressed root cause, such as a schema or configuration gap. Fix the root cause once instead of patching downstream symptoms.

## Step 7: Capture as Tests

After a CLEAN verdict, run the `debug-test-capture` skill. Your debug session produced a reproduction case, a root cause, and a verified fix. The session is complete only when a passing regression test exists.

For secondary issues found in Step 3, also write tests for the adjacent flow that would have broken. For example, if a sync loop was a secondary issue, write a test that imports data, runs sync, and asserts that sync terminates. These adjacent-flow tests prevent future fix cascades.

## What Not to Do

- Do not skip this trace because the fix looks safe. Fixes that look safe often ship unexamined side effects.
- Do not only re-run the original reproduction case. The original verification gate checks that case; this trace checks untested paths.
- Do not skim the diff and assume it works. Trace the callers and read the code.
- Do not run only the directly related test suite. Run adjacent test suites too.
