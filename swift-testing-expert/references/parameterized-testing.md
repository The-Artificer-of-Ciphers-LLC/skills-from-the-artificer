# Parameterized Testing

## Contents

- [When to use this reference](#when-to-use-this-reference)
- [When to parameterize](#when-to-parameterize)
- [Single input collection](#single-input-collection)
- [Multiple inputs](#multiple-inputs)
- [`zip` for paired scenarios](#zip-for-paired-scenarios)
- [Paired input alternatives](#paired-input-alternatives)
- [Naming and output quality](#naming-and-output-quality)
- [When `CaseIterable.allCases` is appropriate](#when-caseiterableallcases-is-appropriate)
- [Common pitfalls](#common-pitfalls)
- [Review checklist](#review-checklist)

## When to use this reference

Use this file when you have repeated tests with identical logic and only the input changes.

## When to parameterize

- Use one parameterized test when behavior is identical and only the input changes.
- Replace copy-pasted tests and in-test `for` loops with `@Test(arguments: ...)`.
- Keep one responsibility per parameterized test to preserve clarity.

### Before -> after

```swift
// Before: multiple near-duplicate tests.
// @Test func freeFeatureA() { ... }
// @Test func freeFeatureB() { ... }

import Testing

enum Feature: CaseIterable {
 case recording, darkMode, networkMonitor
 var isPremium: Bool { self == .networkMonitor }
}

@Test("Free features are not premium", arguments: [Feature.recording, .darkMode])
func freeFeatures(_ feature: Feature) {
 #expect(feature.isPremium == false)
}
```

## Single input collection

- Pass any sendable collection (such as arrays, ranges, or dictionaries) as arguments.
- Each argument becomes an independent test case with separate diagnostics.
- You can rerun individual failing arguments without rerunning all inputs.

### Range-based arguments example

```swift
import Testing

func isValidAge(_ value: Int) -> Bool { (18...120).contains(value) }

@Test(arguments: 18...21)
func validAges(_ age: Int) {
 #expect(isValidAge(age))
}
```

## Multiple inputs

- Swift Testing supports up to two argument collections directly.
- Two collections generate all combinations (Cartesian product).
- Control combination explosion with these steps:
  - Reduce the argument sets.
  - Split tests by concern.
  - Pair related values with `zip(...)`.

### Cartesian product example

```swift
import Testing

enum Region { case eu, us }
enum Plan { case free, pro }

func canUseVATInvoice(region: Region, plan: Plan) -> Bool {
 region == .eu && plan == .pro
}

@Test(arguments: [Region.eu, .us], [Plan.free, .pro])
func vatInvoiceAccess(region: Region, plan: Plan) {
 let allowed = canUseVATInvoice(region: region, plan: plan)
 #expect((region == .eu && plan == .pro) == allowed)
}
```

## `zip` for paired scenarios

- Use `zip` when input A must pair with a corresponding input B.
- Prefer `zip` over full combinations when you need aligned tuples only.
- Keep tuples readable and intentional.

### `zip` example

```swift
import Testing

enum Tier { case basic, premium }
func freeTries(for tier: Tier) -> Int { tier == .basic ? 3 : 10 }

@Test(arguments: zip([Tier.basic, .premium], [3, 10]))
func freeTryLimits(_ tier: Tier, expected: Int) {
 #expect(freeTries(for: tier) == expected)
}
```

### `zip` pitfalls to avoid

**Silent truncation**: `zip` stops at the shorter collection. If the two arrays differ in length, `zip` drops the extra elements silently. This causes missing coverage without a compiler error or test failure.

```swift
// ❌ Silent gap: the fifth input is never tested
@Test(arguments: zip(
  [Status.active, .inactive, .pending, .banned, .suspended],
  ["Active", "Inactive", "Pending", "Banned"]  // one short
))
func statusLabel(_ status: Status, expected: String) {
 #expect(label(for: status) == expected)
}
```

**Case-order fragility with `CaseIterable`**: Pairing two `allCases` arrays with `zip` fails silently if you reorder enum cases (for example, by alphabetizing).

```swift
// ❌ Fragile: reordering either enum misaligns all pairs
enum Ingredient: CaseIterable { case rice, potato, egg }
enum Dish: CaseIterable { case onigiri, fries, omelette }

@Test(arguments: zip(Ingredient.allCases, Dish.allCases))
func cook(_ ingredient: Ingredient, into dish: Dish) {
 #expect(cook(ingredient) == dish)
}
```

Prefer explicit array literals or one of the alternatives below.

## Paired input alternatives

When inputs and expected outputs must pair, prefer these alternatives over `zip` to avoid silent truncation and case-order fragility.

### Array of tuples (recommended)

The test co-locates pairs so you cannot misalign them. Adding a new case forces you to write a matching output at the same time.

```swift
import Testing

@Test(arguments: [
 (Ingredient.rice, Dish.onigiri),
 (.potato, .fries),
 (.egg, .omelette)
])
func cook(_ ingredient: Ingredient, into dish: Dish) {
 #expect(cook(ingredient) == dish)
}
```

### Dictionary arguments

A dictionary expresses a clear mapping, and each entry is self-documenting. This approach requires `Hashable` keys.

```swift
import Testing

@Test(arguments: [
 Ingredient.rice: Dish.onigiri,
 .potato: .fries,
 .egg: .omelette
])
func cook(_ ingredient: Ingredient, into dish: Dish) {
 #expect(cook(ingredient) == dish)
}
```

### Fixed-size `zip` with `InlineArray` (Swift 6.2+)

A custom `zip` overload for `InlineArray` enforces equal-length arrays at compile time through a generic length parameter. The standard library does not include this overload, so you must define the helper yourself.

```swift
import Testing

// Custom helper: `zip` for two `InlineArray` values of the same length.
func zip<let N: Int, A, B>(
  _ a: InlineArray<N, A>,
  _ b: InlineArray<N, B>
) -> Zip2Sequence<[A], [B]> {
  zip(Array(a), Array(b))
}

// ✅ Compile error if lengths differ — enforced at compile time
@Test(arguments: zip(
  InlineArray<2, Ingredient>(.rice, .potato),
  InlineArray<2, Dish>(.onigiri, .curry)
))
func cook(_ ingredient: Ingredient, into dish: Dish) {
  #expect(cook(ingredient) == dish)
}
```

## Naming and output quality

- Use meaningful parameter labels and display names.
- Ensure that argument types are readable in output, and provide a custom test description if the output is noisy.
- Keep argument lists easy to scan by using multi-line formatting.

## When `CaseIterable.allCases` is appropriate

Using `allCases` as arguments is a valid pattern for **property-based tests** that verify a universal property for every member of a type. The key distinction is that you derive the expected result from the *property being tested*, not from a hard-coded mapping.

```swift
import Testing

// ✅ Valid: verifying a mathematical property holds for all orientations.
@Test(
  "Rotating clockwise four times returns to the original orientation",
  arguments: Orientation.allCases
)
func fullRotation(orientation: Orientation) {
 #expect(
  orientation
   .rotated(.clockwise)
   .rotated(.clockwise)
   .rotated(.clockwise)
   .rotated(.clockwise)
  == orientation
 )
}
```

Avoid `allCases` when you need concrete, case-specific expected values. Use explicit arrays or tuples instead.

## Common pitfalls

- **Derived expected values masking bugs**: If you derive the expected value from the input expression, both sides shift together. Bugs then pass silently. Use concrete literals in `#expect` for case-specific expectations.

```swift
// ❌ Masking: if format(day) returns "monday" instead of "Monday",
//    this test still passes because rawValue has the same casing bug.
@Test(arguments: Day.allCases)
func dayLabel(day: Day) {
 #expect(format(day) == day.rawValue)
}

// ✅ Concrete: each expectation is an independent data point.
@Test(arguments: [
 (Day.monday, "Monday"),
 (.friday, "Friday")
])
func dayLabel(day: Day, expected: String) {
 #expect(format(day) == expected)
}
```

- **Control flow in test bodies**: Using `if` or `switch` inside a parameterized test body mirrors implementation logic. Tests that branch the same way as production code verify themselves rather than the behavior independently.

```swift
// ❌ Mirrors implementation — not independent verification.
@Test(arguments: Day.allCases)
func greeting(day: Day) {
 if day == .friday {
  #expect(greet(day) == "TGIF!")
 } else {
  #expect(greet(day) == "Hello, \(day)!")
 }
}

// ✅ Separate the special case into its own test.
@Test func fridayGreeting() {
 #expect(greet(.friday) == "TGIF!")
}

@Test(arguments: [Day.monday, .tuesday, .wednesday, .thursday, .saturday, .sunday])
func standardGreeting(day: Day) {
 #expect(greet(day) == "Hello, \(day)!")
}
```

- **Using in-test `for` loops instead of parameterized arguments**: This pattern produces worse diagnostics.
- **Passing large argument sets**: Huge collections explode combinations and slow CI.
- **Mixing multiple concerns into one parameterized function**: Keep each test focused on one behavior.
- **Extracting argument arrays into separate properties or extensions**: This pattern hides test coverage and forces readers to jump between definitions. Keep arguments inline unless multiple test functions reuse the list.

## Review checklist

- Consolidate repetitive tests into one parameterized test.
- Ensure that arguments reflect domain vocabulary and produce readable failures.
- Model paired inputs as arrays of tuples or dictionaries. Use `zip` with equal-length explicit arrays only when inputs must remain separate collections.
- Use tuples or dictionaries for paired inputs instead of `zip(allCases, allCases)`.
- Use concrete literal expectations in `#expect` rather than values derived from the input.
- Avoid `if` or `switch` branching inside parameterized test bodies.
- Use `CaseIterable.allCases` only for property-based assertions, not example-based mappings.
