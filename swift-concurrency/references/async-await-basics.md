# Async/Await Basics

## Contents

- [Function Declaration](#function-declaration)
- [Calling Async Functions](#calling-async-functions)
- [Execution Order](#execution-order)
- [Parallel Execution with async let](#parallel-execution-with-async-let)
- [URLSession with Async/Await](#urlsession-with-asyncawait)
- [Typed Errors (Swift 6)](#typed-errors-swift-6)
- [Migration Strategy](#migration-strategy)
- [Common Patterns](#common-patterns)
- [Further Learning](#further-learning)

Use this guide when:

- You start with `async`/`await` and need foundational patterns.
- You convert callback-based code to `async`/`await`.
- You need to understand execution order and the sync-to-async bridge.

Skip this file if:

- You need parallel execution with task groups or `async let`. Use `tasks.md`.
- You need stream-based async iteration. Use `async-sequences.md`.

## Function Declaration

Mark functions with `async` to indicate asynchronous work:

```swift
func fetchData() async -> Data {
    // async work
}

func fetchData() async throws -> Data {
    // async work that can fail
}
```

**Key benefit over closures**: The compiler enforces return values. You avoid forgotten completion handlers.

> **Course Deep Dive**: Review [Lesson 2.1: Introduction to async/await syntax](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) for full details.

## Calling Async Functions

### From synchronous context

Use `Task` to bridge from synchronous code to asynchronous code:

```swift
Task {
    let data = try await fetchData()
}
```

### From async context

Use `await` directly:

```swift
func processData() async throws {
    let data = try await fetchData()
    // process data
}
```

## Execution Order

Structured concurrency executes statements from top to bottom in sequential order:

```swift
let first = try await fetchData(1)   // Waits for completion
let second = try await fetchData(2)  // Starts after first completes
let third = try await fetchData(3)   // Starts after second completes
```

Code after `await` executes only after the awaited function returns.

> **Course Deep Dive**: Review [Lesson 2.2: Understanding the order of execution](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) for full details.

## Parallel Execution with async let

Use `async let` to run multiple operations concurrently:

```swift
async let data1 = fetchData(1)
async let data2 = fetchData(2)
async let data3 = fetchData(3)

let results = try await [data1, data2, data3]
```

### How async let works

- **Starts immediately**: The function executes immediately, before `await`.
- **Structured concurrency**: The runtime cancels the task automatically when execution leaves the scope.
- **Error handling**: If one task fails, the runtime cancels the other tasks when you await grouped results.
- **No redundant keywords**: Do not use `try await` on the `async let` line.

```swift
// Redundant - avoid this
async let data = try await fetchData()

// Correct - errors handled at await point
async let data = fetchData()
let result = try await data
```

### When to use async let

**Use when:**

- Tasks do not depend on each other.
- You know the number of tasks at compile time.
- You want automatic cancellation on scope exit.

**Avoid when:**

- Tasks must run sequentially.
- You need dynamic task spawning (use `TaskGroup`).
- You need manual cancellation control.

### Limitations

- You cannot use `async let` in top-level declarations (use it only inside function bodies).
- The runtime can cancel tasks that you do not explicitly await.

> **Course Deep Dive**: Review [Lesson 2.3: Calling async functions in parallel using async let](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) for full details.

## URLSession with Async/Await

`URLSession` provides async alternatives to closure-based APIs:

```swift
// Closure-based (old)
URLSession.shared.dataTask(with: request) { data, response, error in
    guard let data = data, error == nil else { return }
    // handle response
}.resume()

// Async/await (modern)
let (data, response) = try await URLSession.shared.data(for: request)
```

### Benefits over closures

- No optional `data` or `response` to unwrap
- Automatic error throwing
- Compiler enforces return values
- Simpler error handling with `do`-`catch`

### Complete network request pattern

```swift
func fetchUser(id: Int) async throws -> User {
    let url = URL(string: "https://api.example.com/users/\(id)")!
    var request = URLRequest(url: url)
    request.httpMethod = "GET"
    
    let (data, response) = try await URLSession.shared.data(for: request)
    
    guard let httpResponse = response as? HTTPURLResponse,
          (200...299).contains(httpResponse.statusCode) else {
        throw NetworkError.invalidResponse
    }
    
    return try JSONDecoder().decode(User.self, from: data)
}
```

### POST requests with JSON

```swift
func createUser(_ user: User) async throws -> User {
    let url = URL(string: "https://api.example.com/users")!
    var request = URLRequest(url: url)
    request.httpMethod = "POST"
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.httpBody = try JSONEncoder().encode(user)
    
    let (data, response) = try await URLSession.shared.data(for: request)
    
    guard let httpResponse = response as? HTTPURLResponse,
          (200...299).contains(httpResponse.statusCode) else {
        throw NetworkError.invalidResponse
    }
    
    return try JSONDecoder().decode(User.self, from: data)
}
```

> **Course Deep Dive**: Review [Lesson 2.4: Performing network requests using URLSession and async/await](https://www.swiftconcurrencycourse.com?utm_source=github&utm_medium=agent-skill&utm_campaign=lesson-reference) for full details.

## Typed Errors (Swift 6)

Specify exact error types for clear API contracts:

```swift
enum NetworkError: Error {
    case invalidResponse
    case decodingFailed(DecodingError)
    case requestFailed(URLError)
}

func fetchData() async throws(NetworkError) -> Data {
    do {
        let (data, _) = try await URLSession.shared.data(from: url)
        return data
    } catch let error as URLError {
        throw .requestFailed(error)
    } catch {
        throw .invalidResponse
    }
}
```

Callers know which exact errors to handle.

## Migration Strategy

When you convert closure-based code, follow these steps:

1. **Add a new async method alongside the old one** to keep the code compiling.
2. **Update the method signature** by adding `async` and removing the completion parameter.
3. **Replace closure calls with await** using the async APIs of `URLSession`.
4. **Remove optional unwrapping** because async APIs return non-optional values.
5. **Simplify error handling** by using `do`-`catch` instead of nested closures.
6. **Return directly** so the compiler enforces return values.

## Common Patterns

### Sequential execution (when order matters)

```swift
let user = try await fetchUser(id: 1)
let posts = try await fetchPosts(userId: user.id)
let comments = try await fetchComments(postIds: posts.map(\.id))
```

### Parallel execution (when independent)

```swift
async let user = fetchUser(id: 1)
async let settings = fetchSettings()
async let notifications = fetchNotifications()

let (userData, settingsData, notificationsData) = try await (user, settings, notifications)
```

### Mixed execution

```swift
// Fetch user first (required for next step)
let user = try await fetchUser(id: 1)

// Then fetch related data in parallel
async let posts = fetchPosts(userId: user.id)
async let followers = fetchFollowers(userId: user.id)
async let following = fetchFollowing(userId: user.id)

let profile = Profile(
    user: user,
    posts: try await posts,
    followers: try await followers,
    following: try await following
)
```

## Further Learning

For detailed coverage of async/await patterns, error handling strategies, and migration scenarios, see [Swift Concurrency Course](https://www.swiftconcurrencycourse.com).
