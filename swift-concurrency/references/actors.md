# Actors

## Contents

- [What is an Actor?](#what-is-an-actor)
- [Actor Isolation](#actor-isolation)
- [Actors vs Classes](#actors-vs-classes)
- [Global Actors](#global-actors)
- [@MainActor Best Practices](#mainactor-best-practices)
- [Isolated vs Nonisolated](#isolated-vs-nonisolated)
- [Isolated Deinit (Swift 6.2+)](#isolated-deinit-swift-62)
- [Global Actor Isolated Conformance (Swift 6.2+)](#global-actor-isolated-conformance-swift-62)
- [Actor Reentrancy](#actor-reentrancy)
- [#isolation Macro](#isolation-macro)
- [Custom Actor Executors](#custom-actor-executors)
- [Mutex: Alternative to Actors](#mutex-alternative-to-actors)
- [Common Patterns](#common-patterns)
- [Best Practices](#best-practices)
- [Decision Tree](#decision-tree)
- [Further Learning](#further-learning)

Use this reference when:

- You must protect class-based mutable state from concurrent access.
- You are choosing between `actor`, `@MainActor`, `nonisolated`, or `Mutex`.
- You are resolving protocol conformance issues on actor-isolated types.

Skip this file if:

- You mainly need to make a value safe to transfer across boundaries. Use `sendable.md`.
- You are debugging execution threads or suspension behavior. Use `threading.md`.

## What is an Actor?

Actors protect mutable state because only one task accesses it at a time. Actors are reference types that provide automatic synchronization.

```swift
actor Counter {
    var value = 0
    
    func increment() {
        value += 1
    }
}
```

**Key guarantee**: Only one task can access mutable state at a time through serialized access.

> **Course Deep Dive**: [Lesson 5.1: Understanding actors in Swift Concurrency](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) covers this topic in detail.

## Actor Isolation

### Compiler Enforcement

```swift
actor BankAccount {
    var balance: Int = 0
    
    func deposit(_ amount: Int) {
        balance += amount
    }
}

let account = BankAccount()
account.balance += 1 // ❌ Error: can't mutate from outside
await account.deposit(1) // ✅ Must use actor's methods
```

### Reading Properties

```swift
let account = BankAccount()
await account.deposit(100)
print(await account.balance) // Must await reads too
```

When you access actor properties or methods, always use `await`. Another task might already be inside the actor.

## Actors vs Classes

### Similarities

- Reference types where copies share the same instance
- Support properties, methods, and initializers
- Can conform to protocols

### Differences

- **No inheritance** (except `NSObject` for Objective-C interoperability)
- **Automatic isolation** (no manual locks required)
- **Implicit `Sendable` conformance**

```swift
// ❌ Can't inherit from actors
actor Base {}
actor Child: Base {} // Error

// ✅ NSObject exception
actor Example: NSObject {} // OK for Objective-C
```

## Global Actors

A global actor provides a shared isolation domain across types, functions, and properties.

### @MainActor

The `@MainActor` attribute ensures execution on the main thread:

```swift
@MainActor
final class ViewModel {
    var items: [Item] = []
}

@MainActor
func updateUI() {
    // Always runs on main thread
}

@MainActor
var title: String = ""
```

### Custom Global Actors

```swift
@globalActor
actor ImageProcessing {
    static let shared = ImageProcessing()
    private init() {} // Prevent duplicate instances
}

@ImageProcessing
final class ImageCache {
    var images: [URL: Data] = [:]
}

@ImageProcessing
func applyFilter(_ image: UIImage) -> UIImage {
    // All image processing serialized
}
```

**Use a private initializer** to prevent code from creating multiple executors.

> **Course Deep Dive**: [Lesson 5.2: An introduction to Global Actors](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) covers this topic in detail.

## @MainActor Best Practices

### When to Use

Use `@MainActor` for UI-related code that must run on the main thread:

```swift
@MainActor
final class ContentViewModel: ObservableObject {
    @Published var items: [Item] = []
}
```

### Replacing DispatchQueue.main

```swift
// Old way
DispatchQueue.main.async {
    // Update UI
}

// Modern way
await MainActor.run {
    // Update UI
}

// Better: Use attribute
@MainActor
func updateUI() {
    // Automatically on main thread
}
```

### MainActor.assumeIsolated

**Use `MainActor.assumeIsolated` sparingly.** It assumes execution is on the main thread and crashes if it is not:

```swift
func methodB() {
    assert(Thread.isMainThread) // Validate assumption
    
    MainActor.assumeIsolated {
        someMainActorMethod()
    }
}
```

**Preferred approach**: Use explicit `@MainActor` or `await MainActor.run` instead of `assumeIsolated`.

> **Course Deep Dive**: [Lesson 5.3: When and how to use @MainActor](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) covers this topic in detail.

## Isolated vs Nonisolated

### Default: Isolated

Actor methods are isolated by default:

```swift
actor BankAccount {
    var balance: Double
    
    // Implicitly isolated
    func deposit(_ amount: Double) {
        balance += amount
    }
}
```

### Isolated Parameters

Reduce suspension points when you inherit the isolation of the caller:

```swift
struct Charger {
    static func charge(
        amount: Double,
        from account: isolated BankAccount
    ) async throws -> Double {
        // No await needed - we're isolated to account
        try account.withdraw(amount: amount)
        return account.balance
    }
}
```

### Isolated Closures

```swift
actor Database {
    func transaction<T>(
        _ operation: @Sendable (_ db: isolated Database) throws -> T
    ) throws -> T {
        beginTransaction()
        let result = try operation(self)
        commitTransaction()
        return result
    }
}

// Usage: Multiple operations, one await
try await database.transaction { db in
    db.insert(item1)
    db.insert(item2)
    db.insert(item3)
}
```

### Generic Isolated Extension

```swift
extension Actor {
    func performInIsolation<T: Sendable>(
        _ block: @Sendable (_ actor: isolated Self) throws -> T
    ) async rethrows -> T {
        try block(self)
    }
}

// Usage
try await bankAccount.performInIsolation { account in
    try account.withdraw(amount: 20)
    print("Balance: \(account.balance)")
}
```

### Nonisolated

Opt out of isolation for immutable data:

```swift
actor BankAccount {
    let accountHolder: String
    
    nonisolated var details: String {
        "Account: \(accountHolder)"
    }
}

// No await needed
print(account.details)
```

### Protocol Conformance

```swift
extension BankAccount: CustomStringConvertible {
    nonisolated var description: String {
        "Account: \(accountHolder)"
    }
}
```

> **Course Deep Dive**: [Lesson 5.4: Isolated vs. non-isolated access in actors](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) covers this topic in detail.

## Isolated Deinit (Swift 6.2+)

Clean up actor state during deallocation:

```swift
actor FileDownloader {
    var downloadTask: Task<Void, Error>?
    
    isolated deinit {
        downloadTask?.cancel() // Can call isolated methods
    }
}
```

**Requirements**: iOS 18.4+ or macOS 15.4+.

> **Course Deep Dive**: [Lesson 5.5: Using Isolated synchronous deinit](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) covers this topic in detail.

## Global Actor Isolated Conformance (Swift 6.2+)

Define protocol conformances that respect actor isolation:

```swift
@MainActor
final class PersonViewModel {
    let id: UUID
    var name: String
}

extension PersonViewModel: @MainActor Equatable {
    static func == (lhs: PersonViewModel, rhs: PersonViewModel) -> Bool {
        lhs.id == rhs.id && lhs.name == rhs.name
    }
}
```

**Enable**: Enable the `InferIsolatedConformances` upcoming feature.

> **Course Deep Dive**: [Lesson 5.6: Adding isolated conformance to protocols](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) covers this topic in detail.

### `SendableMetatype` Error with Isolated Conformances

Isolated conformances **cannot** satisfy a `SendableMetatype` requirement. This error occurs when you pass `MyClass.self` to a generic function whose type parameter requires `Sendable`.

```swift
protocol P {
    static func doSomething()
}

func doSomethingStatic<T: P & SendableMetatype>(_ type: T.Type) { }  // explicitly requires a Sendable type/metatype

@MainActor
class C { }

extension C: @MainActor P {
    static func doSomething() { }
}

@MainActor
func test(c: C) {
    doSomethingStatic(C.self)
    // ❌ main actor-isolated conformance of 'C' to 'P' cannot satisfy
    //    conformance requirement for a 'Sendable' type parameter
}
```

**Fix options**:

1. If the protocol requirements do not access actor state, remove actor isolation from the original conformance:

```swift
@MainActor
class C: P {
    nonisolated static func doSomething() { }  // ✅ Non-isolated requirement on a non-isolated conformance
}
```

2. Avoid passing the metatype across isolation boundaries. Call the static method directly instead of routing through the generic function.

3. Make the generic function actor-aware so it accepts an isolated conformance. This option requires changing the signature of the callee.

## Actor Reentrancy

**Critical**: State can change between suspension points.

```swift
actor BankAccount {
    var balance: Double
    
    func deposit(amount: Double) async {
        balance += amount
        
        // ⚠️ Actor unlocked during await
        await logActivity("Deposited \(amount)")
        
        // ⚠️ Balance may have changed!
        print("Balance: \(balance)")
    }
}
```

### Problem

```swift
async let _ = account.deposit(50)
async let _ = account.deposit(50)
async let _ = account.deposit(50)

// May print same balance three times:
// Balance: 150
// Balance: 150
// Balance: 150
```

### Solution

Complete actor work before suspending:

```swift
func deposit(amount: Double) async {
    balance += amount
    print("Balance: \(balance)") // Before suspension
    
    await logActivity("Deposited \(amount)")
}
```

**Rule**: Do not assume state is unchanged after `await`.

> **Course Deep Dive**: [Lesson 5.7: Understanding actor reentrancy](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) covers this topic in detail.

## #isolation Macro

Inherit the isolation of the caller for generic code:

```swift
extension Collection where Element: Sendable {
    func sequentialMap<Result: Sendable>(
        isolation: isolated (any Actor)? = #isolation,
        transform: (Element) async -> Result
    ) async -> [Result] {
        var results: [Result] = []
        for element in self {
            results.append(await transform(element))
        }
        return results
    }
}

// Usage from @MainActor context
Task { @MainActor in
    let names = ["Alice", "Bob"]
    let results = await names.sequentialMap { name in
        await process(name) // Inherits @MainActor
    }
}
```

**Benefits**: This pattern avoids unnecessary suspensions and allows non-Sendable data.

### Task Closures and Isolation Inheritance

When you spawn unstructured `Task` closures that work with `non-Sendable` types, capture the isolation parameter to inherit the caller isolation context.

**Problem**: `Task` closures are `@Sendable`, which prevents capturing `non-Sendable` types:

```swift
func process(delegate: NonSendableDelegate) {
  Task {
    delegate.doWork() // ❌ Error: capturing non-Sendable type
  }
}
```

**Solution**: Add an `#isolation` parameter and capture it inside the `Task`:

```swift
func process(
  delegate: NonSendableDelegate,
  isolation: isolated (any Actor)? = #isolation
) {
  Task {
    _ = isolation  // Forces capture, Task inherits caller's isolation
    delegate.doWork()  // ✅ Safe - running on caller's actor
  }
}
```

**Why `_ = isolation` is required**: Per [SE-0420](https://github.com/swiftlang/swift-evolution/blob/main/proposals/0420-inheritance-of-actor-isolation.md), `Task` closures inherit isolation only when the closure captures a non-optional binding of an isolated parameter. The `_ = isolation` statement forces this capture. The capture list syntax `[isolation]` should work, but currently it does not.

**When to use this pattern**:

- Spawning `Task` closures that work with `non-Sendable` delegate objects
- Running fire-and-forget async work that requires access to caller state
- Bridging callback-based APIs to async streams while keeping delegates alive

**Note**: This pattern keeps the `non-Sendable` value alive and accessible within the `Task`. Because the `Task` runs on the caller isolation domain, no cross-isolation sending occurs.

> **Course Deep Dive**: [Lesson 5.8: Inheritance of actor isolation using the #isolation macro](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) covers this topic in detail.

## Custom Actor Executors

**Advanced**: Control how an actor schedules work.

### Serial Executor

```swift
final class DispatchQueueExecutor: SerialExecutor {
    private let queue: DispatchQueue
    
    init(queue: DispatchQueue) {
        self.queue = queue
    }
    
    func enqueue(_ job: consuming ExecutorJob) {
        let unownedJob = UnownedJob(job)
        let executor = asUnownedSerialExecutor()
        
        queue.async {
            unownedJob.runSynchronously(on: executor)
        }
    }
}

actor LoggingActor {
    private let executor: DispatchQueueExecutor
    
    nonisolated var unownedExecutor: UnownedSerialExecutor {
        executor.asUnownedSerialExecutor()
    }
    
    init(queue: DispatchQueue) {
        executor = DispatchQueueExecutor(queue: queue)
    }
}
```

### When to Use

- Integrating with legacy `DispatchQueue`-based code
- Meeting specific thread requirements (for example, C++ interoperability)
- Implementing custom scheduling logic

**The default executor is usually sufficient.**

> **Course Deep Dive**: [Lesson 5.9: Using a custom actor executor](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) covers this topic in detail.

## Mutex: Alternative to Actors

Use `Mutex` for synchronous locking without async/await overhead on iOS 18+ and macOS 15+.

### Basic Usage

```swift
import Synchronization

final class Counter {
    private let count = Mutex<Int>(0)
    
    var currentCount: Int {
        count.withLock { $0 }
    }
    
    func increment() {
        count.withLock { $0 += 1 }
    }
}
```

### Sendable Access to Non-Sendable Types

```swift
final class TouchesCapturer: Sendable {
    let path = Mutex<NSBezierPath>(NSBezierPath())
    
    func storeTouch(_ point: NSPoint) {
        path.withLock { path in
            path.move(to: point)
        }
    }
}
```

### Error Handling

```swift
func decrement() throws {
    try count.withLock { count in
        guard count > 0 else {
            throw Error.reachedZero
        }
        count -= 1
    }
}
```

### Mutex vs Actor

| Feature | Mutex | Actor |
|---------|-------|-------|
| Synchronous | Yes | No (requires `await`) |
| Async support | No | Yes |
| Thread blocking | Yes | No (cooperative) |
| Fine-grained locking | Yes | No (whole actor) |
| Legacy code integration | Yes | No |

**Use `Mutex` when**:

- You need synchronous access
- You work with legacy non-async APIs
- You require fine-grained locking
- You have low contention and short critical sections

**Use `Actor` when**:

- You can adopt async/await
- You need logical isolation
- You work in an async context

> **Course Deep Dive**: [Lesson 5.10: Using a Mutex as an alternative to actors](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) covers this topic in detail.

## Common Patterns

### View Model with @MainActor

```swift
@MainActor
final class ContentViewModel: ObservableObject {
    @Published var items: [Item] = []
    
    func loadItems() async {
        items = try await api.fetchItems()
    }
}
```

### Background Processing with Custom Actor

```swift
@ImageProcessing
final class ImageProcessor {
    func process(_ images: [UIImage]) async -> [UIImage] {
        images.map { applyFilters($0) }
    }
}
```

### Mixed Isolation

```swift
actor DataStore {
    private var items: [Item] = []
    
    func add(_ item: Item) {
        items.append(item)
    }
    
    nonisolated func itemCount() -> Int {
        // ❌ Can't access items
        return 0
    }
}
```

### Transaction Pattern

```swift
actor Database {
    func transaction<T>(
        _ operation: @Sendable (_ db: isolated Database) throws -> T
    ) throws -> T {
        beginTransaction()
        defer { commitTransaction() }
        return try operation(self)
    }
}
```

## Best Practices

1. **Prefer actors over manual locks** for async code.
2. **Use `@MainActor` for UI**, including all view models and UI updates.
3. **Minimize work in actors** to keep critical sections short.
4. **Watch for reentrancy**, and do not assume state is unchanged after `await`.
5. **Use `nonisolated` sparingly**, and apply it only to truly immutable data.
6. **Avoid `assumeIsolated`**, and prefer explicit isolation.
7. **Use custom executors rarely**, because the default executor is usually best.
8. **Consider `Mutex` for synchronous code** when async overhead is not needed.
9. **Complete actor work before suspending** to prevent reentrancy bugs.
10. **Use isolated parameters** to reduce suspension points.

## Decision Tree

```
Need thread-safe mutable state?
├─ Async context?
│  ├─ Single instance? → Actor
│  ├─ Global/shared? → Global Actor (@MainActor, custom)
│  └─ UI-related? → @MainActor
│
└─ Synchronous context?
   ├─ Can refactor to async? → Actor
   ├─ Legacy code integration? → Mutex
   └─ Fine-grained locking? → Mutex
```

## Further Learning

For migration strategies, advanced patterns, and real-world examples, see [Swift Concurrency Course](https://www.swiftconcurrencycourse.com).
