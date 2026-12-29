# Sendable

Use this reference when:

- A value type or reference type must cross an isolation boundary safely.
- You resolve "non-Sendable type" compiler diagnostics.
- You must choose between value types, `@unchecked Sendable`, actors, or region-based isolation.

Skip this file if:

- The issue is about which actor owns the state. Use `actors.md`.
- The issue is about how async functions execute. Use `threading.md`.

## Contents

- [What is Sendable?](#what-is-sendable)
- [Isolation Domains](#isolation-domains)
- [Data Races vs Race Conditions](#data-races-vs-race-conditions)
- [Value Types (Structs, Enums)](#value-types-structs-enums)
- [Reference Types (Classes)](#reference-types-classes)
- [Functions and Closures (@Sendable)](#functions-and-closures-sendable)
- [@unchecked Sendable](#unchecked-sendable)
- [Saying a Type Is Not Sendable (Swift 6.4)](#saying-a-type-is-not-sendable-swift-64)
- [Region-Based Isolation](#region-based-isolation)
- [The sending Keyword](#the-sending-keyword)
- [Global Variables](#global-variables)
- [Custom Locks and Sendable](#custom-locks-and-sendable)
- [Decision Tree](#decision-tree)
- [Common Patterns](#common-patterns)
- [Best Practices](#best-practices)
- [Further Learning](#further-learning)

## What is Sendable?

`Sendable` indicates that a type is safe to share across isolation domains such as actors, tasks, and threads. The compiler verifies thread safety at compile time.

```swift
public protocol Sendable {}
```

`Sendable` is an empty protocol, but it triggers compiler verification of thread safety.

> **Course Deep Dive**: [Lesson 4.1: Explaining the concept of Sendable in Swift](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) explains this topic in detail.

## Isolation Domains

Swift Concurrency defines three types of isolation.

### 1. Nonisolated (default)

Nonisolated code has no concurrency restrictions, but it cannot modify isolated state:

```swift
func computeValue(a: Int, b: Int) -> Int {
    return a + b
}
```

### 2. Actor-isolated

An actor provides a dedicated isolation domain with serialized access:

```swift
actor Library {
    var books: [String] = []
    
    func addBook(_ title: String) {
        books.append(title)
    }
}

// External access requires await
await library.addBook("Swift Concurrency")
```

### 3. Global actor-isolated

A global actor provides a shared isolation domain across types:

```swift
@MainActor
func updateUI() {
    // Runs on main thread
}
```

## Data Races vs Race Conditions

### Data Race

A data race occurs when multiple threads access shared mutable state without synchronization and at least one thread writes:

```swift
// ⚠️ Data race
var counter = 0
DispatchQueue.global().async { counter += 1 }
DispatchQueue.global().async { counter += 1 }
```

**Detection**: Enable Thread Sanitizer in the scheme settings.

**Prevention**: Use actors or `Sendable` types:

```swift
actor Counter {
    private var value = 0
    
    func increment() {
        value += 1
    }
}
```

### Race Condition

A race condition is timing-dependent behavior that leads to unpredictable results:

```swift
let counter = Counter()

for _ in 1...10 {
    Task { await counter.increment() }
}

// May print inconsistent values
print(await counter.getValue())
```

**Key difference**: Swift Concurrency prevents data races, but it does not prevent race conditions. You must still ensure proper sequencing.

> **Course Deep Dive**: [Lesson 4.2: Understanding Data Races vs. Race Conditions: Key Differences Explained](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) explains this topic in detail.

## Value Types (Structs, Enums)

### Implicit conformance

Non-public structs and enums with `Sendable` members conform to `Sendable` implicitly:

```swift
// Implicitly Sendable
struct Person {
    var name: String
}
```

### Explicit conformance required

Public types require an explicit `Sendable` declaration:

```swift
public struct Person: Sendable {
    var name: String
}
```

**Why**: The compiler cannot verify the internal details of public types across modules.

### Frozen types

Public `@frozen` types can conform to `Sendable` implicitly:

```swift
@frozen
public struct Point: Sendable {
    public var x: Double
    public var y: Double
}
```

### All members must be Sendable

All stored properties of a `Sendable` struct must also conform to `Sendable`:

```swift
public struct Person: Sendable {
    var name: String
    var hometown: Location // Must also be Sendable
}

public struct Location: Sendable {
    var name: String
}
```

> **Course Deep Dive**: [Lesson 4.3: Conforming your code to the Sendable protocol](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) explains this topic in detail.

### Copy-on-write makes mutability safe

Value types use copy-on-write semantics for mutable stored properties:

```swift
public struct Person: Sendable {
    var name: String // Mutable but safe due to COW
}
```

Each mutation creates a copy, which prevents concurrent access to the same instance.

> **Course Deep Dive**: [Lesson 4.4: Sendable and Value Types](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) explains this topic in detail.

## Reference Types (Classes)

### Requirements for Sendable classes

A `Sendable` class must meet these requirements:
1. It must be `final` with no inheritance.
2. It must contain only immutable stored properties.
3. All stored properties must be `Sendable`.
4. It must have no superclass, or inherit from `NSObject` only.

```swift
final class User: Sendable {
    let name: String
    let id: Int
    
    init(name: String, id: Int) {
        self.name = name
        self.id = id
    }
}
```

### Why non-final classes cannot be Sendable

Subclasses can introduce unsafe mutability:

```swift
// Can't be Sendable
class Purchaser {
    func purchase() { }
}

// Could introduce data races
class GamePurchaser: Purchaser {
    var credits: Int = 0 // Mutable!
}
```

### Actor isolation makes classes Sendable

A class isolated to a global actor is implicitly `Sendable`:

```swift
@MainActor
class ViewModel {
    var data: [Item] = [] // Safe due to actor isolation
}
// Implicitly Sendable
```

### Composition over inheritance

Prefer composition over inheritance to keep classes `Sendable`:

```swift
final class Purchaser: Sendable {
    func purchase() { }
}

final class GamePurchaser {
    let purchaser: Purchaser = Purchaser()
    // Handle credits separately
}
```

> **Course Deep Dive**: [Lesson 4.5: Sendable and Reference Types](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) explains this topic in detail.

## Functions and Closures (@Sendable)

Mark functions and closures that cross isolation domains with `@Sendable`:

```swift
actor ContactsStore {
    func removeAll(_ shouldRemove: @Sendable (Contact) -> Bool) async {
        contacts.removeAll { shouldRemove($0) }
    }
}
```

### Captured values must be Sendable

Closures marked `@Sendable` can only capture `Sendable` immutable values:

```swift
let query = "search"

// ✅ Immutable capture
store.filter { contact in
    contact.name.contains(query)
}

var query = "search"

// ❌ Mutable capture
store.filter { contact in
    contact.name.contains(query) // Error
}
```

### Capture lists for mutable values

Use a capture list to capture an immutable copy of a mutable variable:

```swift
var query = "search"

// ✅ Capture immutable snapshot
store.filter { [query] contact in
    contact.name.contains(query)
}
```

> **Course Deep Dive**: [Lesson 4.6: Using @Sendable with closures](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) explains this topic in detail.

## @unchecked Sendable

**Use `@unchecked Sendable` as a last resort.** It tells the compiler to skip verification, so you guarantee thread safety.

### When to use

Use `@unchecked Sendable` only for manual locking mechanisms that the compiler cannot verify:

```swift
final class Cache: @unchecked Sendable {
    private let lock = NSLock()
    private var items: [String: Data] = [:]
    
    func get(_ key: String) -> Data? {
        lock.lock()
        defer { lock.unlock() }
        return items[key]
    }
    
    func set(_ key: String, value: Data) {
        lock.lock()
        defer { lock.unlock() }
        items[key] = value
    }
}
```

### Risks

- You get no compile-time safety checks.
- You can easily introduce data races.
- You must manually ensure that every access uses the lock.

```swift
final class Cache: @unchecked Sendable {
    private let lock = NSLock()
    private var items: [String: Data] = [:]
    
    // ⚠️ Forgot lock - data race!
    var count: Int {
        items.count
    }
}
```

**Better**: Use an actor instead:

```swift
actor Cache {
    private var items: [String: Data] = [:]
    
    var count: Int { items.count }
    
    func get(_ key: String) -> Data? {
        items[key]
    }
    
    func set(_ key: String, value: Data) {
        items[key] = value
    }
}
```

> **Course Deep Dive**: [Lesson 4.7: Using @unchecked Sendable](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) explains this topic in detail.

## Saying a Type Is Not Sendable (Swift 6.4)

`~Sendable` records that you reviewed a type and that it must stay in one isolation domain. It also stops the compiler from inferring `Sendable` for an internal struct or enum:

```swift
struct ParserState: ~Sendable {
    var offset = 0
}
```

It replaces the older `@available(*, unavailable) extension ParserState: Sendable {}` pattern. A subclass may still conform to `Sendable`.

In Swift 6.3 and later, a `Sendable` class can hold a weak reference if it never changes. Use `weak let owner: Owner?` instead of `@unchecked Sendable` around a `weak var`.

## Region-Based Isolation

The compiler allows non-`Sendable` types to cross isolation boundaries within the same region:

```swift
class Article {
    var title: String
    init(title: String) { self.title = title }
}

func check() {
    let article = Article(title: "Swift")
    
    Task {
        print(article.title) // ✅ OK - same region
    }
}
```

**Why**: No code mutates the value after the transfer, so no data race can occur.

### Breaks when accessed after transfer

Region-based isolation fails if your code accesses the value after the transfer:

```swift
func check() {
    let article = Article(title: "Swift")
    
    Task {
        print(article.title)
    }
    
    print(article.title) // ❌ Error - accessed after transfer
}
```

## The sending Keyword

The `sending` keyword enforces ownership transfer for non-`Sendable` types.

### Parameter values

Use `sending` on a parameter to transfer ownership into a function:

```swift
actor Logger {
    func log(article: Article) {
        print(article.title)
    }
}

func printTitle(article: sending Article) async {
    let logger = Logger()
    await logger.log(article: article)
}

// Usage
let article = Article(title: "Swift")
await printTitle(article: article)
// article no longer accessible here
```

### Return values

Use `sending` on a return type to transfer ownership to the caller's region:

```swift
@SomeActor
func createArticle(title: String) -> sending Article {
    return Article(title: title)
}
```

> **Course Deep Dive**: [Lesson 4.8: Understanding region-based isolation and the sending keyword](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) explains this topic in detail.

## Global Variables

Global variables must be concurrency-safe because any context can access them.

### Problem

A mutable global property without isolation is not concurrency-safe:

```swift
class ImageCache {
    static var shared = ImageCache() // ⚠️ Not concurrency-safe
}
```

### Solution 1: Actor isolation

Isolate the global variable to a global actor such as `@MainActor`:

```swift
@MainActor
class ImageCache {
    static var shared = ImageCache()
}
```

### Solution 2: Immutable and Sendable

Make the global variable an immutable `let` constant of a `Sendable` type:

```swift
final class ImageCache: Sendable {
    static let shared = ImageCache()
}
```

### Solution 3: nonisolated(unsafe)

Use `nonisolated(unsafe)` as a **last resort** when you guarantee thread safety:

```swift
struct APIProvider: Sendable {
    nonisolated(unsafe) static private(set) var shared: APIProvider!
    
    static func configure(apiURL: URL) {
        shared = APIProvider(apiURL: apiURL)
    }
}
```

Use `private(set)` to limit mutation points.

> **Course Deep Dive**: [Lesson 4.9: Concurrency-safe global variables](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) explains this topic in detail.

## Custom Locks and Sendable

### Legacy code with locks

Legacy classes with manual locks often use `@unchecked Sendable`:

```swift
final class BankAccount: @unchecked Sendable {
    private var balance: Int = 0
    private let lock = NSLock()
    
    func deposit(amount: Int) {
        lock.lock()
        balance += amount
        lock.unlock()
    }
    
    func getBalance() -> Int {
        lock.lock()
        defer { lock.unlock() }
        return balance
    }
}
```

### Migration strategy

**New code**: Use actors.

**Existing code**:
1. If the type is isolated and has a small scope, migrate it to an actor.
2. If the type is widely used, apply `@unchecked Sendable` and file a migration ticket.

```swift
// Better: Migrate to actor
actor BankAccount {
    private var balance: Int = 0
    
    func deposit(amount: Int) {
        balance += amount
    }
    
    func getBalance() -> Int {
        balance
    }
}
```

> **Course Deep Dive**: [Lesson 4.10: Combining Sendable with custom Locks](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) explains this topic in detail.

## Decision Tree

```
Need to share type across isolation domains?
├─ Value type (struct/enum)?
│  ├─ Public? → Add explicit Sendable
│  └─ Internal? → Implicit Sendable (if members Sendable)
│
├─ Reference type (class)?
│  ├─ Can be final + immutable? → Sendable
│  ├─ Needs mutation?
│  │  ├─ Can use actor? → Use actor (automatic Sendable)
│  │  ├─ Main thread only? → @MainActor
│  │  ├─ Only state is a Mutex (macOS 15 / iOS 18+)? → final class : Sendable (no @unchecked)
│  │  └─ Has custom lock (older OS)? → @unchecked Sendable (temporary, document the lock)
│  └─ Can be struct instead? → Refactor to struct
│
└─ Function/closure? → @Sendable attribute
```

## Common Patterns

### Restructure to avoid non-Sendable dependencies

Store only the `Sendable` properties that your type needs:

```swift
// Instead of storing non-Sendable type
public struct Person: Sendable {
    var hometown: String // Just the name
    
    init(hometown: Location) {
        self.hometown = hometown.name
    }
}
```

### Prefer actors for mutable state

Use an actor instead of `@unchecked Sendable` with manual locks:

```swift
// Instead of @unchecked Sendable with locks
actor Cache {
    private var items: [String: Data] = [:]
    
    func get(_ key: String) -> Data? {
        items[key]
    }
}
```

### Use @MainActor for UI-bound types

Isolate UI-bound view models to `@MainActor`:

```swift
@MainActor
class ViewModel: ObservableObject {
    @Published var items: [Item] = []
}
```

## Best Practices

1. **Prefer value types**: Structs and enums are easier to make `Sendable`.
2. **Use actors for mutable state**: Actors provide automatic thread safety.
3. **Avoid `@unchecked Sendable`**: Use it only for proven thread-safe code.
4. **Mark public types explicitly**: Do not rely on implicit conformance.
5. **Ensure all members are `Sendable`**: One non-`Sendable` member breaks conformance.
6. **Use `@MainActor` for UI types**: Global actor isolation simplifies view models.
7. **Capture immutably**: Use capture lists for mutable variables.
8. **Test with Thread Sanitizer**: Run Thread Sanitizer to catch runtime data races.
9. **File migration tickets**: Track all `@unchecked Sendable` usage.

## Further Learning

For migration strategies, real-world examples, and actor patterns, see [Swift Concurrency Course](https://www.swiftconcurrencycourse.com).
