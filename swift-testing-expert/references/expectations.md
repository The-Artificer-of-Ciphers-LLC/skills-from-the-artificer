# Expectations

## Contents

- [When to use this reference](#when-to-use-this-reference)
- [`#expect` as the default](#expect-as-the-default)
- [`#require` for prerequisites](#require-for-prerequisites)
- [Throwing behavior checks](#throwing-behavior-checks)
- [Known issue handling](#known-issue-handling)
- [Readability upgrade](#readability-upgrade)
- [XCTest mapping quick examples](#xctest-mapping-quick-examples)
- [Do and Do Not](#do-and-do-not)

## When to use this reference

Use this file when you write assertions, migrate from `XCTAssert*`, test thrown errors, or document known failures.

## `#expect` as the default

- Use `#expect` for most assertions.
- Pass natural Swift expressions (`==`, `>`, `.contains`, `.isEmpty`, and others).
- Rely on captured sub-expression values for rich diagnostics in Xcode.
- Do not use old XCTest assertion families in Swift Testing tests.

### Example: expressive assertions

```swift
import Testing

@Test func pricingRules() {
 let subtotal = 25
 let discount = 5
 let total = subtotal - discount

 #expect(total == 20)
 #expect(total > 0)
 #expect([10, 20, 30].contains(total))
}
```

## `#require` for prerequisites

- Use `try #require(...)` when later assertions depend on a condition.
- Treat `#require` as a guard that fails the test early.
- Use the return value to unwrap optionals safely and reduce optional chaining.
- Use this pattern instead of manual optional checks when a failure must halt test execution.

### Example: optional precondition + unwrapped usage

```swift
import Testing

@Test func parsedURLHasHTTPS() throws {
 let value = "https://www.avanderlee.com"
 let url = try #require(URL(string: value), "URL should parse")
 #expect(url.scheme == "https")
}
```

## Throwing behavior checks

- For success-path calls to throwing functions, call the function directly and assert the returned value.
- For an expected failure, use throw-aware expectations to verify:
  - any throw
  - a specific error type
  - a specific error case or value
- Do not write verbose `do/catch` blocks unless you need custom branching.

### Example: expected throw and no-throw

```swift
import Testing

enum BrewError: Error, Equatable {
 case missingBeans
}

func brew(_ hasBeans: Bool) throws -> String {
 guard hasBeans else { throw BrewError.missingBeans }
 return "coffee"
}

@Test func expectedThrows() {
 #expect(throws: BrewError.self) {
 try brew(false)
 }
}

@Test func expectedNoThrow() {
 #expect(throws: Never.self) {
 try brew(true)
 }
}
```

## Known issue handling

- Use `withKnownIssue` for temporary expected failures that you still want to compile and run.
- Use `withKnownIssue` instead of blanket disabling when you need ongoing visibility.
- Remove known-issue wrappers after you fix the failure condition.

### Example: scope only failing section

```swift
import Testing

@Test func checkoutFlow() {
 #expect(true) // still validated

 withKnownIssue("Checkout backend intermittently returns 503", isIntermittent: true) {
 Issue.record("Known upstream issue")
 }

 #expect(2 + 2 == 4) // rest of test still executes
}
```

## Readability upgrade

- Conform complex domain types to `CustomTestStringConvertible` for concise test output.
- Keep production `CustomStringConvertible` separate from test-specific descriptions when needed.

### Example: clean diagnostic descriptions

```swift
import Testing

struct Receipt: CustomTestStringConvertible {
 let id: UUID
 let total: Decimal

 var testDescription: String {
 "Receipt(total: \(total))"
 }
}
```

## XCTest mapping quick examples

```swift
// XCTAssertEqual(total, 20)
#expect(total == 20)

// try XCTUnwrap(user)
let user = try #require(user)

// XCTFail("Unreachable")
Issue.record("Unreachable")

// Not a failure, but worth seeing in the report (Swift 6.3+)
Issue.record("Slow path taken", severity: .warning)
```

## Do and Do Not

- Do: use `#require` when later checks depend on a value.
- Do: keep `withKnownIssue` scopes narrow.
- Do not: use XCTest assertions in Swift Testing tests. Before Swift 6.4, Swift Testing ignores them.
- Do not: hide prerequisite failures inside later optional chaining.
