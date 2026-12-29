# Fundamentals

## Contents

- [When to use this reference](#when-to-use-this-reference)
- [Building blocks](#building-blocks)
- [Core examples](#core-examples)
- [Recommended defaults](#recommended-defaults)
- [Organization guidance](#organization-guidance)
- [Suite constraints to enforce](#suite-constraints-to-enforce)
- [Do and Do Not](#do-and-do-not)
- [Review checklist](#review-checklist)

## When to use this reference

Use this file when you create new Swift Testing suites or refactor test structure.

## Building blocks

- Import `Testing` only in test targets.
- Use `@Test` to declare tests explicitly as a global function or a type method.
- Use suites (`struct`, `actor`, or `class`) to group related tests.
- Prefer `struct` suites for value semantics and to prevent accidental state sharing.
- Use `@Suite` when you add suite-level traits or display names.
- Use nested suites to reflect feature grouping and improve discoverability.

## Core examples

### Global test function

```swift
import Testing
@testable import FoodTruck

@Test("Food truck has a valid default name")
func defaultName() {
 let truck = FoodTruck()
 #expect(truck.name.isEmpty == false)
}
```

### Suite with instance tests

```swift
import Testing
@testable import FoodTruck

@Suite("Menu tests")
struct MenuTests {
 @Test("Returns no duplicates")
 func uniqueItems() {
 let items = Menu.default.items
 #expect(Set(items).count == items.count)
 }
}
```

### Nested suites for feature grouping

```swift
import Testing
@testable import FoodTruck

struct CheckoutTests {
 struct Taxes {
 @Test func taxIsRoundedToTwoDigits() {
 let total = Checkout.total(subtotal: 10.00, taxRate: 0.0825)
 #expect(total == 10.83)
 }
 }

 struct Discounts {
 @Test func promoCodeAppliesFixedAmount() {
 let total = Checkout.total(subtotal: 20.00, discount: .fixed(5))
 #expect(total == 15.00)
 }
 }
}
```

## Recommended defaults

- Keep tests small and focused on behavior.
- Use descriptive names instead of boilerplate `test...` prefixes.
- Use display names where human-readable output helps triage.
- Keep setup local, or centralize it in the suite initializer when tests share it.
- Avoid hidden global mutable state.
- Use `@MainActor` only when the code under test requires main-thread isolation.
- Use `@available` on test functions when you need platform or language gating.

## Organization guidance

- Group tests by feature behavior, not only by implementation class.
- Promote shared traits (for example, tags) to the suite level when all tests inherit them.
- Use tags for cross-cutting grouping across files and targets.
- Keep unrelated tests in separate suites to preserve clear ownership.

## Suite constraints to enforce

- If a suite has instance test methods, give it a callable zero-argument initializer. The initializer can be implicit or explicit, synchronous or asynchronous, and throwing or non-throwing.
- If you cannot meet initialization requirements, convert tests to static or global functions, or refactor suite state.
- Keep suite types and containing types always available. Do not apply `@available` to suite declarations.

### Zero-argument initializer requirement example

```swift
import Testing

@Suite
struct SessionTests {
 let config: URLSessionConfiguration

 // Valid: callable with zero args due to default value.
 init(config: URLSessionConfiguration = .ephemeral) {
 self.config = config
 }

 @Test func usesEphemeralByDefault() {
 #expect(config == .ephemeral)
 }
}
```

### Invalid availability placement

```swift
import Testing

// Do not do this on suite types:
// @available(iOS 18, *)
@Suite
struct PushTests {
 @available(iOS 18, *)
 @Test func supportsNewPushFormat() {
 #expect(true)
 }
}
```

## Do and Do Not

- Do: keep each test focused on one behavior.
- Do: use display names where they improve failure readability.
- Do not: rely on test execution order.
- Do not: annotate suites with `@available`. Annotate test functions instead.

## Review checklist

- The test target imports `Testing`, and app targets do not.
- The suite choice (`struct`, `actor`, or `class`) matches setup and teardown needs.
- Instance tests have a callable zero-argument initialization path.
- Availability attributes apply to test functions, not to suite types.
