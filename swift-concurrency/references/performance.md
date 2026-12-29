# Performance

Use this reference when:

- Async code runs slower than expected or causes UI hangs.
- You need to choose between synchronous, asynchronous, and parallel execution.
- You profile concurrency overhead with Instruments.

Skip this file if:

- The issue is a compiler diagnostic about isolation or `Sendable`. Use `actors.md` or `sendable.md`.
- You mainly need to fix a memory leak. Use `memory-management.md`.

## Contents

- [Core Principles](#core-principles)
- [Common Performance Issues](#common-performance-issues)
- [Using Xcode Instruments](#using-xcode-instruments)
- [Identifying Issues](#identifying-issues)
- [Suspension Points](#suspension-points)
- [Reducing Suspensions](#reducing-suspensions)
- [Analyzing Suspensions in Instruments](#analyzing-suspensions-in-instruments)
- [Choosing Execution Style](#choosing-execution-style)
- [Parallelism Costs](#parallelism-costs)
- [UX-Driven Decisions](#ux-driven-decisions)
- [Optimization Checklist](#optimization-checklist)
- [Common Patterns](#common-patterns)
- [Best Practices](#best-practices)
- [Debugging Performance](#debugging-performance)
- [Further Learning](#further-learning)

## Core Principles

### Measurement is essential

You cannot improve what you do not measure. Establish a baseline before you optimize.

### Start simple, optimize later

```
Synchronous → Asynchronous → Parallel
```

Move right only when profiling proves it is necessary.

### Three phases of concurrency

1. **No concurrency**: A synchronous method.
2. **Suspend without parallelism**: An asynchronous method.
3. **Advanced concurrency**: Parallel execution.

## Common Performance Issues

### UI hangs

Too much work on the main thread causes interface freezes.

### Poor parallelization

Funneling heavy work into a single task prevents parallel execution.

### Actor contention

Tasks that wait on a busy actor cause unnecessary suspensions.

## Using Xcode Instruments

### Swift Concurrency template

Press CMD + I, then select the "Swift Concurrency" template.

**Instruments included**:
- **Swift Tasks**: Tracks running, alive, and total tasks.
- **Swift Actors**: Shows actor execution and queue size.
- **Swift Executors** (Xcode 27): Shows tracks for the cooperative pool, the main actor, and custom executors. Names require an OS 27 target; older systems show "Unknown executor".

Since Xcode 27, Instruments groups tasks into Task Collections by name or place of creation. Assign a `name:` to your tasks. Record Time Profiler alongside Swift Concurrency to get a "Profile" detail with the call tree for task run time. In LLDB, `language swift task tree` prints the current tasks. Since Xcode 27.3, `xctrace show` prints the Task Forest of a trace as text.

### Key metrics

```
Tasks:
- Total count
- Running vs suspended
- Task states (Creating, Running, Suspended, Ending)

Actors:
- Queue size
- Execution time
- Contention points

Main Thread:
- Hangs
- Blocked time
```

### Task states

- **Creating**: The task is initializing.
- **Running**: The task is actively executing.
- **Suspended**: The task is waiting at an `await`.
- **Ending**: The task is completing.

> **Course Deep Dive**: This topic is covered in detail in [Lesson 10.1: Using Xcode Instruments to find performance bottlenecks](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference)

## Identifying Issues

### Main thread blocked

```swift
// ❌ All work on main thread
@MainActor
func generateWallpapers() {
    Task {
        for _ in 0..<100 {
            let image = generator.generate() // Blocks main thread
            wallpapers.append(image)
        }
    }
}
```

**Instruments shows**: A long main thread hang with no parallelism.

### Solution: Move to background

```swift
@MainActor
func generateWallpapers() {
    Task {
        for _ in 0..<100 {
            let image = await backgroundGenerator.generate()
            wallpapers.append(image)
        }
    }
}

actor BackgroundGenerator {
    func generate() -> Image {
        // Heavy work in background
    }
}
```

### Actor contention

```swift
actor Generator {
    func generate() -> Image {
        // Heavy work
    }
}

// ❌ Sequential through actor
for _ in 0..<100 {
    let image = await generator.generate() // Queue size = 1
}
```

**Instruments shows**: An actor queue size that never exceeds 1, with no parallelism.

### Solution: Remove unnecessary actor

```swift
struct Generator {
    @concurrent
    static func generate() async -> Image {
        // Heavy work, no shared state
    }
}

// ✅ Parallel execution
for i in 0..<100 {
    Task(name: "Image \(i)") {
        let image = await Generator.generate()
        await addToCollection(image)
    }
}
```

## Suspension Points

### What creates suspension

Every `await` is a potential suspension point:

```swift
let data = await fetchData() // May suspend
```

Suspension is not guaranteed. If isolation matches, the call may not suspend.

### Suspension surface area

The suspension surface area is the code between suspension points. A larger area makes it harder to reason about:
- Actor invariants
- Performance
- Thread hops
- Reentrancy
- State consistency

### Goal

- Complete work before you cross isolation.
- Cross isolation once.
- Finish the job.
- Cross isolation again only when necessary.

## Reducing Suspensions

### 1. Use synchronous methods

```swift
// ❌ Unnecessary async
private func scale(_ image: CGImage) async { }

func process(_ image: CGImage) async {
    let scaled = await scale(image) // Suspension point
}

// ✅ Synchronous helper
private func scale(_ image: CGImage) { }

func process(_ image: CGImage) async {
    let scaled = scale(image) // No suspension
}
```

**Rule**: If a method does not need to suspend, do not mark it as `async`.

### 2. Prevent actor reentrancy

```swift
// ❌ Reenters actor
actor BankAccount {
    func deposit(_ amount: Int) async {
        balance += amount
        await logTransaction() // Leaves actor
        balance += bonus // Reenters - state may have changed
    }
}

// ✅ Complete work before leaving
actor BankAccount {
    func deposit(_ amount: Int) async {
        balance += amount
        balance += bonus
        await logTransaction() // Leave after state changes
    }
}
```

### 3. Inherit isolation

```swift
// ❌ Switches isolation
@MainActor
func update() async {
    await process() // Switches away from main actor
}

// ✅ Inherits isolation (still requires await -- but no executor hop)
@MainActor
func update() async {
    await process() // Stays on main actor when nonisolated(nonsending)
}

nonisolated(nonsending) func process() async { }
```

> **Course Deep Dive**: This topic is covered in detail in [Lesson 10.2: Reducing suspension points by managing isolation effectively](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference)

### 4. Use non-suspending APIs

```swift
// ❌ May suspend
try await Task.checkCancellation()

// ✅ No suspension
if Task.isCancelled {
    return
}
```

### 5. Match Task entry isolation to its synchronous prefix

For unstructured `Task { ... }`, determine startup isolation from the synchronous prefix (everything before the first `await`). If that prefix needs main-actor access, keep inherited `@MainActor` entry. If the prefix does not need the main actor, use `Task { @concurrent in ... }`. Hop back with `MainActor.run` only when UI-owned mutation is necessary. A trivial non-main line (such as `print`) does **not** justify `@concurrent` when main-actor work already exists in the same prefix.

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

Delayed retry is one specialization of this rule:

```swift
// ❌ Can wait for MainActor, then suspend immediately
registrationRetryTask = Task { @MainActor [weak self] in
    try? await Task.sleep(for: .milliseconds(100))
    guard let self else { return }
    self.registrationRetryTask = nil
    self.updateConnectedTargetWindow()
}
```

The delay itself is not UI work. Starting on `@MainActor` can add an avoidable executor wait before reaching `Task.sleep`. This wait is especially noticeable when you schedule the task from another executor or while the main actor is busy.

```swift
// ✅ Sleep off-main, hop back only for the UI-owned work
registrationRetryTask = Task { @concurrent [weak self] in
    do {
        try await Task.sleep(for: .milliseconds(100))
    } catch is CancellationError {
        return
    }
    guard let self else { return }

    await MainActor.run {
        self.registrationRetryTask = nil
        self.updateConnectedTargetWindow()
    }
}
```

Use this rule for any unstructured task: delayed retries, backoff, timer-like work, off-main computation, and actor hops. Always check what runs before the first `await`, not what the task eventually does.

### 6. Embrace parallelism

```swift
// ❌ Sequential
for url in urls {
    let image = await download(url)
    images.append(image)
}

// ✅ Parallel
await withTaskGroup(of: Image.self) { group in
    for url in urls {
        group.addTask { await download(url) }
    }
    for await image in group {
        images.append(image)
    }
}
```

## Analyzing Suspensions in Instruments

### View task states

1. Select the Swift Tasks instrument.
2. Switch to the "Task States" view.
3. Look for Suspended states.
4. Check the suspension duration.

### Navigate to code

1. Click a task state (Running or Suspended).
2. Open Extended Detail.
3. Click the related method.
4. Use "Open in Source Viewer".

### Predict suspensions

```swift
Task {
    // State 1: Running
    // State 2: Suspended (switch to background)
    let data = await backgroundWork()
    // State 3: Running (in background)
    // State 4: Suspended (switch to main actor)
    // State 5: Running (on main actor)
    await MainActor.run {
        updateUI(data)
    }
}
```

### Optimization example

```swift
// Before: Two suspensions
Task {
    let data = await generate() // Suspension 1
    self.items.append(data) // Suspension 2 (back to main)
}

> **Course Deep Dive**: This topic is covered in detail in [Lesson 10.3: Using Xcode Instruments to detect and remove suspension points](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference)

// After: One suspension
Task { @concurrent in
    let data = generate() // No suspension (synchronous)
    await MainActor.run {
        self.items.append(data) // Suspension 1 (to main)
    }
}
```

## Choosing Execution Style

### Decision checklist

**Use async or parallel execution if**:
- [ ] The work blocks the main actor visibly (>16ms).
- [ ] The work scales with data (N items result in N cost).
- [ ] The work involves I/O (network or disk).
- [ ] The task benefits from combining operations.
- [ ] The code runs frequently.

If two or more items apply, async or parallel execution is justified.

### Start synchronous

```swift
// Start here
func processData(_ data: Data) -> Result {
    // Fast, in-memory work
}
```

**Move to async only if**:
- Instruments shows a main thread hang.
- Users report sluggishness.
- Work scales with input size.

### When to use async

```swift
func processData(_ data: Data) async -> Result {
    // Use when:
    // - Touches persistent storage
    // - Parses large datasets
    // - Network communication
    // - Proven slow by profiling
}
```

### When to use parallel

```swift
await withTaskGroup(of: Result.self) { group in
    for item in items {
        group.addTask { await process(item) }
    }
}

// Use when:
// - Multiple independent operations
// - Time-to-first-result matters

> **Course Deep Dive**: This topic is covered in detail in [Lesson 10.4: How to choose between serialized, asynchronous, and parallel execution](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference)
// - Work scales with collection size
// - Proven beneficial by profiling
```

## Parallelism Costs

### Tradeoffs

**Benefits**:
- Faster completion (if CPU-bound)
- Better resource utilization
- Improved responsiveness

**Costs**:
- Increased memory pressure
- CPU scheduling overhead
- System resource saturation
- Battery drain
- Thermal impact

### When parallelism hurts

```swift
// ❌ Over-parallelization
for i in 0..<1000 {
    Task { await lightWork(i) }
}
// Creates 1000 tasks for trivial work
```

**Better**: Batch the work or use fewer tasks.

## UX-Driven Decisions

### Smooth animations > raw speed

```swift
// 80ms on main thread, but animation stutters
@MainActor
func process() {
    heavyWork() // Freezes UI for 1 frame
}

// 100ms total, but smooth UI
@MainActor
func process() async {
    await backgroundWork() // UI stays responsive
}
```

**Perception**: Smooth animations feel faster than raw speed.

### Progress indication

```swift
@MainActor
func loadItems() async {
    isLoading = true
    
    for i in 0..<100 {
        let item = await fetchItem(i)
        items.append(item)
        progress = Double(i) / 100 // Incremental updates
    }
    
    isLoading = false
}
```

Background work with progress updates feels faster.

## Optimization Checklist

Before you optimize, answer these questions:

- [ ] Did you profile with Instruments?
- [ ] Is the main thread actually blocked?
- [ ] Can this work be synchronous?
- [ ] Are you over-parallelizing?
- [ ] Is actor contention the issue?
- [ ] Are the suspensions necessary?
- [ ] Does the UX require background work?
- [ ] Will this code scale with data?

Avoid these anti-patterns with unstructured tasks:
- Starting on inherited `@MainActor` when nothing in the synchronous prefix (before the first `await`) needs the main actor.
- Moving trivial non-main lines off `@MainActor` when the same synchronous prefix already includes required main-actor mutation.

## Common Patterns

### Move heavy work to background

```swift
// Before
@MainActor
func generate() {
    for _ in 0..<100 {
        let item = heavyGeneration()
        items.append(item)
    }
}

// After
@MainActor
func generate() async {
    for _ in 0..<100 {
        let item = await backgroundGenerate()
        items.append(item)
    }
}

@concurrent
func backgroundGenerate() async -> Item {
    // Heavy work off main thread
}
```

### Parallelize independent work

```swift
// Before: Sequential
for url in urls {
    let image = await download(url)
    images.append(image)
}

// After: Parallel
await withTaskGroup(of: Image.self) { group in
    for url in urls {
        group.addTask { await download(url) }
    }
    for await image in group {
        images.append(image)
    }
}
```

### Reduce actor hops

```swift
// Before: Multiple hops
actor Store {
    func process() async {
        let a = await fetch1() // Hop 1
        let b = await fetch2() // Hop 2
        let c = await fetch3() // Hop 3
        combine(a, b, c)
    }
}

// After: Batch fetches
actor Store {
    func process() async {
        async let a = fetch1()
        async let b = fetch2()
        async let c = fetch3()
        combine(await a, await b, await c) // One hop
    }
}
```

## Best Practices

1. **Profile before you optimize**: Measure a baseline first.
2. **Start synchronous**: Add `async` only when needed.
3. **Use Instruments regularly**: Catch issues early.
4. **Name tasks**: Make debugging in Instruments easier.
5. **Check suspension count**: Reduce unnecessary `await` calls.
6. **Avoid premature parallelism**: Parallelism has costs.
7. **Consider UX**: Smooth feels better than fast.
8. **Batch actor work**: Reduce actor contention.
9. **Test on real devices**: Simulators do not show real performance.
10. **Monitor in production**: Real usage patterns differ.

## Debugging Performance

### Instruments workflow

1. Profile with the Swift Concurrency template.
2. Identify main thread hangs.
3. Check task parallelism.
4. Analyze actor queue sizes.
5. Review suspension points.
6. Navigate to problematic code.
7. Apply optimizations.
8. Re-profile to verify the results.

### Red flags in Instruments

- Main thread blocked >16ms
- Actor queue size always 1
- High suspension count
- Tasks created but not running
- Excessive task creation (1000+)

## Further Learning

For real-world optimization examples, profiling techniques, and advanced performance patterns, see [Swift Concurrency Course](https://www.swiftconcurrencycourse.com).
