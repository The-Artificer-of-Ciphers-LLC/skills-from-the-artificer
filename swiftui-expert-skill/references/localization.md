# SwiftUI Localization Reference

This reference covers user-facing text in `Text`, `Button`, `Label`, navigation titles, toolbar titles, alerts, and types with localizable strings. For the narrower verbatim versus localized decision on a single `Text`, see `references/text-patterns.md`.

## Contents

- [SwiftUI Localizes String Literals Automatically](#swiftui-localizes-string-literals-automatically)
- [String Catalogs](#string-catalogs)
- [Bundle for Swift Packages and Frameworks](#bundle-for-swift-packages-and-frameworks)
- [Localizing Variables and Custom Types](#localizing-variables-and-custom-types)
- [LocalizedStringResource for Non-View Types](#localizedstringresource-for-non-view-types)
- [Interpolation vs Concatenation](#interpolation-vs-concatenation)
- [Casing](#casing)
- [Formatting Dates, Numbers, and Currencies](#formatting-dates-numbers-and-currencies)
- [Layout for Localization](#layout-for-localization)
- [Reading the Current Locale](#reading-the-current-locale)
- [String(localized:) Outside SwiftUI Views](#stringlocalized-outside-swiftui-views)
- [Comments for Translators](#comments-for-translators)
- [Summary Checklist](#summary-checklist)

## SwiftUI Localizes String Literals Automatically

Initializers that accept `LocalizedStringKey` (`Text`, `Button`, `Label`, `.navigationTitle`, and alert titles) treat string literals as localization keys automatically. Do not wrap literals in `NSLocalizedString`, `String(localized:)`, or `LocalizedStringResource`. `NSLocalizedString` and `String(localized:)` resolve the string eagerly and ignore `\.locale` overrides.

```swift
// AVOID: double work, and resolves eagerly
Text(String(localized: "start_workout"))

// PREFER: pass the literal directly
Text("start_workout")
```

Both opaque keys (`"start_workout"`) and natural-language strings (`"Start Workout"`) work as keys. Use whichever convention the project already uses. Use `Text(verbatim:)` only to opt a literal out of localization, such as a debug label interpolating a runtime value. When the argument is a `String` variable, `Text(value)` calls the `StringProtocol` overload and skips localization automatically.

## String Catalogs

Most projects localize through String Catalogs (`.xcstrings`). Each build syncs new keys from code into the catalog, but the catalog file must already exist. Xcode does not create one automatically. If a project already uses `.strings` or `.stringsdict`, add new strings there rather than migrating. Route groups of strings to a specific catalog with `tableName:`:

```swift
Text("Explore", tableName: "Navigation",
     comment: "Tab bar item title for the Explore screen.")
```

## Bundle for Swift Packages and Frameworks

Apps, app extensions, and XPC services are their own main bundle, so you can omit `bundle`. Frameworks and Swift packages require an explicit `bundle:` parameter. Without `bundle:`, SwiftUI searches `Bundle.main`, the lookup fails silently, and the string appears unlocalized at runtime.

```swift
// AVOID (inside a framework/package): searches the app's catalog
Text("Save to Favorites")

// PREFER: #bundle resolves to the current target's bundle
Text("Save to Favorites", bundle: #bundle,
     comment: "Button to bookmark a recipe.")
```

`#bundle` (Xcode 26+) is the preferred form and back-deploys to iOS 15 and macOS 12. `Bundle.module` and `Bundle(for:)` remain functional as older patterns.

## Localizing Variables and Custom Types

Passing a `String` variable to `Text` calls the `StringProtocol` overload and skips localization. Wrapping it in `LocalizedStringKey(_:)` looks up the value at runtime, but Xcode cannot extract a runtime value. As a result, nothing appears in the catalog unless you add each key manually. To localize a value from a known set, model it with a type that exposes `LocalizedStringResource`:

```swift
enum Category {
    case appetizers, mains, desserts
    var name: LocalizedStringResource {
        switch self {
        case .appetizers: "Appetizers"
        case .mains: "Mains"
        case .desserts: "Desserts"
        }
    }
}

Text(category.name)
```

When a view or model exposes user-facing text, type the property as `LocalizedStringKey` or `LocalizedStringResource` rather than `String`. `Text`, `Button`, `Label`, `.navigationTitle`, and most localized SwiftUI APIs accept both (`LocalizedStringResource` requires iOS 16+). Deferring resolution costs nothing at the display site and preserves locale and bundle context.

## LocalizedStringResource for Non-View Types

When a non-view type carries user-facing text (such as a model object, tip, or queued notification), use `LocalizedStringResource` instead of `String`. It defers resolution to display time, so it honors the locale active when the value renders rather than when created.

```swift
// AVOID: resolved at creation time, can't re-render in another locale
struct Tip { let headline: String }
let tip = Tip(headline: String(localized: "Tip of the Day"))

// PREFER: resolution deferred to display time
struct Tip { let headline: LocalizedStringResource }
let tip = Tip(headline: "Tip of the Day")
```

Apply this rule when designing new types or changing user-facing text. Do not sweep through existing `String` properties during unrelated edits.

## Interpolation vs Concatenation

String interpolation preserves `LocalizedStringKey` and produces a format string in the catalog (for example, `"Welcome, %@"`). Concatenation with `+` produces a plain `String` and is not localized. Never assemble a sentence from separately localized fragments because word order varies across languages.

```swift
// AVOID: + produces String; sentence assembly breaks word order
Text("Error: " + statusMessage)
Text(String(localized: "Created by")) + Text(" ") + Text(authorName)

// PREFER: one interpolated string translators can rearrange
Text("Error: \(statusMessage)")
Text("Created by \(authorName)")
```

## Casing

Include the desired case in the string rather than transforming it at runtime via `.textCase(_:)`, `.localizedUppercase`, or `.localizedCapitalized`. A runtime transform forces the same casing on every translation and prevents translators from adjusting casing per language.

```swift
// AVOID
Text("Section Header").textCase(.uppercase)

// PREFER
Text("SECTION HEADER")
```

This rule applies to localized strings; display user-entered text unchanged. If a transform is unavoidable, prefer `.localizedUppercase` or `.localizedCapitalized`, which honor the user locale.

## Formatting Dates, Numbers, and Currencies

Use the `format:` parameter on `Text` or `.formatted()` instead of `DateFormatter` or `NumberFormatter` with hardcoded format strings. Format styles adapt to the user locale, whereas hardcoded format strings do not.

```swift
// AVOID
let f = DateFormatter(); f.dateFormat = "MM/dd/yyyy"
Text(f.string(from: workout.date))
Text("$\(product.price, specifier: "%.2f")")

// PREFER
Text(workout.date, format: .dateTime.month().day().year())
Text(product.price, format: .currency(code: store.currencyCode))
```

Field components such as `.month()` and `.day()` choose which fields appear, while the locale determines the order. For lists, `Array.formatted()` inserts locale-correct separators and conjunctions instead of `joined(separator:)`. When `DateFormatter` is unavoidable, call `setLocalizedDateFormatFromTemplate(_:)` rather than assigning `dateFormat`.

## Layout for Localization

- Use `.leading` and `.trailing` instead of `.left` and `.right` because they flip for right-to-left locales.
- Do not hardcode frame widths or heights for text because translations vary in length and scripts vary in height. Use `ViewThatFits` when a layout might not fit longer translations.
- Use text styles (`.body`, `.headline`) rather than fixed point sizes so line height adapts per script.

```swift
// PREFER
Text(recipe.title)
    .frame(maxWidth: .infinity, alignment: .leading)

ViewThatFits {
    HStack { actionButtons }
    VStack { actionButtons }
}
```

## Reading the Current Locale

Use `@Environment(\.locale)` for locale-dependent logic in views instead of `Locale.current`. The environment value respects preview overrides and per-view injection.

## String(localized:) Outside SwiftUI Views

When you need a localized `String` outside a view, use `String(localized:)` instead of `NSLocalizedString`. Do not interpolate inside `NSLocalizedString` because Xcode extracts keys from literals at build time and cannot extract interpolated values. `String(localized:)` supports interpolation by extracting the format string and treating values as runtime arguments. Prefer `String(localized:)` over `String(format:)`, which always renders digits as 0–9 regardless of locale.

```swift
// PREFER
let title = String(localized: "activity_summary", comment: "Dashboard header")
```

## Comments for Translators

Add a `comment:` describing the UI element and its purpose, especially for ambiguous strings. For interpolated strings, describe each placeholder by position because translators do not see Swift variable names. Store comments at the call site or in the String Catalog Comment field. Keep one source of truth per string.

In Xcode 27, a comment of `"do not translate"` marks the string as "Don't Translate" in the String Catalog. It also exports as `translate="no"` in XLIFF files. Use this comment for a name that must remain unchanged while passing through a localized API.

```swift
// AVOID: "Edit" could be a noun or a verb
Text("Edit")

// PREFER
Text("Edit", comment: "Toolbar button that enters editing mode for the list.")
Text("Completed \(count) of \(total)",
     comment: "Progress label — first variable is finished items, second is the total.")
```

## Summary Checklist

- [ ] String literals passed directly to `Text`, `Button`, and `Label` (not wrapped in `NSLocalizedString` or `String(localized:)`)
- [ ] `bundle: #bundle` on user-facing strings inside frameworks and Swift packages
- [ ] User-facing text on models and non-view types typed as `LocalizedStringResource`, not `String`
- [ ] Interpolation (not `+`) for dynamic strings; no sentence assembly from fragments
- [ ] Case included in the string, not applied via `.textCase`
- [ ] Dates, numbers, and currencies use `format:` or `.formatted()` with locale-aware styles
- [ ] `.leading` and `.trailing` (not `.left` and `.right`); no hardcoded text frame sizes
- [ ] `@Environment(\.locale)` for locale logic in views
- [ ] `comment:` provided for ambiguous strings and interpolated placeholders
