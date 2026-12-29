---
name: swift-concurrency
description: >-
  Diagnose Swift Concurrency issues, refactor callback-based code to async/await, and guide Swift 6 migration. Use when working with tasks, actors, @MainActor, Sendable, data races, thread safety, or concurrency-related compiler and linter warnings.
---
# Swift Concurrency

## Fast Path

Before you propose a fix, complete these steps:

1. Analyze `Package.swift` or `.pbxproj` to determine the Swift language mode, strict concurrency level, default isolation, and upcoming features. Complete this step for all concurrency tasks, not only for migration work.
2. Capture the exact diagnostic and the offending symbol.
3. Determine the isolation boundary: `@MainActor`, a custom actor, actor instance isolation, or `nonisolated`.
4. Confirm whether the code is UI-bound or runs off the main actor.
5. When you spawn an unstructured task, inspect its synchronous prefix (all code before the first `await`):
   - If the prefix needs main-actor access, start the task on `@MainActor`.
   - If the prefix does not need main-actor access, use `Task { @concurrent in ... }` and hop back with `MainActor.run` after the suspension.
   - If a trivial non-main line (such as `print`) precedes main-actor work in the same prefix, do not use `@concurrent`.
6. For delayed retries, timers, and backoff tasks, separate the wait from the UI mutation. Run the sleep off the main actor even when the final state update runs on the main actor.

These project settings change concurrency behavior:

| Setting | SwiftPM (`Package.swift`) | Xcode (`.pbxproj`) |
|---|---|---|
| Language mode | `swiftLanguageModes` (tools 6.0+; `swiftLanguageVersions` is deprecated) or `-swift-version` (`// swift-tools-version:` is not a reliable proxy) | Swift Language Version |
| Strict concurrency | `.enableExperimentalFeature("StrictConcurrency=targeted")` | `SWIFT_STRICT_CONCURRENCY` |
| Default isolation | `.defaultIsolation(MainActor.self)` | `SWIFT_DEFAULT_ACTOR_ISOLATION` |
| Upcoming features | `.enableUpcomingFeature("NonisolatedNonsendingByDefault")` | `SWIFT_UPCOMING_FEATURE_*` |
| Approachable Concurrency | N/A (use individual upcoming features) | `SWIFT_APPROACHABLE_CONCURRENCY` |

> **Xcode 26 and later**: New projects in Xcode 26 often enable `SWIFT_DEFAULT_ACTOR_ISOLATION = MainActor` and `SWIFT_APPROACHABLE_CONCURRENCY = YES` by default. Treat these values as likely defaults for new projects, not as confirmed settings.

If any of these settings are unknown, ask the developer to confirm them before you give migration-sensitive guidance. Do not guess, even for new projects.

Follow these guardrails:

- Do not recommend `@MainActor` as a blanket fix. Justify why the code is truly UI-bound.
- Use structured concurrency instead of unstructured tasks. Use `Task.detached` only with a clear reason.
- If you recommend `@preconcurrency`, `@unchecked Sendable`, or `nonisolated(unsafe)`, require a documented safety invariant and a follow-up removal plan.
- Select the smallest safe change. Do not refactor unrelated architecture during migration.
- Use course references only for deeper learning when they clearly answer the developer's question.

## Quick Fix Mode

Use Quick Fix Mode when all of these conditions are true:

- The issue is localized to one file or one type.
- The isolation boundary is clear.
- You can explain the fix in 1-2 behavior-preserving steps.

Skip Quick Fix Mode when any of these conditions are true:

- The build settings or default isolation are unknown.
- The issue crosses module boundaries or changes public API behavior.
- The likely fix depends on unsafe escape hatches.

## Common Diagnostics

