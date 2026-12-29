---
name: test-first-bugfix
description: >-
  Reproduce a bug with a failing test before you fix it. Use this skill whenever the user reports
  a bug, describes unexpected behavior, says something is broken, mentions a regression, or asks
  you to fix an error. Triggers include "this is broken", "X doesn't work", "there's a bug in",
  "getting an error when", "it used to work but now", and "failing on". Even when the user says
  "just fix it" or "quick fix", use this skill to catch regressions and prove the fix works. Do not
  skip this skill because the bug seems obvious or simple.
---

# Test-First Bug Fixing

When a user reports a bug, do not jump straight to reading code and patching it. A fix without a reproduction test cannot prove that the fix works or prevent the bug from returning. Follow this sequence: **understand, reproduce, fix, prove**.

## Progress Checklist

- [ ] 1. Bug understood: expected vs. actual stated, likely area identified
- [ ] 2. Test setup studied: framework, conventions, and helpers found
- [ ] 3. Reproduction test written and **seen failing**, output shown to the user
- [ ] 4. Fix applied (subagents raced only when more than one credible strategy exists)
- [ ] 5. Winner picked: repro passes, nothing else broke, smallest root-cause fix
- [ ] 6. Final verification in the main tree: repro and broader suite green, shown to the user
- [ ] Regression patterns checked: incomplete enumeration, partial fix across call sites, silent fallthrough, stale test encoding the bug

## The Sequence

### 1. Understand the Bug

Before you touch any code, verify that you understand what is broken:

- Ask clarifying questions if the report is ambiguous.
- Identify the expected behavior and the actual behavior.
- Record any error messages, stack traces, or reproduction steps that the user provided.
- Identify which part of the codebase is likely involved, without starting to fix it yet.

### 2. Study the Test Setup

Before you write the reproduction test, study how this project tests code:

- Locate the test framework and configuration (such as `jest.config`, `vitest.config`, `pytest.ini`, `Package.swift` test targets, or `.test.` / `.spec.` / `_test.` files).
- Read 2 or 3 existing tests near the bug area to learn patterns, conventions, and helpers.
- Identify any mocks, fixtures, or test databases that you need.
- Check for existing test utilities, custom matchers, or shared setup to reuse.

Following project conventions ensures that the team will maintain the test.

### 3. Write the Reproduction Test

Write a test that **fails right now** because of the bug.

Follow these guidelines:
- Keep the test minimal so it tests only the broken behavior.
- Name it descriptively so the bug is clear from the name (for example, `test_login_fails_when_email_has_plus_sign`, not `test_login_bug`).
- Place it in the appropriate existing test file; create a new file only when necessary.
- Use `beforeEach`/`afterEach` (or `before`/`after`) hooks for setup and cleanup instead of inline `try/finally` blocks. For Node.js `node:test`, use `describe` with `before`/`after` or `beforeEach`/`afterEach` hooks.

After you write the test, **run it and confirm that it fails**. Show the failing output to the user. If the test passes, the reproduction is wrong and you must fix the test before you proceed.

Do not move to Step 4 until you have a failing test that the user can see.

### 4. Fix It (Race Subagents Only When the Fix Is Open)

Evaluate how open the fix is before you run parallel attempts:

- **One obvious fix** (a missing case, a wrong constant, or an off-by-one error): apply it yourself, run the reproduction test, and go to Step 6.
- **Two or more credible strategies**: spawn 2 or 3 subagents in parallel, one per strategy, each in its own git worktree. In Claude Code, use the `Agent` tool with `isolation: "worktree"`; elsewhere, use `git worktree add` with one subagent per worktree. Without subagents, try strategies sequentially on separate branches. A fix is valid only if it passes the reproduction test.

Give each subagent this prompt structure:

```
You are fixing a bug. Here is the context:

**Bug description**: [what the user reported]
**Reproduction test**: [path to the test file, and the specific test name]
**Test command**: [exact command to run just this test]
**Fix strategy**: [the specific approach this subagent should try]

Your job:
1. Read the reproduction test to understand what's expected
2. Read the relevant source code
3. Apply your fix strategy
4. Run the reproduction test — it must pass
5. Run the full test suite in the affected area — nothing else should break
6. If your fix works, save your changes. If not, explain why this strategy didn't work.

IMPORTANT: Do not modify the reproduction test. The test defines the contract. Fix the code, not the test.
```

**Choose distinct fix strategies**, for example:
- Strategy A: Fix the immediate cause in the specific function.
- Strategy B: Fix the root cause by refactoring the underlying logic.
- Strategy C: Fix at a different layer (such as input validation or data transformation).

