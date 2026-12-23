# Testing @MainActor Classes

## Contents

- [The Problem](#the-problem)
- [Solution: setStateForTesting Pattern](#solution-setstatefortesting-pattern)
- [Test Class Structure](#test-class-structure)
- [State Machine Testing Patterns](#state-machine-testing-patterns)
- [Why This Pattern Works](#why-this-pattern-works)
- [Alternative: Internal Setter](#alternative-internal-setter)

## The Problem

Testing `@MainActor` classes, such as `@Observable` or `ObservableObject` controllers, in Swift 6 is challenging because:

1. XCTest's synchronous `setUp()` and `tearDown()` are nonisolated, so an override cannot touch main-actor state, even in a `@MainActor` test class
2. Properties with `private(set)` can't be set from tests
3. Direct property access from tests triggers concurrency errors

## Solution: setStateForTesting Pattern

Add a DEBUG-only method to allow tests to set internal state:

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

A `@MainActor` suite makes a fresh instance for each test, so there is no setup problem to solve:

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

Use the `async throws` versions of the setup methods. The synchronous ones fail with "main actor-isolated property 'controller' can not be mutated from a nonisolated context":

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

For bugs that have been fixed, add specific regression tests:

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

Test invariants that should always hold:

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

1. **`#if DEBUG`**: Method only exists in Debug builds, zero production overhead
2. **Explicit method**: Makes test-only state manipulation obvious and searchable
3. **MainActor compatible**: Method is part of the @MainActor class
4. **Swift 6 safe**: Avoids concurrency errors by staying on the main actor

## Alternative: Internal Setter

If you prefer, drop `private(set)`, so that `@testable import` can set the property:

```swift
@Published var state: TrainingState = .idle
```

Every file in the app can then set it too. The `setStateForTesting()` pattern is more explicit about test-only intent.
