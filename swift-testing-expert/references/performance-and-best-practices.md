# Performance and Best Practices

## Contents

- [When to use this reference](#when-to-use-this-reference)
- [Core principles](#core-principles)
- [1) Keep tests synchronous where possible](#1-keep-tests-synchronous-where-possible)
- [2) Avoid unnecessary main-actor isolation](#2-avoid-unnecessary-main-actor-isolation)
- [3) Remove shared mutable state](#3-remove-shared-mutable-state)
- [4) Prefer in-memory dependencies for the fast path](#4-prefer-in-memory-dependencies-for-the-fast-path)
- [5) Use parameterized tests to reduce overhead and improve diagnostics](#5-use-parameterized-tests-to-reduce-overhead-and-improve-diagnostics)
- [6) Keep setup cheap and scoped](#6-keep-setup-cheap-and-scoped)
- [7) Use `.serialized` narrowly](#7-use-serialized-narrowly)
- [8) Flakiness reduction checklist](#8-flakiness-reduction-checklist)
- [Quick do and do not](#quick-do-and-do-not)

## When to use this reference

Use this file when test runs are slow, flaky, or not scaling in CI. It provides practical patterns for fast, deterministic Swift Testing suites.

## Core principles

- Prefer deterministic tests over timing-sensitive tests.
- Prefer synchronous verification when the test does not require asynchronous waiting.
- Keep tests independent so parallel execution remains safe and effective.
- Treat `.serialized` as a temporary compromise, not a default architecture.

## 1) Keep tests synchronous where possible

Synchronous tests generally run faster and are easier to understand.

```swift
import Testing

struct PriceCalculator {
 static func total(_ subtotal: Int, discount: Int) -> Int { subtotal - discount }
}

@Test func totalCalculation() {
 #expect(PriceCalculator.total(100, discount: 20) == 80)
}
```

Do not introduce `async` or sleeps for purely synchronous logic.

```swift
// Avoid:
// @Test func totalCalculation() async {
//   try await Task.sleep(nanoseconds: 100_000_000)
//   #expect(...)
// }
```

## 2) Avoid unnecessary main-actor isolation

`@MainActor` can reduce useful parallelization. Use it only when code truly needs main-thread isolation.

```swift
import Testing

// Good: non-UI logic stays non-main-actor.
@Test func parserIsStable() {
 #expect("A,B,C".split(separator: ",").count == 3)
}

// Use @MainActor only for UI/main-thread sensitive code.
@MainActor
@Test func viewModelMutation() {
 #expect(true)
}
```

## 3) Remove shared mutable state

Shared mutable state is a major source of flakiness and parallel failures.

```swift
import Testing

enum Globals {
 nonisolated(unsafe) static var token: String? // a plain `static var` does not compile in Swift 6 mode
}

// Flaky pattern:
@Test func writeToken() {
 Globals.token = "abc"
 #expect(Globals.token == "abc")
}

@Test func expectsNoToken() {
 #expect(Globals.token == nil)
}
```

Instead, create isolated state per test.

```swift
import Testing

struct SessionState {
 var token: String?
}

@Test func isolatedTokenState() {
 var state = SessionState()
 state.token = "abc"
 #expect(state.token == "abc")
}
```

## 4) Prefer in-memory dependencies for the fast path

Use fakes or in-memory repositories for high-volume test runs. Reserve real integration dependencies for dedicated test plans.

```swift
import Testing

protocol CacheStore {
 func put(key: String, value: String)
 func get(key: String) -> String?
}

final class InMemoryCacheStore: CacheStore {
 private var values: [String: String] = [:]
 func put(key: String, value: String) { values[key] = value }
 func get(key: String) -> String? { values[key] }
}

@Test func cacheRoundTrip() {
 let cache = InMemoryCacheStore()
 cache.put(key: "user", value: "42")
 #expect(cache.get(key: "user") == "42")
}
```

## 5) Use parameterized tests to reduce overhead and improve diagnostics

```swift
import Testing

func isValidPort(_ value: Int) -> Bool { (1...65535).contains(value) }

@Test(arguments: [1, 80, 443, 65535])
func validPorts(_ port: Int) {
 #expect(isValidPort(port))
}
```

This pattern reduces duplicated setup code and gives argument-level failure visibility.

## 6) Keep setup cheap and scoped

- Build expensive fixtures only when a test needs them.
- Prefer per-suite immutable setup for shared read-only data.
- Avoid network or file-system setup in unit tests unless behavior depends on it.

```swift
import Testing

struct CurrencyTests {
 let rates: [String: Double]

 init() {
 rates = ["USD": 1.0, "EUR": 0.92]
 }

 @Test func hasEURRate() {
 #expect(rates["EUR"] != nil)
 }
}
```

## 7) Use `.serialized` narrowly

```swift
import Testing

@Suite(.serialized)
struct TemporarySerialDBTests {
 @Test func migrationA() async throws { #expect(true) }
 @Test func migrationB() async throws { #expect(true) }
}
```

Add a `TODO` comment with context, and remove `.serialized` once you isolate the dependencies.

## 8) Flakiness reduction checklist

- Remove reliance on execution order.
- Remove shared mutable globals or singletons without reset.
- Remove arbitrary sleeps used as synchronization.
- Remove hidden external dependencies from unit tests.
- Use deterministic fixtures with stable clocks and random sources.
- Use explicit known-issue wrappers for temporary failures.

## Quick do and do not

- Do: Optimize for determinism first, then speed.
- Do: Keep most tests parallel-safe and dependency-light.
- Do not: Treat test slowness as only a hardware problem.
- Do not: Move everything to `@MainActor` or `.serialized` to hide flakiness.
