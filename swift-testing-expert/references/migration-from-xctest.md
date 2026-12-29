# Migration from XCTest

## Contents

- [When to use this reference](#when-to-use-this-reference)
- [Coexistence strategy](#coexistence-strategy)
- [Assertions across the two libraries (Swift 6.4, Xcode 27)](#assertions-across-the-two-libraries-swift-64-xcode-27)
- [Practical migration order](#practical-migration-order)
- [Example conversion: class method -> Swift Testing function](#example-conversion-class-method---swift-testing-function)
- [Assertion mapping highlights](#assertion-mapping-highlights)
- [Suite model differences](#suite-model-differences)
- [Async migration specifics](#async-migration-specifics)
- [Migration hygiene](#migration-hygiene)
- [Common pitfalls](#common-pitfalls)

## When to use this reference

Use this file for incremental migration of existing XCTest code to Swift Testing while you preserve safety and CI signal.

## Coexistence strategy

- Swift Testing and XCTest can coexist in the same target.
- Migrate incrementally. Do not block migration on a full rewrite.
- A single source file can import both `XCTest` and `Testing` during migration.
- Keep XCTest where Swift Testing does not apply:
  - UI automation (`XCUIApplication`) when the project must build with Xcode 27.2 or older. From Xcode 27.3, it works with Swift Testing (see `newer-features.md`).
  - performance APIs (`XCTMetric`)
  - Objective-C-only tests

### Mixed import file example

```swift
import XCTest
import Testing
```

## Assertions across the two libraries (Swift 6.4, Xcode 27)

Before Swift 6.4, `XCTAssertEqual` in a helper called from a `@Test` function failed silently. The same happened for `#expect` in an `XCTestCase`. Interoperability now reports these failures:

| Mode | XCTest failure inside a `@Test` | `#expect` failure inside an `XCTestCase` |
|---|---|---|
| `none` | Not reported | Not reported |
| `limited` | Warning, the test passes | Test fails |
| `complete` | Test fails, plus a warning to modernize | Test fails |
| `strict` | `fatalError` | Test fails |

- The default for a package is `limited` with a tools version below 6.4, and `complete` from 6.4. In Xcode, configure "Swift Testing and XCTest Interoperability" in the test plan.
- To override the mode from the command line, run `SWIFT_TESTING_XCTEST_INTEROP_MODE=complete swift test`.
- Choose `complete` while you migrate. With `limited`, a failing helper produces only a warning in the log.
- `throw XCTSkip()` in a `@Test` still fails the test. Use `try Test.cancel("reason")` instead.
- Interoperability does not cover `XCTestExpectation`.
- With an older toolchain, search shared helpers for `XCTAssert` before you call them from a `@Test`.

## Practical migration order

1. Convert assertions to `#expect` and `#require`.
2. Replace `test...` naming constraints with explicit `@Test`.
3. Reorganize classes into suites where helpful.
4. Collapse repetitive methods into parameterized tests.
5. Add traits and tags for control and test-plan filtering.

## Example conversion: class method -> Swift Testing function

```swift
// Before (XCTest)
final class PriceTests: XCTestCase {
 func testDiscountedTotal() {
 XCTAssertEqual(Price.total(subtotal: 20, discount: 5), 15)
 }
}

// After (Swift Testing)
import Testing

@Test func discountedTotal() {
 #expect(Price.total(subtotal: 20, discount: 5) == 15)
}
```

## Assertion mapping highlights

- Convert most `XCTAssert*` variants to `#expect(...)`.
- Convert optional unwrap checks to `try #require(optionalValue)`.
- Replace global `continueAfterFailure = false` with `#require` for early-stop semantics.
- Convert `XCTFail("...")` to `Issue.record("...")`.

### Table-style quick mappings

```swift
// XCTAssertTrue(isEnabled)
#expect(isEnabled)

// XCTAssertNil(error)
#expect(error == nil)

// XCTAssertThrowsError(try run())
#expect(throws: (any Error).self) { try run() }

// try XCTUnwrap(user)
let user = try #require(user)
```

## Suite model differences

- XCTest uses a class that inherits from `XCTestCase`.
- Swift Testing uses `struct`, `actor`, or `class` suites with explicit attributes and value-semantics defaults.
- Move setup from `setUp` patterns to the suite initializer when appropriate.
- Move teardown to `deinit` when you use `class` or `actor` suites.
- XCTest synchronous tests default to main-actor behavior. Swift Testing runs tests on arbitrary tasks unless you isolate them explicitly (for example, with `@MainActor`).

### Setup migration example

```swift
import Testing

struct SessionTests {
 let session: Session

 init() {
 self.session = Session(environment: .test)
 }

 @Test func startsDisconnected() {
 #expect(session.isConnected == false)
 }
}
```

## Async migration specifics

- Use `await` directly for asynchronous APIs.
- Convert completion-handler APIs with `withCheckedContinuation` or `withCheckedThrowingContinuation`.
- Replace `XCTestExpectation` patterns with confirmations when you test asynchronous event streams.

### Expectation-style flow -> confirmation

```swift
import Testing

@Test func receivesAtLeastOneEvent() async {
 await confirmation("Receives event", expectedCount: 1...) { confirm in
 confirm()
 }
}
```

## Migration hygiene

- Prefer mechanical, reviewable commits.
- Use editor pattern replacement to accelerate common assertion conversions.
- Do not mix XCTest assertions in Swift Testing tests, or Swift Testing assertions in XCTest. Swift 6.4 reports them, and older toolchains ignore them.

## Common pitfalls

- Migrating all files together instead of using a phased migration.
- Keeping `continueAfterFailure` patterns instead of using targeted `#require`.
- Marking every migrated test `@MainActor` unnecessarily.
