# Newer Features

What Swift Testing gained in Swift 6.2 to 6.4 and Xcode 27. Each heading names the version it needs.

## Contents

- [UI tests with Swift Testing (Xcode 27.3)](#ui-tests-with-swift-testing-xcode-273)
- [VoiceOver in UI tests (Xcode 27, OS 27)](#voiceover-in-ui-tests-xcode-27-os-27)
- [Exit tests (Swift 6.2)](#exit-tests-swift-62)
- [Attachments (Swift 6.2)](#attachments-swift-62)
- [Cancel a running test (Swift 6.3)](#cancel-a-running-test-swift-63)
- [Repeat tests until they pass or fail (Swift 6.4)](#repeat-tests-until-they-pass-or-fail-swift-64)
- [Choose what a failure prints (Swift 6.4)](#choose-what-a-failure-prints-swift-64)

## UI tests with Swift Testing (Xcode 27.3)

Import `Testing` and `XCUIAutomation` in the UI test target. Mark the suite `@MainActor`, because `XCUIApplication` is main-actor isolated.

```swift
import Testing
import XCUIAutomation

@MainActor
@Suite(.serialized)
struct AddTransactionUITests {
    let app = XCUIApplication()

    init() {
        app.launchArguments = ["-UITesting"]
        app.launch()
    }

    @Test func `Saving adds a row`() throws {
        app.buttons["Add"].tap()
        app.textFields["Amount"].typeText("12.50")
        app.buttons["Save"].tap()
        #expect(app.staticTexts["12.50"].waitForExistence(timeout: 5))
    }
}
```

- UI tests share one app and one screen, so `.serialized` is right here, not a workaround.
- Keep existing `XCTestCase` UI tests. Both kinds can live in one target, so move them when you change them anyway.
- Performance tests with `measure(metrics:)` still need XCTest.
- On iPhone Duo, `XCUIDevice.shared.hinge?.angle` reads the hinge angle in radians. Setting it needs Xcode 27.3.

## VoiceOver in UI tests (Xcode 27, OS 27)

`XCUIVoiceOverService` drives VoiceOver and returns what it says. Get it from `XCUIDevice.shared.voiceOverService`, call `enable()`, step with `moveForward()` and `moveBackward()`, read `currentSpeech()`, and `disable()` at the end. Use it for the few flows where order and wording matter. `performAccessibilityAudit()` is still the cheap first check for a whole screen.

## Exit tests (Swift 6.2)

Test a `precondition` or `fatalError` in a child process. macOS, Linux and Windows only: not on iOS, tvOS, watchOS or visionOS, so put this logic in a package that also builds for macOS.

```swift
import Testing

func withdraw(_ amount: Int) {
    precondition(amount > 0, "amount must be positive")
}

@Test func negativeAmountTraps() async {
    await #expect(processExitsWith: .failure) {
        withdraw(-1)
    }
}
```

The body runs in another process, so it sees none of the test's variables. From Swift 6.3 you can pass `Sendable & Codable` values in a capture list: `{ [amount] in withdraw(amount) }`.

## Attachments (Swift 6.2)

Record evidence with the result instead of printing it:

```swift
import Foundation
import Testing

struct Snapshot: Codable, Attachable {
    var rows: [String]
}

@Test func exportHasHeader() {
    let snapshot = Snapshot(rows: ["date,amount"])
    Attachment.record(snapshot, named: "export.json")
    Attachment.record("raw text", named: "log.txt")
    #expect(snapshot.rows.first == "date,amount")
}
```

- `Encodable` types get their conformance for free when `Foundation` is imported. Images need Swift 6.3, `Transferable` types need Swift 6.4 and `CoreTransferable`.
- With `swift test`, pass `--attachments-path <folder>` to write them to disk. The folder must exist.
- The `Encodable` conformance comes from a cross-import overlay. Xcode turns it on; if `swift test` on Linux says that the type does not conform to `Attachable`, add `-Xswiftc -Xfrontend -Xswiftc -enable-cross-import-overlays`.
- Do not attach real account data, tokens or personal details. Result bundles get shared.

## Cancel a running test (Swift 6.3)

`Test.cancel` ends a test as cancelled, not failed. It is the replacement for `throw XCTSkip`:

```swift
import Testing

@Test(arguments: [1, 2, 3])
func readsFixture(_ number: Int) throws {
    if number == 2 {
        try Test.cancel("Fixture 2 is not available on this machine")
    }
    #expect(number != 2)
}
```

In a parameterized test only the current case is cancelled. When the condition is known before the test starts, use `.enabled(if:)` instead.

## Repeat tests until they pass or fail (Swift 6.4)

```zsh
# hunt for a flaky failure: stop when it fails, at most 50 runs per test case
swift test --filter SyncTests --repeat-until fail --maximum-repetitions 50
```

Only the test cases that meet the condition run again. `--repeat-until pass` hides flakiness, so do not use it as a fix in CI. In Xcode the same option is "Test Repetition Mode" in the test plan.

## Choose what a failure prints (Swift 6.4)

`CustomTestStringConvertible` sets the one-line description. `CustomTestReflectable` sets the members that a failed `#expect` breaks down. Use it to hide noise, or values that must not land in a CI log:

```swift
import Testing

struct Account {
    var name: String
    var token: String
}

extension Account: CustomTestReflectable {
    var customTestMirror: Mirror {
        Mirror(self, children: ["name": name, "token": "redacted"])
    }
}
```
