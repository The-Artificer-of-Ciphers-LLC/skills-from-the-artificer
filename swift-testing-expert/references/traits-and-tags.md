# Traits and Tags

## Contents

- [When to use this reference](#when-to-use-this-reference)
- [Trait categories](#trait-categories)
- [Basic trait examples](#basic-trait-examples)
- [Conditions and disabling](#conditions-and-disabling)
- [Availability](#availability)
- [Tags](#tags)
- [Inheritance and scope](#inheritance-and-scope)
- [Do and Do Not](#do-and-do-not)
- [Review checklist](#review-checklist)

## When to use this reference

Use this file to control test execution behavior and link bug context. It also helps organize large test suites for targeted runs and CI filtering.

## Trait categories

- **Informational**: display names, bug links, and tags.
- **Conditional**: `.enabled(if:)`, `.disabled(...)`, and availability attributes.
- **Behavioral**: `.timeLimit(...)`, `.serialized`, custom traits with `TestScoping` (setup and teardown around a test), `.compactMapIssues`, and `.filterIssues` (rewrite or drop recorded issues).

## Basic trait examples

```swift
import Testing

// Minutes are the smallest unit: `.seconds(10)` does not compile.
@Test("Uploads do not hang", .timeLimit(.minutes(1)))
func uploadWithinTimeLimit() async throws {
 #expect(true)
}

@Test(.disabled("Flaky on CI while investigating issue"), .bug("https://example.com/issues/12"))
func temporaryDisabledTest() {
 #expect(true)
}
```

## Conditions and disabling

- Use `.enabled(if:)` or `.disabled(if:)` for runtime-evaluated environments.
- Use `.disabled("reason")` instead of commenting out tests.
- Include actionable reason text in disabled traits for CI and test reports.
- Add `.bug(...)` to link issue trackers and aid future cleanup.

### Runtime condition example

```swift
import Testing

enum Runtime {
 static let isCI = ProcessInfo.processInfo.environment["CI"] == "true"
}

@Test(.enabled(if: Runtime.isCI))
func ciOnlySmokeTest() {
 #expect(true)
}
```

## Availability

- Use `@available` on tests when OS version gates the entire behavior.
- Prefer `@available` over inline runtime checks for clearer reporting semantics.

```swift
import Testing

@available(iOS 18, *)
@Test func modernPushPayload() {
 #expect(true)
}
```

## Tags

- Declare custom tags and apply them to tests or suites for cross-suite grouping.
- Use tags for test-plan include or exclude rules, navigator filtering, and failure analytics.
- Treat tags as cross-cutting metadata, not a replacement for suite structure.
- Use meaningful domain labels (such as `networking`, `regression`, or `spicy`) instead of vague terms.

### Defining and applying tags

```swift
import Testing

extension Tag {
 @Tag static var networking: Self
 @Tag static var regression: Self
}

@Suite(.tags(.networking))
struct APITests {
 @Test func fetchUser() async throws {
 #expect(true)
 }
}

struct CheckoutTests {
 @Test(.tags(.regression))
 func orderTotal() {
 #expect(3 * 3 == 9)
 }
}
```

## Inheritance and scope

- Traits and tags on suites cascade to contained tests.
- Apply traits at the suite level when broadly true, and apply them per test when specific.
- Keep trait intent explicit to avoid accidental broad behavior changes.

## Do and Do Not

- Do: Put shared tags at the suite level for consistency.
- Do: Attach bug links for temporary disables or known failures.
- Do not: Use tags as a replacement for meaningful suite grouping.
- Do not: Overuse `.serialized` as a blanket reliability fix.

## Review checklist

- Every disabled test has a reason (and ideally a bug link).
- Tags reflect domain concerns and appear consistently across suites.
- Availability and condition traits apply to the smallest correct scope.
