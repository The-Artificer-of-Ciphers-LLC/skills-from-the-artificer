# Testing @MainActor Classes

## Contents

- [The Problem](#the-problem)
- [Solution: setStateForTesting Pattern](#solution-setstatefortesting-pattern)
- [Test Class Structure](#test-class-structure)
- [State Machine Testing Patterns](#state-machine-testing-patterns)
- [Why This Pattern Works](#why-this-pattern-works)
- [Alternative: Internal Setter](#alternative-internal-setter)

## The Problem

Testing `@MainActor` classes, such as `@Observable` or `ObservableObject` controllers, in Swift 6 causes three issues:

1. Synchronous XCTest `setUp()` and `tearDown()` methods are nonisolated, so overrides cannot access main-actor state.
2. Tests cannot modify properties marked with `private(set)`.
3. Direct property access from non-isolated test methods triggers concurrency errors.

## Solution: setStateForTesting Pattern

Add a `DEBUG`-only method that lets tests set internal state:

```swift
@MainActor
final class TrainingSessionController: ObservableObject {
    @Published private(set) var state: TrainingState = .idle

    // ... rest of controller ...

    // MARK: - Testing Support

    #if DEBUG
    /// Set state directly for testing purposes only
    func setStateForTesting(_ newState: TrainingState) {
        state = newState
    }
    #endif
}
```

## Test Class Structure

### Swift Testing (preferred for new tests)

A `@MainActor` suite creates a fresh instance for each test, which avoids setup isolation issues:

```swift
import Testing
@testable import YourApp

@MainActor
struct TrainingSessionControllerTests {
    let controller = TrainingSessionController()

    @Test func configureResetsFailedState() {
        controller.setStateForTesting(.failed("Recording too short"))
        controller.configure(with: PhaseConfig.default)
        #expect(controller.state == .idle)
    }
}
```

### XCTest

Override the `async throws` versions of `setUp()` and `tearDown()`. Synchronous overrides fail with `"main actor-isolated property 'controller' can not be mutated from a nonisolated context"`:

```swift
import XCTest
@testable import YourApp

@MainActor
final class TrainingSessionControllerTests: XCTestCase {

    var controller: TrainingSessionController!

    override func setUp() async throws {
        controller = TrainingSessionController()
    }

    override func tearDown() async throws {
        controller = nil
    }

    func testConfigureFromFailedStateAutoResets() {
        // Arrange: Set to failed state
        controller.setStateForTesting(.failed("Recording too short"))

        // Act: Configure should recover
        controller.configure(with: PhaseConfig.default)

        // Assert: Should be back in idle
        XCTAssertEqual(controller.state, .idle)
    }
}
```

## State Machine Testing Patterns

### Testing State Transitions

```swift
func testStateTransitions() {
    // Test each state's behavior
    let states: [TrainingState] = [.idle, .completed, .failed("error")]

    for state in states {
        controller.setStateForTesting(state)
        controller.configure(with: PhaseConfig.default)

        // Verify expected outcome
        XCTAssertTrue(controller.canStart, "\(state) should allow starting")
    }
}
```

### Regression Tests

Add specific regression tests for fixed bugs:

```swift
/// Regression test for: State machine dead-lock after recording failure
/// Bug: After error, controller stayed in failed state forever
func testRegressionFailedStateDeadLock() {
    // Simulate the bug scenario
    controller.configure(with: PhaseConfig.default)
    controller.setStateForTesting(.failed("录音太短"))

    // The fix: configure() should auto-reset from failed state
    controller.configure(with: PhaseConfig.default)

    XCTAssertEqual(controller.state, .idle,
        "REGRESSION: Failed state should not block configure()")
}
```

### State Machine Invariants

Verify invariants that must always hold:

```swift
/// No terminal state should become a "dead end"
func testAllTerminalStatesAreRecoverable() {
    let terminalStates: [TrainingState] = [
        .idle,
        .completed,
        .failed("test error")
    ]

    for state in terminalStates {
        controller.setStateForTesting(state)
        // Action that should recover
        controller.configure(with: PhaseConfig.default)

        // Verify recovery
        XCTAssertTrue(controller.canStart,
            "\(state) should be recoverable via configure()")
    }
}
```

## Why This Pattern Works

1. **`#if DEBUG`**: The method exists only in Debug builds and adds zero production overhead.
2. **Explicit method**: The method name makes test-only state changes obvious and easy to search.
3. **MainActor compatible**: The method belongs to the `@MainActor` class.
4. **Swift 6 safe**: The method stays on the main actor and prevents concurrency errors.

## Alternative: Internal Setter

As an alternative, remove `private(set)` so `@testable import` can set the property directly:

```swift
@Published var state: TrainingState = .idle
```

However, every file in the app module can also modify that property. The `setStateForTesting()` pattern states test-only intent more explicitly.
