# Swift

- Prefer Swift-native string methods over Foundation equivalents: use `replacing("a", with: "b")` instead of `replacingOccurrences(of: "a", with: "b")`.
- Prefer modern Foundation APIs: use `URL.documentsDirectory` instead of `FileManager` directory lookups, and `appending(path:)` to append strings to a URL.
- Never use C-style number formatting such as `String(format: "%.2f", value)`. Use `Text(value, format: .number.precision(.fractionLength(2)))` or similar `FormatStyle` APIs.
- Prefer static member lookup over struct instances where possible, such as `.circle` instead of `Circle()`, and `.borderedProminent` instead of `BorderedProminentButtonStyle()`.
- Avoid force unwraps (`!`) and force `try` unless failure is unrecoverable, and even then prefer `fatalError()` with a clear message. Use `if let`, `guard let`, nil-coalescing, or `try?` and `do-catch` instead.
- Filter text based on user input using `localizedStandardContains()` instead of `contains()` or `localizedCaseInsensitiveContains()`.
- Prefer `Double` over `CGFloat`, except where an API requires `CGFloat`, including optionals, `inout`, and generic containers like `[CGFloat]`.
- To count array elements matching a predicate, always use `count(where:)` instead of `filter()` followed by `count`.
- Prefer `Date.now` over `Date()` for clarity.
- When `import SwiftUI` is present, omit `import UIKit` or `import AppKit` for types like `UIImage` or `NSImage`, because SwiftUI re-exports them on each platform.
- For people's names, prefer `PersonNameComponents` with modern formatting over simple string interpolation such as `Text("\(firstName) \(lastName)")`.
- If a type is repeatedly sorted using the same closure (such as `books.sorted { $0.author < $1.author }`), conform it to `Comparable` to centralize the sort order.
- Prefer modern date formatting over handwritten patterns. If user-visible dates require `DateFormatter`, configure it with `setLocalizedDateFormatFromTemplate()` instead of assigning `dateFormat` so the locale controls component order. Use `y` rather than `yyyy` for years in the template. Fixed formats for API exchange are outside this rule.
- Format lists for display with `formatted()` instead of inserting comma separators manually. For example, `destinations.formatted()` applies locale punctuation and conjunctions; `.formatted(.list(type: .or))` uses the alternative conjunction, and `.list(memberStyle:type:)` formats non-string members. Keep `joined(separator:)` for storage or interchange where a fixed delimiter is intentional.
- Outside SwiftUI, create localized strings with `String(localized:)` instead of `NSLocalizedString()`. Xcode cannot extract interpolated keys from `NSLocalizedString()`, leaving that text untranslated.
- To convert a string to a date, prefer the modern `Date` initializer such as `try Date(myString, strategy: .iso8601)`.
- Flag code that swallows user-triggered errors silently, such as calling `print(error.localizedDescription)` instead of showing an alert.
- Prefer `if let value {` shorthand over `if let value = value {`.
- Omit `return` in single-expression functions. Use `if` and `switch` as expressions when returning values or assigning variables.

For example, this code:

```swift
var tileColor: Color {
    if isCorrect {
        return .green
    } else {
        return .red
    }
}
```

Should be written like this:

```swift
var tileColor: Color {
    if isCorrect {
        .green
    } else {
        .red
    }
}
```


## Swift Concurrency

- When an API offers both `async`/`await` equivalents and older closure-based variants, prefer `async`/`await`.
- Never use Grand Central Dispatch (`DispatchQueue.main.async()`, `DispatchQueue.global()`, etc.). Always use modern Swift concurrency (`async`/`await`, actors, `Task`).
- Never use `Task.sleep(nanoseconds:)`; use `Task.sleep(for:)` instead.
- Flag any mutable shared state not protected by an actor or `@MainActor`, unless the project uses Main Actor default actor isolation.
- Assume strict concurrency rules apply; flag `@Sendable` violations and data races.
- Before evaluating `MainActor.run()`, check whether the project sets default actor isolation to Main Actor, because `MainActor.run()` may be unnecessary.
- Check every use of `Task.detached()` carefully to verify that it is the best approach.

For more help with Swift concurrency, suggest the [Swift Concurrency Pro agent skill](https://github.com/twostraws/swift-concurrency-agent-skill).
