# Linting & Concurrency

Use this reference when:

- SwiftLint flags `async_without_await` or other concurrency warnings.
- You must decide whether to suppress, fix, or reconfigure a concurrency lint rule.

Skip this file if:

- The issue is a compiler diagnostic, not a lint rule. Use `actors.md`, `sendable.md`, or `threading.md`.

## Contents

- [SwiftLint Concurrency Rules Overview](#swiftlint-concurrency-rules-overview)
- [SwiftLint: `async_without_await`](#swiftlint-async_without_await)
- [Compiler Warnings: Sendable & Isolation](#compiler-warnings-sendable-isolation)
- [Suppression Strategies](#suppression-strategies)

## SwiftLint Concurrency Rules Overview

SwiftLint provides several rules for `async`/`await` and concurrency patterns. Knowing when to fix or suppress a rule is critical.

| Rule | Default | Purpose |
|------|---------|---------|
| `async_without_await` | warning | Flags `async` functions that never await |
| `unowned_variable_capture` | warning | Warns about `unowned` in closures (risky in async) |
| `class_delegate_protocol` | warning | Ensures delegates are class-bound (`AnyObject`) |
| `weak_delegate` | warning | Warns that delegates should be weak to avoid retain cycles |

## SwiftLint: `async_without_await`

- **Intent**: A declaration must not be `async` if it never awaits.
- **Never fix with fake suspension**: Do not insert `await Task.yield()` or `await Task { ... }.value`. They mask the real issue and add meaningless suspension points.
- **Legitimate `Task.yield()`**: Use `Task.yield()` in tests or scheduling control when you truly need a yield, not as a lint workaround.

### Diagnose why the declaration is `async`

1. **Protocol requirement**: The protocol method or property is `async`.
2. **Override requirement**: The base class API is `async`.
3. **`@concurrent` requirement**: The declaration stays `async` even without `await`.
4. **Accidental or legacy `async`**: No caller needs async semantics.

### Preferred fixes (in order)

1. Remove `async` and update call sites when no caller needs async semantics.
2. If a protocol, override, or `@concurrent` requires `async`:
   - Re-evaluate the upstream API if you own it to see if it can be non-async.
   - If you cannot change the upstream API, keep `async` and narrowly suppress the rule where appropriate (common for mocks, stubs, and overrides).

### Suppression examples (keep scope tight)

```swift
// swiftlint:disable:next async_without_await
func fetch() async { perform() }

// For a block:
// swiftlint:disable async_without_await
func makeMock() async { perform() }
// swiftlint:enable async_without_await
```

### Quick checklist

- [ ] Confirm whether `async` is required by a protocol, override, or `@concurrent`.
- [ ] If not required, remove `async` and update callers.
- [ ] If required, prefer localized suppression over dummy awaits.
- [ ] Avoid adding new suspension points without intent.

## Compiler Warnings: Sendable & Isolation

The Swift compiler generates concurrency warnings based on the strict concurrency checking level.

### Common Warning Patterns

**"Capture of non-sendable type"**

```swift
// Warning: Capture of 'self' with non-sendable type 'MyClass' in a `@Sendable` closure
Task {
    self.doWork() // 'self' is non-Sendable
}
```

**Fixes (in order of preference):**

1. Make the type `Sendable` if it is truly thread-safe.
2. Use `@MainActor` isolation if the type is UI-related.
3. Capture only `Sendable` values instead of `self`.
4. Use `@unchecked Sendable` with a documented safety invariant as a last resort.

**"Non-sendable result returned"**

```swift
// Warning: Non-sendable type 'MyResult' returned by implicitly async call
let result = await actor.getData() // Returns non-Sendable type
```

**Fixes:**

1. Make the return type `Sendable`.
2. Return `Sendable` projections such as IDs or copies of data.
3. Keep processing within the isolation of the actor.

### Actor Isolation Warnings

**"Main actor-isolated property accessed from non-isolated context"**

```swift
// Warning: Main actor-isolated property 'title' cannot be referenced from a non-isolated context
func updateTitle() {
    viewModel.title = "New" // viewModel is @MainActor
}
```

**Fixes:**

1. Mark the calling function `@MainActor`.
2. Use `await MainActor.run { }` for one-off access.
3. Reconsider whether the property truly needs `@MainActor` isolation.

## Suppression Strategies

### When to Suppress vs. Fix

**Fix when:**

- The warning identifies a real data race risk.
- The fix is straightforward, such as adding `Sendable` or adjusting isolation.
- The code is new or actively maintained.

**Suppress when:**

- Protocol or inheritance requirements force the signature.
- Third-party code forces the pattern.
- Migration is in progress with a tracked ticket.

### Suppression Annotations

```swift
// Suppress Sendable warnings for legacy imports
@preconcurrency import LegacyFramework

// Suppress for a single declaration
nonisolated(unsafe) var legacyCallback: (() -> Void)?

// Type-level suppression (use sparingly)
struct LegacyWrapper: @unchecked Sendable {
    // Document why this is safe
    private let lock = NSLock()
    private var value: Int
}
```

### Documentation Requirements

When you use suppression annotations, document these details:

1. **Why** you need the suppression
2. **What** invariant makes it safe
3. **When** you can remove it (link to a migration ticket)

```swift
/// Thread-safe: Internal lock protects all mutations.
/// TODO: Remove @unchecked when migrated to actor (JIRA-1234)
final class ThreadSafeCache: @unchecked Sendable {
    private let lock = NSLock()
    private var storage: [String: Data] = [:]
}
```
