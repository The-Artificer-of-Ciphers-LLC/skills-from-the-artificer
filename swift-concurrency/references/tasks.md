# Tasks

## Contents

- [What is a Task?](#what-is-a-task)
- [Task References](#task-references)
- [Cancellation](#cancellation)
- [Error Handling](#error-handling)
- [SwiftUI Integration](#swiftui-integration)
- [Task Groups](#task-groups)
- [Discarding Task Groups](#discarding-task-groups)
- [Structured vs Unstructured Tasks](#structured-vs-unstructured-tasks)
- [Detached Tasks](#detached-tasks)
- [Task Priorities](#task-priorities)
- [Task.sleep() vs Task.yield()](#tasksleep-vs-taskyield)
- [async let vs TaskGroup](#async-let-vs-taskgroup)
- [Advanced: Task Timeout Pattern](#advanced-task-timeout-pattern)
- [Common Patterns](#common-patterns)
- [Common Mistakes Agents Make](#common-mistakes-agents-make)
- [Best Practices](#best-practices)
- [Further Learning](#further-learning)

Use this file when:

- You need to start async work from synchronous code.
- You are choosing between `Task`, `async let`, and task groups.
- You need guidance on cancellation, priorities, or structured and unstructured tasks.

Skip this file if:

- The problem is mainly actor isolation or sendability. Use `actors.md` or `sendable.md`.
- The work is stream-shaped. Use `async-sequences.md` or `async-algorithms.md`.

## What is a Task?

Tasks bridge synchronous and asynchronous contexts. They start executing immediately when you create them, without calling `resume()`.

```swift
func synchronousMethod() {
    Task {
        await someAsyncMethod()
    }
}
```

### Task entry isolation

`Task { ... }` inherits the enclosing isolation domain. Modules with `defaultIsolation(MainActor.self)` start bare tasks on `@MainActor` by default, which is easy to miss.

Choose task entry isolation by using the synchronous prefix rule (everything before the first `await`):
- If the prefix needs main-actor work, keep the inherited `@MainActor` entry.
- If the prefix does not need the main actor, use `Task { @concurrent in ... }` and hop back only for UI mutation.

```swift
// ❌ Prefix has no main-actor work; first await hops away
Task {
    await someActor.refresh()
}

// ✅ Prefix needs @MainActor; keep inherited main start
Task {
    print("debug")        // trivial non-main line rides along
    self.isLoading = true  // main-actor state before first await
    await fetchData()
}
```

For deeper guidance and expanded examples, see `threading.md#choosing-task-entry-isolation`.

## Task References

Storing a reference is optional, but it enables cancellation and waiting for results:

```swift
final class ImageLoader {
    var loadTask: Task<UIImage, Error>?
    
    func load() {
        loadTask = Task {
            try await fetchImage()
        }
    }
    
    deinit {
        loadTask?.cancel()
    }
}
```

Tasks run even if you do not keep a reference.

> **Course Deep Dive**: [Lesson 3.1: Introduction to tasks in Swift Concurrency](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) covers this topic in detail.

## Cancellation

### Checking for cancellation

Tasks must manually check for cancellation:

```swift
// Throws CancellationError if canceled
try Task.checkCancellation()

// Boolean check for custom handling
guard !Task.isCancelled else {
    return fallbackValue
}
```

### Where to check

Add checks at natural breakpoints:

```swift
let task = Task {
    // Before expensive work
    try Task.checkCancellation()
    
    let data = try await URLSession.shared.data(from: url)
    
    // After network, before processing
    try Task.checkCancellation()
    
    return processData(data)
}
```

### Child task cancellation

Canceling a parent automatically notifies all children:

```swift
let parent = Task {
    async let child1 = work(1)
    async let child2 = work(2)
    let results = try await [child1, child2]
}

parent.cancel() // Both children notified
```

Children must still check `Task.isCancelled` to stop work.

### Cleanup that must finish after cancellation

Cleanup code that checks for cancellation (or calls code that checks) stops early in a canceled task. With Swift 6.4 on OS 27 releases, shield the cleanup code. Using `await` in `defer` needs only the Swift 6.4 compiler:

```swift
@available(iOS 27, macOS 27, *)
func processFile(_ upload: Upload) async throws {
    defer {
        await withTaskCancellationShield {
            await upload.close()   // Task.isCancelled reads false in here
        }
    }
    try await upload.send()
}
```

The shield hides cancellation without undoing it, so the task remains canceled when the scope ends. Shield only short, bounded cleanup. On earlier systems, run the cleanup in an unstructured task and await its `value`.

> **Course Deep Dive**: [Lesson 3.2: Task cancellation](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) covers this topic in detail.

## Error Handling

Swift infers task error types from the operation:

```swift
// Can throw
let throwingTask: Task<String, Error> = Task {
    throw URLError(.badURL)
}

// Cannot throw
let nonThrowingTask: Task<String, Never> = Task {
    "Success"
}
```

### Errors nobody reads

Swift 6.4 (Xcode 27) emits a warning when you create a throwing `Task` and drop its value, because the error disappears:

```swift
Task { try await save() }               // ⚠️ unstructured throwing task ... is not used
Task {                                   // ✅ handled inside
    do { try await save() } catch { report(error) }
}
_ = Task { try await save() }            // ✅ silent on purpose
```

Use the second form. The warning flags existing behavior, so treat each warning as a possible lost error instead of silencing it with `_ =`.

### Awaiting results

```swift
do {
    let result = try await task.value
} catch {
    // Handle error
}
```

### Handling errors internally

```swift
let safeTask: Task<String, Never> = Task {
    do {
        return try await riskyOperation()
    } catch {
        return "Fallback value"
    }
}
```

> **Course Deep Dive**: [Lesson 3.3: Error handling in Tasks](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) covers this topic in detail.

## SwiftUI Integration

### The .task modifier

The `.task` modifier automatically manages the task lifetime with the view lifecycle:

```swift
struct ContentView: View {
    @State private var data: Data?
    
    var body: some View {
        Text(data?.description ?? "Loading...")
            .task {
                data = try? await fetchData()
            }
    }
}
```

The task cancels automatically when the view disappears.

### Reacting to value changes

```swift
.task(id: searchQuery) {
    await performSearch(searchQuery)
}
```

When `searchQuery` changes:
1. The previous task cancels.
2. A new task starts with the updated value.

> **Course Deep Dive**: [Lesson 3.12: Running tasks in SwiftUI](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) covers this topic in detail.

### Priority configuration

```swift
// High priority (default for SwiftUI)
.task(priority: .userInitiated) {
    await fetchUserData()
}

// Lower priority for background work
.task(priority: .low) {
    await trackAnalytics()
}
```

## Task Groups

Use task groups for dynamic parallel task execution when the task count is unknown at compile time.

### Basic usage

```swift
await withTaskGroup(of: UIImage.self) { group in
    for url in photoURLs {
        group.addTask {
            await downloadPhoto(url: url)
        }
    }
}
```

### Collecting results

```swift
let images = await withTaskGroup(of: UIImage.self) { group in
    for url in photoURLs {
        group.addTask { await downloadPhoto(url: url) }
    }
    
    return await group.reduce(into: []) { $0.append($1) }
}
```

### Error handling

```swift
let images = try await withThrowingTaskGroup(of: UIImage.self) { group in
    for url in photoURLs {
        group.addTask { try await downloadPhoto(url: url) }
    }
    
    // Iterate to propagate errors
    var results: [UIImage] = []
    for try await image in group {
        results.append(image)
    }
    return results
}
```

**Critical**: Errors in child tasks do not automatically fail the group. Iterate with `for try await`, `next()`, or `reduce()` to propagate errors.

> **Course Deep Dive**: [Lesson 3.5: Task Groups](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) covers this topic in detail.

### Early termination on error

```swift
try await withThrowingTaskGroup(of: Data.self) { group in
    for id in ids {
        group.addTask { try await fetch(id) }
    }
    
    // First error cancels remaining tasks
    while let data = try await group.next() {
        process(data)
    }
}
```

### Cancellation

```swift
await withTaskGroup(of: Result.self) { group in
    for item in items {
        group.addTask { await process(item) }
    }
    
    // Cancel all remaining tasks
    group.cancelAll()
}
```

Or prevent adding a task to a canceled group:

```swift
let didAdd = group.addTaskUnlessCancelled {
    await work()
}
```

## Discarding Task Groups

Use discarding task groups for fire-and-forget operations when results do not matter:

```swift
await withDiscardingTaskGroup { group in
    group.addTask { await logEvent("user_login") }
    group.addTask { await preloadCache() }
    group.addTask { await syncAnalytics() }
}
```

### Benefits

- Lower memory usage (does not store results)
- No `next()` calls required
- Waits for completion automatically
- Ideal for side effects

### Error handling

```swift
try await withThrowingDiscardingTaskGroup { group in
    group.addTask { try await uploadLog() }
    group.addTask { try await syncSettings() }
}
// First error cancels group and throws
```

### Real-world pattern: Multiple notifications

```swift
extension NotificationCenter {
    func notifications(named names: [Notification.Name]) -> AsyncStream<()> {
        AsyncStream { continuation in
            let task = Task {
                await withDiscardingTaskGroup { group in
                    for name in names {
                        group.addTask {
                            for await _ in self.notifications(named: name) {
                                continuation.yield(())
                            }
                        }
                    }
                }
                continuation.finish()
            }
            
            continuation.onTermination = { _ in task.cancel() }
        }
    }
}

// Usage
for await _ in NotificationCenter.default.notifications(
    named: [.userDidLogin, UIApplication.didBecomeActiveNotification]
) {
    refreshData()
}
```

> **Course Deep Dive**: [Lesson 3.6: Discarding Task Groups](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) covers this topic in detail.

## Structured vs Unstructured Tasks

### Structured (preferred)

Structured tasks bind to a parent, inherit context, and cancel automatically:

```swift
// async let
async let data1 = fetch(1)
async let data2 = fetch(2)
let results = await [data1, data2]

// Task groups
await withTaskGroup(of: Data.self) { group in
    group.addTask { await fetch(1) }
    group.addTask { await fetch(2) }
}
```

> **Course Deep Dive**: [Lesson 3.7: The difference between structured and unstructured tasks](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) covers this topic in detail.

### Unstructured (use sparingly)

Unstructured tasks have an independent lifecycle and require manual cancellation:

```swift
// Regular task (unstructured but inherits priority)
let task = Task {
    await doWork()
}

// Detached task (completely independent)
Task.detached(priority: .background) {
    await cleanup()
}
```

## Detached Tasks

**Use as a last resort.** Detached tasks do not inherit:
- Priority
- Task-local values
- Cancellation state

```swift
Task.detached(priority: .background) {
    await DirectoryCleaner.cleanup()
}
```

### When to use

- Independent background work
- No connection to parent needed
- Acceptable to complete after parent cancels
- No `self` references needed

**Prefer**: Use task groups or `async let` for most parallel work.

> **Course Deep Dive**: [Lesson 3.4: Detached Tasks](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) covers this topic in detail.

## Task Priorities

### Available priorities

```swift
.high           // Immediate user feedback
.userInitiated  // User-triggered work (same as .high)
.medium         // Default for detached tasks
.utility        // Longer-running, non-urgent
.low            // Same raw value as .utility (not .background)
.background     // Lowest priority
```

### Setting priority

```swift
Task(priority: .background) {
    await prefetchData()
}
```

### Priority inheritance

Structured tasks inherit the parent priority:

```swift
Task(priority: .high) {
    async let result = work() // Also .high
    await result
}
```

Detached tasks do not inherit priority:

```swift
Task(priority: .high) {
    Task.detached {
        // Runs at .medium (default)
    }
}
```

### Priority escalation

The system automatically elevates priority to prevent priority inversion:
- An actor waiting on a lower-priority task
- A high-priority task awaiting `.value` of a lower-priority task

> **Course Deep Dive**: [Lesson 3.8: Managing Task priorities](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) covers this topic in detail.

## Task.sleep() vs Task.yield()

### Task.sleep()

`Task.sleep()` suspends for a fixed duration without blocking:

```swift
try await Task.sleep(for: .seconds(5))
```

**Use for:**
- Debouncing user input
- Polling intervals
- Rate limiting
- Artificial delays

**Respects cancellation** (throws `CancellationError`).

### Task.yield()

`Task.yield()` temporarily suspends to allow other tasks to run:

```swift
await Task.yield()
```

**Use for:**
- Testing async code
- Allowing cooperative scheduling

**Note**: If the current task has the highest priority, it may resume immediately.

### Practical: Debounced search

```swift
func search(_ query: String) async {
    guard !query.isEmpty else {
        searchResults = allResults
        return
    }
    
    do {
        try await Task.sleep(for: .milliseconds(500))
        searchResults = allResults.filter { $0.contains(query) }
    } catch {
        // Canceled (user kept typing)
    }
}

// In SwiftUI
.task(id: searchQuery) {
    await searcher.search(searchQuery)
}
```

> **Course Deep Dive**: [Lesson 3.10: Task.yield() vs. Task.sleep()](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) covers this topic in detail.

## async let vs TaskGroup

| Feature | async let | TaskGroup |
|---------|-----------|-----------|
| Task count | Fixed at compile-time | Dynamic at runtime |
| Syntax | Lightweight | More verbose |
| Cancellation | Implicitly canceled and awaited on scope exit | Body awaits children on normal return (no cancel); canceled on throw or `cancelAll()` |
| Use when | 2 to 5 known parallel tasks | Loop-based parallel work |

```swift
// async let: Known task count
async let user = fetchUser()
async let settings = fetchSettings()
let profile = Profile(user: await user, settings: await settings)

// TaskGroup: Dynamic task count
await withTaskGroup(of: Image.self) { group in
    for url in urls {
        group.addTask { await download(url) }
    }
}
```

## Advanced: Task Timeout Pattern

Create a timeout wrapper by using task groups:

```swift
func withTimeout<T: Sendable>(
    _ duration: Duration,
    operation: @Sendable @escaping () async throws -> T
) async throws -> T {
    try await withThrowingTaskGroup(of: T.self) { group in
        group.addTask { try await operation() }
        
        group.addTask {
            try await Task.sleep(for: duration)
            throw TimeoutError()
        }
        
        guard let result = try await group.next() else {
            throw TimeoutError()
        }
        
        group.cancelAll()
        return result
    }
}

// Usage
let data = try await withTimeout(.seconds(5)) {
    try await slowNetworkRequest()
}
```

**Calling `cancelAll()` is critical.** Without it, the losing task keeps running until scope exit.

When someone cancels the task, `Task.sleep` throws `CancellationError`, which makes it a useful cancellation checkpoint in polling loops. `Task.yield()` only gives other tasks a chance to run and does not check cancellation. If the current task has the highest priority, it may resume immediately.

> **Course Deep Dive**: [Lesson 3.14: Creating a Task timeout handler using a Task Group (advanced)](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) covers this topic in detail.

## Common Patterns

### Sequential with early exit

```swift
let user = try await fetchUser()
guard user.isActive else { return }

let posts = try await fetchPosts(userId: user.id)
```

### Parallel independent work

```swift
async let user = fetchUser()
async let settings = fetchSettings()
async let notifications = fetchNotifications()

let data = try await (user, settings, notifications)
```

### Mixed: Sequential then parallel

```swift
let user = try await fetchUser()

async let posts = fetchPosts(userId: user.id)
async let followers = fetchFollowers(userId: user.id)

let profile = Profile(
    user: user,
    posts: try await posts,
    followers: try await followers
)
```

## Common Mistakes Agents Make

- Replacing structured child work with many unrelated top-level tasks.
- Using `Task.detached` only to run work in the background.
- Ignoring cancellation in long-running operations.
- Keeping a stored task forever without a clear owner or cleanup path.
- Picking entry isolation from the enclosing context instead of the synchronous prefix. Use `Task { @concurrent in ... }` for `Task { await someActor.x() }` from `@MainActor`. Keep inherited `@MainActor` when the prefix mutates `@MainActor` state, even if it includes a `print`.
- Treating priorities as guarantees instead of hints. The system automatically elevates priority to prevent inversion, such as when a high-priority task awaits `.value` of a lower-priority task. Do not rely on priority for correctness.

## Best Practices

1. **Check cancellation regularly** in long-running tasks.
2. **Use structured concurrency** and avoid detached tasks.
3. **Use the SwiftUI `.task` modifier** for view-bound work.
4. **Choose the right tool**: use `async let` for fixed counts and `TaskGroup` for dynamic counts.
5. **Handle errors explicitly** in throwing task groups.
6. **Set priority only when needed** because tasks inherit priority by default.
7. **Do not mutate task groups** from outside their creation context.

## Further Learning

For hands-on examples, advanced patterns, and migration strategies, see [Swift Concurrency Course](https://www.swiftconcurrencycourse.com).