### 5. Pick the Winner

If you raced subagents, evaluate their results. For a direct fix, apply these same three checks to your change:

1. **Did the reproduction test pass?** If it does not pass, the fix failed.
2. **Did any other tests break?** Reject any fix that introduces regressions.
3. **Code quality:** Among passing fixes, select the fix that:
   - Makes the smallest change
   - Fixes the root cause instead of masking it
   - Is easiest to understand
   - Avoids unnecessary complexity

Apply the winning fix to the main working tree. If multiple fixes passed, briefly tell the user which approaches worked and why you chose the winner.

### 6. Final Verification

After you apply the winning fix:

1. Run the reproduction test in the main tree and confirm that it passes.
2. Run the broader test suite to catch any integration issues.
3. Show the passing test output to the user.

Only after these checks pass, report the bug as fixed and explain what changed and why.

## Regression Patterns to Watch For

When you investigate a bug, check whether it matches one of these regression patterns. If it does, fix the pattern instead of only the symptom.

### Incomplete Enumeration

A Set, enum, or array of recognized values is missing entries. Rationale: `INFRA_ERROR_CODES` had 6 errno codes but missed `EAGAIN`, a common resource exhaustion error, because the author did not enumerate all POSIX resource exhaustion codes.

**How to detect:** When X is unhandled or treated incorrectly, check any hardcoded list for X. Also check what other values are missing.

**How to prevent:**
- Assert **membership of each known value individually** instead of asserting exact Set size (`assert.equal(set.size, 6)` breaks when you add an entry).
- Consider adding a static-check guard test that scans the complete domain (for example, all resource-related POSIX errno names).
- When you add a value to a Set or enum, list the complete taxonomy to find any other missing values.

### Partial Fix Across Call Sites

A fix applies to some call sites but misses others. Rationale: `LC_ALL=C` was added to 2 git exec calls while 12 others kept using the system locale.

**How to detect:** When a prior fix exists for the same bug class, use `grep` to find all matching call sites. Fix every site, not only the reported one.

**How to prevent:**
- After you apply a fix, write a **static-check guard test** that scans source files for unprotected call sites. For example, verify that every `execFileSync` git call includes `GIT_NO_PROMPT_ENV`.
- Guard tests fail CI automatically when a new call site lacks protection.

### Silent Fallthrough

A function handles known cases but lacks a handler for a new case, so it falls through to a default with wrong behavior. Rationale: `deriveState` handled `complete`, `pre-planning`, and `executing`, so `needs-discussion` fell through to auto-mode dispatch and looped.

**How to detect:** When X gets stuck or Y loops forever, inspect switch and if-else chains. Look for missing `else` branches, missing `default` cases, or early returns.

**How to prevent:**
- Prefer exhaustive pattern matching (in TypeScript, `satisfies Record<Phase, Handler>`).
- Add `default: throw new Error("unhandled case")` to switch statements.
- When you add a new enum value, inspect every switch and if-else statement that matches on that enum.

### Stale Test Encoding Buggy Behavior

An existing test asserts the wrong behavior because it was written to match the bug instead of the spec. Rationale: a test asserted `getApiKey("unknown")` returned `undefined` when the spec required throwing.

**How to detect:** Read existing tests in the bug area. If a test asserts the buggy behavior, treat the test as wrong.

**How to prevent:**
- Write tests from the spec and requirements rather than from existing code.
- Question any test assertion that validates surprising behavior.

## Pre-Push and CI Pitfalls (Node / TypeScript Projects)

Project-specific Node/TypeScript checks (local pre-push checks, `node:test` `t.after()`, stale-base PRs, template-literal indentation, and top-level `await` races) are in [`references/node-test-pitfalls.md`](references/node-test-pitfalls.md). Read that file before you push test changes in a Node/TypeScript repo; skip it for other stacks.

## Edge Cases

- **"The bug is in untested code":** Add the first test for that area and follow existing project test patterns.
- **"I cannot reproduce it with a test":** Some bugs (such as race conditions, environment issues, or UI rendering) are hard to automate. After a reasonable attempt, tell the user and ask how to proceed instead of skipping the test silently.
- **"The user says just fix it, skip the test":** Acknowledge their request and explain briefly that the test prevents the bug from returning. If they still insist on skipping, follow their instruction and suggest adding the test after the fix.
- **"Multiple bugs in one report":** Treat each bug separately. Write a reproduction test for each bug and fix them one at a time.
