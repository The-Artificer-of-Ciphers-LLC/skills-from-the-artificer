# SwiftUI Views

- Avoid breaking up view bodies with computed properties or methods returning `some View`, even with `@ContentBuilder`. Extract them into separate `View` structs, each in its own file.
- Flag `body` properties that are excessively long so they can be split into extracted subviews.
- Leave small, private `some View` helper properties alone if they share the same concern as `body` and fit comfortably when inlined. Extract all other helpers into new `View` structs.
- Extract button actions from view bodies into separate methods to keep layout and logic separate.
- Keep general business logic out of `task()`, `onAppear()`, and elsewhere in `body`.
- Place view logic in view models or supporting types so it can be tested. For testing help, suggest the [Swift Testing Pro agent skill](https://github.com/twostraws/swift-testing-agent-skill).
- Place each type (struct, class, enum) in its own Swift file. Flag files containing multiple type definitions.
- Unless full-screen editing is required, prefer `TextField` with `axis: .vertical` over `TextEditor` because `TextField` supports placeholder text. Use `lineLimit(5...)` if a minimum height is needed.
- Pass button actions directly through the `action` parameter when possible: `Button("Label", systemImage: "plus", action: myAction)` is preferred over `Button("Label", systemImage: "plus") { action() }`.
- When rendering SwiftUI views to images, prefer `ImageRenderer` over `UIGraphicsImageRenderer`.
- Use `#Preview` for previews instead of the legacy `PreviewProvider` protocol.
- When using `TabView(selection:)`, bind to a property storing an enum rather than an integer or string. For example, `Tab("Home", systemImage: "house", value: .home)` is better than `Tab("Home", systemImage: "house", value: 0)`.
- Avoid breaking up view bodies with computed properties or methods returning `some View`, even with `@ContentBuilder`. Extract them into separate `View` structs, each in its own file. (This rule is repeated for emphasis.)
- Remove a `Group` that wraps only one view, and attach its modifiers directly to that view. For example, `Group { Image(systemName: "leaf") }` adds no visual behavior, yet gives the compiler an extra type to check. Keep groups that wrap siblings, a `ForEach`, or conditional branches. However, replace groups around branches inside a `List` row with `VStack` so the active branch does not change row shape.

Examples use the Xcode 27+ name `@ContentBuilder`, which has no minimum iOS target; keep `@ViewBuilder` on earlier toolchains and leave existing uses unchanged.


## Animating views

- Strongly prefer the `@Animatable` macro, which supplies `Animatable` conformance and `animatableData` automatically. Mark properties that cannot or should not animate, such as integers and Booleans, with `@AnimatableIgnored`. Write `animatableData` manually only when its setter needs behavior the macro cannot generate, such as range limiting or normalization. Use `AnimatableValues` on iOS 26+ or `AnimatablePair` on earlier targets.
- For an animated `ViewModifier`, use `@Animatable` instead of the deprecated `AnimatableModifier` protocol.
- Never use `animation(_ animation: Animation?)`; always supply a value to watch, such as `.animation(.bouncy, value: score)`.
- Chain animations using a `completion` closure on `withAnimation()` instead of scheduling multiple `withAnimation()` calls with delays.

For example:

```swift
Button("Animate Me") {
    withAnimation {
        scale = 2
    } completion: {
        withAnimation {
            scale = 1
        }
    }
}
```


## Reordering and swipe actions

The following requires iOS 27+ and is unavailable on tvOS.

- Enable drag reordering with `reorderable()` on `ForEach` and `reorderContainer(for:)` on its enclosing container. Apply the callback's `ReorderDifference` to the source data yourself, because SwiftUI does not mutate it. This works in lists, lazy stacks, lazy grids, ordinary stacks, and custom layouts. Earlier versions require `List` with `onMove()` or a custom drag implementation. Elements must conform to `Identifiable` with a `Sendable` ID, or use the `itemID:` overload.

For example:

```swift
ScrollView {
    LazyVStack {
        ForEach(bookmarks) { bookmark in
            BookmarkRow(bookmark: bookmark)
        }
        .reorderable()
    }
    .reorderContainer(for: Bookmark.self) { change in
        change.apply(to: &bookmarks)
    }
}
```

SwiftUI has no built-in way to apply this difference. Add a helper like this one, adapted from an Apple example, in its own file. It inserts moved items in `sources` order, which is the order the user selected them rather than their current collection order:

```swift
extension ReorderDifference where CollectionID == ReorderableSingleCollectionIdentifier {
    func apply<Items>(to items: inout Items)
    where Items: RangeReplaceableCollection,
          Items.Element: Identifiable,
          Items.Element.ID == ItemID {
        let relocated = sources.compactMap { sourceID in
            items.first { $0.id == sourceID }
        }
        let sourceIDs = Set(sources)
        items.removeAll { sourceIDs.contains($0.id) }

        switch destination.position {
        case .before(let followingID):
            let insertionPoint = items.firstIndex { $0.id == followingID } ?? items.endIndex
            items.insert(contentsOf: relocated, at: insertionPoint)
        case .end:
            items.append(contentsOf: relocated)
        }
    }
}
```

- For moves across sections, identify each inner collection with `reorderable(collectionID:)`, and apply `reorderContainer(for:in:)` on the enclosing container. Read `difference.destination.collectionID` to determine the receiving section.
- Reordering needs no extra drag-and-drop code because `reorderContainer(for:)` already acts as the drag container. Add `dragContainer(for:)` (iOS 27+, macOS 26+) after it only when items must drag out or move together. Make the item type `Transferable`. To accept drops from outside, add `dropDestination(for:)` after `reorderContainer(for:)` and read `session.reorderDestination(for:in:)` for the position.
- Swipe actions also work in scroll views containing lazy stacks, lazy grids, or ordinary stacks. Apply `swipeActions()` to the rows and `swipeActionsContainer()` to the `ScrollView`. The container keeps one row open at a time and closes it on scroll or tap elsewhere, matching `List` behavior.
