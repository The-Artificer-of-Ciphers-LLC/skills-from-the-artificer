# Core Data and Swift Concurrency

Use this reference when:

- You must use Core Data with `async`/`await` or actors.
- `NSManagedObject` instances cross context or actor boundaries.
- You must resolve default `@MainActor` isolation conflicts with generated `NSManagedObject` subclasses.

Skip this file if:

- The issue is general actor isolation, not Core Data. Use `actors.md`.
- You need general `Sendable` guidance. Use `sendable.md`.

## Contents

- [Core Principles](#core-principles)
- [Available Async APIs](#available-async-apis)
- [Data Access Objects (DAO)](#data-access-objects-dao)
- [Working Without DAOs](#working-without-daos)
- [Bridging Closures to Async](#bridging-closures-to-async)
- [Simple CoreDataStore Pattern](#simple-coredatastore-pattern)
- [Custom Actor Executor (Advanced)](#custom-actor-executor-advanced)
- [Default MainActor Isolation](#default-mainactor-isolation)
- [Common Patterns](#common-patterns)
- [SwiftUI Integration](#swiftui-integration)
- [Best Practices](#best-practices)
- [Debugging](#debugging)
- [Decision Tree](#decision-tree)
- [Migration Strategy](#migration-strategy)
- [Common Mistakes](#common-mistakes)
- [Common Mistakes Agents Make](#common-mistakes-agents-make)
- [Further Learning](#further-learning)

## Core Principles

### Thread safety still matters

Swift Concurrency does not change the thread safety rules of Core Data:

- Do not pass `NSManagedObject` instances between threads.
- Access objects only on the thread of their context.
- Pass `NSManagedObjectID` values safely because `NSManagedObjectID` is thread-safe.

### NSManagedObject cannot be Sendable

```swift
@objc(Article)
public class Article: NSManagedObject {
    @NSManaged public var title: String // ❌ Mutable, can't be Sendable
}
```

Do not use `@unchecked Sendable`. It hides compiler warnings without making the object thread-safe.

> **Course Deep Dive**: This topic is covered in detail in [Lesson 9.1: An introduction to Swift Concurrency and Core Data](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference)

## Available Async APIs

### Context perform

```swift
extension NSManagedObjectContext {
    func perform<T>(
        schedule: ScheduledTaskType = .immediate,
        _ block: @escaping () throws -> T
    ) async rethrows -> T
}
```

### What is missing

Core Data provides no async alternative for this method:

```swift
func loadPersistentStores(
    completionHandler: @escaping (NSPersistentStoreDescription, Error?) -> Void
)
```

Bridge this completion handler manually as shown below.

## Data Access Objects (DAO)

Data Access Objects are thread-safe value types that represent managed objects.

### Pattern

```swift
// Managed object (not Sendable)
@objc(Article)
public class Article: NSManagedObject {
    @NSManaged public var title: String?
    @NSManaged public var timestamp: Date?
}

// DAO (Sendable)
struct ArticleDAO: Sendable, Identifiable {
    let id: NSManagedObjectID
    let title: String
    let timestamp: Date
    
    init?(managedObject: Article) {
        guard let title = managedObject.title,
              let timestamp = managedObject.timestamp else {
            return nil
        }
        self.id = managedObject.objectID
        self.title = title
        self.timestamp = timestamp
    }
}
```

### Benefits

- **Sendable**: Safe to pass across isolation domains
- **Immutable**: Prevents accidental mutations
- **Clear API**: Makes data transfer explicit

### Drawbacks

- **Requires rewrite**: Requires updates to all fetch and mutation logic
- **Boilerplate**: Requires a DAO for each entity
- **Complexity**: Adds an extra layer of abstraction

> **Course Deep Dive**: This topic is covered in detail in [Lesson 9.2: Sendable and NSManageObjects](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference)

## Working Without DAOs

Pass only `NSManagedObjectID` between contexts.

### Basic pattern

```swift
@MainActor
func fetchArticle(id: NSManagedObjectID) -> Article? {
    viewContext.object(with: id) as? Article
}

func processInBackground(articleID: NSManagedObjectID) async throws {
    let backgroundContext = container.newBackgroundContext()
    try await backgroundContext.perform {
        guard let article = backgroundContext.object(with: articleID) as? Article else {
            return
        }
        // Process article
        try backgroundContext.save()
    }
}
```

### NSManagedObjectID is Sendable

```swift
// Safe to pass between tasks
let articleID = article.objectID

Task {
    await processInBackground(articleID: articleID)
}
```

## Bridging Closures to Async

### Load persistent stores

```swift
extension NSPersistentContainer {
    func loadPersistentStores() async throws {
        try await withCheckedThrowingContinuation { continuation in
            self.loadPersistentStores { description, error in
                if let error {
                    continuation.resume(throwing: error)
                } else {
                    continuation.resume(returning: ())
                }
            }
        }
    }
}

// Usage
try await container.loadPersistentStores()
```

## Simple CoreDataStore Pattern

Enforce isolation at the API level:

```swift
nonisolated struct CoreDataStore {
    static let shared = CoreDataStore()
    
    let persistentContainer: NSPersistentContainer
    private var viewContext: NSManagedObjectContext {
        persistentContainer.viewContext
    }
    
    private init() {
        persistentContainer = NSPersistentContainer(name: "MyApp")
        persistentContainer.viewContext.automaticallyMergesChangesFromParent = true
        
        Task { [persistentContainer] in
            try? await persistentContainer.loadPersistentStores()
        }
    }
    
    // View context operations (main thread)
    @MainActor
    func perform(_ block: (NSManagedObjectContext) throws -> Void) rethrows {
        try block(viewContext)
    }
    
    // Background operations
    @concurrent
    func performInBackground<T>(
        _ block: @escaping (NSManagedObjectContext) throws -> T
    ) async rethrows -> T {
        let context = persistentContainer.newBackgroundContext()
        return try await context.perform {
            try block(context)
        }
    }
}
```

### Usage

```swift
// Main thread operations
@MainActor
func loadArticles() throws -> [Article] {
    try CoreDataStore.shared.perform { context in
        let request = Article.fetchRequest()
        return try context.fetch(request)
    }
}

// Background operations
func deleteAll() async throws {
    try await CoreDataStore.shared.performInBackground { context in
        let request = Article.fetchRequest()
        let articles = try context.fetch(request)
        articles.forEach { context.delete($0) }
        try context.save()
    }
}
```

### Why this pattern works

- **@MainActor**: Enforces view context execution on the main thread
- **@concurrent**: Forces background execution
- **Compile-time safety**: Causes a compiler error for wrong isolation
- **Simple**: Requires no custom executors

## Custom Actor Executor (Advanced)

Note: You usually do not need a custom executor. Consider the simple pattern first.

> **Course Deep Dive**: This topic is covered in detail in [Lesson 9.3: Using a custom Actor executor for Core Data (advanced)](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference)

### Implementation

```swift
final class NSManagedObjectContextExecutor: @unchecked Sendable, SerialExecutor {
    private let context: NSManagedObjectContext
    
    init(context: NSManagedObjectContext) {
        self.context = context
    }
    
    func enqueue(_ job: consuming ExecutorJob) {
        let unownedJob = UnownedJob(job)
        let executor = asUnownedSerialExecutor()
        
        context.perform {
            unownedJob.runSynchronously(on: executor)
        }
    }
    
    func asUnownedSerialExecutor() -> UnownedSerialExecutor {
        UnownedSerialExecutor(ordinary: self)
    }
}
```

### Actor usage

```swift
actor CoreDataStore {
    let persistentContainer: NSPersistentContainer
    nonisolated let modelExecutor: NSManagedObjectContextExecutor
    
    nonisolated var unownedExecutor: UnownedSerialExecutor {
        modelExecutor.asUnownedSerialExecutor()
    }
    
    private init() {
        persistentContainer = NSPersistentContainer(name: "MyApp")
        let context = persistentContainer.newBackgroundContext()
        modelExecutor = NSManagedObjectContextExecutor(context: context)
    }
    
    func deleteAll<T: NSManagedObject>(
        using request: NSFetchRequest<T>
    ) throws {
        let objects = try context.fetch(request)
        objects.forEach { context.delete($0) }
        try context.save()
    }
}
```

### Drawbacks

- **Hidden complexity**: Executor details obscure Core Data
- **Forces concurrency**: Forces async access even for main thread operations
- **Not simpler**: Requires more code than `perform { }`
- **Error prone**: Makes it easy to use the wrong context

Recommendation: Use the simple pattern instead.

## Default MainActor Isolation

### Problem with auto-generated code

When you set default isolation to `@MainActor`, auto-generated managed objects conflict with `NSManagedObject`:

```swift
// Auto-generated (can't modify)
class Article: NSManagedObject {
    // Inherits @MainActor, conflicts with NSManagedObject
}
```

**Error**: `Main actor-isolated initializer has different actor isolation from nonisolated overridden declaration`

### Solution: Manual code generation

1. Set the entity to "Manual/None" code generation.
2. Generate the class definitions.
3. Mark the class as `nonisolated`:

```swift
nonisolated class Article: NSManagedObject {
    @NSManaged public var title: String?
    @NSManaged public var timestamp: Date?
}
```

> **Course Deep Dive**: This topic is covered in detail in [Lesson 9.4: Autogenerated Core Data Objects and Default MainActor Isolation Conflicts](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference)

**Benefit**: You get full control over isolation.

## Common Patterns

### Fetch on main thread

```swift
@MainActor
func fetchArticles() throws -> [Article] {
    let request = Article.fetchRequest()
    return try viewContext.fetch(request)
}
```

### Background save

```swift
func saveInBackground() async throws {
    let context = container.newBackgroundContext()
    try await context.perform {
        let article = Article(context: context)
        article.title = "New Article"
        try context.save()
    }
}
```

### Pass ID, fetch in context

```swift
@MainActor
func displayArticle(id: NSManagedObjectID) {
    guard let article = viewContext.object(with: id) as? Article else {
        return
    }
    // Use article
}

func processArticle(id: NSManagedObjectID) async throws {
    try await CoreDataStore.shared.performInBackground { context in
        guard let article = context.object(with: id) as? Article else {
            return
        }
        // Process article
        try context.save()
    }
}
```

### Batch operations

```swift
@concurrent
func deleteAllArticles() async throws {
    try await CoreDataStore.shared.performInBackground { context in
        let request = NSFetchRequest<NSFetchRequestResult>(entityName: "Article")
        let deleteRequest = NSBatchDeleteRequest(fetchRequest: request)
        try context.execute(deleteRequest)
    }
}
```

## SwiftUI Integration

### Environment injection

```swift
@main
struct MyApp: App {
    let persistentContainer = NSPersistentContainer(name: "MyApp")
    
    var body: some Scene {
        WindowGroup {
            ContentView()
                .environment(\.managedObjectContext, persistentContainer.viewContext)
        }
    }
}
```

### View usage

```swift
struct ContentView: View {
    @Environment(\.managedObjectContext) private var viewContext
    @FetchRequest(
        sortDescriptors: [NSSortDescriptor(keyPath: \Article.timestamp, ascending: true)]
    ) private var articles: FetchedResults<Article>
    
    var body: some View {
        List(articles) { article in
            Text(article.title ?? "")
        }
    }
}
```

## Best Practices

1. Pass `NSManagedObjectID` only, never managed objects.
2. Use `perform { }` instead of accessing the context directly.
3. Use `@MainActor` for the view context to enforce main thread execution.
4. Use `@concurrent` for background work to force background execution.
5. Use manual code generation to control isolation.
6. Keep the design simple and avoid custom executors unless required.
7. Enable Core Data concurrency debugging to catch thread violations.
8. Merge changes automatically with `automaticallyMergesChangesFromParent = true`.
9. Use background contexts for heavy operations.
10. Test with Thread Sanitizer to catch violations early.

## Debugging

### Enable Core Data concurrency debugging

```swift
// Launch argument
-com.apple.CoreData.ConcurrencyDebug 1
```

This launch argument crashes the app immediately when a thread violation occurs.

### Thread Sanitizer

Enable Thread Sanitizer in scheme settings to catch data races.

### Assertions

```swift
@MainActor
func fetchArticles() -> [Article] {
    assert(Thread.isMainThread)
    // Fetch from viewContext
}
```

## Decision Tree

```
Need to access Core Data?
├─ UI/View context?
│  └─ Use @MainActor + viewContext
│
├─ Background operation?
│  ├─ Quick operation? → perform { } on background context
│  └─ Batch operation? → NSBatchDeleteRequest/NSBatchUpdateRequest
│
├─ Pass between contexts?
│  └─ Use NSManagedObjectID only
│
└─ Need Sendable type?
   ├─ Can refactor? → Use DAO pattern
   └─ Can't refactor? → Pass NSManagedObjectID
```

## Migration Strategy

### For existing projects

1. Enable manual code generation for all entities.
2. Mark entities as `nonisolated` if you use default `@MainActor` isolation.
3. Wrap Core Data access in `CoreDataStore`.
4. Use `@MainActor` for view context operations.
5. Use `@concurrent` for background operations.
6. Pass `NSManagedObjectID` between contexts.
7. Test with concurrency debugging enabled.

### For new projects

1. Start with the simple `CoreDataStore` pattern.
2. Use manual code generation from the start.
3. Consider DAOs if you have heavy cross-context usage.
4. Enable strict concurrency checking early.

## Common Mistakes

### Incorrect: Passing managed objects

```swift
func process(article: Article) async {
    // ❌ Article not Sendable
}
```

### Incorrect: Accessing context from wrong thread

```swift
func background() async {
    let articles = viewContext.fetch(request) // ❌ Not on main thread
}
```

### Incorrect: Using @unchecked Sendable

```swift
extension Article: @unchecked Sendable {} // ❌ Doesn't make it safe
```

### Incorrect: Not using perform

```swift
func save() async {
    backgroundContext.save() // ❌ Not on context's thread
}
```

## Common Mistakes Agents Make

- **Passing `NSManagedObject` instances across actors**: Always transfer `NSManagedObjectID` or a `Sendable` value snapshot instead.
- **Using `@unchecked Sendable` on `NSManagedObject`**: This does not make the object thread-safe. The object stays bound to the queue of its context.
- **Skipping `perform { }`**: Route all background context access through `perform` or `performAndWait`.
- **Accessing `viewContext` from a background task**: The view context belongs to the main actor. Access it only from `@MainActor`-isolated code.

## Further Learning

For Core Data best practices, migration strategies, and advanced patterns:

- [Core Data Best Practices](https://github.com/avanderlee/CoreDataBestPractices)
- [Swift Concurrency Course](https://www.swiftconcurrencycourse.com)
