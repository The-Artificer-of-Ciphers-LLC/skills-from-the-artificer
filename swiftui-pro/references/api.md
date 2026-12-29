# Using modern SwiftUI API

Many older SwiftUI declarations use `deprecated: 100000.0` in their SDK availability attributes. These are soft deprecations: Xcode stays quiet, so a warning-free build does not prove current API usage. Review the source, and inspect a symbol's `@available` declaration in the SDK when its status is unclear.

Also check the Dynamic Type deprecations in `accessibility.md` and animatable modifier deprecations in `views.md`.

- Always use `foregroundStyle()` instead of `foregroundColor()`.
- Replace soft-deprecated `accentColor()` with `tint()`. Configure the accent color in the asset catalog for an app-wide default.
- Always use `clipShape(.rect(cornerRadius:))` instead of `cornerRadius()`.
- Always use the `Tab` API instead of `tabItem()`.
- Never use the 1-parameter variant of `onChange()`; use the variant with two parameters or zero parameters.
- For sizing and positioning, prefer `containerRelativeFrame()`, `visualEffect()`, or the `Layout` protocol over `GeometryReader`. Rely on SwiftUI's default insets to keep content clear of safe areas rather than measuring them. Pin bar content with `safeAreaInset()` or `safeAreaBar()` (iOS 26+), which reserve space and place the bar. Use `safeAreaPadding()` only for intentional extra spacing inside the safe area. All of these adapt when bars move, including iPhone Duo's vertical bar. Reading reserved regions on iOS 27.1+ is a valid exception because locating the fold or cameras requires a `GeometryProxy` from `GeometryReader` or `onGeometryChange()`. Do not flag that usage.
- Use `toolbarVisibility()` instead of `toolbar(_:for:)` with a visibility or `navigationBarHidden()`. Use `toolbarBackgroundVisibility()` instead of the visibility overload of `toolbarBackground(_:for:)`. Those older names became soft-deprecated in iOS 18, for example `.toolbarVisibility(.visible, for: .navigationBar)`. Keep `toolbarBackground()` when it supplies a background style.
- On iOS 27+, control status bar visibility with `toolbarVisibility(_:for:)` and `.statusBar` because `statusBarHidden()` is soft-deprecated. Keep the older modifier for targets below iOS 27, where no replacement exists. Use `toolbarColorScheme(_:for:)` with `.statusBar` to set the preferred status bar style on iOS 27+.
- Replace soft-deprecated `colorScheme()` with an environment override, such as `.environment(\.colorScheme, .light)`. Despite Apple's rename annotation, `preferredColorScheme()` is not equivalent because it affects the entire screen or sheet. The environment override preserves the original view-and-descendants scope.
- Prefer `textInputAutocapitalization()` and `autocorrectionDisabled()` over soft-deprecated `autocapitalization()` and `disableAutocorrection()`.
- Define a named coordinate space with `.coordinateSpace(.named("canvas"))` instead of soft-deprecated `coordinateSpace(name:)`. Lookups still use `frame(in: .named("canvas"))`.
- Obtain color components with `color.resolve(in:)` by passing the relevant environment. It resolves red, green, blue, and opacity for light and dark appearances without UIKit. Avoid soft-deprecated `Color.cgColor`, which returns `nil` for dynamic colors, including asset colors.
- With Xcode 27+, use `@ContentBuilder` for new view builders because SwiftUI uses this name in most declarations. `@ViewBuilder` names the same type, so existing uses need no change and are not findings. This is a compiler and SDK requirement with no deployment-target restriction.
- For haptic effects, prefer `sensoryFeedback()` over UIKit APIs such as `UIImpactFeedbackGenerator`.
- Use the `@Entry` macro to define custom `EnvironmentValues`, `FocusedValues`, `Transaction`, and `ContainerValues` keys. This replaces creating a type conforming to `EnvironmentKey` with a `defaultValue` and extending `EnvironmentValues` with a computed property.
- Keep an `@Entry` default equal across reads. Constructing a reference instance (`LibraryStore()`), a current date (`.now`), or a fresh `UUID()` creates a new default each time. That causes readers to update on unrelated environment changes. Prefer an optional entry without a default (`@Entry var library: LibraryStore?`) or a shared `static let` fallback. Xcode 27 diagnoses reference-type defaults, but misses some changing value types; `Equatable` does not stabilize a changing value. Leave constant defaults such as `true`, `1`, or `.orange` alone.
- For custom environment or focused actions, pass a struct or `@Observable` instance containing the data and a method, optionally `callAsFunction()`. A stored closure cannot be compared, so readers update without a meaningful change, and Xcode 27 warns about this. Putting a closure in a struct has the same problem. System-provided actions such as `\.dismiss` and `\.openURL` need no replacement.
- When `overlay()`, `background()`, or `mask()` receives a view, use its builder closure instead of its soft-deprecated view-argument overload: `.mask { Image(systemName: "star.fill") }` and `.overlay { Color.orange.blendMode(.multiply) }`. Style overloads remain valid, including `.background(.indigo)` and `.background(.indigo, in: .rect(cornerRadius: 12))`.
- Never use deprecated `.navigationBarLeading` or `.navigationBarTrailing`. Prefer semantic placements: `.cancellationAction`, `.confirmationAction`, and `.primaryAction`. Use `.topBarLeading` or `.topBarTrailing` when no semantic role fits. This lets each device position items correctly, especially iPhone Duo's vertical bar, which sorts by role rather than side.
- Use automatic grammar agreement for English, French, German, Portuguese, Spanish, and Italian. For example, use `Text("^[\(people) person](inflect: true)")` to display a count of people.
- Chain fill and stroke modifiers directly on a shape; you do not need an overlay for the stroke. That overlay was necessary before iOS 17, which fixed the limitation.
- When referencing images from an asset catalog, prefer generated symbol asset APIs if configured: `Image(.avatar)` instead of `Image("avatar")`.
- When targeting iOS 26 and later, use SwiftUI's native `WebView` instead of wrapping `WKWebView` in `UIViewRepresentable`. Include `import WebKit` to use `WebView`.
- On iOS 26+, pass `items.enumerated()` directly to `ForEach`: `ForEach(items.enumerated(), id: \.element.id)`. The `RandomAccessCollection` conformance is gated to iOS 26, so earlier targets keep `ForEach(Array(items.enumerated()), id: \.element.id)`.
- On iOS 27+, apply `.textFieldStyle(.bordered)` to text fields and change the border with `textInputBorderShape(_:)`. `.roundedBorder` (and `.squareBorder` on macOS) is soft-deprecated; keep it for earlier targets.
- On iOS 27+, use `.pickerStyle(.tabs)` when a segmented picker switches between views rather than choosing a value. It looks identical to `.segmented` on iOS, but VoiceOver reads its options as tabs. On macOS it also looks different.
- On iOS 27+, conform document types to `Document` (read and write) or `ReadableDocument` (read only) instead of deprecated `FileDocument` and `ReferenceFileDocument`.
- In apps built with the iOS 27 SDK, `Text` with `.textSelection(.enabled)` uses the full system selection interface and adds its own gestures. Use `.highPriorityGesture()` for a custom gesture on that text that must win.
- In apps built with the iOS 27 SDK, a `TabView` whose selection is a hidden or unavailable tab may crash. Change the selection before hiding the selected tab.
- Menu bars on iPadOS and macOS 27, and context menus on macOS 27, hide SF Symbols on menu items by default. Keep a title on every item. Apply `.labelStyle(.titleAndIcon)` only when the icon carries meaning, such as an object or key feature. Apple's guidelines ask for icons on all items in a group or none.
- When hiding scroll indicators, use `.scrollIndicators(.hidden)` instead of `showsIndicators: false` in the initializer.
- Never concatenate `Text` values or build a `Text` label by adding strings. Use `Text("Folder: \(folderName)")` instead of `Text("Folder: " + folderName)`. Interpolation retains a localization key, whereas string addition creates an unlocalized prefix.