| Diagnostic | First check | Smallest safe fix | Escalate to |
|---|---|---|---|
| `Main actor-isolated ... cannot be used from a nonisolated context` | Is this truly UI-bound? | Isolate the caller to `@MainActor` or use `await MainActor.run { ... }` only when main-actor ownership is correct. | `references/actors.md`, `references/threading.md` |
| `Actor-isolated type does not conform to protocol` | Must the requirement run on the actor? | Prefer isolated conformance (e.g., `extension Foo: @MainActor SomeProtocol`); use `nonisolated` only for truly nonisolated requirements. | `references/actors.md` |
| `Sending value of non-Sendable type ... risks causing data races` | What isolation boundary is being crossed? | Keep access inside one actor, or convert the transferred value to an immutable/value type. | `references/sendable.md`, `references/threading.md` |
| `SwiftLint async_without_await` | Is `async` actually required by protocol, override, or `@concurrent`? | Remove `async`, or use a narrow suppression with rationale. Never add fake awaits. | `references/linting.md` |
| `wait(...) is unavailable from asynchronous contexts` | Is this legacy XCTest async waiting? | Replace with `await fulfillment(of:)` or Swift Testing equivalents. | `references/testing.md` |
| Core Data concurrency warnings | Are `NSManagedObject` instances crossing contexts or actors? | Pass `NSManagedObjectID` or map to a Sendable value type. | `references/core-data.md` |
| `@Observable` isolation or Sendable errors | Is the `@Observable` class annotated with the correct actor? | Add `@MainActor` for UI state; pass Sendable snapshots across boundaries. | `references/observation.md` |
| `unstructured throwing task ... is not used` (Swift 6.4, `NoUseUnstructuredThrowingTask`) | Would anyone notice if this work failed? | Handle the error inside the task, or keep the `Task` and await it. Write `_ = Task { ... }` only when losing the error is intended. | `references/tasks.md` |
| `Thread.current` unavailable from asynchronous contexts | Are you debugging by thread instead of isolation? | Reason in terms of isolation and use Instruments/debugger instead. | `references/threading.md` |
| SwiftLint concurrency-related warnings | Which specific lint rule triggered? | Use `references/linting.md` for rule intent and preferred fixes; avoid dummy awaits. | `references/linting.md` |
| `... cannot satisfy conformance requirement for a 'Sendable' type parameter` (`SendableMetatype`) | Does the conformance carry global-actor isolation? | Remove actor isolation from the conformance, or avoid passing the metatype across isolation boundaries. See `SendableMetatype` section in `references/actors.md`. | `references/actors.md` |

## When Quick Fixes Fail

If quick fixes fail, follow these steps:

1. Gather the project settings if you have not already confirmed them.
2. Re-evaluate which isolation boundaries the type crosses.
3. Open the matching reference file for a deeper fix.
4. If the fix can change behavior, document the invariant and add verification steps.

## Smallest Safe Fixes

Select changes that preserve behavior while satisfying data-race safety:

- **UI-bound state**: Isolate the type or member to `@MainActor`.
- **Shared mutable state**: Move the state behind an `actor`, or use `@MainActor` only if the UI owns the state.
- **Background work**: When work must hop off caller isolation, use an `async` API marked `@concurrent`. When work can safely inherit caller isolation, use `nonisolated` without `@concurrent`.
- **Task isolation**: Match the entry isolation of a `Task` to its synchronous prefix. If nothing before the first `await` needs `@MainActor`, use `Task { @concurrent in ... }` and hop back with `await MainActor.run { ... }`. If the prefix mixes a trivial non-main line with main-actor work, keep `@MainActor` because one extra hop costs more.
- **Sendability issues**: Use immutable values and explicit boundaries instead of `@unchecked Sendable`.

## Concurrency Tool Selection

| Need | Tool | Key Guidance |
|---|---|---|
| Single async operation | `async/await` | Default choice for sequential async work |
| Fixed parallel operations | `async let` | Known count at compile time; auto-canceled on throw |
| Dynamic parallel operations | `withTaskGroup` | Unknown count; structured — awaits children on scope exit, cancels them on throw or `cancelAll()` |
| Sync → async bridge | `Task { }` | Inherits actor context; use `Task.detached` only with a documented reason |
| Shared mutable state | `actor` | Prefer over locks/queues; keep isolated sections small |
| UI-bound state | `@MainActor` | Only for truly UI-related code; justify isolation |

### Common Scenarios

**Network request with UI update**
```swift
Task { @concurrent in
    let data = try await fetchData()
    await MainActor.run { self.updateUI(with: data) }
}
```

**Processing array items in parallel**
```swift
await withTaskGroup(of: ProcessedItem.self) { group in
    for item in items {
        group.addTask { await process(item) }
    }
    for await result in group {
        results.append(result)
    }
}
```

## Task entry isolation

Match the entry isolation of a `Task` to its synchronous prefix (all code from `{` to the first `await`).

- If anything in that prefix needs `@MainActor`, keep the inherited `@MainActor` start.
- If nothing in that prefix needs `@MainActor`, use `Task { @concurrent in ... }` and hop back only for UI-owned mutation.

