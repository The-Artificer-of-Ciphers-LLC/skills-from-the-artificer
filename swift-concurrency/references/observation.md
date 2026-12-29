# Observation Framework & Swift Concurrency

Use this guide when:
- You use `@Observable` classes with `@MainActor` or custom actors.
- Data-race warnings appear when you access observed properties from async contexts.
- You bridge `@Observable` with `AsyncSequence` (through `Observations` on Swift 6.2 or later, or `AsyncStream` as a fallback).
- You migrate from `ObservableObject` and encounter concurrency issues.

Skip this file if:
- You need general async/await patterns. See [async-await-basics.md](async-await-basics.md).
- You need actor fundamentals. See [actors.md](actors.md).
- You need `Sendable` conformance details. See [sendable.md](sendable.md).
- You need Combine-to-Concurrency migration. See [migration.md](migration.md).

## Contents

- [Observable with MainActor](#observable-with-mainactor)
- [Observable with Custom Actors](#observable-with-custom-actors)
- [Accessing Observed Properties from Async Contexts](#accessing-observed-properties-from-async-contexts)
- [Bridging Observable to AsyncSequence](#bridging-observable-to-asyncsequence)
- [Preventing Data Races](#preventing-data-races)
- [Passing @Observable Across Isolation Boundaries](#passing-observable-across-isolation-boundaries)
- [Migration from ObservableObject](#migration-from-observableobject)
- [Common Diagnostics](#common-diagnostics)

---

## Observable with MainActor

The most common pattern is an `@Observable` class that you isolate to the main actor.

```swift
// ✅ Correct: Entire class isolated to @MainActor
@MainActor
@Observable
final class CounterModel {
    var count = 0

    func increment() {
        count += 1
    }

    func loadFromServer() async throws {
        let value = await fetchCount() // Suspends, resumes on MainActor
        count = value
    }
}
```

When you isolate a class to `@MainActor`, all stored properties and synchronous methods run on the main actor. Async methods suspend and resume on the main actor automatically.

```swift
// ❌ Wrong: Mixing isolation without care
@Observable
final class CounterModel {
    @MainActor var count = 0 // Only this property is isolated

    func increment() {
        count += 1 // ⚠️ Error: Main actor-isolated property accessed from nonisolated context
    }
}
```

**Guideline**: Isolate the entire class with `@MainActor` rather than individual properties. Partial isolation causes fragmented access and confusing diagnostics.

---

## Observable with Custom Actors

For models that do not need main-actor isolation, use a `globalActor` or contain an actor for internal synchronization.

### Global Actor Isolation

```swift
@globalActor
actor BackgroundActor {
    static let shared = BackgroundActor()
}

@BackgroundActor
@Observable
final class DataProcessor {
    var progress: Double = 0.0
    var results: [ProcessedItem] = []

    func process(items: [RawItem], transform: @Sendable (RawItem) -> ProcessedItem) {
        for (index, item) in items.enumerated() {
            results.append(transform(item))
            progress = Double(index + 1) / Double(items.count)
        }
    }
}
```

### Reading from Another Isolation Domain

```swift
// ✅ Use await to cross isolation boundaries
func showProgress() async {
    let processor = await DataProcessor() // init is BackgroundActor-isolated too
    let current = await processor.progress
    print("Progress: \(current)")
}
```

---

## Accessing Observed Properties from Async Contexts

### Sequential Access

```swift
@MainActor
@Observable
final class UserProfile {
    var name: String = ""
    var avatarURL: URL?

    func refresh() async throws {
        let data = try await api.fetchProfile()
        // Back on MainActor after await
        name = data.name
        avatarURL = data.avatarURL
    }
}
```

### Parallel Access with `async let`

```swift
@MainActor
@Observable
final class Dashboard {
    var stats: Stats?
    var notifications: [Notification] = []

    func loadAll() async throws {
        // Run fetches in parallel, update properties on MainActor
        async let fetchedStats = api.fetchStats()
        async let fetchedNotifications = api.fetchNotifications()

        let (s, n) = try await (fetchedStats, fetchedNotifications)
        stats = s
        notifications = n
    }
}
```

### Offloading Work, Updating on MainActor

```swift
@MainActor
@Observable
final class ImageProcessor {
    var processedImage: CGImage?
    var isProcessing = false

    func process(input: Data) async throws {
        isProcessing = true
        // Heavy work off the main actor
        let result = try await Task.detached {
            try HeavyImageFilter.apply(to: input)
        }.value
        // Back on MainActor
        processedImage = result
        isProcessing = false
    }
}
```

> **Note**: For CPU-heavy work, use a dedicated actor or a `nonisolated` `async` method with `@concurrent` so the call stays structured. Use `Task.detached` only when you must escape inherited actor isolation (see `tasks.md` — "Detached Tasks"). Keep heavy computation off `@MainActor` so the UI stays responsive.

---

## Bridging Observable to AsyncSequence

### Swift 6.2+ (iOS 26 / macOS 26): `Observations`

Swift 6.2 introduces [`Observations`](https://developer.apple.com/documentation/observation/observations), an `AsyncSequence` that streams transactional updates for `@Observable` properties read inside its closure. This type provides the modern, framework-independent way to observe `@Observable` from concurrency code.

```swift
@MainActor
@Observable
final class SearchModel {
    var query: String = ""
    private(set) var results: [Item] = []

    func observeQuery() async {
        let queryChanges = Observations { self.query }

        // `.debounce(for:)` requires AsyncAlgorithms — see `async-algorithms.md`.
        for await text in queryChanges.debounce(for: .milliseconds(300)) {
            guard !Task.isCancelled else { return }
            results = text.isEmpty ? [] : (try? await api.search(text)) ?? []
        }
    }
}
```

`Observations` batches synchronous mutations until the next `await`, so observers see only consistent snapshots without half-updated state. Apple does not back-port `Observations`. If you must support older OS versions, use the fallback pattern below.

### Synchronous and per-change callbacks (OS 27)

`Observations` batches changes. Some code must run for every change, such as code that synchronizes an AppKit view or a second model. On OS 27 releases with Swift 6.4, use `withContinuousObservation(options:apply:)`:

```swift
@available(iOS 27, macOS 27, *)
@MainActor
func mirror(_ model: SearchModel, into label: UILabel) -> ObservationTracking.Token {
    withContinuousObservation(options: [.didSet]) { _ in
        label.text = model.query   // read what you want to track inside the closure
    }
}
```

Keep the returned token for as long as you want updates. `withObservationTracking(options:_:onChange:)` provides the one-shot form with the same options. SwiftUI views do not need either API.

### Pre-Swift 6.2 fallback: `withObservationTracking` + `AsyncStream`

`withObservationTracking` calls `onChange` only once per cycle, so the closure must register itself again to continue observing.

```swift
import AsyncAlgorithms

@MainActor
@Observable
final class SearchModel {
    var query: String = ""
    private(set) var results: [Item] = []

    func observeQuery() async {
        let stream = AsyncStream<String> { continuation in
            @Sendable func track() {
                withObservationTracking {
                    _ = self.query
                } onChange: {
                    Task { @MainActor in
                        continuation.yield(self.query)
                        track()
                    }
                }
            }
            track()
        }

        for await text in stream.debounce(for: .milliseconds(300)) {
            guard !Task.isCancelled else { return }
            results = text.isEmpty ? [] : (try? await api.search(text)) ?? []
        }
    }
}
```

**Lifecycle notes** (for both patterns):
- The consumer (`for await …`) owns cancellation. Canceling the enclosing `Task` ends the loop.
- In the fallback pattern, finish the `AsyncStream` continuation when ownership ends (such as in `deinit` on a non-isolated coordinator) to avoid leaking the stream.

---

## Preventing Data Races

### Problem: Unprotected Shared State

```swift
// ❌ Won't compile under Swift 6 strict concurrency
@Observable
final class Counter {
    var count = 0
}

let counter = Counter()
await withTaskGroup(of: Void.self) { group in
    for _ in 0..<100 {
        // Error: capture of non-Sendable type 'Counter' in a `@Sendable` closure
        group.addTask { counter.count += 1 }
    }
}
```

Under Swift 6, `withTaskGroup.addTask` requires a `@Sendable` closure. The compiler rejects a captured non-isolated `@Observable` class at compile time before any runtime race occurs. Give the class a clear isolation domain instead of silencing the warning with `@unchecked Sendable`.

### Solution 1: Actor Isolation

```swift
// ✅ MainActor isolation prevents concurrent access
@MainActor
@Observable
final class Counter {
    var count = 0

    func increment() {
        count += 1
    }
}

let counter = Counter()
await withTaskGroup(of: Void.self) { group in
    for _ in 0..<100 {
        group.addTask { await counter.increment() }
    }
}
```

### Solution 2: Dedicated Actor as Internal Synchronization

```swift
// ✅ Actor protects mutable state, Observable exposes read-only view
@MainActor
@Observable
final class Counter {
    private(set) var count = 0

    private actor State {
        var value = 0
        func increment() -> Int {
            value += 1
            return value
        }
    }

    private let state = State()

    func increment() async {
        let newValue = await state.increment()
        count = newValue // Update on MainActor
    }
}
```

### Decision Table: Choosing an Isolation Strategy

| Scenario | Strategy | Why |
|---|---|---|
| UI-bound model | `@MainActor` on class | Simplest; all property access is safe |
| Background processing model | `@globalActor` on class | Keeps work off main thread |
| Mixed read/write from multiple contexts | `@MainActor` class + a dedicated actor (or `@concurrent` async method) for heavy work | MainActor owns state; the actor or `@concurrent` call offloads computation off the main thread without unstructured `Task.detached` |
| High-contention counter/accumulator | Internal actor + `@MainActor` surface | Actor serializes writes, MainActor publishes |

---

## Passing @Observable Across Isolation Boundaries

`@Observable` alone does not make a class `Sendable`. A class that you isolate to a global actor, such as `@MainActor`, is implicitly `Sendable` because the actor protects access to mutable state ([SE-0316](https://github.com/swiftlang/swift-evolution/blob/main/proposals/0316-global-actors.md#using-global-actors-on-a-type)).

### Read an Actor-Isolated Model via `await`

You can pass an actor-isolated model safely. Reading its properties from another actor requires `await`:

```swift
// ✅ Settings is implicitly Sendable through @MainActor isolation
@MainActor
@Observable
final class Settings {
    var theme: String = "light"
}

actor SyncEngine {
    func apply(settings: Settings) async {
        let theme = await settings.theme
        print("Applying theme: \(theme)")
    }
}
```

### Pass a Sendable Snapshot

If the receiver needs an independent copy rather than live state, extract the values into a `Sendable` value type:

```swift
struct SettingsSnapshot: Sendable {
    let theme: String
}

actor SyncEngine {
    func apply(snapshot: SettingsSnapshot) {
        // ✅ SettingsSnapshot is Sendable
        print("Applying theme: \(snapshot.theme)")
    }
}

// At the call site, read settings on MainActor
@MainActor
func sync(settings: Settings, with syncEngine: SyncEngine) async {
    let snapshot = SettingsSnapshot(theme: settings.theme)
    await syncEngine.apply(snapshot: snapshot)
}
```

> **Note**: A `@MainActor` `@Observable` class is implicitly `Sendable` because the main actor serializes access, so you do not need `@unchecked Sendable`. If a non-isolated `@Observable` class must cross boundaries, use a `Sendable` snapshot or an actor wrapper. Use `@unchecked Sendable` only with a documented safety invariant. See `sendable.md` for details on safe escape hatches.

---

## Migration from ObservableObject

`@Observable` removes the publisher surface, so concurrency migrations focus on isolation rather than Combine bookkeeping. The table below maps each pattern:

| `ObservableObject` (old) | `@Observable` (new) |
|---|---|
| `class MyModel: ObservableObject` | `@Observable final class MyModel` |
| `@Published var name = ""` | `var name = ""` |
| `objectWillChange.send()` | Automatic — tracked on property access |
| `$name` publisher to `sink` | `Observations { … }` (Swift 6.2+) or `withObservationTracking` fallback |

For full Combine-to-Concurrency examples, see `references/async-algorithms.md` for operator mapping and `references/migration.md` for migration examples. The "Bridging Observable to AsyncSequence" section above shows the modern replacement for `$name.sink { … }` patterns.

---

## Common Diagnostics

| Error / Warning | Cause | Fix |
|---|---|---|
| `Main actor-isolated property 'x' can not be accessed from a nonisolated context` | Accessing `@MainActor` property without `await` | Use `await` or move caller to same isolation |
| `Capture of non-sendable type 'MyModel' in @Sendable closure` | Passing `@Observable` object into `Task {}` | Add `@MainActor` to the class, or use `@Sendable` with `await` access |
| `Actor-isolated property 'x' can not be mutated from a Sendable closure` | Writing to actor-isolated property inside `Task.detached` | Read/write through `await` on the owning actor |
| `Reference to property 'x' in closure requires explicit use of 'self'` | Standard Swift capture rule, not concurrency-specific | Add `self.` prefix |
| `Capture of non-Sendable type 'X' in a '@Sendable' closure` when adding work to a task group | No isolation on the `@Observable` class, so it is not `Sendable` | Apply `@MainActor` or a global actor to the class so it is isolated and access goes through `await` |
| `Sending value of non-Sendable type 'MyModel' risks causing data races` | Passing a shared, nonisolated `@Observable` object across isolation boundaries | Pass a `Sendable` value-type snapshot instead of the object |

---

## Further Learning

- [actors.md](actors.md) — Actor fundamentals and isolation rules
- [sendable.md](sendable.md) — Sendable conformance for types crossing isolation
- [migration.md](migration.md) — Migrating from Combine and completion handlers

For detailed coverage of Swift Concurrency, see [Swift Concurrency Course](https://www.swiftconcurrencycourse.com).
