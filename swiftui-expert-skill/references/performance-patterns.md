# SwiftUI Performance Patterns Reference

## Contents

- [Performance Optimization](#performance-optimization)
- [Anti-Patterns](#anti-patterns)
- [Summary Checklist](#summary-checklist)

## Performance Optimization

### 1. Avoid Redundant State Updates

An `ObservableObject` notifies its views on every `@Published` assignment, even when the new value equals the old value. `@Observable` skips equal assignments only when the property type is `Equatable` (see [Make @Observable Property Types Equatable](state-management.md#make-observable-property-types-equatable)). Guard frequent writes:

```swift
// BAD - notifies observers even if the value is unchanged
func receive(_ value: Reading) {
    model.currentValue = value  // @Published, or a non-Equatable @Observable property
}

// GOOD - only write when different
func receive(_ value: Reading) {
    if model.currentValue.id != value.id {
        model.currentValue = value
    }
}
```

### 2. Optimize Hot Paths

Hot paths are frequently executed code such as scroll handlers, animations, and gestures:

```swift
// BAD - writes state on every scroll position change
.onPreferenceChange(ScrollOffsetKey.self) { offset in
    shouldShowTitle = offset.y <= -32  // Fires constantly during scroll!
}

// GOOD - only update when threshold crossed
.onPreferenceChange(ScrollOffsetKey.self) { offset in
    let shouldShow = offset.y <= -32
    if shouldShow != shouldShowTitle {
        shouldShowTitle = shouldShow  // Fires only when crossing threshold
    }
}
```

On iOS 18+ and macOS 15+, `onScrollGeometryChange(for:of:action:)` handles this without a preference key. Return the Boolean from the transform, and the action runs only when the value changes.

### 3. Pass Only What Views Need

**Do not pass large "config" or "context" objects.** Pass only the specific values that each view needs.

```swift
// Good - pass specific values
ThemeSelector(theme: config.theme)
FontSizeSlider(fontSize: config.fontSize)

// Avoid - passing entire config (creates broad dependency)
ThemeSelector(config: config)  // Notified of ALL config changes
```

With `ObservableObject`, any `@Published` change notifies every view that observes the object. With `@Observable`, views update only when accessed properties change, but passing entire objects still creates broader dependencies than necessary.

### 4. Use Equatable Views

For views with expensive bodies, conform to `Equatable`:

```swift
struct ExpensiveView: View, Equatable {
    let data: SomeData

    // View is @MainActor, so Swift 6 needs `nonisolated` here.
    nonisolated static func == (lhs: Self, rhs: Self) -> Bool {
        lhs.data.id == rhs.data.id  // Custom equality check
    }

    var body: some View {
        // Expensive computation
    }
}

// Usage
ExpensiveView(data: data)
    .equatable()  // Use custom equality
```

**Caution:** If you add new state or dependencies to your view, update your `==` function.

### 5. POD Views for Fast Diffing

A view that holds only trivial values (Plain Old Data, or POD) is the cheapest kind for SwiftUI to compare. Trivial types include `Int`, `Double`, `Bool`, simple enums, and structs of those types. `String`, arrays, class references, closures, and property wrappers are not trivial. Apple does not document how SwiftUI compares views, so treat this as a detail to measure rather than a rule.

```swift
// POD view - trivial stored properties only
struct FastView: View {
    let count: Int
    let isActive: Bool
    
    var body: some View {
        Text(count, format: .number)
            .opacity(isActive ? 1 : 0.5)
    }
}

// Non-POD view
struct SlowerView: View {
    let title: String                      // String is not trivial
    @State private var isExpanded = false  // Neither is state storage
    
    var body: some View {
        Text(title)
    }
}
```

**Advanced pattern:** Wrap expensive non-POD views in POD parent views:

```swift
// POD wrapper for fast diffing
struct ExpensiveView: View {
    let value: Int
    
    var body: some View {
        ExpensiveViewInternal(value: value)
    }
}

// Internal view with state
private struct ExpensiveViewInternal: View {
    let value: Int
    @State private var item: Item?
    
    var body: some View {
        // Expensive rendering
    }
}
```

**Why:** SwiftUI compares the small parent first. SwiftUI compares the internal view only when `value` changes.

### 6. Lazy Loading

Use lazy containers for large collections:

```swift
// BAD - creates all views immediately
ScrollView {
    VStack {
        ForEach(items) { item in
            ExpensiveRow(item: item)
        }
    }
}

// GOOD - creates views on demand
ScrollView {
    LazyVStack {
        ForEach(items) { item in
            ExpensiveRow(item: item)
        }
    }
}
```

**iOS 26+ note:** Nested scroll views that contain lazy stacks automatically defer loading their children until they are about to appear, matching top-level lazy stacks. This behavior benefits patterns like horizontal photo carousels inside a vertical scroll view.

> Source: "What's new in SwiftUI" (WWDC25, session 256)

### 7. Task Cancellation

Cancel async work when a view disappears:

```swift
struct DataView: View {
    @State private var data: [Item] = []

    var body: some View {
        List(data) { item in
            Text(item.name)
        }
        .task {
            // Automatically cancelled when view disappears
            data = await fetchData()
        }
    }
}
```

### 8. Debug View Updates

**Use `Self._printChanges()` or `Self._logChanges()` to debug unexpected view updates.**

```swift
struct DebugView: View {
    @State private var count = 0
    @State private var name = ""
    
    var body: some View {
        #if DEBUG
        let _ = Self._logChanges()  // iOS 17+: logs to the com.apple.SwiftUI subsystem
        #endif
        
        VStack {
            Text("Count: \(count)")
            Text("Name: \(name)")
        }
    }
}
```

- `Self._printChanges()`: Prints which properties changed to standard output.
- `Self._logChanges()` (iOS 17+): Logs changed properties to the `com.apple.SwiftUI` subsystem with category "Changed Body Properties", using `os_log` for structured output.

These methods start with an underscore because they are debugging aids, not supported API. Keep them out of release builds.

Both methods print `@self` when the view value changed and `@identity` when SwiftUI recycled the view persistent data.

**Why:** This output helps you identify which state changes cause view updates. Extracting a single-responsibility subview often resolves unnecessary redraws, because SwiftUI skips the subview body when its inputs do not change.

### 9. Eliminate Unnecessary Dependencies

**Narrow state scope to reduce update fan-out.** Passing an entire `@Observable` model to a row view creates a dependency on all accessed properties. Instead, pass only the specific values the view needs as `let` properties.

```swift
// Bad - broad dependency on entire model
struct ItemRow: View {
    @Environment(AppModel.self) private var model
    let item: Item
    var body: some View { Text(item.name).foregroundStyle(model.theme.primaryColor) }
}

// Good - narrow dependency
struct ItemRow: View {
    let item: Item
    let themeColor: Color
    var body: some View { Text(item.name).foregroundStyle(themeColor) }
}
```

For rapidly changing environment values, stable defaults, and closure comparison pitfalls, read `references/environment-patterns.md`. Moving a raw value into `@Observable` is not enough by itself; readers need a coarsened or per-item property that changes less often.

> Source: "Optimize SwiftUI performance with Instruments" (WWDC25, session 306)

### 10. @Observable Dependency Granularity

Consider per-item `@Observable` state holders (one per row or item) to narrow update scope. When multiple list items share an `@Observable` array, changing one element causes all items to re-evaluate their bodies.

```swift
// BAD - all item views depend on the full favorites array
@Observable
class ModelData {
    var favorites: [Landmark] = []

    func isFavorite(_ landmark: Landmark) -> Bool {
        favorites.contains(landmark)
    }
}

struct LandmarkRow: View {
    let landmark: Landmark
    @Environment(ModelData.self) private var model

    var body: some View {
        HStack {
            Text(landmark.name)
            if model.isFavorite(landmark) {
                Image(systemName: "heart.fill")
            }
        }
    }
}

// GOOD - each item has its own observable view model
@Observable
class LandmarkViewModel {
    var isFavorite: Bool = false
}

struct LandmarkRow: View {
    let landmark: Landmark
    let viewModel: LandmarkViewModel

    var body: some View {
        HStack {
            Text(landmark.name)
            if viewModel.isFavorite {
                Image(systemName: "heart.fill")
            }
        }
    }
}
```

**Why:** With the bad pattern, toggling one favorite marks the entire array as changed, which causes every `LandmarkRow` to re-run its body. With per-item view models, only the toggled item runs its body.

> Source: "Optimize SwiftUI performance with Instruments" (WWDC25, session 306)

### 11. Off-Main-Thread Closures

**SwiftUI may call certain closures on a background thread for performance.** These closures must be `Sendable` and must not access `@MainActor`-isolated state directly. Instead, capture needed values in the closure capture list.

Closures that may run off the main thread:
- `Shape.path(in:)`
- `visualEffect` closure
- `Layout` protocol methods
- `onGeometryChange` transform closure

```swift
// BAD - accessing @MainActor state directly
.visualEffect { content, geometry in
    content.blur(radius: self.pulse ? 5 : 0)  // Compiler error: @MainActor isolated
}

// GOOD - capture the value
.visualEffect { [pulse] content, geometry in
    content.blur(radius: pulse ? 5 : 0)
}
```

> Source: "Explore concurrency in SwiftUI" (WWDC25, session 266)

### 12. Common Performance Issues

**Watch for common performance bottlenecks in SwiftUI:**

- View invalidation storms from broad state changes
- Unstable identity in lists causing excessive diffing
- Heavy work in `body` (formatting, sorting, image decoding)
- Layout thrash from deep stacks or preference chains

**When performance issues arise**, suggest profiling with the Instruments SwiftUI template (requires iOS 26, macOS 26, or later) to identify specific bottlenecks.

## Anti-Patterns

### 1. Creating Objects in Body

```swift
// BAD - creates new formatter every body call
var body: some View {
    let formatter = DateFormatter()
    formatter.dateStyle = .long
    return Text(formatter.string(from: date))
}

// GOOD - static or stored formatter
private static let dateFormatter: DateFormatter = {
    let f = DateFormatter()
    f.dateStyle = .long
    return f
}()

var body: some View {
    Text(Self.dateFormatter.string(from: date))
}
```

### 2. Heavy Computation in Body

**Keep the view `body` simple and pure.** Avoid side effects, dispatching, or complex logic.

```swift
// BAD - sorts array every body call
var body: some View {
    List(items.sorted { $0.name < $1.name }) { item in Text(item.name) }
}

// GOOD - sort when the input changes, here or in the model
@State private var sortedItems: [Item] = []

var body: some View {
    List(sortedItems) { item in Text(item.name) }
        .onChange(of: items, initial: true) { _, newItems in  // `initial` fills the first render
            sortedItems = newItems.sorted { $0.name < $1.name }
        }
}
```

Move sorting and filtering into the model as cached values. A computed property on the view does not help because it runs again on every body call. The `body` must be a pure structural representation of state.

### 3. Unnecessary State

```swift
// BAD - derived state stored separately
@State private var items: [Item] = []
@State private var itemCount: Int = 0  // Unnecessary!

// GOOD - compute derived values
@State private var items: [Item] = []

var itemCount: Int { items.count }  // Computed property
```

## Summary Checklist

- [ ] Check for changes before frequent writes to `@Published` or non-`Equatable` observable properties
- [ ] Minimize state updates in hot paths
- [ ] Pass only needed values to views instead of large config objects
- [ ] Use `LazyVStack` or `LazyHStack` for large lists
- [ ] Avoid object creation in `body`
- [ ] Move heavy computation out of `body`
- [ ] Keep `body` simple and pure with no side effects
- [ ] Compute derived state instead of storing it
- [ ] Use `Self._logChanges()` or `Self._printChanges()` to debug unexpected updates
- [ ] Add `Equatable` conformance for expensive views when appropriate
- [ ] Consider POD view wrappers for advanced optimization
- [ ] Consider granular `@Observable` dependencies per row when it measurably reduces updates
- [ ] Avoid storing frequently changing values in the environment
- [ ] Capture values in `Sendable` closures (`Shape`, `visualEffect`, `Layout`) instead of accessing `@MainActor` state
