---
name: debug-test-capture
description: >-
  Convert a completed debug session into permanent regression tests. Use immediately after a bug fix is verified or committed, after a post-fix regression trace passes, after a trace-based debug workflow passes its final gate, or when the user asks to write regression tests for a fix. Captures the reproduction case, root cause, and verified fix as regression, boundary, and invariant tests while the debug context is still available.
---

# Debug to Test Capture

Every completed debug session contains the exact information needed to write a test: a reproduction case, a root cause, and a verified fix. This skill converts that context into a permanent regression guard before the session ends. Without a test, a bug can recur because nothing else records why the code works this way.

## When This Runs

Run this skill after a debug session completes, specifically when one of these events occurs:

- A post-fix regression trace returns a clean verdict.
- The final verification gate of a debug workflow passes.
- A debug workflow marks an issue as resolved.
- You commit any bug fix.

If you finished debugging and have not run this skill, the debug session is incomplete.

## Step 1: Extract the test signal from the debug session

Review the debug work and extract these five items:

1. **The trigger**: identify the user action or system state that caused the bug. This becomes the arrange phase.
2. **The root cause**: identify what was wrong. This defines what the test must assert against.
3. **The divergence point**: identify where actual behavior differed from expected behavior. This becomes the assertion.
4. **The fix**: identify what changed. This defines the condition that the test must verify.
5. **The blast radius**: identify adjacent paths checked during the regression trace. Any path without existing tests is a test candidate.

## Step 2: Decide test type and location

Place the test next to existing tests for that module. Follow the naming and layout conventions of the project. If a test file for the module exists, add the test to it. If no test file exists, create one that matches neighboring test files. Inspect two or three nearby test files first so the new file matches the project style.

### Test framework

Use the current test framework of the project. The example below uses Swift Testing, and XCTest or other frameworks map identically. A suite maps to a test class, `@Test` to a test method, and `#expect` to an assertion.

```swift
import Testing
@testable import MyApp

@Suite("Description of what's being tested")
struct FeatureTests {
    @Test("Bug description - regression test for [root cause]")
    func specificBehavior() async throws {
        // arrange: reproduce the conditions that triggered the bug
        // act: perform the operation that was broken
        // assert: verify the fix holds
    }
}
```

Prefer the newer framework for new tests when the project already uses it. Do not mix styles inside one file.

## Step 3: Write the tests

For each debug session, write at minimum the tests below.

### A. The regression test (mandatory)

Write a test that reproduces the exact bug and verifies the fix. The test must fail if someone reverts the fix.

Name the test descriptively so future developers understand what bug it prevents:

```swift
// GOOD: tells you exactly what went wrong
@Test("Bulk import does not block the main thread with 500+ records")
@Test("Total recalculates after soft-deleting a child item")
@Test("Sync writes the notes field to the encrypted store, not plain fields")

// BAD: vague, doesn't explain the bug
@Test("Import works correctly")
@Test("Total is right")
@Test("Sync works")
```

Follow these rules in the test body:
- Configure the exact conditions that triggered the bug without simplifying them.
- Execute the operation that previously failed.
- Assert the correct behavior rather than only asserting that the operation does not crash.

### B. The boundary test (if applicable)

If the bug involved a threshold, count, or edge case, add tests for these boundaries:

- The value that triggered the bug
- One below the threshold
- One above the threshold
- Zero, empty, and nil cases

### C. The invariant test (if a project rule was violated)

If the bug violated a standing project rule (a documented convention or architectural constraint), write a test that enforces the invariant in the test suite:

| Invariant violated | Example invariant test |
|---|---|
| Money uses a fixed-point type | Assert monetary fields use the decimal type, not floating point |
| Every persisted field is registered for sync | Assert every model field has a registry entry |
| Derived totals stay synchronized | Assert the stored total updates after create, update, and delete |
| Soft deletes | Assert queries exclude deleted records |
| Thread or actor isolation | Assert data access runs on the required actor |
| Single write path | Assert saves pass through the designated coordinator |
| Sensitive fields are protected | Assert sensitive fields use the encrypted storage path |

Check the existing architecture or invariant test suite first, and add only what is missing.

## Step 4: Verify the tests

1. **Run the new tests.** Verify that they pass against the fixed code.
2. **Verify regression value.** Ask whether the test would fail if someone reverted the fix. If not, rewrite the test so it asserts the correct condition. When practical, revert the fix temporarily and verify that the test fails.
3. **Check for flakiness.** If the bug involved timing, make the test deterministic. Use expectations or explicit synchronization instead of sleeps.

## Step 5: Report

```
## Debug Test Capture

### Bug: [one-line summary]
### Root cause: [from the debug session]

### Tests created:
- [TestFile] `testName` - [what it guards against]

### Tests updated:
- [TestFile] `testName` - [what changed and why]

### Coverage gaps noted:
- [any blast radius paths that still lack test coverage]
```

## What Makes a Good Debug-Derived Test

**Good debug tests encode the root cause, not the symptom.**

Incorrect: `#expect(account.total == 100)` checks one specific value and does not encode the rule.

Correct: `#expect(account.total == items.filter(\.isActive).map(\.amount).reduce(0, +))` encodes the rule that the total equals the sum of active items.

**Good debug tests use realistic data volumes.**

If the bug occurs only with 500+ records, use 500+ records in the test. Simplifying to 3 records allows volume-dependent bugs to pass manual and automated checks.

**Good debug tests include comments that link back to the bug.**

```swift
@Test("Batch sync yields to the main actor - regression for the import freeze")
func batchSyncYields() async throws {
    // Bug: hundreds of synchronous encode + notification calls starved the
    // main actor, freezing the UI.
    // Fix: process in batches of 50 with Task.yield() between batches.
    // Root cause: the push loop never suspended.
}
```
