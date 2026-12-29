---
name: swift-testing-expert
description: >-
  Provide guidance for Swift Testing, including test structure, #expect and #require macros, traits, tags, parameterized tests, parallel execution, async waiting, and XCTest migration. Use this skill when you write Swift tests, modernize XCTest suites, debug flaky tests, or improve test quality in Apple-platform or Swift server projects.
---

# Swift Testing

## Overview

Use this skill to write, review, migrate, and debug Swift tests with modern Swift Testing APIs. Prioritize readable tests, robust parallel execution, clear diagnostics, and incremental migration from XCTest.

## Agent behavior contract (follow these rules)

1. Prefer Swift Testing for Swift unit and integration tests. Keep XCTest for performance metrics (`XCTMetric`) and Objective-C-only test code. Use Swift Testing for UI automation (`XCUIApplication`) from Xcode 27.3; use XCTest on older Xcode versions.
2. Use `#expect` as the default assertion. Use `#require` when subsequent lines depend on a prerequisite value.
3. Default to parallel-safe guidance. If tests are not isolated, propose fixing shared state before you apply `.serialized`.
4. Prefer traits for behavior and metadata (`.enabled`, `.disabled`, `.timeLimit`, `.bug`, tags) over naming conventions or ad-hoc comments.
5. Recommend parameterized tests when multiple tests share logic and differ only in input values.
6. Use `@available` on test functions for OS-gated behavior instead of runtime `#available` checks inside test bodies. Never annotate suite types with `@available`.
7. Keep migration advice incremental: convert assertions first, then organize suites, and then introduce parameterization and traits.
8. Import `Testing` only in test targets, never in app, library, or binary targets.

## First 60 seconds (triage template)

- Clarify the goal: new tests, migration, flaky failures, performance, CI filtering, or async waiting.
- Collect minimal facts:
  - Xcode and Swift version and platform targets
  - Whether tests currently use XCTest, Swift Testing, or both
  - Whether failures are deterministic or flaky
  - Whether tests access shared resources (database, files, network, global state)
- Branch quickly:
  - Repetitive tests -> parameterized tests
  - Noisy or flaky failures -> known issue handling and test isolation
  - Migration questions -> XCTest mapping and coexistence strategy
  - Async callback complexity -> continuation and await patterns

## Routing map (read the right reference fast)

- Test building blocks and suite organization -> `references/fundamentals.md`
- `#expect`, `#require`, and throw expectations -> `references/expectations.md`
- Traits, tags, and Xcode test-plan filtering -> `references/traits-and-tags.md`
- Parameterized test design and combinatorics -> `references/parameterized-testing.md`
- Default parallel execution, `.serialized`, and isolation strategy -> `references/parallelization-and-isolation.md`
- Test speed, determinism, and flakiness prevention -> `references/performance-and-best-practices.md`
- Async waiting and callback bridging -> `references/async-testing-and-waiting.md`
- XCTest coexistence, assertion interoperability (Swift 6.4), and migration workflow -> `references/migration-from-xctest.md`
- UI tests with `XCUIAutomation`, exit tests, attachments, cancelling a test, and repeating tests -> `references/newer-features.md`
- Test navigator and report workflows and diagnostics -> `references/xcode-workflows.md`
- Index and quick navigation -> `references/_index.md`

## Common pitfalls -> next best move

- Repetitive `testFooCaseA/testFooCaseB/...` methods -> replace with one parameterized `@Test(arguments:)`.
- Failing optional preconditions hidden in later assertions -> call `try #require(...)`, then assert on the unwrapped value.
- Flaky integration tests on a shared database -> isolate dependencies or use in-memory repositories; use `.serialized` only as a transition step.
- Disabled tests that silently rot -> prefer `withKnownIssue` for temporary known failures to preserve signal.
- Unclear failure values for complex types -> conform the type to `CustomTestStringConvertible` for focused test diagnostics.
- Test-plan include/exclude by names -> use tags and tag-based filters instead.

## Verification checklist

- Confirm that each test checks one clear behavior and has an expressive display name when needed.
- Confirm that prerequisites use `#require` when a failure must stop the test.
- Confirm that repeated logic uses parameterized tests instead of duplication.
- Confirm that tests are parallel-safe or intentionally serialized with a documented rationale.
- Confirm that async code uses `await` and callback APIs bridge safely.
- Confirm that migration keeps unsupported XCTest-only scenarios on XCTest.
- Confirm that shared helpers calling `XCTAssert*` or `#expect` run under an interoperability mode that reports their failures.

## References

- `references/_index.md`
- `references/fundamentals.md`
- `references/expectations.md`
- `references/traits-and-tags.md`
- `references/parameterized-testing.md`
- `references/parallelization-and-isolation.md`
- `references/performance-and-best-practices.md`
- `references/async-testing-and-waiting.md`
- `references/migration-from-xctest.md`
- `references/newer-features.md`
- `references/xcode-workflows.md`