For example, the usage of `+` here is bad and deprecated:

```swift
Text("Hello").foregroundStyle(.red)
+
Text("World").foregroundStyle(.blue)
```

Instead, use text interpolation like this:

```swift
let red = Text("Hello").foregroundStyle(.red)
let blue = Text("World").foregroundStyle(.blue)
Text("\(red)\(blue)")
```


## Toolbars

These APIs require iOS 27 or later unless stated otherwise.

- Use `ToolbarOverflowMenu` (iOS and visionOS only) for overflow actions. When toolbar items do not fit, the system moves them into its own overflow menu. A custom ellipsis `Menu` becomes a nested submenu, while `ToolbarOverflowMenu` contributes its actions directly. This matters on all devices, especially iPhone Duo where status, toolbar, and tabs share one edge.
- A menu dedicated to one task, such as filtering, can become a submenu, although it takes an extra tap to reach. Give it a descriptive SF Symbol instead of an ellipsis, and apply `visibilityPriority(.high)` if it should remain in the bar.
- Assign `.high` visibility priority to frequent actions and status items, and `.low` to expendable items. Without priorities, overflow starts from the trailing end regardless of importance. Prioritization is especially useful on iPhone Duo's outer display, which fits few items.
- Reserve `.topBarPinnedTrailing` for at most one indispensable action, such as Done. It stays at the far trailing position after the overflow control, moving into the overflow menu only when search is active and space runs out. Pinning multiple items undermines adaptive overflow.
- Consider `.toolbarMinimizationBehavior(.onScrollDown, for: .navigationBar)` for content-led screens such as articles or long lists. It shrinks the navigation bar and integrated top tab bar during downward scrolling. `.navigationBar` is the only supported placement. The iOS 26 tab bar equivalent is `.tabBarMinimizeBehavior(.onScrollDown)`.
- Apply `contentMarginsRemoved()` to a `ToolbarItem` holding custom imagery when the glass should fit the image. Default margins create an oversized pill around an image button or a glass border around a standalone image. Keep standard margins on ordinary buttons.
- On any supported version, place related controls, such as previous and next actions, in a `ToolbarItemGroup` instead of separate items divided by fixed spacers. The group adapts spacing and, where supported, accepts one visibility priority for the entire set.
- With Xcode 27+, `ForEach` can generate items directly inside `toolbar()`, replacing manual item lists on older toolchains. This works with deployment targets back to iOS 16 without a runtime availability branch.
- On iOS 26.4+, macOS 15+, visionOS 26.4+, tvOS, and watchOS 27.2+, toggle `.hidden()` on a toolbar item instead of conditionally creating it. For example, write `ToolbarItem { Button("Export", systemImage: "square.and.arrow.up", action: export) }.hidden(!canExport)`. The iOS form requires Xcode 27.2 or later; do not recommend it for an older toolchain. Never hide only the view inside the item, because that leaves an empty glass background.


## Using ObservableObject

If `ObservableObject` is strictly required, such as for a debouncer using a Combine publisher, always add `import Combine`. SwiftUI no longer re-exports Combine automatically.
