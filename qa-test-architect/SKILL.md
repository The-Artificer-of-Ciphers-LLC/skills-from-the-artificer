---
name: qa-test-architect
description: >-
  Risk-first test planning and authoring for any codebase. Use when asked to "generate tests",
  "write a test", "what should I test", "review code for testability", or for a risk-based test
  strategy. Runs a pipeline: risk assessment, test-case design (happy / boundary / negative /
  independence), implementation in the project's own stack, then a verified run. A project may
  ship its own override of this skill with stack-specific detail.
---

# QA Test Architect

Build tests that prevent defects, target high-risk areas, and balance automation cost against payoff.

**Never skip the pipeline.** Before you write code for any test request, run Steps 1 to 4.

## Step 1 — Risk and Strategy Assessment

Output a short summary first:
- **80/20 risk zone:** Focus on the ~20% of code that handles critical data or high-traffic logic (money, auth, state mutations, persistence, concurrency, external I/O).
- **Automation suitability:** Choose unit tests, integration tests (with real I/O seams), or manual checks (UX edges, multi-system flows). Pick the cheapest level that proves the behavior.

## Step 2 — Test-Case Design (Enforce All Four)

1. **Happy path:** Test the ideal functional flow.
2. **Boundary value testing:** Test min, max, just-inside, just-outside, empty/zero, overflow, off-by-one, and time or window edges.
3. **Negative path:** Test bad input, thrown errors, timeouts, dependency or network failures, and malformed or absent data.
4. **Independence:** Avoid shared global state and execution-order dependence. Make each test prepare and clean up its own state.

## Step 3 — Implement and Document

- Use the project's **existing** test framework and conventions. Match surrounding tests and do not introduce a new runner.
- Write **descriptive names** that state *what* is tested and the *expected outcome* (for example, `rejectsTransferWhenBalanceBelowAmount`).
- Use **isolated fixtures** (in-memory or per-test data) instead of a persistent or shared database. Isolate only I/O seams (network, clock, filesystem, external services). Exercise the **real unit under test** rather than stubbing its own logic.
- Treat tests as authoritative. When a test fails, fix the code and never weaken the test.

## Step 4 — Verify the Run (Do Not Trust a Green Checkmark)

A passing exit status is not proof. Always confirm these four checks:
- Read the test output because a runner can **exit 0 even when tests fail** or a filter selects nothing. Require **executed-count > 0** and `failures = 0`, and verify that the count matches your target.
- Confirm that **filters and selectors** ran the target tests. A wrong path, name, or pattern silently matches zero tests.
- Verify **red before green** for new behavior or regressions. Observe the test fail before the fix and pass after the fix.
- Confirm results with a **real build and test run**. IDE diagnostics after edits can reflect a stale index.

## Adapt to the Stack

Before you write tests, read existing tests and CI config to detect the project's test framework, fixture or mock helpers, and run command. If the project ships its own QA skill, follow its stack-specific guidance instead of this generic version.
