# Performance

- Keep conditional modifier values inside the modifier, such as `.opacity(isUnavailable ? 0.4 : 1)`, rather than branching the view with `if`/`else`. Branching produces `_ConditionalContent`, which changes structural identity and recreates underlying platform views whenever the condition flips. Never introduce a `View.if()` helper that conditionally transforms its receiver because it changes structural identity, resets state, and disrupts animations. Report existing helpers with this explanation, but leave removal to a requested change because they may have many callers.
- If a style ternary fails because its branches have different types, erase each style with `AnyShapeStyle`, such as `.background(isHighlighted ? AnyShapeStyle(.thinMaterial) : AnyShapeStyle(.clear))`. Keep the same view instead of introducing branches. Unlike `AnyView`, `AnyShapeStyle` is not a performance concern; use it only when ordinary type inference cannot handle the ternary.
- Avoid `AnyView` unless strictly required. Use generics, `Group`, an extracted `View` struct, or a `@ContentBuilder` closure parameter instead.
- On macOS 15+, `scrollContentBackground(.visible)` gives a `ScrollView` filling its window or pane the seamless title bar appearance that `List` and `Form` have by default. It is a visual choice, not a performance fix.
- For view extraction, follow the guidance and exceptions in `views.md`.
- Keep view initializers small and simple, avoiding non-trivial work. Flag any work that can move into a `task()` modifier to run when the view appears.
- Assume each view's `body` property runs frequently; move logic such as sorting or filtering out of `body` when possible.
- Avoid creating properties to store formatters such as `DateFormatter` unless required. Use `Text` with a format instead, such as `Text(Date.now, format: .dateTime.day().month().year())` or `Text(100, format: .currency(code: "USD"))`.
- Avoid expensive inline transforms in `List` or `ForEach` initializers (such as `items.filter { ... }`) when they repeat often.
- Derive transformed data from the source of truth using `let`, or cache it in `@State`. Do not cache derived collections in `@State` unless you also own explicit invalidation logic to prevent stale UI.
- For large data sets in `ScrollView`, use `LazyVStack` or `LazyHStack`; flag eager stacks with many children. A lazy stack only estimates content size and offset, so do not base logic on absolute values from either; use `onScrollTargetVisibilityChange()` or `onScrollVisibilityChange()` (iOS 18+).
- Configure a lazy row's content in its initializer or model rather than in `onAppear()`, and keep its height stable after it appears. SwiftUI may evaluate a row before it is on screen, and late changes discard that work and disturb scroll position. Row `@State` is lost when the row leaves memory, so keep persistent state in the model.
- Prefer `task()` over `onAppear()` for async work because SwiftUI cancels `task()` automatically when the view disappears.
- Avoid storing escaping `@ContentBuilder` closures on views when possible; store built view results instead.

`@ContentBuilder` requires Xcode 27+ with no minimum iOS target. Use `@ViewBuilder` with earlier toolchains; existing uses of `@ViewBuilder` are not performance findings.

Example:

```swift
// Anti-pattern: stores an escaping closure on the view.
struct CardView<Content: View>: View {
    let content: () -> Content

    var body: some View {
        VStack(alignment: .leading) {
            content()
        }
        .padding()
        .background(.ultraThinMaterial)
        .clipShape(.rect(cornerRadius: 8))
    }
}

// Preferred: store the built view value; the synthesized init handles calling the builder.
struct CardView<Content: View>: View {
    @ContentBuilder let content: Content

    var body: some View {
        VStack(alignment: .leading) {
            content
        }
        .padding()
        .background(.ultraThinMaterial)
        .clipShape(.rect(cornerRadius: 8))
    }
}
```


## Collections and row updates

- Pass each row its element, such as `BookmarkRow(bookmark: bookmark)`. Passing a store and a position or identifier makes the row search the collection. That creates a dependency on the whole collection so one element's change updates all rows.
- If rows own separate observable models, create and retain those models once. Constructing `BookmarkRow(model: BookmarkModel(bookmark: bookmark))` inside `body` or a `ForEach` callback gives each row a new object on every update.
- In a `List` or other lazy container, make every `ForEach` element produce the same count and type of top-level views. Normally this is one view or a fixed group, never a count or shape that depends on the element. A bare `if`, `if`/`else`, or `switch` at the top of a row breaks this even when each branch yields one view. The chosen branch becomes part of row identity. When count and type are constant, SwiftUI derives row identity from element IDs alone. When they vary, SwiftUI runs every row's body on each update, a cost that grows with list length. Wrap such content in a container like `VStack` (`Group` does not count). Filter the collection before `ForEach` instead of using `if` inside it. The collection can change size freely; the constraint applies to what each element produces. A ternary remains valid when only modifier values differ.
- To investigate variable row counts in lazy containers, pass the launch argument `-LogForEachSlowPath YES` to log affected `ForEach` instances.


## Frequent changes

- Keep rapidly changing measurements, such as scroll positions, geometry, drag coordinates, animation progress, and timer ticks, out of the environment. Every environment write makes SwiftUI inspect the descendant tree, even when no view reads that value.
- Store rapid measurements in an `@Observable` object. Expose separately stored, less frequently changing results, such as `hasReachedEnd`, for views to read. Converting the raw measurement to a Boolean inside `body` still subscribes that view to every raw update.
- Use `scrollTransition()` or `visualEffect()` for scroll-driven appearance changes such as fading, scaling, and rotation, because they avoid reevaluating `body`. Keep state when scroll position also drives application logic.
- Remove unread key-path `@Environment` and `@FocusedValue` properties. Their declarations subscribe the view even without a read in `body`. An unused type-based declaration such as `@Environment(LibraryStore.self)` has no runtime overhead, but is still unnecessary code.


## Remote images

- On iOS 27, `AsyncImage` honors HTTP caching headers automatically, even in apps with older deployment targets. Do not introduce an image cache or third-party dependency solely to cache those requests. For more control on an iOS 27+ target, use `AsyncImage(request:)` with a `URLRequest` cache policy, or supply a session through `asyncImageURLSession()`.
