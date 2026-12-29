# SwiftUI List Patterns Reference

## Contents

- [ForEach Identity and Stability](#foreach-identity-and-stability)
- [Enumerated Sequences](#enumerated-sequences)
- [Reorderable Collections (SDK 27)](#reorderable-collections-sdk-27)
- [Swipe Actions Outside List (SDK 27)](#swipe-actions-outside-list-sdk-27)
- [List with Custom Styling](#list-with-custom-styling)
- [List with Pull-to-Refresh](#list-with-pull-to-refresh)
- [Empty States with ContentUnavailableView (iOS 17+)](#empty-states-with-contentunavailableview-ios-17)
- [Custom List Backgrounds](#custom-list-backgrounds)
- [Table](#table)
- [Summary Checklist](#summary-checklist)

## ForEach Identity and Stability

Always provide a stable identity for `ForEach`. Do not use `.indices` for dynamic content.

The same identity rules apply to any data-driven initializer that behaves like `ForEach`. These initializers include collection-driven `List` (including selection-aware overloads), `Table`, `OutlineGroup`, `Picker` collections, and `DisclosureGroup` content. Identifiers must be stable, unique, independent of position or mutable content, and cheap to hash.

```swift
// Good - stable identity via Identifiable
extension User: Identifiable {
    var id: String { userId }
}

ForEach(users) { user in
    UserRow(user: user)
}

// Good - stable identity via keypath
ForEach(users, id: \.userId) { user in
    UserRow(user: user)
}

// Wrong - indices create static content
ForEach(users.indices, id: \.self) { index in
    UserRow(user: users[index])  // Can crash on removal!
}

// Wrong - unstable identity
ForEach(users, id: \.self) { user in
    UserRow(user: user)  // Only works if User is Hashable and stable
}
```

Ensure a constant number of views per element in `ForEach`:

```swift
// Good - consistent view count
ForEach(items) { item in
    ItemRow(item: item)
}

// Bad - variable view count breaks identity
ForEach(items) { item in
    if item.isSpecial {
        SpecialRow(item: item)
        DetailRow(item: item)
    } else {
        RegularRow(item: item)
    }
}
```

Avoid inline filtering:

```swift
// Bad - filters the whole collection on every body evaluation
ForEach(items.filter { $0.isEnabled }) { item in
    ItemRow(item: item)
}

// Good - prefilter and cache
@State private var enabledItems: [Item] = []

var body: some View {
    ForEach(enabledItems) { item in
        ItemRow(item: item)
    }
    .onChange(of: items) { _, newItems in
        enabledItems = newItems.filter { $0.isEnabled }
    }
}
```

Cheap inline transformations, such as a small slice, `prefix(n)`, or reading a prepared array, are acceptable. This rule targets work that allocates new elements or scales in cost with the collection size.

Avoid `AnyView` in list rows:

```swift
// Bad - hides identity, increases cost
ForEach(items) { item in
    item.isSpecial ? AnyView(SpecialRow(item: item)) : AnyView(RegularRow(item: item))
}

// Good - Create a unified row view with a single top-level container
ForEach(items) { item in
    ItemRow(item: item)
}

struct ItemRow: View {
    let item: Item

    var body: some View {
        // The VStack keeps the row "unary" (one top-level view) so the
        // List can template row ids without evaluating every row's body.
        VStack {
            if item.isSpecial {
                SpecialRow(item: item)
            } else {
                RegularRow(item: item)
            }
        }
    }
}
```

Replacing `AnyView` with a `@ViewBuilder` helper that branches at the top level is incomplete. Wrap the branching content in a single-root container so the row remains unary.

Stable identity is critical for performance and animations. Unstable identity causes excessive diffing, broken animations, and potential crashes.

### Prefer unary rows in `List`

`List` requires the identity of every row in advance. When each row body produces one top-level view (a unary row), SwiftUI templates the row id from the `ForEach` element id. SwiftUI does this without evaluating each row `body`. When the body branches between different top-level shapes, structural identity varies per row. Examples include a bare top-level `switch`, a top-level `if` without `else`, or an `AnyView`. SwiftUI then evaluates every row `body` only to compute ids, and that cost scales with the row count.

Wrap branching content in a single-root container (`VStack`, `HStack`, `ZStack`, or a custom wrapper). Each row then has one top-level view. `Group` is a passthrough rather than a layout container, so it does not make multiple children unary. A top-level `if` without an `else` produces 0 or 1 views. If some elements must not become rows, filter the collection before `ForEach` instead of producing a zero-view row.

To find non-constant row builders in an existing app, launch with `-LogForEachSlowPath YES`. SwiftUI logs each `ForEach` inside a lazy container whose row body produces a non-constant view count.

### Keep ids stable, unique, and cheap

Follow three additional identity rules to prevent subtle bugs:

- **Keep the id constant across edits.** Do not derive `id` from a mutable property such as `var id: String { title }`. Editing the title changes the id, so SwiftUI treats the edit as a removal and insertion. Focus and per-row state are lost during the edit. Use a stable `let id: UUID` or a server-assigned key.
- **Do not synthesize a fresh id inside `body`.** `ForEach(items.map { Item(title: $0) })` creates new `UUID` values on every body pass. SwiftUI treats the entire collection as replaced on every update. Create ids once in storage that outlives `body` (the model layer), not inline.
- **Keep the id cheap to hash.** Avoid `id: \.self` on large `Hashable` structs; hashing walks every field on each diff. Use a small primitive (`UUID`, `Int`, short `String`, `URL`), and pass the full element to the row. Fix the id rather than removing an unrelated `Hashable` conformance used for selection, sets, or navigation.

### Identifiable ID Must Be Truly Unique

Non-unique IDs cause SwiftUI to treat different items as identical. This causes duplicate rendering or missing views:

```swift
// Bug -- two articles with the same URL show identical content
struct Article: Identifiable {
    let title: String
    let url: URL
    var id: String { url.absoluteString }  // Not unique if URLs repeat!
}

// Fix -- use a genuinely unique identifier
struct Article: Identifiable {
    let id: UUID
    let title: String
    let url: URL
}
```

Classes receive a default `ObjectIdentifier`-based `id` when they conform to `Identifiable` without a custom `id`. That default `id` is unique only during the object lifetime and can be recycled after deallocation.

Do not conform a type to `Identifiable` only to satisfy `ForEach` when the type has no meaningful identity. Pass an explicit `id:` key path for the property that acts as identity in that context.

## Enumerated Sequences

You can use `.enumerated()`, but the index must not be the identity. Using `\.offset` as the id is the same anti-pattern as using `\.self` on `items.indices`. The id becomes the position rather than the element, so inserts and reorders reset row state and break animations. Keep the element identity as the id, and treat the index as ordinary row data.

```swift
// Wrong - offset is the position, not the element
ForEach(items.enumerated(), id: \.offset) { index, item in
    ItemRow(number: index + 1, item: item)
}

// Correct - id comes from the element; index is just data
ForEach(items.enumerated(), id: \.element.id) { index, item in
    ItemRow(number: index + 1, item: item)
}
```

Do not wrap `.enumerated()` in `Array(...)` when targeting iOS 26, macOS 26, or other 26 releases and later. With Swift 6.2+, the sequence from `.enumerated()` conforms to `RandomAccessCollection` when the base collection does (SE-0459). `ForEach` accepts it directly. The conformance lives in the OS, so earlier systems do not have it regardless of toolchain. For older deployment targets, wrap `.enumerated()` in `Array(...)`. Prefer the direct form where available because it avoids an eager copy on every body evaluation.

## Reorderable Collections (SDK 27)

Use `reorderable()` on `ForEach` with `reorderContainer(for:)` on the enclosing container to add drag reordering. This works on lists, stacks, grids, and custom layouts:

```swift
LazyVGrid(columns: columns) {
    ForEach(items) { item in
        ItemView(item)
    }
    .reorderable()
}
.reorderContainer(for: Item.self) { difference in
    apply(difference, to: &items) // remove the moved items, then insert them in `sources` order
}
```

Availability: iOS, macOS, watchOS, and visionOS 27; unavailable on tvOS. Gate this API when the deployment target is older.

`Item` must conform to `Identifiable` with a `Sendable` `ID` for the `for:` overload, which keys on `\.id`. If the type is not `Identifiable` or needs another identifier, use the `itemID:` key-path overload. Pair `reorderContainer(for: Item.self, itemID: \.code)` with `.reorderable()`.

`ReorderDifference` provides `sources` (an array of ids in selection order) and `destination` (`position` is `.before(id)` or `.end`). Look up moved items in `sources` order. Remove them from the collection, then insert them at the destination. Find the destination index after the removal, because reconstructing from a `Set` loses order. For a single-collection container, `CollectionID` is `ReorderableSingleCollectionIdentifier`. For multiple sections, use `reorderable(collectionID:)` on each collection and `reorderContainer(for:in:)`. Route updates by `destination.collectionID`, and pass `isEnabled:` to disable reordering during operations such as a save.

### Drag and drop

`.reorderContainer(for:)` already acts as a drag container and a drop destination. By itself, `reorderContainer` only moves views inside the container. To drag items to other views or apps, add `dragContainer(for:)` to the same container. Its closure receives an array of ids and returns the items. Return an empty collection to disable the drag.

Drag and drop customization availability differs from reordering availability:

| API | iOS | macOS | watchOS | tvOS | visionOS |
|---|---|---|---|---|---|
| `reorderable()` / `reorderContainer(for:…)` | 27 | 27 | 27 | n/a | 27 |
| `dragContainer` / `draggable(containerItemID:)` / `dragContainerSelection` | 27 | 26 | n/a | n/a | 27 |
| `dragConfiguration` / `onDragSessionUpdated` / `onDropSessionUpdated` | 27 | 26 | n/a | n/a | 27 |
| `DropSession` / `dropDestination(for:…session…)` | 26 | 26 | n/a | n/a | 26 |
| `DropSession.reorderDestination(for:)` | 27 | 27 | n/a | n/a | 27 |

watchOS supports local reordering but has no system drag and drop integration.

To combine items by dropping one onto another, attach `.dropDestination(for:isEnabled:)` to each child. The closure signature is `(items: [T], session: DropSession) -> Void`. Put the per-item predicate in `isEnabled:`, not inside the closure. Do not use the `dropDestination(for:) { } isTargeted: { }` overload here. That overload is soft-deprecated and reports hover without gating the drop. If the dropped item came from the reorder container, remove it from its old collection manually.

To accept drops at the reorder position, put `.dropDestination(for:)` after `.reorderContainer(for:)` on the container. This order ensures that reordering inside the container continues to route to the reorder container. In the action, call `session.reorderDestination(for:)`. If the system returns a `nil` destination, accept the drop and append the items.

In apps built with the macOS 27 SDK, a `.dropDestination` on a `List` row performs the drop. Earlier SDKs supported this behavior only on iOS.

## Swipe Actions Outside List (SDK 27)

Rows in a scrollable stack or grid can use `swipeActions` when the enclosing scroll container has `swipeActionsContainer()`. The container keeps one row open at a time and closes it when the user scrolls or taps elsewhere. On a `List`, `swipeActionsContainer()` has no effect because `List` already provides this behavior. `edge` defaults to `.trailing` and `allowsFullSwipe` defaults to `true`. The `swipeActions(..., onPresentationChanged:)` overload reports whether actions are visible.

```swift
ScrollView {
    LazyVStack {
        ForEach(items) { item in
            ItemRow(item: item).swipeActions { /* buttons */ }
        }
    }
}
.swipeActionsContainer()
```

Availability: `swipeActionsContainer()` and `onPresentationChanged` support iOS, macOS, watchOS, and visionOS 27, and are unavailable on tvOS. The original `swipeActions(edge:allowsFullSwipe:content:)` modifier has been available since iOS 15, macOS 12, watchOS 8, and visionOS 1. It requires no availability gating inside `List`.

## List with Custom Styling

```swift
// Remove default background and separators
List(items) { item in
    ItemRow(item: item)
        .listRowInsets(EdgeInsets(top: 8, leading: 16, bottom: 8, trailing: 16))
        .listRowSeparator(.hidden)
}
.listStyle(.plain)
.scrollContentBackground(.hidden)
.background(Color.customBackground)
.environment(\.defaultMinListRowHeight, 1)  // Allows custom row heights
```

## List with Pull-to-Refresh

```swift
List(items) { item in
    ItemRow(item: item)
}
.refreshable {
    await loadItems()
}
```

## Empty States with ContentUnavailableView (iOS 17+)

Use `ContentUnavailableView` for empty list and search states. The built-in `.search` variant localizes automatically:

```swift
List {
    ForEach(searchResults) { item in
        ItemRow(item: item)
    }
}
.overlay {
    if searchResults.isEmpty, !searchText.isEmpty {
        ContentUnavailableView.search(text: searchText)
    }
}
```

For non-search empty states, use a custom `ContentUnavailableView` instance:

```swift
ContentUnavailableView(
    "No Articles",
    systemImage: "doc.richtext.fill",
    description: Text("Articles you save will appear here.")
)
```

## Custom List Backgrounds

Use `.scrollContentBackground(.hidden)` to replace the default list background:

```swift
List(items) { item in
    ItemRow(item: item)
}
.scrollContentBackground(.hidden)
.background(Color.customBackground)
```

Without `.scrollContentBackground(.hidden)`, a custom `.background()` has no visible effect on `List`.

## Table

Availability: iOS 16.0+, iPadOS 16.0+, macOS 12.0+, visionOS 1.0+.

`Table` is a multi-column data container that presents rows of `Identifiable` data with sortable, selectable columns. On iPhones (except the iPhone Duo inner display) and in compact size classes (such as narrow iPad windows), headers and extra columns are hidden automatically.

### Basic Table

```swift
struct Person: Identifiable {
    let givenName: String
    let familyName: String
    let emailAddress: String
    let id = UUID()
    var fullName: String { givenName + " " + familyName }
}

struct PeopleTable: View {
    @State private var people: [Person] = [ /* ... */ ]

    var body: some View {
        Table(people) {
            TableColumn("Given Name", value: \.givenName)
            TableColumn("Family Name", value: \.familyName)
            TableColumn("E-Mail Address", value: \.emailAddress)
        }
    }
}
```

### Table with Selection

Bind to a single `ID` for single selection, or bind to a `Set<ID>` for multiple selection:

```swift
struct SelectableTable: View {
    @State private var people: [Person] = [ /* ... */ ]
    @State private var selectedPeople = Set<Person.ID>()

    var body: some View {
        Table(people, selection: $selectedPeople) {
            TableColumn("Given Name", value: \.givenName)
            TableColumn("Family Name", value: \.familyName)
            TableColumn("E-Mail Address", value: \.emailAddress)
        }
        Text("\(selectedPeople.count) people selected")
    }
}
```

### Sortable Table

Provide a binding to `[KeyPathComparator]` and re-sort the data in `.onChange(of:)`:

```swift
struct SortableTable: View {
    @State private var people: [Person] = [ /* ... */ ]
    @State private var sortOrder = [KeyPathComparator(\Person.givenName)]

    var body: some View {
        Table(people, sortOrder: $sortOrder) {
            TableColumn("Given Name", value: \.givenName)
            TableColumn("Family Name", value: \.familyName)
            TableColumn("E-Mail Address", value: \.emailAddress)
        }
        .onChange(of: sortOrder) { _, newOrder in
            people.sort(using: newOrder)
        }
    }
}
```

Important: `Table` does not sort data automatically. You must re-sort the collection when `sortOrder` changes.

### Adaptive Table for Compact Size Classes

In compact width, `Table` shows only the first column. Customize the first column to display combined information:

```swift
struct AdaptiveTable: View {
    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    private var isCompact: Bool { horizontalSizeClass == .compact }

    @State private var people: [Person] = [ /* ... */ ]
    @State private var sortOrder = [KeyPathComparator(\Person.givenName)]

    var body: some View {
        Table(people, sortOrder: $sortOrder) {
            TableColumn("Given Name", value: \.givenName) { person in
                VStack(alignment: .leading) {
                    Text(isCompact ? person.fullName : person.givenName)
                    if isCompact {
                        Text(person.emailAddress)
                            .foregroundStyle(.secondary)
                    }
                }
            }
            TableColumn("Family Name", value: \.familyName)
            TableColumn("E-Mail Address", value: \.emailAddress)
        }
        .onChange(of: sortOrder) { _, newOrder in
            people.sort(using: newOrder)
        }
    }
}
```

### Table with Static Rows

Use `init(of:columns:rows:)` when rows are known at compile time:

```swift
struct Purchase: Identifiable {
    let price: Decimal
    let id = UUID()
}

struct TipTable: View {
    let currencyStyle = Decimal.FormatStyle.Currency(code: "USD")

    var body: some View {
        Table(of: Purchase.self) {
            TableColumn("Base price") { purchase in
                Text(purchase.price, format: currencyStyle)
            }
            TableColumn("With 15% tip") { purchase in
                Text(purchase.price * 1.15, format: currencyStyle)
            }
            TableColumn("With 20% tip") { purchase in
                Text(purchase.price * 1.2, format: currencyStyle)
            }
        } rows: {
            TableRow(Purchase(price: 20))
            TableRow(Purchase(price: 50))
            TableRow(Purchase(price: 75))
        }
    }
}
```

### Table with Dynamic Number of Columns

Availability: iOS 17.4+, iPadOS 17.4+, Mac Catalyst 17.4+, macOS 14.4+, visionOS 1.1+.

If the column count is unknown at compile time, use `TableColumnForEach` to create columns from a `RandomAccessCollection`. Either the collection elements must conform to `Identifiable` or you must pass an `id` parameter to `TableColumnForEach`.

You can mix `TableColumnForEach` with static compile-time `TableColumn` declarations.

```swift
struct AudioChannel: Identifiable {
    let name: String
    let id: UUID
}

struct AudioSample: Identifiable {
    let id: UUID
    let timestamp: TimeInterval
    func level(channel: AudioChannel.ID) -> Double {
        1
    }
}

@Observable
class AudioSampleTrack {
    let channels: [AudioChannel]
    var samples: [AudioSample] = []

    init(channels: [AudioChannel]) {
        self.channels = channels
    }
}

struct ContentView: View {
    var track: AudioSampleTrack

    var body: some View {
        Table(track.samples) {
            TableColumn("Timestamp (ms)") { sample in
                Text(sample.timestamp, format: .number.scale(1000))
                    .monospacedDigit()
            }
            TableColumnForEach(track.channels) { channel in
                TableColumn(channel.name) { sample in
                    Text(sample.level(channel: channel.id),
                         format: .number.precision(.fractionLength(2))
                    )
                    .monospacedDigit()
                }
                .width(ideal: 70)
                .alignment(.numeric)
            }
        }
    }
}
```

### Table Styles

```swift
// Inset (no borders)
Table(people) { /* columns */ }
    .tableStyle(.inset)

// Hide column headers
Table(people) { /* columns */ }
    .tableColumnHeaders(.hidden)
```

### Platform Behavior

| Platform | Behavior |
|----------|----------|
| **macOS** | Full multi-column layout; scrolls horizontally |
| **iPadOS and visionOS (regular)** | Full multi-column layout; headers and all columns visible |
| **iPadOS and visionOS (compact)** | First column only; headers hidden |
| **iPhone Duo inner display (regular)** | Full multi-column layout |
| **Other iPhones, iPhone Duo outer display** | First column only; headers hidden; list-like appearance |

Best practice: handle compact size classes by showing combined information in the first column. This provides a seamless transition when the size class changes, such as resizing an iPad window or opening iPhone Duo.

## Summary Checklist

- [ ] `ForEach` uses stable identity (never `.indices` or `\.offset` for dynamic content); same id rules apply to selection-aware `List`, `Picker`, and disclosure collections
- [ ] SDK 27 reordering uses `reorderable()` and `reorderContainer`; applies `ReorderDifference` in `sources` order
- [ ] Swipe actions outside `List` are inside `swipeActionsContainer()`
- [ ] Identifiable IDs are unique across all items
- [ ] id is stable across edits (not derived from mutable property), created outside `body`, and cheap to hash
- [ ] Constant number of views per `ForEach` element; unary rows (single top-level view)
- [ ] No inline filtering in `ForEach` (prefilter and cache instead)
- [ ] No `AnyView` in list rows
- [ ] `.enumerated()` uses element id (not `\.offset`); no `Array(...)` wrapper on iOS 26 / macOS 26 or later
- [ ] Uses `.refreshable` for pull-to-refresh
- [ ] Uses `ContentUnavailableView` for empty states (iOS 17+)
- [ ] Uses `.scrollContentBackground(.hidden)` for custom list backgrounds
- [ ] `Table` adapts for compact size classes (first column shows combined information)
- [ ] `Table` sorting re-sorts data in `.onChange(of: sortOrder)` (`Table` does not sort automatically)
- [ ] `Table` data conforms to `Identifiable`
