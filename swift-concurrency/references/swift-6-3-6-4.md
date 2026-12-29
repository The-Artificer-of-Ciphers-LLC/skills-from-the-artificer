# Swift 6.3 and 6.4

Use this reference when:

- The project builds with Xcode 26.4 or later (Swift 6.3) or Xcode 27 (Swift 6.4).
- You want to know whether a new concurrency feature needs a new OS or only the new compiler.

Skip this file if:

- The toolchain is Swift 6.2 or older. Use `threading.md` and `migration.md`.

Verify the compiler version with `swift --version`. "Compiler" below means that the feature works on every deployment target. "OS 27" means iOS, iPadOS, macOS, tvOS, watchOS, and visionOS 27, so older targets need `#available` or `@available`.

## Contents

- [Concurrency](#concurrency)
- [Language features that help migration code](#language-features-that-help-migration-code)
- [Continuation: when it fits](#continuation-when-it-fits)
- [Not available yet](#not-available-yet)

## Concurrency

| Feature | Swift | Needs | What to do with it |
|---|---|---|---|
| `await` inside `defer` (SE-0493) | 6.4 | Compiler | Use it for async cleanup instead of `defer { Task { ... } }`, which returns before cleanup finishes |
| `withTaskCancellationShield` (SE-0504) | 6.4 | OS 27 | Cleanup that must finish in a canceled task. See `tasks.md` |
| Warning for an ignored throwing `Task` (SE-0520) | 6.4 | Compiler | Handle the error in the task. See `tasks.md` |
| `await Result { try await work() }` (SE-0530) | 6.4 | Compiler | Replaces hand-written `do`/`catch` that builds a `Result` |
| `Continuation` and `withContinuation(of:throwing:_:)` (SE-0528) | 6.4 | OS 27 | See below. Swift does not deprecate checked continuations |
| `withContinuousObservation(options:apply:)` (SE-0506) | 6.4 | OS 27 | Per-change callbacks from `@Observable`. See `observation.md`. The proposal calls it `withContinuousObservationTracking`; the SDK does not |
| `~Sendable` (SE-0518) | 6.4 | Compiler | Say that a type must not cross isolation. See `sendable.md` |
| `weak let` (SE-0481) | 6.3 | Compiler | A `Sendable` class with an immutable weak reference |

## Language features that help migration code

| Feature | Swift | Example |
|---|---|---|
| Control one warning in one scope (SE-0522) | 6.4 | `@diagnose(DeprecatedDeclaration, as: ignored, reason: "kept for iOS 17") func legacy() { ... }` |
| Optional `some` and `any` without parentheses (SE-0521) | 6.4 | `var lastError: any Error?` |
| Memberwise initializer skips private properties that have a default (SE-0502) | 6.4 | `struct S { var x: Int; private var cache = 0 }` gives `S(x:)` |
| Name the module in a clash (SE-0491) | 6.3 | `Foundation::Data` |

`@diagnose` takes the group name that the compiler prints in brackets, such as `[#DeprecatedDeclaration]`. Prefer `@diagnose` over disabling a warning for the whole target, and always provide a `reason:`.

## Continuation: when it fits

You cannot copy `Continuation`, so resuming it twice does not compile, and dropping it without resuming traps:

```swift
@available(iOS 27, macOS 27, *)
func firstValue() async -> Int {
    await withContinuation(of: Int.self) { continuation in
        continuation.resume(returning: 1)
    }
}
```

It does **not** fit the most common case. A callback API takes an escaping closure, and the compiler refuses to consume the continuation in an escaping closure. The compiler emits `"noncopyable 'continuation' cannot be consumed when captured by an escaping closure"`. For those APIs, keep `withCheckedContinuation` or `withCheckedThrowingContinuation`, which also work on every OS. When an API gives you a `Continuation`, convert it:

```swift
@available(iOS 27, macOS 27, *)
func load() async throws -> Int {
    try await withContinuation(of: Int.self, throwing: (any Error).self) { continuation in
        let checked = CheckedContinuation(continuation)
        legacyLoad { checked.resume(with: $0) }
    }
}
```

## Not available yet

Do not use these APIs in Swift 6.4, regardless of proposals or blog posts (verified December 2026):

- `withDeadline` (SE-0526): accepted, not implemented. Use the task-group timeout in `tasks.md`.
- Split continuations (SE-0564): Swift 6.5.
- Task cancellation scopes (SE-0568) and `Disconnected` (SE-0538): accepted, no release.
- A default isolation per file (SE-0478): accepted, no release. Set it per target.
