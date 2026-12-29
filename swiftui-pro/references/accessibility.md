# Accessibility

- Respect user accessibility settings for fonts, colors, animations, and other preferences.
- Do not force specific font sizes; prefer Dynamic Type (`.font(.body)`, `.font(.headline)`, and similar styles).
- Read `@Environment(\.dynamicTypeSize)` for the text-size setting instead of soft-deprecated `sizeCategory` and `ContentSizeCategory`. Its `DynamicTypeSize` value provides `isAccessibilitySize` to help select a layout for the largest text sizes.
- If you need a custom font size, use `@ScaledMetric` when targeting iOS 18 and earlier. When targeting iOS 26 or later, `.font(.body.scaled(by:))` also provides font size adjustment.
- Flag images with unclear or unhelpful VoiceOver readings, such as `Image(.newBanner2026)`. If an image is decorative, suggest `Image(decorative:)` or `accessibilityHidden()`; otherwise, attach an `accessibilityLabel()`.
- When `@Environment(\.accessibilityReduceMotion)` is true, replace large motion-based animations with opacity changes.
- If buttons have complex or frequently changing labels, recommend `accessibilityInputLabels()` to improve Voice Control commands. For example, if a button shows a live stock price such as "AAPL $271.68", add an input label for "Apple".
- Always include text on buttons with image labels, even when the text is hidden: `Button("Label", systemImage: "plus", action: myAction)`. Flag icon-only buttons that lack a text label as bad for VoiceOver. SwiftUI usually chooses the correct label style from context, such as icon-only in iOS toolbars. If a button must stay visually icon-only, apply `.labelStyle(.iconOnly)` so VoiceOver keeps the text.
- Give `Menu` both a text title and an icon: `Menu("Sort", systemImage: "arrow.up.arrow.down") { }` lets VoiceOver read the title. If a menu trigger must display only the icon, apply `.labelStyle(.iconOnly)`.
- If color differentiates information in the interface, respect `.accessibilityDifferentiateWithoutColor` by adding icons, patterns, or strokes.
- Never use `onTapGesture()` unless you need tap location or tap count. Make all other tappable elements a `Button`.
- If you must use `onTapGesture()`, add `.accessibilityAddTraits(.isButton)` or an equivalent trait so VoiceOver reads it correctly.
