# SwiftUI Focus Patterns Reference

## Contents

- [@FocusState](#focusstate)
- [Making Views Focusable](#making-views-focusable)
- [Focused Values for Commands and Menus](#focused-values-for-commands-and-menus)
- [Default Focus](#default-focus)
- [Focus Scope and Sections](#focus-scope-and-sections)
- [Focus Effects](#focus-effects)
- [Search Focus](#search-focus)
- [Common Pitfalls](#common-pitfalls)

## @FocusState

Always mark `@FocusState` as `private`. Use `Bool` for a single field, or an optional `Hashable` enum for multiple fields.

### Single field

```swift
@FocusState private var isFocused: Bool

TextField("Email", text: $email)
    .focused($isFocused)
```

### Multiple fields

```swift
enum Field: Hashable { case name, email, password }
@FocusState private var focusedField: Field?

TextField("Name", text: $name)
    .focused($focusedField, equals: .name)
TextField("Email", text: $email)
    .focused($focusedField, equals: .email)
```

Set `focusedField = .email` to move focus programmatically. Set `focusedField = nil` to dismiss the keyboard.

### `focused(_:)` vs `focused(_:equals:)` with nested views

`.focused($bool)` reports `true` when the modified view or any focusable descendant has focus. `.focused($enum, equals:)` reports its value only when that specific view receives focus.

```swift
enum Focus: Hashable { case container, field }
@FocusState private var focus: Focus?

VStack {
    TextField("Name", text: $name)
        .focused($focus, equals: .field)
}
.focusable()
.focused($focus, equals: .container)
```

With `focused(_:equals:)` and a single `@FocusState`, SwiftUI distinguishes a container that receives focus from a container that only contains focus.

### `isFocused` environment value

The `isFocused` environment value is read-only and returns `true` when the nearest focusable ancestor has focus. Use it to style non-focusable child views.

```swift
struct HighlightWrapper: View {
    @Environment(\.isFocused) private var isFocused

    var body: some View {
        content
            .background(isFocused ? Color.accentColor.opacity(0.1) : .clear)
    }
}
```

## Making Views Focusable

### `.focusable(_:)`

`.focusable(_:)` makes a non-text-input view participate in the focus system. It is available on iOS 17+, macOS 12+, tvOS 15+, watchOS 8+, and visionOS 1+. Focused views can respond to keyboard events via `onKeyPress` on iOS 17+, macOS 14+, tvOS 17+, and visionOS 1+ (not watchOS). On macOS, focused views can also respond to menu commands such as Edit > Delete via `onDeleteCommand`.

```swift
struct SelectableCard: View {
    @FocusState private var isFocused: Bool

    var body: some View {
        CardContent()
            .focusable()
            .focused($isFocused)
            .border(isFocused ? Color.accentColor : .clear)
            .onDeleteCommand { deleteCard() }  // macOS only
    }
}
```

### `.focusable(_:interactions:)` (iOS 17+, macOS 14+)

This modifier controls which focus-driven interactions a view supports via `FocusInteractions`:

- `.activate` — Button-like: focusable only when system-wide keyboard navigation is enabled (macOS/iOS)
- `.edit` — Captures keyboard and Digital Crown input
- `.automatic` — Uses the default behavior for interactive content on the current platform

```swift
MyTapGestureView(...)
    .focusable(interactions: .activate)
```

Use `.activate` for custom button-like views that must match system keyboard-navigation behavior. With the macOS 14 SDK or later, custom views are always focusable unless you restrict interactions this way.

## Focused Values for Commands and Menus

Focused values let parent views (`App`, `Scene`, `Commands`) read state from whichever view currently has focus. Use them to enable or disable menu commands based on the focused document or selection.

### Declare with `@Entry`

```swift
extension FocusedValues {
    @Entry var selectedDocument: Binding<NoteDocument>?
}
```

Focused `@Entry` values must be optional and use the implicit `nil` default. The `nil` value indicates that no focused view currently publishes the value.

### Publish from views

```swift
// View-scoped: available when this view (or descendant) has focus
.focusedValue(\.selectedDocument, $document)

// Scene-scoped: available when this scene has focus
.focusedSceneValue(\.selectedDocument, $document)
```

### Consume in commands

`@FocusedValue` reads the value, and `@FocusedBinding` unwraps a `Binding` automatically.

```swift
@main
struct MyApp: App {
    @FocusedBinding(\.selectedDocument) var document

    var body: some Scene {
        WindowGroup {
            ContentView()
        }
        .commands {
            CommandGroup(after: .pasteboard) {
                Button("Duplicate") { document?.duplicate() }
                    .disabled(document == nil)
            }
        }
    }
}
```

### `@FocusedObject` (iOS 16+)

Use `@FocusedObject` for `ObservableObject` types. The view invalidates when the focused object changes.

```swift
// Publish
.focusedObject(myObservableModel)

// Consume
@FocusedObject var model: MyModel?
```

The scene-scoped variant is `.focusedSceneObject(_:)`.

For `@Observable` types (iOS 17+, macOS 14+), publish with `.focusedValue(model)` or `.focusedSceneValue(model)`. Read the value with `@FocusedValue(MyModel.self) private var model: MyModel?`.

## Default Focus

### `.defaultFocus(_:_:priority:)` (iOS 17+, macOS 13+, tvOS 16+, watchOS 9+)

Prefer `.defaultFocus` over setting `@FocusState` in `onAppear` for initial focus placement.

```swift
@FocusState private var focusedField: Field?

VStack {
    TextField("Name", text: $name)
        .focused($focusedField, equals: .name)
    TextField("Email", text: $email)
        .focused($focusedField, equals: .email)
}
.defaultFocus($focusedField, .email)
```

For `priority`, `.automatic` (the default) applies on window appearance and programmatic focus changes. `.userInitiated` also applies during user-driven focus navigation.

### `prefersDefaultFocus(_:in:)` (macOS/tvOS/watchOS)

Use this modifier with `.focusScope(_:)` to mark a preferred default target within a scoped region.

### `resetFocus` environment action (macOS/tvOS/watchOS)

This action re-evaluates default focus within a namespace.

```swift
@Namespace var scopeID
@Environment(\.resetFocus) private var resetFocus

Button("Reset") { resetFocus(in: scopeID) }
```

## Focus Scope and Sections

### `.focusScope(_:)` (macOS/tvOS/watchOS)

This modifier limits default focus preferences to a namespace. Use it with `prefersDefaultFocus` and `resetFocus`.

### `.focusSection()` (macOS 13+, tvOS 15+)

This modifier guides directional and sequential focus movement through a group of focusable descendants. Use it when focusable views are spatially separated and directional navigation would otherwise skip them.

```swift
HStack {
    VStack { Button("1") {}; Button("2") {}; Spacer() }
    Spacer()
    VStack { Spacer(); Button("A") {}; Button("B") {} }
        .focusSection()
}
```

Without `.focusSection()`, swiping right from buttons 1 or 2 finds nothing. With `.focusSection()`, the `VStack` receives directional focus and passes it to its first focusable child.

## Focus Effects

### `.focusEffectDisabled(_:)` (iOS 17+, macOS 14+)

This modifier suppresses the system focus ring (macOS) or hover effect. Use it when you provide custom focus visuals. If an outer view disables the effect, an inner `.focusEffectDisabled(false)` cannot turn it back on.

```swift
MyCustomCard()
    .focusable()
    .focusEffectDisabled()
    .overlay { customFocusRing }
```

The `isFocusEffectEnabled` environment value reads the current state.

## Search Focus

### `.searchFocused(_:)` / `.searchFocused(_:equals:)` (iOS 18+, macOS 15+, visionOS 2+)

Bind focus state to the search field associated with the nearest `.searchable` modifier. These modifiers work like `.focused`, but they target the search bar.

```swift
@FocusState private var isSearchFocused: Bool

NavigationStack {
    ContentView()
        .searchable(text: $query)
        .searchFocused($isSearchFocused)
}

// Programmatically focus the search bar
Button("Search") { isSearchFocused = true }
```

## Common Pitfalls

### Redundant `@FocusState` writes revoke focus

`.focusable()` with `.focused()` handles focus-on-click natively. Adding a tap gesture that also writes to `@FocusState` triggers a redundant state write. This causes a second body evaluation that revokes focus. As a result, focus appears briefly and disappears, and key commands such as `onDeleteCommand` stop working.

```swift
// WRONG -- tap gesture redundantly sets focus, causing double evaluation
CardView()
    .focusable()
    .focused($isFocused)
    .onTapGesture { isFocused = true }  // Remove this line

// CORRECT -- let .focusable() + .focused() handle it
CardView()
    .focusable()
    .focused($isFocused)
```

### Ambiguous focus bindings

Binding the same enum case to multiple views is ambiguous. SwiftUI picks the first candidate and emits a runtime warning.

```swift
// WRONG -- .name bound to two views
TextField("Name", text: $name)
    .focused($focusedField, equals: .name)
TextField("Full Name", text: $fullName)
    .focused($focusedField, equals: .name)  // ambiguous
```

Always use a distinct enum case for each focusable view.

### `.onAppear` focus timing

Setting `@FocusState` in `.onAppear` can fail if the view tree has not settled. Prefer `.defaultFocus` (iOS 17+) for reliable initial focus. If you must use `.onAppear`, wrap the write in `DispatchQueue.main.async` as a last resort.

### Missing `.focusable()` for non-text views

`TextField` and `SecureField` are implicitly focusable, while custom views such as stacks, shapes, and images are not. Without `.focusable()`, `.focused()` bindings have no effect and key event handlers never fire.
