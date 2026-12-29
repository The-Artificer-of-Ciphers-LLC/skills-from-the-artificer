# SwiftUI Previews Reference

## Contents

- [Preview Macro](#preview-macro)
- [Preview Arguments](#preview-arguments)
- [Preview with Mock Data](#preview-with-mock-data)
- [@Previewable Property Wrappers](#previewable-property-wrappers)
- [Common Diagnostics](#common-diagnostics)
- [Summary Checklist](#summary-checklist)

---

## Preview Macro

Use the `#Preview` macro (Swift 5.9+, Xcode 15+) to declare previews. The 27 SDKs deprecate `PreviewProvider` and its modifiers (`previewDevice`, `previewLayout`, `previewDisplayName`, and similar modifiers). Those APIs still work, but the compiler emits a warning when the deployment target is 27. Traits require iOS 17+ and macOS 14+, while the plain form works on iOS 13 and later.

### Basic Usage

```swift
// Modern: #Preview macro
#Preview {
    ContentView()
}

// Named preview
#Preview("Dark Mode") {
    ContentView()
        .preferredColorScheme(.dark)
}

// Deprecated in the 27 SDKs: PreviewProvider
struct ContentView_Previews: PreviewProvider {
    static var previews: some View {
        ContentView()
    }
}
```

### Multiple Previews

Declare one `#Preview` block for each meaningful state so each state renders independently in the canvas:

```swift
#Preview("Default") {
    SettingsRow(title: "Notifications", isOn: true)
}

#Preview("Off State") {
    SettingsRow(title: "Notifications", isOn: false)
}

#Preview("Long Title") {
    SettingsRow(title: "Enable Push Notifications for All Events", isOn: true)
}
```

### Preview Traits

Traits configure the preview environment without modifying the view:

```swift
// Fixed size
#Preview(traits: .fixedLayout(width: 300, height: 100)) {
    CompactBanner(message: "Welcome")
}

// Size that fits content
#Preview(traits: .sizeThatFitsLayout) {
    BadgeView(count: 5)
}

// Landscape orientation
#Preview(traits: .landscapeLeft) {
    DashboardView()
}
```

### Previewing Inside NavigationStack

Wrap previewed destinations in a navigation container so toolbar items, titles, and back buttons render correctly:

```swift
#Preview {
    NavigationStack {
        DetailView(item: .sample)
    }
}
```

---

## Preview Arguments

Xcode 27 adds `#Preview(arguments:)`. It creates one preview for each argument, and the canvas can display them as a grid. Set the deployment target to iOS 26, macOS 27, tvOS 26, watchOS 26, or visionOS 26 or later:

```swift
#Preview("Badge", traits: .sizeThatFitsLayout, arguments: [0, 5, 120]) { count in
    BadgeView(count: count)
}
```

For lower deployment targets, write one `#Preview` block for each state.

The Xcode 27 canvas can resize an iOS preview freely (Resizable Canvas mode) and display it in another localization. Use these features before you write extra previews for size or language.

---

## Preview with Mock Data

Previews must compile and render without external dependencies. Live services, network calls, and disk I/O make previews slow, unreliable, or broken. Use self-contained sample data instead.

### Static Sample Data

Expose sample values as static properties on the model so any preview can reuse them without reconstructing values inline:

```swift
struct Item: Identifiable, Codable {
    let id: UUID
    var name: String
    var price: Double
}

extension Item {
    static let sample = Item(id: UUID(), name: "Widget", price: 9.99)

    static let samples: [Item] = [
        Item(id: UUID(), name: "Widget", price: 9.99),
        Item(id: UUID(), name: "Gadget", price: 19.99),
        Item(id: UUID(), name: "Doohickey", price: 4.99),
    ]
}

#Preview {
    ItemListView(items: Item.samples)
}
```

### Mock Observable Models

For views that use an `@Observable` model (see `state-management.md` for fundamentals), expose preconfigured instances on the model:

```swift
@Observable
@MainActor
final class CartModel {
    var items: [Item] = []
    var isLoading = false

    static var preview: CartModel {
        let model = CartModel()
        model.items = Item.samples
        return model
    }

    static var emptyPreview: CartModel {
        CartModel()
    }

    static var loadingPreview: CartModel {
        let model = CartModel()
        model.isLoading = true
        return model
    }
}

#Preview("With Items") {
    CartView()
        .environment(CartModel.preview)
}

#Preview("Empty") {
    CartView()
        .environment(CartModel.emptyPreview)
}

#Preview("Loading") {
    CartView()
        .environment(CartModel.loadingPreview)
}
```

### Preview with Environment Dependencies

Inject all environment values that the view requires so the preview reflects a realistic runtime context:

```swift
#Preview {
    OrderDetailView(order: .sample)
        .environment(CartModel.preview)
        .environment(\.locale, Locale(identifier: "ja_JP"))
        .environment(\.dynamicTypeSize, .xxxLarge)
}
```

### Mocking Async Data Sources

If a view depends on a network or data service, define a protocol abstraction for the dependency. Previews can then inject a synchronous mock that returns sample data immediately. Adapt this approach to the pattern that the surrounding codebase uses.

```swift
protocol DataFetching {
    func fetchItems() async throws -> [Item]
}

struct LiveDataFetcher: DataFetching {
    let url: URL

    func fetchItems() async throws -> [Item] {
        let (data, _) = try await URLSession.shared.data(from: url)
        return try JSONDecoder().decode([Item].self, from: data)
    }
}

struct MockDataFetcher: DataFetching {
    var result: Result<[Item], Error> = .success(Item.samples)

    func fetchItems() async throws -> [Item] {
        try result.get()
    }
}

#Preview {
    ItemListView(fetcher: MockDataFetcher())
}

#Preview("Error State") {
    ItemListView(fetcher: MockDataFetcher(result: .failure(URLError(.notConnectedToInternet))))
}
```

---

## @Previewable Property Wrappers

`@Previewable` (Xcode 16+, deployment target iOS 17 or macOS 14 or later) allows `@State`, `@FocusState`, and other property wrappers directly inside a `#Preview` block. This removes the need for a wrapper view to host interactive state. Put the tagged declarations at the top level of the `#Preview` body.

### Interactive State

```swift
// @Previewable: interactive toggle inline in the preview
#Preview {
    @Previewable @State var isOn = false
    Toggle("Notifications", isOn: $isOn)
}

// Without @Previewable: requires a wrapper view
struct TogglePreviewWrapper: View {
    @State private var isOn = false
    var body: some View {
        Toggle("Notifications", isOn: $isOn)
    }
}

#Preview {
    TogglePreviewWrapper()
}
```

### Multiple Interactive Controls

```swift
#Preview {
    @Previewable @State var name = "Alice"
    @Previewable @State var age = 25.0

    VStack {
        TextField("Name", text: $name)
        Slider(value: $age, in: 0...100, step: 1) {
            Text("Age: \(Int(age))")
        }
        Text("Hello, \(name)! Age: \(Int(age))")
    }
    .padding()
}
```

### @Previewable with @FocusState

When setting initial focus inside a preview, use `.defaultFocus` instead of writing to `@FocusState` from `.onAppear`. `.onAppear` can race the initial render and lose the focus assignment. See `focus-patterns.md` for the underlying rationale.

```swift
#Preview {
    @Previewable @FocusState var isFocused: Bool

    TextField("Search", text: .constant(""))
        .focused($isFocused)
        .defaultFocus($isFocused, true)
}
```

### Fallback for Pre-iOS 17 Targets

If the minimum deployment target of the project is below iOS 17, `@Previewable` is unavailable. Use a wrapper view instead:

```swift
private struct SliderPreview: View {
    @State private var value = 0.5
    var body: some View {
        CustomSlider(value: $value)
    }
}

#Preview {
    SliderPreview()
}
```

---

## Common Diagnostics

| Symptom | Cause | Fix |
|---|---|---|
| `#Preview` body type mismatch | The closure returns a non-`View` type | Verify that the final expression is a `View` |
| `@Previewable` is only available in iOS 17+ | The deployment target is lower | Use a wrapper view, or add `@available(iOS 17, *)` to the `#Preview` |
| Preview crashes with "missing environment" | The preview does not inject an `@Environment(SomeType.self)` value | Add `.environment(SomeType.preview)` to the preview |
| Preview hangs or renders blank | The view depends on async data that never resolves | Inject a mock that returns immediately with sample data |
| Non-isolated context accesses `@MainActor`-isolated model | A preview helper calls main-actor-only API off the main actor | Mark the helper `@MainActor`. In Xcode 27, code inside `#Preview` runs on the main actor |

---

## Summary Checklist

- [ ] Use `#Preview`; the 27 SDKs deprecate `PreviewProvider`.
- [ ] Provide a named preview for each meaningful state (default, empty, error, loading).
- [ ] Use `@Previewable` for interactive previews when targeting iOS 17+, and use wrapper views otherwise.
- [ ] Expose static `.sample` and `.preview` data on models so previews do not reconstruct values inline.
- [ ] Inject mock services through a protocol when a view depends on async data.
- [ ] Do not depend on live network or disk I/O in a preview.
- [ ] Use `.defaultFocus` instead of `.onAppear` writes when setting `@FocusState` in previews.
