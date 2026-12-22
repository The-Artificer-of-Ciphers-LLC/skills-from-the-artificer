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

Use this file for incremental migration of existing XCTest code to Swift Testing while preserving safety and CI signal.

## Coexistence strategy

- Swift Testing and XCTest can coexist in the same target.
- Migrate incrementally; do not block migration on full rewrite.
- A single source file can import both `XCTest` and `Testing` during migration.
- Keep XCTest where Swift Testing does not apply:
  - UI automation (`XCUIApplication`) when the project must build with Xcode 27.2 or older. From Xcode 27.3 it works with Swift Testing: see `newer-features.md`
  - performance APIs (`XCTMetric`)
  - Objective-C-only tests

### Mixed import file example

```swift
import XCTest
import Testing
```

## Assertions across the two libraries (Swift 6.4, Xcode 27)

Before Swift 6.4, `XCTAssertEqual` in a helper called from a `@Test` function failed **silently**, and so did `#expect` in an `XCTestCase`. Interoperability now reports them:

| Mode | XCTest failure inside a `@Test` | `#expect` failure inside an `XCTestCase` |
|---|---|---|
| `none` | Not reported | Not reported |
| `limited` | Warning, the test passes | Test fails |
| `complete` | Test fails, plus a warning to modernize | Test fails |
| `strict` | `fatalError` | Test fails |

- The default for a package is `limited` with a tools version below 6.4, and `complete` from 6.4. In Xcode it is a test plan setting ("Swift Testing and XCTest Interoperability"). Override it with `SWIFT_TESTING_XCTEST_INTEROP_MODE=complete swift test`.
- Choose `complete` while you migrate. With `limited`, a failing helper is only a warning in the log.
- `throw XCTSkip()` in a `@Test` still fails the test: use `try Test.cancel("reason")`. `XCTestExpectation` is not covered.
- With an older toolchain, search shared helpers for `XCTAssert` before calling them from a `@Test`.

## Practical migration order

1. Convert assertions to `#expect` / `#require`.
2. Replace `test...` naming constraints with explicit `@Test`.
3. Reorganize classes into suites where helpful.
4. Collapse repetitive methods into parameterized tests.
5. Add traits/tags for control and test-plan filtering.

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

- Most `XCTAssert*` variants -> `#expect(...)`.
- Optional unwrap checks -> `try #require(optionalValue)`.
- Early-stop semantics -> `#require` instead of global `continueAfterFailure = false`.
- `XCTFail("...")` -> `Issue.record("...")`.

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

- XCTest: class + `XCTestCase`.
- Swift Testing: struct/actor/class suites, explicit attributes, value-semantics-friendly defaults.
- Setup can move from `setUp` patterns to suite init when appropriate.
- Teardown can move to `deinit` when using class/actor suites.
- XCTest sync tests default to main actor behavior; Swift Testing runs tests on arbitrary tasks unless explicitly isolated (e.g. `@MainActor`).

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

- Prefer `await` directly for async APIs.
- Convert completion-handler APIs with `withCheckedContinuation`/`withCheckedThrowingContinuation`.
- Replace `XCTestExpectation` patterns with confirmations when testing asynchronous event streams.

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
- Use editor pattern-replace to accelerate common assertion conversions.
- Avoid mixing XCTest assertions in Swift Testing tests (and vice versa). Swift 6.4 reports them; older toolchains lose them.

## Common pitfalls

- Migrating all files at once instead of phased migration.
- Keeping `continueAfterFailure` patterns instead of targeted `#require`.
- Marking every migrated test `@MainActor` unnecessarily.
