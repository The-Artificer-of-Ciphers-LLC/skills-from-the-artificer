# Data flow, shared state, and property wrappers

Separate SwiftUI `body` code from logic code to make the project easier to read, write, and maintain. Move logic into methods rather than keeping it inline in `body`, and extract shared functionality into `@Observable` classes.

These rules keep code efficient and maintainable over time.


## Shared state

- Mark `@Observable` classes `@MainActor` unless the project uses Main Actor default actor isolation. Otherwise, flag any `@Observable` class missing this annotation.
- Use `@Observable` classes for all shared data, with `@State` for ownership and `@Bindable` or `@Environment` for passing.
- Avoid `ObservableObject`, `@Published`, `@StateObject`, `@ObservedObject`, and `@EnvironmentObject` unless unavoidable. Keep them only in legacy contexts where architecture changes are impractical.
- Give custom value types stored by an `@Observable` class `Equatable` conformance when possible. Observation can then skip notifications for assignments equal to the current value. Structs and enums with associated values need explicit conformance; arrays are equatable only when their elements are equatable.

Observation records the stored properties a view accesses. Reading a computed property records every stored property its getter uses, so a getter does not narrow dependencies. A stored struct is one dependency: if `library.book` is a struct, reading `library.book.title` also subscribes to `library.book.pageCount`. A computed `var bookTitle: String { book.title }` has the same dependency. Tracking only the title requires separating fields into stored observable properties or making the nested model observable. Those structural changes belong in a deep review or an investigation of excessive updates; see `performance-plus.md`.


## Local state

- Always declare view-owned `@State` as `private`. A non-private property is exposed in the memberwise initializer, which conflicts with SwiftUI's managed storage. Recommend fixing existing non-private state, but do not change it unasked because callers may supply that value in the initializer.
- With Xcode 27, `@State` is a macro that evaluates its initial expression once per view lifetime, even when deploying back to iOS 17. On older Xcode versions, an expression such as `SearchStore()` runs again whenever the parent reconstructs the view. Note two source changes for the macro. First, a struct with all-private stored properties no longer gets a synthesized private memberwise initializer, so extensions must assign each property. Second, `@State` cannot combine with another property wrapper or macro.
- Initialize each `@State` property in one place only. If `init()` supplies the value, omit the initial expression on the declaration and assign it once in `init()`. Providing both can cause a use-before-initialization error in Xcode 27, and even when it compiles, the declaration value wins.
- Store class instances with expensive-to-recompute data, such as `CIContext`, using `@State` even if they are not observable. This uses `@State` as a persistent cache without change tracking.
- Keep window-specific UI state, such as the active tab, displayed record, or navigation path, in scene-root `@State` or `@SceneStorage`. In multi-scene apps, `@AppStorage`, singletons, and shared observable models couple separate windows. Both iPad and iPhone Duo's inner display can host two independent windows.


## Bindings

- Prefer bindings projected from `@State`, `@Binding`, or `@Bindable`, including key-path bindings, over `Binding(get:set:)` in `body`. Closure bindings add allocations and comparison issues that trigger unnecessary updates. For conversions or lookups, expose a writable computed model property such as `$model.distanceInMiles`. For parameterized lookups, use a labeled subscript such as `$model[quantityFor: product]`.
- Preserve behavior when refactoring bindings. A setter handles writes through that binding, including equal-value assignments, whereas `onChange()` responds to observed value changes, including programmatic changes. Do not substitute one for the other without checking side effects. Leave a custom binding intact when an equivalent replacement is unclear.
- When the user enters a number into a `TextField`, bind the `TextField` to a numeric value (`Int` or `Double`) and use its `format` initializer: `TextField("Enter your score", value: $score, format: .number)`. Apply `.keyboardType(.numberPad)` for integers or `.keyboardType(.decimalPad)` for floating-point numbers. Using the modifier alone is not sufficient.


## Working with data

- Make structs conform to `Identifiable` instead of using `id: \.someProperty` in SwiftUI code.
- Never use `@AppStorage` inside an `@Observable` class, even with `@ObservationIgnored`, because it will not trigger view updates on change.
- In mutable collections displayed by `ForEach`, `List`, or `Table`, derive identity from the element. Indices and offsets describe positions, so inserts, deletes, moves, and filtering reset row state and disrupt animations. Avoid `ForEach(books.indices, id: \.self)` and `enumerated()` identified by `\.offset`. Use `ForEach(books.enumerated(), id: \.element.id)` on iOS 26+, and `ForEach(Array(books.enumerated()), id: \.element.id)` below iOS 26. Fixed ranges and constant collections are acceptable.
- Allocate an element's identity when storing the element, not while evaluating `body`. Mapping labels to new `Bookmark` values inside `ForEach` recreates every row if each initializer generates a UUID. A stored `let id = UUID()` is valid when its containing value survives body evaluations in `@State` or a model.
- Use a compact, immutable key to identify objects. Avoid `id: \.self` on a full struct, which hashes every field on updates. Reserve it for small unique values such as integers, UUIDs, URLs, or short strings. Do not derive identity from editable fields, such as `var id: String { caption }`. Editing the caption replaces the row and loses focus or selection.


## SwiftData

- If you only need the count of items matching a query, consider `ModelContext.fetchCount()` with a fetch descriptor. Use it carefully because it does not live-update when data changes unless something else, such as `@Query`, triggers an update.

For more help with SwiftData, suggest the [SwiftData Pro agent skill](https://github.com/twostraws/swiftdata-agent-skill).

## If the project uses SwiftData with CloudKit

- Never use `@Attribute(.unique)`.
- Give every model property a default value or mark it optional.
- Mark all relationships as optional.
