# SwiftUI View Structure Reference

## Contents

- [View Structure Principles](#view-structure-principles)
- [View File Structure (optional readability suggestion)](#view-file-structure-optional-readability-suggestion)
- [Struct or Method or Computed Property?](#struct-or-method-or-computed-property)
- [Extract Subviews, Not Computed Properties](#extract-subviews-not-computed-properties)
- [@ViewBuilder](#viewbuilder)
- [SDK 27 `@ContentBuilder`](#sdk-27-contentbuilder)
- [Keep View Body Simple and Avoid High-Cost Operations](#keep-view-body-simple-and-avoid-high-cost-operations)
- [Keep View `init` Cheap](#keep-view-init-cheap)
- [Single-Child Group](#single-child-group)
- [When to Extract Subviews](#when-to-extract-subviews)
- [Container View Pattern](#container-view-pattern)
- [Utilize Lazy Containers for Large Data Sets](#utilize-lazy-containers-for-large-data-sets)
- [ZStack vs overlay/background](#zstack-vs-overlaybackground)
- [Compositing Group Before Clipping](#compositing-group-before-clipping)
- [Split State-Driven Parts into Custom View Types](#split-state-driven-parts-into-custom-view-types)
- [Reusable Styling with ViewModifier](#reusable-styling-with-viewmodifier)
- [Skeleton Loading with Redacted Views](#skeleton-loading-with-redacted-views)
- [AnyView](#anyview)
- [UIViewRepresentable Essentials](#uiviewrepresentable-essentials)
- [Troubleshooting](#troubleshooting)
- [Summary Checklist](#summary-checklist)

## View Structure Principles

SwiftUI uses a diffing algorithm to compare view hierarchies and determine which views need updates. Proper view composition directly improves performance.

## View File Structure (optional readability suggestion)

Property ordering does not affect correctness or performance. Treat property ordering as a personal or team readability preference instead of a rule. Some developers prefer a consistent order, such as environment, state, passed-in properties, `init`, `body`, and helper subviews. Adopt a fixed order only if your team wants consistency. Never reorder existing code solely to match this layout.

```swift
struct ContentView: View {
    // MARK: - Environment Properties
    @Environment(\.colorScheme) var colorScheme

    // MARK: - State Properties
    @Binding var isToggled: Bool
    @State private var counter = 0

    // MARK: - Private Properties
    private let title: String = "SwiftUI Guide"

    // MARK: - Initializer (if needed)
    init(isToggled: Binding<Bool>) {
        self._isToggled = isToggled
    }

    // MARK: - Body
    var body: some View {
        VStack {
            header
            content
        }
    }

    // MARK: - Computed Subviews
    private var header: some View {
        Text(title).font(.largeTitle).padding()
    }

    private var content: some View {
        VStack {
            Text("Counter: \(counter)")
        }
    }
}
```

## Struct or Method or Computed Property?

Factor a section of a view into a separate `View` struct instead of a computed property or a `@ViewBuilder` method. A computed property or method is inlined into the parent `body`. Because it is inlined, it shares the invalidation boundary of the parent and does not reduce update cost. See [Extract Subviews, Not Computed Properties](#extract-subviews-not-computed-properties). This rule also applies to a section that only one screen uses.

- For a screen section (a header, a list, a footer, or a detail section): use a dedicated `struct` with narrow inputs.
- For a view that holds state with `@State`, `@Binding`, `@ObservedObject`, `@Environment`, `@StateObject`, or similar wrappers: use a dedicated `struct`.
- For a view whose parameters change per call (such as inside `ForEach`): use a dedicated `struct` so SwiftUI can diff inputs and skip `body` evaluation.
- For a tiny fragment reused two or three times in the same `body` without independent invalidation: a computed property or small method is acceptable.

```swift
struct ScoreRow: View {
    let home: Int
    let away: Int

    // A tiny fragment that this body reuses: a method is fine here.
    private func score(_ value: Int) -> some View {
        Text(value, format: .number)
            .font(.title.monospacedDigit())
            .frame(minWidth: 44)
    }

    var body: some View {
        HStack {
            score(home)
            Text("–")
            score(away)
        }
    }
}
```

For conditional modifier composition and `AnyShapeStyle`, consult `references/modifier-patterns.md`.

## Extract Subviews, Not Computed Properties

A view is the unit of invalidation in SwiftUI. When an input changes, SwiftUI re-runs the `body` of the smallest enclosing **view type** that depends on that input. SwiftUI re-evaluates every conditional, modifier chain, and string interpolation in that `body`, even if only one leaf depends on the change. A computed property or `@ViewBuilder` helper is inlined into the parent `body`. It shares the invalidation boundary of the parent, reorganizes the code, and does not reduce update cost. A separate `View` type with narrow inputs creates its own boundary and re-runs only when its own inputs change.

Splitting `body` for readability also improves performance, but only when you split into real `View` types instead of computed properties.

### The Problem with @ViewBuilder Functions

If you use `@ViewBuilder` functions or computed properties for complex views, the entire function re-executes on every parent state change:

```swift
// BAD - re-executes complexSection() on every tap
struct ParentView: View {
    @State private var count = 0

    var body: some View {
        VStack {
            Button("Tap: \(count)") { count += 1 }
            complexSection()  // Re-executes every tap!
        }
    }

    @ViewBuilder
    func complexSection() -> some View {
        // Complex views that re-execute unnecessarily
        ForEach(0..<100) { i in
            HStack {
                Image(systemName: "star")
                Text("Item \(i)")
                Spacer()
                Text("Detail")
            }
        }
    }
}
```

### The Solution: Separate Structs

Extract complex sections into separate `struct` views so SwiftUI can skip their `body` when inputs do not change:

```swift
// GOOD - ComplexSection body SKIPPED when its inputs don't change
struct ParentView: View {
    @State private var count = 0

    var body: some View {
        VStack {
            Button("Tap: \(count)") { count += 1 }
            ComplexSection()  // Body skipped during re-evaluation
        }
    }
}

struct ComplexSection: View {
    var body: some View {
        ForEach(0..<100) { i in
            HStack {
                Image(systemName: "star")
                Text("Item \(i)")
                Spacer()
                Text("Detail")
            }
        }
    }
}
```

### Why This Works

1. SwiftUI compares the `ComplexSection` struct, which has no properties.
2. Because nothing changed, SwiftUI skips the call to `ComplexSection.body`.
3. The complex view code does not execute unnecessarily.

### Multi-section detail views

Developers often break this rule in detail screens with several distinct sections, such as `header + gallery + description + reviews`. Other common examples include `header + ingredients + steps` and `hero + specs + related`. Writing one large view with `private var header: some View` and `private var gallery: some View` is tempting. That structure shares one invalidation boundary, so a change to one section re-evaluates all sections. Factor each named section into its own `View` type that accepts only the fields it renders. Keep the parent view thin so it only composes the sections.

```swift
// PREFER: each section is its own type with narrow inputs.
struct ProductDetailView: View {
    let product: Product

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 24) {
                ProductHeader(name: product.name, price: product.price)
                ProductGallery(images: product.imageURLs)
                ProductDescription(text: product.descriptionText)
                ProductReviews(average: product.averageStars, count: product.reviewCount)
            }
            .padding()
        }
    }
}
```

This pattern applies to every `*DetailView`: use one `View` type per section, narrow inputs, and a thin parent. Small `@ViewBuilder` fragments reused two or three times within the same `body` remain acceptable. This rule targets factoring done for organization or body length, where a real `View` type is the correct choice.

## @ViewBuilder

Use `@ViewBuilder` functions for small, simple sections with a few views and no expensive computation. These functions work well for static content that does not depend on `@State` or `@Binding`. SwiftUI does not diff them independently. Extract a section to a separate `struct` if it is complex, depends on state, or must be skipped during re-evaluation.

Add the `@ViewBuilder` attribute only when a function or computed property returns different view types conditionally through `if` or `switch`:

```swift
@ViewBuilder
private var conditionalView: some View {
    if isExpanded {
        VStack {
            Text("Expanded View")
            Image(systemName: "star")
        }
    } else {
        Text("Collapsed View")
    }
}
```

If every branch returns the same concrete type, do not add `@ViewBuilder`:

```swift
var conditionalText: some View {
    if Bool.random() {
        Text("Hello")
    } else {
        Text("World")
    }
}
```

Use `@ViewBuilder` when:

- Conditional branching returns multiple view types.
- Extracting a separate `struct` does not provide meaningful separation.

## SDK 27 `@ContentBuilder`

Xcode 27 unifies many SwiftUI result builders under `@ContentBuilder`, which is a type alias for `ViewBuilder` and back-deploys to iOS 13. Existing `@ViewBuilder` code continues to work. `@ContentBuilder` also builds other content, such as `some ToolbarContent`, so it replaces `@ToolbarContentBuilder` and `@CommandsBuilder` in new code. Because block contents are no longer constrained to `View`, some previously valid patterns are now ambiguous (Apple technote TN3211). Choose the narrow fix that matches the compiler diagnostic. Do not broadly rewrite working builders or rename unrelated types.

- For `ambiguous use of 'opacity'` or `'blendMode'` when passing a composed `ShapeStyle` directly to `overlay` or `background`, use the closure form:
  ```swift
  Rectangle().overlay {
      Color.blue.opacity(0.3).blendMode(.overlay)
  }
  ```
- Fully qualify any shadowed SwiftUI type, such as `SwiftUI.Color.clear`.
- Avoid spelling concrete `TupleView` or `TupleContent` generic structures; use opaque `some View` instead. If a concrete SDK 27 type is unavoidable, note that the builder now produces `TupleContent`. If the target is below OS 27 and needs `TupleView`, construct `TupleView((...))` explicitly as a back-deployment fallback.
- For `requires that 'EmptyMapContent' conform to 'View'`, put `EmptyContent()` or `EmptyView()` in the empty nested builder or in an empty `#else` branch. This error can occur when the file does not import MapKit and member import visibility is off.
- For deeply branching Charts content (around 10 or more `if`/`else if` or `switch` branches) that times out when back-deployed, extract the branches into an `@ChartContentBuilder` helper.

## Keep View Body Simple and Avoid High-Cost Operations

Do not perform complex operations inside `body`. Prepare any filtered, mapped, or sorted sequence outside `body` before passing it to `ForEach`.

```swift
// Avoid such things ...
var body: some View {
    List {
        ForEach(model.values.filter { $0 > 0 }, id: \.self) {
            Text(String($0))
                .padding()
        }
    }
}
```

Pass already-prepared values into the view. Do not treat `init` as a one-time filter, because `init` reruns whenever the parent re-evaluates. Treat `init` as a constant-time copy of inputs. Cache derived collections on the model, or in `@State` updated from `.onChange`, and pass the prepared sequence in:

```swift
struct FilteredListView: View {
    let filteredValues: [Int]

    var body: some View {
        List {
            ForEach(filteredValues, id: \.self) { value in
                Text(String(value))
                    .padding()
            }
        }
    }
}
```

The system can call `body` multiple times during a single layout phase, so complex `body` computation increases cost unnecessarily.

General guidance:

- Avoid inline filtering, sorting, and mapping in `body`.
- Avoid constructing expensive formatters in `body`.
- Avoid heavy branching in large view trees.
- Move data preparation into the model layer or dedicated helpers; do not filter in `init`.

## Keep View `init` Cheap

A view `init` runs every time the parent re-evaluates its `body`. In `List`, `LazyVStack`, scroll containers, or animated parents, `init` can run many times per second. Treat `init` as a constant-time copy of inputs into stored properties. Do not decode JSON, build a `DateFormatter`, access the file system, or allocate large structures in `init`. That work repeats on every parent `body` pass, even when inputs are identical.

```swift
// AVOID: decoding and formatting on every init
init(rawJSON: Data, date: Date) {
    self.summary = try! JSONDecoder().decode(WeatherSummary.self, from: rawJSON)
    let formatter = DateFormatter()
    formatter.dateStyle = .medium
    self.formattedDate = formatter.string(from: date)
}

// PREFER: take already-prepared values; format lazily in body
let summary: WeatherSummary
let date: Date

var body: some View {
    VStack {
        Text(summary.headline)
        Text(date, format: .dateTime.day().month().year())  // cached, locale-aware
    }
}
```

If a derived value must be computed once and kept, store it on an `@State`-owned `@Observable` model or compute it asynchronously in `.task`. Do not compute it in `init`. `init` is not a one-time setup hook and runs as often as the parent `body`.

## Single-Child Group

A `Group` with one concrete child, such as `Group { SomeView() }`, wraps the view in an extra `Group<SomeView>` type with no visual benefit. The compiler must type-check every chained modifier against that wrapper, which adds avoidable overhead in long chains. Remove the `Group` and chain modifiers directly on the child view.

```swift
// AVOID: single concrete child wrapped in Group
Group { Text(status) }
    .padding(.horizontal, 8)
    .background(.thinMaterial, in: Capsule())

// PREFER: chain directly on the child
Text(status)
    .padding(.horizontal, 8)
    .background(.thinMaterial, in: Capsule())
```

This rule applies specifically to a `Group` with one concrete view. A `Group` that wraps `ForEach`, multiple sibling views, or an `if`/`else` (`_ConditionalContent`) applies shared modifiers across siblings or branches and is valid.

## When to Extract Subviews

Extract complex views into separate subviews when:

- The view has multiple logical sections or responsibilities.
- The view contains reusable components.
- The view `body` becomes difficult to read or understand.
- You must isolate state changes for performance.
- The view is becoming large (keep views small for better performance).
- A section may evolve independently over time.

## Container View Pattern

### Avoid Closure-Based Content

SwiftUI cannot compare closures, which causes unnecessary re-renders:

```swift
// BAD - closure prevents SwiftUI from skipping updates
struct MyContainer<Content: View>: View {
    let content: () -> Content

    var body: some View {
        VStack {
            Text("Header")
            content()  // Always called, can't compare closures
        }
    }
}

// Usage forces re-render on every parent update
MyContainer {
    ExpensiveView()
}
```

### Use @ViewBuilder Property Instead

```swift
// GOOD - view can be compared
struct MyContainer<Content: View>: View {
    @ViewBuilder let content: Content

    var body: some View {
        VStack {
            Text("Header")
            content  // SwiftUI can compare and skip if unchanged
        }
    }
}

// Usage - SwiftUI can diff ExpensiveView
MyContainer {
    ExpensiveView()
}
```

## Utilize Lazy Containers for Large Data Sets

For large lists or grids, use `LazyVStack`, `LazyHStack`, `LazyVGrid`, or `LazyHGrid`. These containers load views only when they appear on screen, which reduces memory usage and improves performance.

```swift
struct ContentView: View {
    let items = Array(0..<1000)

    var body: some View {
        ScrollView {
            LazyVStack {
                ForEach(items, id: \.self) { item in
                    Text("Item \(item)")
                }
            }
        }
    }
}
```

Use lazy containers when:

- Rendering large collections.
- Row views are non-trivial.
- Memory usage matters.
- The content is inside `ScrollView`.

## ZStack vs overlay/background

Use `ZStack` to compose multiple peer views that layer together and jointly define layout.

Use `overlay` or `background` when you decorate a primary view. They express intent and improve readability because the modified view remains the clear layout anchor.

Size proposal behavior differs between the two approaches:

- In `overlay` or `background`, SwiftUI proposes the size of the decorated view to the child, and the child does not change the result size.
- In `ZStack`, each child receives the size proposed to the stack, and the stack grows to fit its largest child. This behavior makes `ZStack` better suited for peer composition than simple decoration.

Use `ZStack` or another container when a decoration must participate in layout sizing. Examples include reserving space, extending bounds, or preventing overlap.

### Examples

```swift
// GOOD - decoration via overlay (layout anchored to button)
Button("Continue") { }
    .overlay(alignment: .trailing) {
        Image(systemName: "lock.fill").padding(.trailing, 8)
    }

// BAD - ZStack when overlay suffices (layout no longer anchored to button)
ZStack(alignment: .trailing) {
    Button("Continue") { }
    Image(systemName: "lock.fill").padding(.trailing, 8)
}

// GOOD - background shape takes parent size
HStack(spacing: 12) { Text("Inbox"); Text("Next") }
    .background { Capsule().strokeBorder(.blue, lineWidth: 2) }
```

## Compositing Group Before Clipping

Always add `.compositingGroup()` before `.clipShape()` when clipping layered views (`.overlay` or `.background`). Without `.compositingGroup()`, SwiftUI antialiases each layer separately before compositing them. Where antialiased edges overlap, typically at rounded corners, visible color fringes appear from semi-transparent pixels blending together.

```swift
let shape = RoundedRectangle(cornerRadius: 16)

// BAD - each layer antialiased separately, producing color fringes at corners
Color.red
    .overlay(.white, in: shape)
    .clipShape(shape)
    .frame(width: 200, height: 150)

// GOOD - layers composited first, antialiasing applied once during clipping
Color.red
    .overlay(.white, in: .rect)
    .compositingGroup()
    .clipShape(shape)
    .frame(width: 200, height: 150)
```

`.compositingGroup()` renders all child layers into a single offscreen buffer before applying the clip. Antialiasing then runs once on the final composited result and eliminates fringe artifacts.

## Split State-Driven Parts into Custom View Types

Large views often depend on multiple independent state sources. If a single view `body` depends on all of them, any state change can cause the entire `body` to re-evaluate.

```swift
struct BigAndComplicatedView: View {
    @State private var counter = 0
    @State private var isToggled = false
    @StateObject private var viewModel = SomeViewModel()

    let title = "Big and Complicated View"

    var body: some View {
        VStack {
            Text(title)
                .font(.largeTitle)

            Text("Counter: \(counter)")
                .font(.title)

            Toggle("Enable Feature", isOn: $isToggled)
                .padding()

            Button("Increment Counter") {
                counter += 1
            }

            Text("ViewModel Data: \(viewModel.data)")
                .padding()

            Button("Fetch Data") {
                viewModel.fetchData()
            }
        }
    }
}
```

### Better: Split Into Smaller Components

```swift
struct BigAndComplicatedView: View {
    @State private var counter = 0
    @State private var isToggled = false
    @StateObject private var viewModel = SomeViewModel()

    var body: some View {
        VStack {
            titleView
            CounterView(counter: $counter)
            ToggleView(isToggled: $isToggled)
            ViewModelDataView(data: viewModel.data) {
                viewModel.fetchData()
            }
            .equatable()
        }
    }

    private var titleView: some View {
        Text("Big and Complicated View")
            .font(.largeTitle)
    }
}
```

Why this is better:

- Changing `counter` affects only `CounterView`.
- Toggling affects only `ToggleView`.
- Updating model data affects only `ViewModelDataView`.

### Notes on Equatable

Using `Equatable` for a view is not a universal best practice, but it helps in targeted cases when:

- The input is small and well-defined.
- The comparison logic is meaningful.
- You want to reduce unnecessary `body` evaluation for a specific subtree.

Do not use `Equatable` as a blanket optimization technique.

## Reusable Styling with ViewModifier

Extract repeated modifier combinations into a `ViewModifier` struct, and expose it through a `View` extension for autocompletion:

```swift
private struct CardStyle: ViewModifier {
    func body(content: Content) -> some View {
        content
            .padding()
            .background(Color(.secondarySystemBackground))
            .clipShape(.rect(cornerRadius: 12))
    }
}

extension View {
    func cardStyle() -> some View {
        modifier(CardStyle())
    }
}
```

### Custom ButtonStyle

Use the `ButtonStyle` protocol for reusable button designs. Use `PrimitiveButtonStyle` only when you need custom interaction handling, such as simultaneous gestures:

```swift
struct PrimaryButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .bold()
            .foregroundStyle(.white)
            .padding(.horizontal, 16)
            .padding(.vertical, 8)
            .background(Color.accentColor)
            .clipShape(Capsule())
            .scaleEffect(configuration.isPressed ? 0.95 : 1)
            .animation(.smooth, value: configuration.isPressed)
    }
}
```

### Discoverability with Static Member Lookup

Make custom styles and modifiers discoverable with leading-dot syntax:

```swift
extension ButtonStyle where Self == PrimaryButtonStyle {
    static var primary: PrimaryButtonStyle { .init() }
}

// Usage: .buttonStyle(.primary)
```

This pattern works for any SwiftUI style protocol, such as `ButtonStyle`, `ListStyle`, or `ToggleStyle`.

## Skeleton Loading with Redacted Views

Use `.redacted(reason: .placeholder)` to display skeleton views while data loads. Use `.unredacted()` to opt out specific views:

```swift
VStack(alignment: .leading) {
    Text(article?.title ?? String(repeating: "X", count: 20))
        .font(.headline)
    Text(article?.author ?? String(repeating: "X", count: 12))
        .font(.subheadline)
    Text("SwiftLee")
        .font(.caption)
        .unredacted()
}
.redacted(reason: article == nil ? .placeholder : [])
```

Apply `.redacted` on a container to redact all children together.

## AnyView

`AnyView` performs type erasure. SwiftUI uses structural identity from type information to determine when views must update.

```swift
@ViewBuilder
private var nameView: some View {
    if isEditable {
        TextField("Your name", text: $name)
    } else {
        Text(name)
    }
}
```

Avoid patterns like:

```swift
private var nameView: some View {
    if isEditable {
        return AnyView(TextField("Your name", text: $name))
    } else {
        return AnyView(Text(name))
    }
}
```

Because `AnyView` erases type information, SwiftUI loses optimization opportunities. Use `@ViewBuilder` or conditional branches with concrete view types instead.

Use `AnyView` only when API design strictly requires type erasure.

## UIViewRepresentable Essentials

When bridging UIKit views into SwiftUI:

- SwiftUI calls `makeUIView(context:)` once to create the UIKit view.
- SwiftUI calls `updateUIView(_:context:)` whenever relevant SwiftUI state changes; sync state there.
- SwiftUI recreates the representable struct each time the parent `body` runs, so avoid heavy work in its `init`.
- Use a `Coordinator` for delegate callbacks and two-way communication.

```swift
struct MapView: UIViewRepresentable {
    let coordinate: CLLocationCoordinate2D

    func makeUIView(context: Context) -> MKMapView {
        let map = MKMapView()
        map.delegate = context.coordinator
        return map
    }

    func updateUIView(_ map: MKMapView, context: Context) {
        map.setCenter(coordinate, animated: true)
    }

    func makeCoordinator() -> Coordinator { Coordinator() }

    class Coordinator: NSObject, MKMapViewDelegate { }
}
```

## Troubleshooting

### Debug SwiftUI Renderings

> See `references/performance-patterns.md` (item #8) for the `_printChanges()` vs `_logChanges()` comparison and the `@self`/`@identity` output meaning. The snippets below show the call sites.

To debug render cycles and read console output, call `_printChanges()` or `_logChanges()` on `View`. These methods print when SwiftUI evaluates the view and which changes trigger updates. This output helps you identify why SwiftUI calls your view `body` multiple times.

```swift
struct ContentView: View {
    @State private var counter: Int = 99

    init() {
        print(Self.self, #function)
    }

    var body: some View {
        let _ = Self._printChanges()

        VStack {
            Text("Counter: \(counter)")
            Button {
                counter += 1
            } label: {
                Text("Counter +1")
            }
            .buttonStyle(.borderedProminent)
        }
        .padding()
    }
}
```

As an alternative to `Self._printChanges()`, use `_logChanges()`:

```swift
struct ContentView: View {
    @State private var counter: Int = 99

    var body: some View {
        let _ = Self._logChanges()

        VStack {
            Text("Counter: \(counter)")
            Button {
                counter += 1
            } label: {
                Text("Counter +1")
            }
            .buttonStyle(.borderedProminent)
        }
        .padding()
    }
}
```

Use these methods only for debugging and remove them from production code.

### Handling "The Compiler Is Unable to Type-Check This Expression in Reasonable Time"

If you encounter:

> The compiler is unable to type-check this expression in reasonable time; try breaking up the expression into distinct sub-expressions

The cause is often an overly complex view structure or expression.

Ways to fix this error:

- Break large expressions into smaller computed values.
- Extract subviews.
- Split long modifier chains.
- Simplify nested generics and builders.
- Avoid large inline closures.

## Summary Checklist

- [ ] Extract complex views into separate subviews instead of computed properties.
- [ ] Keep views small for readability and performance.
- [ ] Use `@ViewBuilder` only where it adds value.
- [ ] Avoid heavy filtering, mapping, sorting, or formatter creation inside `body` or `init`.
- [ ] Keep view `init` cheap as a constant-time input copy.
- [ ] Resolve SDK 27 `@ContentBuilder` ambiguity with the matching narrow fix.
- [ ] Avoid single-child `Group { OneView() }` and chain modifiers directly on the child.
- [ ] Use lazy containers for large data sets.
- [ ] Use `@ViewBuilder let content: Content` in container views.
- [ ] Use `overlay` or `background` for decoration and `ZStack` for peer composition.
- [ ] Add `.compositingGroup()` before `.clipShape()` on layered views to avoid antialiasing fringes.
- [ ] Split state-heavy areas into smaller view types.
- [ ] Extract repeated styling into `ViewModifier` or `ButtonStyle`.
- [ ] Expose reusable styles through static member lookup for discoverability.
- [ ] Use `.redacted(reason: .placeholder)` for loading skeletons.
- [ ] Avoid `AnyView` unless type erasure is strictly needed.
- [ ] Avoid heavy operations inside struct `init` in `UIViewRepresentable`.
- [ ] Use `_printChanges()` or `_logChanges()` to debug rendering behavior.
- [ ] Break up overly complex expressions when the compiler struggles.
