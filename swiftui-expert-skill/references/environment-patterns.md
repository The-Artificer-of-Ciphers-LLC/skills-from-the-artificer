# SwiftUI Environment Patterns

Use this reference for `@Environment`, `EnvironmentValues`, `@Entry`, `@FocusedValue`, and values that propagate through the environment.

## Contents

- [Read Framework Values](#read-framework-values)
- [Share Observable Models](#share-observable-models)
- [Prefer @Entry for Custom Values](#prefer-entry-for-custom-values)
- [Never Store Closures in Custom Keys](#never-store-closures-in-custom-keys)
- [Keep Default Values Stable](#keep-default-values-stable)
- [Avoid High-Frequency Environment Updates](#avoid-high-frequency-environment-updates)
- [Remove Unused Reads](#remove-unused-reads)
- [Checklist](#checklist)

## Read Framework Values

Use `@Environment` to read framework values and actions from the nearest ancestor:

```swift
struct DetailView: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.colorScheme) private var colorScheme

    var body: some View {
        Button("Done") { dismiss() }
    }
}
```

Keep the declaration in the smallest view that uses it. This prevents environment changes from invalidating a broader parent view.

## Share Observable Models

On iOS 17+ and aligned platforms, inject an `@Observable` model by type and read it with type-based `@Environment`:

```swift
@MainActor
@Observable
final class AppState {
    var isLoggedIn = false
}

@main
struct MyApp: App {
    @State private var appState = AppState()

    var body: some Scene {
        WindowGroup {
            RootView().environment(appState)
        }
    }
}

struct AccountView: View {
    @Environment(AppState.self) private var appState

    var body: some View {
        Text(appState.isLoggedIn ? "Signed in" : "Signed out")
    }
}
```

Own the model in `@State`. An inline `.environment(AppState())` creates a new model each time that `body` runs.

Observation tracks the model properties read during `body`. Unrelated properties do not invalidate the view. When a control needs bindings to the injected model, use `@Bindable` locally.

For older deployment targets, `@EnvironmentObject` with `.environmentObject(...)` remains the corresponding `ObservableObject` pattern. Do not create the shared model inline at multiple reader sites.

## Prefer `@Entry` for Custom Values

Use `@Entry` instead of manual key conformances when you define custom environment, transaction, container, or focused values:

```swift
extension EnvironmentValues {
    @Entry var accentTheme: Theme = .default
}

extension FocusedValues {
    @Entry var selectedDocument: Document?
}
```

Focused-value entries are optional and do not specify a non-`nil` default.

When you review existing manual `EnvironmentKey` or `FocusedValueKey` boilerplate, report an `@Entry` refactor as a top-line finding. Do not rewrite it unprompted.

`@FocusedValue` uses the same comparison model as `@Environment`. The rules below for closures, defaults, unused reads, and high-frequency updates apply to both.

## Never Store Closures in Custom Keys

SwiftUI cannot reliably compare functions. A closure in a custom environment or focused-value key can invalidate every reader whenever the environment propagates. Wrapping the closure in a struct or storing it on a `View` does not fix comparison because the closure remains present.

With Xcode 27, the `@Entry` macro warns: "Storing a closure in '@Entry var ...' may invalidate dependents on every update".

Framework action values such as `\.dismiss`, `\.openURL`, and `\.refresh` are built for this purpose and are exempt from this rule.

Represent custom behavior with a value that stores comparable inputs and exposes a method or `callAsFunction`. You can also share an `@Observable` model when the behavior belongs with shared state:

```swift
// AVOID
extension EnvironmentValues {
    @Entry var submit: (String) -> Void = { _ in }
}

// PREFER
struct SubmitAction {
    func callAsFunction(_ draft: String) { /* submit */ }
}

extension EnvironmentValues {
    @Entry var submit = SubmitAction()
}
```

When injected handlers differ by context (for example, form versus cart), use a protocol with concrete handler types as the `@Entry` value. When handlers share state and the set is closed, a single `@Observable` model can be simpler.

## Keep Default Values Stable

SwiftUI evaluates an `@Entry` default expression when a reader falls back to it. The default is unstable when repeated evaluation produces a different value. Examples include a fresh class instance, `Date()`, `UUID()`, or a struct with a new reference. Any unrelated environment write can then make fallback readers appear changed. For a class-typed default, `@Entry` in Xcode 27 warns: "Storing a class type in '@Entry var ...' may invalidate dependents on every update".

```swift
// AVOID: creates a different instance on each fallback read
extension EnvironmentValues {
    @Entry var model = Model()
}

// PREFER: resolves to the same instance
extension EnvironmentValues {
    @Entry var model = defaultModel
    private static let defaultModel = Model()
}
```

Use an optional with a `nil` default when absence is meaningful. Prefer this approach when readers currently test a sentinel such as an empty identifier:

```swift
extension EnvironmentValues {
    @Entry var editingSession: EditingSession?
}
```

`Equatable` conformance does not repair an unstable default because the expression still allocates or changes on every read. Do not rewrite defaults that are already stable. Literals, enum cases without associated values, `nil`, and structs built from deterministic values or stable references are stable even without `Equatable`.

A live unstable default causes readers to fall back and pay invalidation now. A latent unstable default has an upstream `.environment` injection covering it. Fixing a latent default is still correct as a regression guard, though it does not recover current cost.

A manual `EnvironmentKey` with `static let defaultValue` evaluates once and provides stability. Do not use `static var defaultValue: T { Model() }`. That computed property re-evaluates on every fallback read, just like an `@Entry` with an inline allocation.

## Avoid High-Frequency Environment Updates

Every environment write propagates through the subtree and makes environment readers check their values. Do not put per-frame or rapidly changing measurements in custom environment keys. Examples include scroll offsets, drag positions, geometry, timer ticks, and animation progress.

For visual scroll effects, prefer `scrollTransition` or `visualEffect(_:)`. When a value drives logic, consider an `@Observable` model that exposes a coarsened property such as `isWide` instead of raw width:

```swift
@MainActor
@Observable
final class ViewportModel {
    var width: CGFloat = 0 {
        didSet { isWide = width > 600 }
    }

    private(set) var isWide = false
}
```

The model alone does not optimize updates. Readers must observe a value that changes less often than the raw input.

A shared `Set` of visible indices on one `@Observable` fires only on boundary crosses, which improves on a raw offset. However, Observation still tracks the whole `Set` property, so every row that reads it invalidates. Persist a per-item `@Observable` so each row reads only its own properties, such as `isVisible`.

## Remove Unused Reads

An unused key-path declaration such as `@Environment(\.theme)` still subscribes the view to that key. If neither `body` nor anything called from `body` reads the value, remove the declaration.

Type-based `@Environment(Model.self)` uses property-level tracking in Observation. Declaring the model without reading one of its properties does not establish the same live dependency. Still, removing dead declarations improves clarity.

## Checklist

- [ ] Custom values use `@Entry`; report leftover manual keys without rewriting them unprompted
- [ ] Custom environment and focused-value keys do not store closures
- [ ] Default expressions return the same result on every fallback read (live or latent)
- [ ] `@FocusedValue` follows the same comparison and unused-read rules as `@Environment`
- [ ] Optional defaults represent semantic absence instead of sentinel instances
- [ ] High-frequency raw values do not flow through the environment
- [ ] Key-path environment declarations are actually read