```swift
// ❌ Synchronous prefix is empty; first work hops away
Task {
    await hopToOtherIsolationDomain()
}

// ❌ Synchronous prefix is only `print` (trivial, non-main); first await hops away
Task {
    print("Also not main-thread-bound")
    await hopToOtherIsolationDomain()
}

// ✅ Start off the main actor, hop back only for UI work
Task { @concurrent in
    await hopToOtherIsolationDomain()
    await MainActor.run { updateUI() }
}

// ✅ Synchronous prefix DOES contain main-actor work — keep inheritance
Task {
    print("debug")              // trivial, non-main — rides along
    self.isLoading = true       // needs @MainActor, before any await
    await fetchData()
}
```

## Swift 6 Migration Quick Guide

Swift 6 introduces these key changes:

- Strict concurrency checking is enabled by default.
- The compiler enforces complete data-race safety at compile time.
- Boundaries enforce `Sendable` requirements.
- All async boundaries require isolation checking.

### Migration Validation Loop

Apply this cycle for each migration change:

1. **Build**: Run `swift build` or an Xcode build to surface new diagnostics.
2. **Fix**: Resolve one category of error at a time (for example, all `Sendable` issues first).
3. **Rebuild**: Confirm that the fix compiles cleanly before you continue.
4. **Test**: Run the test suite (`swift test` or Cmd+U) to catch regressions.
5. **Proceed**: Move to the next file or module only after you resolve all diagnostics.

If a fix introduces new warnings, resolve them before you continue. Do not batch multiple unrelated fixes into one commit; keep commits small and reviewable.

For detailed migration steps, see `references/migration.md`.

## Reference Router

Open the smallest reference file that matches the question:

- Foundations
  - `references/async-await-basics.md` — async/await syntax, execution order, async let, URLSession patterns
  - `references/tasks.md` — Task lifecycle, cancellation, priorities, task groups, structured vs unstructured
  - `references/actors.md` — Actor isolation, @MainActor, global actors, reentrancy, custom executors, Mutex
  - `references/sendable.md` — Sendable conformance, value/reference types, @unchecked, region isolation
  - `references/threading.md` — Execution model, suspension points, Swift 6.2 isolation behavior
- Streams
  - `references/async-sequences.md` — AsyncSequence, AsyncStream, when to use vs regular async methods
  - `references/async-algorithms.md` — Debounce, throttle, merge, combineLatest, channels, timers
- Applied topics
  - `references/testing.md` — Swift Testing first, XCTest fallback, leak checks
  - `references/performance.md` — Profiling with Instruments, reducing suspension points, execution strategies
  - `references/memory-management.md` — Retain cycles in tasks, memory safety patterns
  - `references/core-data.md` — NSManagedObject sendability, custom executors, isolation conflicts
  - `references/observation.md` — @Observable with @MainActor, cross-isolation access, Sendable constraints
- Migration and tooling
  - `references/swift-6-3-6-4.md` — What Swift 6.3 and 6.4 (Xcode 27) changed: cancellation shields, `await` in `defer`, `Continuation`, `~Sendable`, `weak let`, with the OS each needs
  - `references/migration.md` — Swift 6 migration strategy, closure-to-async conversion, @preconcurrency, FRP migration
  - `references/linting.md` — Concurrency-focused lint rules and SwiftLint `async_without_await`
- Glossary
  - `references/glossary.md` — Quick definitions of core concurrency terms

## Verification Checklist

When you change concurrency code, follow these steps:

1. Re-check build settings before you interpret diagnostics.
2. Build and clear one category of errors before you continue. Do not batch unrelated fixes into the same change.
3. Run tests, especially actor-sensitive, lifetime-sensitive, and cancellation-sensitive tests.
4. Use Instruments for performance claims instead of guessing. See `references/performance.md`.
5. Verify deallocation and cancellation behavior for long-lived tasks.
6. Check `Task.isCancelled` in long-running operations.
7. Never use semaphores or ad hoc locking in async contexts when actor isolation or `Mutex` expresses ownership more safely.
8. Never block the main actor while waiting for async work. Make the caller `async` instead. `DispatchSemaphore.wait()` on a `Task { }` deadlocks because the task inherits `@MainActor`. `Task { @concurrent in }` avoids the deadlock but still freezes `@MainActor`.
9. Resume every continuation exactly once on every callback path. A second `resume` traps with `SWIFT TASK CONTINUATION MISUSE`, and a missing `resume` hangs the caller. See `references/migration.md`.

---

**Note**: This skill is based on the [Swift Concurrency Course](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=skill-footer) by Antoine van der Lee.
