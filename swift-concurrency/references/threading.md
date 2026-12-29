# Threading

## Contents

- [Core Concepts](#core-concepts)
- [Cooperative Thread Pool](#cooperative-thread-pool)
- [Threading Mindset to Isolation Mindset](#threading-mindset-to-isolation-mindset)
- [Suspension Points](#suspension-points)
- [Choosing Task Entry Isolation](#choosing-task-entry-isolation)
- [Thread Execution Patterns](#thread-execution-patterns)
- [Swift 6.2 Changes](#swift-62-changes)
- [Default Isolation Domain (SE-466)](#default-isolation-domain-se-466)
- [Debugging Thread Execution](#debugging-thread-execution)
- [Common Misconceptions](#common-misconceptions)
- [Why Sendable Matters](#why-sendable-matters)
- [Best Practices](#best-practices)
- [Migration Strategy](#migration-strategy)
- [Decision Tree](#decision-tree)
- [GCD to Isolation Domain Migration](#gcd-to-isolation-domain-migration)
- [Decision Rules](#decision-rules)
- [Common Mistakes Agents Make](#common-mistakes-agents-make)
- [Performance Insights](#performance-insights)
- [Further Learning](#further-learning)

Use this file when:

- You must understand the relationship between tasks and threads.
- You debug suspension points, actor reentrancy, or unexpected execution contexts.
- You need Swift 6.2 behavior guidance for `nonisolated async`, `@concurrent`, and `nonisolated(nonsending)`.

Skip this file if:

- You mainly need to protect mutable state. Use `actors.md` instead.
- You need to make types safe to transfer. Use `sendable.md` instead.

## Core Concepts

### What is a Thread?

A thread is a system-level resource that runs instructions. Creating and switching threads has high overhead. Swift Concurrency abstracts thread management away from your code.

### Tasks vs Threads

**Tasks** are units of async work that are not tied to specific threads. Swift schedules tasks dynamically on available threads from a cooperative pool.

**Key insight**: No direct relationship exists between one task and one thread.

> **Course Deep Dive**: See [Lesson 7.1: How Threads relate to Tasks](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) for full details.

**Important (Swift 6+)**: Do not use `Thread.current` inside async contexts. In Swift 6 language mode, `Thread.current` is unavailable from asynchronous contexts and fails to compile. Reason in terms of isolation domains. Use Instruments and the debugger to observe execution when needed.

## Cooperative Thread Pool

Swift creates only as many threads as CPU cores. Tasks share these threads efficiently.

### How it works

1. **Limited threads**: The number of threads matches the CPU core count.
2. **Task scheduling**: Swift schedules tasks onto available threads.
3. **Suspension**: At `await`, the task suspends and frees the thread for other work.
4. **Resumption**: The task resumes on any available thread, not necessarily the same one.

```swift
func example() async throws {
    // Started on some thread in the cooperative pool
    
    try await Task.sleep(for: .seconds(1))
    
    // Resumed on a likely different thread (don't read Thread.current to check: unavailable in Swift 6 async contexts)
}
```

### Benefits over GCD

**Prevents thread explosion**:
- No excessive thread creation
- No high memory overhead from idle threads
- No excessive context switching
- No priority inversion

**Better performance**:
- Fewer threads reduce context switching
- Continuations replace blocking calls
- CPU cores stay busy efficiently

## Threading Mindset to Isolation Mindset

### Old way (GCD)

```swift
// Thinking about threads
DispatchQueue.main.async {
    // Update UI on main thread
}

DispatchQueue.global(qos: .background).async {
    // Heavy work on background thread
}
```

### New way (Swift Concurrency)

```swift
// Thinking about isolation domains
@MainActor
func updateUI() {
    // Runs on main actor (usually main thread)
}

func heavyWork() async {
    // Runs on any available thread in pool
}
```

### Think in isolation domains

**Do not ask**: "What thread should this run on?"

**Ask**: "What isolation domain should own this work?"

- `@MainActor` for UI updates
- Custom actors for specific state
- Nonisolated for general async work

### Provide hints, not commands

```swift
Task(priority: .userInitiated) {
    await doWork()
}
```

You describe the nature of the work instead of assigning threads. Swift optimizes the execution.

> **Course Deep Dive**: See [Lesson 7.2: Getting rid of the "Threading Mindset"](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) for full details.

## Suspension Points

### What is a suspension point?

A suspension point is a moment where a task **may** pause to allow other work. An `await` keyword marks it.

```swift
let data = await fetchData() // Potential suspension
```

**Critical**: `await` marks a *possible* suspension, not a guaranteed one. If the operation completes synchronously, no suspension occurs.

### Why suspension points matter

1. **Code may pause unexpectedly**: The task resumes later, possibly on a different thread.
2. **State can change**: Other code can modify mutable state during suspension.
3. **Actor reentrancy**: Other tasks can access the actor during suspension.

The same entry-isolation rule applies to any unstructured task. Choose startup isolation based on what the synchronous prefix needs. If nothing before the first `await` needs the main actor, prefer `Task { @concurrent in ... }` and hop back with `MainActor.run` only for UI mutation. This applies whether that first operation is `Task.sleep`, an actor hop, a `print`, or a `Sendable` computation. If the synchronous prefix already needs the main actor for one statement, keep nearby cheap lines on main with it instead of splitting them out.

### Actor reentrancy example

```swift
actor BankAccount {
    private var balance: Int = 0
    
    func deposit(amount: Int) async {
        balance += amount
        print("Balance: \(balance)")
        
        await logTransaction(amount) // ⚠️ Suspension point
        
        balance += 10 // Bonus
        print("After bonus: \(balance)")
    }
    
    func logTransaction(_ amount: Int) async {
        try? await Task.sleep(for: .seconds(1))
    }
}

// Two concurrent deposits
async let _ = account.deposit(amount: 100)
async let _ = account.deposit(amount: 100)

// Unexpected: 100 → 200 → 210 → 220
// Expected:   100 → 110 → 210 → 220
```

**Why**: During `logTransaction`, the second deposit runs and modifies `balance` before the first deposit completes.

### Avoiding reentrancy bugs

**Complete actor work before suspending**:

```swift
func deposit(amount: Int) async {
    balance += amount
    balance += 10 // Bonus applied first
    print("Final balance: \(balance)")
    
    await logTransaction(amount) // Suspend after state changes
}
```

**Rule**: Do not mutate actor state after suspension points.

> **Course Deep Dive**: See [Lesson 7.3: Understanding Task suspension points](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) for full details.

## Choosing Task Entry Isolation

For an unstructured `Task { ... }`, choose entry isolation based on the synchronous prefix (everything before the first `await`), not on where you created the task.

Two common reasons cause a bare `Task { ... }` to start on `@MainActor`:
- You spawn the task from a `@MainActor` context.
- The module enables default main-actor isolation (for example, `defaultIsolation(MainActor.self)`).

Rule:
- If the synchronous prefix contains any main-actor work, keep inherited main-actor entry.
- If the synchronous prefix contains no main-actor work, start with `Task { @concurrent in ... }` and hop back to `MainActor` only when needed.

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

The delayed-retry `Task.sleep` pattern (see `performance.md` "Match Task entry isolation to its synchronous prefix") specializes this same rule. The wait is usually not UI-owned, while the final mutation is.

Note that `Task { @concurrent in ... }` changes the isolation of the closure. Move any non-Sendable state capture inside the `MainActor.run { ... }` hop. Alternatively, capture it weakly (such as `[weak self]` plus `guard let self`) before use. The examples above stay safe because they keep `self` use inside `MainActor.run`. If the body must touch non-Sendable state directly, read `sendable.md` before you use `@concurrent`.

## Thread Execution Patterns

### Default: Background threads

Tasks run on the cooperative thread pool (background threads):

```swift
Task {
    // Runs on the cooperative thread pool (background thread)
}
```

### Main thread execution

Use `@MainActor` for the main thread:

```swift
@MainActor
func updateUI() {
    Task {
        // Inherits @MainActor: runs on the main thread
    }
}
```

### Inheritance example

```swift
@MainActor
func updateUI() async {
    // Main thread
    
    await backgroundTask() // Switches to background
    
    // Back on main: returns to the main actor after the await
}

func backgroundTask() async {
    // Background: nonisolated, runs off the main actor
}
```

## Swift 6.2 Changes

### Nonisolated async functions (SE-461)

**Old behavior**: Nonisolated async functions always switch to the background.

**New behavior**: Nonisolated async functions inherit the isolation of the caller by default.

```swift
class NotSendable {
    func performAsync() async {
        // Which thread this runs on depends on the caller's isolation
    }
}

@MainActor
func caller() async {
    let obj = NotSendable()
    await obj.performAsync()
    // Old: Background thread
    // New: Main thread (inherits @MainActor)
}
```

### Enabling new behavior

In Swift 6.2+ (Xcode 26+):

```swift
// Build setting or swift-settings
.enableUpcomingFeature("NonisolatedNonsendingByDefault")
```

### Opting out with @concurrent

Force a function to switch away from the isolation of the caller:

```swift
@concurrent
func performAsync() async {
    // Always runs on the cooperative pool (background)
}
```

### nonisolated(nonsending)

Prevent sending non-Sendable values across isolation boundaries:

```swift
nonisolated(nonsending) func storeTouch(...) async {
    // Runs on caller's isolation, no value sending
}
```

> **Course Deep Dive**: See [Lesson 7.4: Dispatching to different threads using nonisolated(nonsending) and @concurrent (Updated for Swift 6.2)](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) for full details.

**Use when**: The method does not need to switch isolation, so you avoid `Sendable` requirements.

## Default Isolation Domain (SE-466)

### Configuring default isolation

**Build setting** (Xcode 16+):
- Default Actor Isolation: `MainActor` or `None`

**Swift Package**:

```swift
.target(
    name: "MyTarget",
    swiftSettings: [
        .defaultIsolation(MainActor.self)
    ]
)
```

### Why change default?

Most app code runs on the main thread. Setting `@MainActor` as the default:
- Reduces false warnings
- Avoids cascading concurrency errors
- Makes migration easier

### Inference with @MainActor default

```swift
// With @MainActor as default:

func f() {} // Inferred: @MainActor

class C {
    init() {} // Inferred: @MainActor
    static var value = 10 // Inferred: @MainActor
}

@MyActor
struct S {
    func f() {} // Inferred: @MyActor (explicit override)
}

> **Course Deep Dive**: This topic is covered in detail in [Lesson 7.5: Controlling the default isolation domain (Updated for Swift 6.2)](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference)
```

### Per-module setting

You must opt in for each module or package. This setting is not global across dependencies.

### Backward compatibility

This feature is opt-in only. The default remains `nonisolated` if you do not specify it.

## Debugging Thread Execution

### Print current thread

**Important**: `Thread.current` is unavailable in Swift 6 language mode from async contexts. The compiler error states: "Class property 'current' is unavailable from asynchronous contexts; Thread.current cannot be used from async contexts."

**Workaround** (Swift 6+ mode only):

```swift
extension Thread {
    public static var currentThread: Thread {
        Thread.current
    }
}

print("Thread: \(Thread.currentThread)")
```

### Debug navigator

1. Set a breakpoint in the task.
2. Select Debug, then select Pause.
3. Check the Debug Navigator for thread information.

### Verify main thread

```swift
assert(Thread.isMainThread)
```

## Common Misconceptions

### Incorrect: Each Task runs on a new thread

**Wrong**. Tasks share a limited thread pool and reuse threads.

### Incorrect: await blocks the thread

**Wrong**. `await` suspends the task without blocking the thread. Other tasks can use the thread.

### Incorrect: Task execution order is guaranteed

**Wrong**. Tasks execute based on system scheduling. Use `await` to enforce order.

### Incorrect: Same task means same thread

**Wrong**. A task can resume on a different thread after suspension.

## Why Sendable Matters

Tasks move between threads unpredictably:

```swift
func example() async {
    // Runs on one thread of the pool
    await someWork()
    // May continue on another. `Thread.current` is unavailable here, so inspect threads in the debugger.
}
```

Values that cross suspension points may cross threads. **Sendable** ensures safety across those boundaries.

## Best Practices

1. **Stop thinking about threads**: Think in isolation domains instead.
2. **Trust the system**: Let Swift optimize thread usage.
3. **Use @MainActor for UI**: Keep main-thread execution clear and explicit.
4. **Minimize suspension points in actors**: Reduce the risk of reentrancy bugs.
5. **Complete state changes before suspending**: Prevent inconsistent state.
6. **Use priorities as hints**: Treat priorities as hints, not guarantees.
7. **Make types Sendable**: Keep data safe across thread boundaries.
8. **Enable Swift 6.2 features**: Use better defaults for easier migration.
9. **Set default isolation for apps**: Reduce false compiler warnings.
10. **Do not force thread switching**: Let Swift schedule work automatically.

## Migration Strategy

### For new projects (Xcode 16+)

1. Set default isolation to `@MainActor`.
2. Enable `NonisolatedNonsendingByDefault`.
3. Use `@concurrent` for explicit background work.

### For existing projects

1. Enable Swift 6 language mode gradually.
2. Consider changing the default isolation.
3. Use `@concurrent` to keep old behavior where needed.
4. Migrate module by module.

## Decision Tree

```
Need to control execution?
├─ UI updates? → @MainActor
├─ Specific state isolation? → Custom actor
├─ Background work? → Regular async (trust Swift)
└─ Need to force background? → @concurrent (Swift 6.2+)

Seeing Sendable warnings?
├─ Can make type Sendable? → Add conformance
├─ Same isolation OK? → nonisolated(nonsending)
└─ Need different isolation? → Make Sendable or refactor
```

## GCD to Isolation Domain Migration

Ask "what isolation domain should own this work?" instead of "what thread should this run on?".

- `DispatchQueue.main.async { }` -> `@MainActor func updateUI()`
- `DispatchQueue.global().async { }` -> `func work() async` (or `@concurrent` if it must leave caller isolation)
- `DispatchQueue(label:).sync { }` -> `actor` or `Mutex` for protecting state
- Serial queue for ordering -> `actor` (guarantees serial access)

## Decision Rules

- UI state -> usually `@MainActor`
- Mutable shared state -> usually an `actor`
- Plain async work with no isolated state -> `async` API with explicit ownership
- Work that must hop away from caller isolation under Swift 6.2 behavior -> consider `@concurrent`

## Common Mistakes Agents Make

- Recommending GCD queue hopping when actor isolation already expresses the ownership model.
- Debugging correctness by thread ID instead of by isolation and ordering.
- Treating `await` as a blocking call when it suspends the task and frees the thread.
- Mapping each `Task` to a conceptual thread.
- Picking task entry isolation by the enclosing context instead of by the synchronous prefix of the task. If a `Task { ... }` from `@MainActor` hops away at its first `await` with no main-actor work before it, use `Task { @concurrent in ... }`.

## Performance Insights

### Why fewer threads give better performance

- **Less context switching**: The CPU spends more time on actual work.
- **Better cache utilization**: Threads stay on the same cores longer.
- **No thread explosion**: Resource usage stays predictable.
- **Forward progress**: Threads never block and stay productive.

### Cooperative pool advantages

- Matches hardware with one thread per core
- Prevents oversubscription
- Schedules tasks efficiently
- Balances load automatically

## Further Learning

For migration strategies, real-world examples, and advanced threading patterns, see [Swift Concurrency Course](https://www.swiftconcurrencycourse.com).
