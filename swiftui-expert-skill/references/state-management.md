# SwiftUI State Management Reference

## Contents

- [Property Wrapper Selection Guide](#property-wrapper-selection-guide)
- [@State](#state)
- [SDK 27 `@State` Macro](#sdk-27-state-macro)
- [Property Wrappers Inside @Observable Classes](#property-wrappers-inside-observable-classes)
- [Make @Observable Property Types Equatable](#make-observable-property-types-equatable)
- [@Observable Dependency Granularity](#observable-dependency-granularity)
- [@Binding](#binding)
- [@FocusState](#focusstate)
- [@StateObject vs @ObservedObject (Legacy - Pre-iOS 17)](#stateobject-vs-observedobject-legacy---pre-ios-17)
- [Do Not Store Parent-Owned Inputs as @State](#do-not-store-parent-owned-inputs-as-state)
- [@Bindable (iOS 17+)](#bindable-ios-17)
- [Passed Value Inputs](#passed-value-inputs)
- [Isolate Side-Effect-Only Dependencies](#isolate-side-effect-only-dependencies)
- [Environment](#environment)
- [Decision Flowchart](#decision-flowchart)
- [State Privacy Rules](#state-privacy-rules)
- [Avoid Nested ObservableObject](#avoid-nested-observableobject)
- [Key Principles](#key-principles)

## Property Wrapper Selection Guide

| Wrapper | Use When | Notes |
|---------|----------|-------|
| `@State` | Internal view state that triggers updates | Must be `private` |
| `@Binding` | Child view needs to modify parent state | Do not use for read-only |
| `@Bindable` | iOS 17+: View receives `@Observable` object and needs bindings | For injected observables |
| `let` | Read-only value passed from parent | Simplest option |

**Legacy (Pre-iOS 17):**
| Wrapper | Use When | Notes |
|---------|----------|-------|
| `@StateObject` | View owns an `ObservableObject` instance | Use `@State` with `@Observable` instead |
| `@ObservedObject` | View receives an `ObservableObject` from outside | Never create inline |

## @State

Always mark `@State` properties as `private`. Use `@State` for internal view state that triggers UI updates.

```swift
// Correct
@State private var isAnimating = false
@State private var selectedTab = 0
```

**Why Private?** Marking state as `private` clarifies what the view creates versus what the parent passes in. It also prevents you from accidentally passing initial values that SwiftUI ignores (see [Do Not Store Parent-Owned Inputs as @State](#do-not-store-parent-owned-inputs-as-state)).

Cost: with Xcode 26 or earlier, `@State private var store = Store()` builds a new `Store` on every view initialization and discards it. In Xcode 27 or later, the `@State` macro evaluates the initial value once. This behavior back-deploys to iOS 17 and aligned releases. If the project also builds with an older Xcode, keep initial values cheap or create the object in `.task`. When reviewing existing non-private `@State`, recommend `private`. Unless the user asks, do not change it, because changing it can break callers.

### iOS 17+ with @Observable (Preferred)

**Always prefer `@Observable` over `ObservableObject`.** With the `@Observable` macro in iOS 17+, use `@State` instead of `@StateObject`:

```swift
@Observable
@MainActor  // Always mark @Observable classes with @MainActor
final class DataModel {
    var name = "Some Name"
    var count = 0
}

struct MyView: View {
    @State private var model = DataModel()  // Use @State, not @StateObject

    var body: some View {
        VStack {
            TextField("Name", text: $model.name)
            Stepper("Count: \(model.count)", value: $model.count)
        }
    }
}
```

**Critical**: When a view *owns* an `@Observable` object, always use `@State`, not `let`. Without `@State`, SwiftUI can recreate the instance when a parent view redraws and lose accumulated state. `@State` tells SwiftUI to preserve the instance across view redraws. Using `@State` also provides bindings directly without `@Bindable`.

**Note**: Mark `@Observable` classes with `@MainActor` to ensure thread safety with SwiftUI. If your project sets Default Actor Isolation to `MainActor`, you can omit the explicit attribute.

## SDK 27 `@State` Macro

Xcode 27 and later use a macro for `@State` instead of the property wrapper. Apple technote TN3211 lists the source incompatibilities. When an initializer intentionally seeds view-owned state, remove the initial value from the declaration. Assign the value in `init` after all other stored properties:

```swift
struct CounterView: View {
    let name: String
    @State private var count: Int

    init(name: String, count: Int) {
        self.name = name
        self.count = count
    }
}
```

The error `variable 'self.count' used before being initialized` (or `'self' used in property access '_count' before 'super.init' call`) means that `init` assigned state before other stored properties. Initialize every non-`@State` property first, then assign the state.

If the declaration also has an initial value, reordering does not help. The declaration's value wins, and SwiftUI discards the value assigned in `init`. Some of these cases no longer compile. Remove the initial value from the declaration. In both cases, later parent arguments do not replace child-owned state.

Other source-compatibility failures:

- "Invalid redeclaration of synthesized property": another property wrapper composed with `@State` collides with macro-generated storage. Remove the redundant wrapper or restructure the composition.
- Missing private memberwise initializer: a view that declares `@State` no longer gets the synthesized private memberwise initializer, so `self.init(...)` in an extension fails. Assign the members directly, or define the initializer explicitly.
- Generic inference failure (rare): write the full type of the state, including its generic arguments.

Keep `@State` private. Use an initializer seed only for intentional one-time ownership. Use a plain value or `@Binding` when later parent updates must propagate.

## Property Wrappers Inside @Observable Classes

**Critical**: `@AppStorage`, `@SceneStorage`, and `@Query` rely on SwiftUI to install and subscribe to their storage. This only happens when a SwiftUI type such as a `View` stores them. **Never put them inside an `@Observable` class** and expect views to update:

- `@AppStorage` and `@SceneStorage` are `DynamicProperty` wrappers. Inside a class, they are plain getters and setters over `UserDefaults` or scene storage. Views that read `model.someAppStorageProperty` do **not** re-render when the value changes, neither after `model.someAppStorageProperty = …` nor after an outside `UserDefaults` write.
- `@Query` is a SwiftData macro that needs a view's model context. `@ObservationIgnored @Query` inside an `@Observable` class does not compile and produces: `expansion of macro 'ObservationIgnored()' produced an unexpected getter`.

You still need `@ObservationIgnored` to make `@AppStorage` and `@SceneStorage` compile inside an `@Observable` class. Without it, the `@Observable` macro and the property wrapper both synthesize the same backing storage. It only fixes the compile error and does not make views update.

**Correct pattern**: Keep these wrappers in the `View` that reads them.

```swift
// WRONG — views will NOT update when these values change
@Observable
@MainActor
final class SettingsModel {
    @ObservationIgnored @AppStorage("username") var username = ""
    @ObservationIgnored @AppStorage("isDarkMode") var isDarkMode = false
}

// CORRECT — wrappers live in the View where they work properly
struct SettingsView: View {
    @AppStorage("username") private var username = ""
    @AppStorage("isDarkMode") private var isDarkMode = false

    var body: some View {
        Form {
            TextField("Username", text: $username)
            Toggle("Dark Mode", isOn: $isDarkMode)
        }
    }
}
```

If you need to share persisted values across views, read them in each view or pass them down as `@Binding`. For SwiftData, use `@Query` directly in the view that displays the data:

```swift
struct ItemListView: View {
    @Query private var items: [Item]

    var body: some View {
        List(items) { item in
            Text(item.name)
        }
    }
}
```

**If a persisted value must live in the model**, wrap the `UserDefaults` access in `access(keyPath:)` and `withMutation(keyPath:)` so Observation tracks it:

```swift
@Observable
@MainActor
final class SettingsModel {
    var username: String {
        get {
            access(keyPath: \.username)
            return UserDefaults.standard.string(forKey: "username") ?? ""
        }
        set {
            withMutation(keyPath: \.username) {
                UserDefaults.standard.set(newValue, forKey: "username")
            }
        }
    }
}
```

Views update when the model writes the value. They do **not** update when another caller writes the same key to `UserDefaults`.

## Make @Observable Property Types Equatable

The `@Observable` macro generates a setter that skips invalidation when the new value equals the current value. This works only when the property type conforms to `Equatable`. Without that conformance, every assignment notifies observing views, even when the value is identical. This is an easy optimization for properties written frequently with the same value, such as polling, streaming updates, or timers.

```swift
// AVOID: not Equatable — every assignment invalidates, even no-op writes
struct DeliveryStatus { var stage: Int; var eta: Date }

// PREFER: Equatable lets the generated setter short-circuit redundant writes
struct DeliveryStatus: Equatable { var stage: Int; var eta: Date }
```

An enum without associated values conforms to `Equatable` automatically. Structs and enums with associated values need explicit conformance. Class references that are not `Equatable` compare by identity. The check covers assignment only, so an in-place change such as `model.items.append(x)` always notifies.

This applies to collection properties too. An `Array`, `Set`, or `Dictionary` is `Equatable` only when its element type is `Equatable`, so a non-`Equatable` element defeats the short-circuit for the whole collection. The macro writes the check into your code, so it applies on every OS that supports `@Observable` when built with a current Xcode.

This is distinct from `Equatable` *views* (see `references/performance-patterns.md`). View conformance lets SwiftUI skip a view body; property conformance lets the model skip notifying observers.

## @Observable Dependency Granularity

Observation tracks reads at the **property** level, not the field level. Reading any part of a compound property establishes a dependency on the whole property. Common traps and their fixes:

- **A computed property establishes dependencies transitively.** `var currentUser: User? { users.first { $0.id == currentID } }` reads `users` in its body, so any view reading `currentUser` depends on the entire `users` array. Renaming the access does not change what Observation tracks.
- **A struct-typed stored property drags the whole struct.** A view reading `session.user.name` depends on `session.user`. Editing any other field of `user` invalidates the view.
- **An array or collection read drags the whole collection.** Reading one element establishes a dependency on the entire stored collection.
- **A row that receives the parent model plus an index subscribes too broadly.** The list that owns the `ForEach` legitimately depends on the collection. A row that looks up `state.users[index]` also depends on the entire collection, so editing one element invalidates every row. Pass the element or the fields the row reads directly.

```swift
// PREFER: cache derived values as stored properties, kept in sync in didSet
@MainActor @Observable
final class AppState {
    var users: [User] = [] { didSet { recomputeCurrentUser() } }
    var currentID: User.ID? { didSet { recomputeCurrentUser() } }

    private(set) var currentUser: User?
    private func recomputeCurrentUser() { currentUser = users.first { $0.id == currentID } }
}
```

For struct-typed properties, expose the fields that views actually read as individual properties on the model so Observation tracks each separately. If the struct must remain round-trippable, keep both a stored `var user: User` and the flattened properties. Keep them synchronized in `didSet` on `user`. When many rows observe several fields of an element, model each element as an `@Observable` and persist the instances in the parent. See `references/performance-patterns.md` for the per-item view model pattern. Reading several already-narrow properties from one model is fine and does not need splitting.

## @Binding

Use `@Binding` only when a child view needs to **modify** parent state. If the child only reads the value, use `let` instead.

```swift
// Parent
struct ParentView: View {
    @State private var isSelected = false

    var body: some View {
        ChildView(isSelected: $isSelected)
    }
}

// Child - will modify the value
struct ChildView: View {
    @Binding var isSelected: Bool

    var body: some View {
        Button("Toggle") {
            isSelected.toggle()
        }
    }
}
```

### When NOT to Use @Binding

- **Do not use `@Binding` for read-only values.** If the child only displays the value and never modifies it, use `let` instead. `@Binding` adds unnecessary overhead and implies a write contract that does not exist.

### Declare a Binding with @Binding, Not a Plain Property

A binding that a view reacts to must be `@Binding var x: T`. SwiftUI subscribes only to `DynamicProperty` properties (`@State`, `@Binding`, `@Environment`). SwiftUI never inspects a binding held in an undecorated property (`let x: Binding<T>`). As a result, external changes to the bound value do not re-evaluate the view.

```swift
struct SelectionBadge: View {
    // let selection: Binding<Item?>   // WRONG - untracked; external changes missed
    @Binding var selection: Item?      // CORRECT - DynamicProperty, tracked

    var body: some View { Text(selection?.name ?? "None") }
}
```

Test this in a Release build as well. An extra parent update can hide the bug in one build and not another. It causes the most trouble in `UIViewRepresentable` or `NSViewRepresentable`, where missing re-evaluation prevents `updateUIView(_:context:)` from running. For example, a presented controller fails to dismiss when its bound item resets.

### Prefer KeyPath Bindings Over Closure Bindings

When you need a binding into a model, prefer a KeyPath or subscript binding over a hand-written `Binding(get:set:)` closure. A closure binding allocates a new closure each time `body` runs and cannot be compared, which can trigger unnecessary invalidations.

```swift
// BAD - closure binding: heap allocation each body pass, defeats comparison
let binding = Binding(
    get: { model[scoreFor: player] },
    set: { model[scoreFor: player] = $0 }
)
PlayerScoreRow(player: player, score: binding)

// GOOD - project through a subscript with @Bindable
@Bindable var model = model
PlayerScoreRow(player: player, score: $model[scoreFor: player])
```

If no suitable subscript exists, add one. A labeled subscript reads as a clean projection into the model. Reserve closure bindings for cases where no key path or subscript can express the transform.

For an argumentless projection, use a computed property. A marker-enum subscript (`$model[playback: .isPlaying]`) adds unnecessary ceremony around a property that takes no arguments:

```swift
// AVOID: marker enum dresses up an argumentless projection
fileprivate subscript(playback _: PlaybackProjection) -> Bool {
    get { rate > 0 }
    set { rate = newValue ? 1 : 0 }
}
Toggle("Play", isOn: $model[playback: .isPlaying])

// PREFER: computed property
var isPlaying: Bool {
    get { rate > 0 }
    set { rate = newValue ? 1 : 0 }
}
Toggle("Play", isOn: $model.isPlaying)
```

## @FocusState

See `references/focus-patterns.md` for comprehensive focus management guidance including `@FocusState`, `@FocusedValue`, `.focusable()`, default focus, and common pitfalls.

Always mark `@FocusState` as `private`.

## @StateObject vs @ObservedObject (Legacy - Pre-iOS 17)

**Note**: Always prefer `@Observable` with `@State` for iOS 17+.

The key distinction is **ownership**: use `@StateObject` when the view **creates and owns** the object, and use `@ObservedObject` when the view **receives** it from outside.

```swift
// View creates it → @StateObject
@StateObject private var viewModel = MyViewModel()

// View receives it → @ObservedObject
@ObservedObject var viewModel: MyViewModel
```

**Never** create an `ObservableObject` inline with `@ObservedObject`, because that recreates the instance on every view update.

### @StateObject Instantiation in a View Initializer

Prefer storing the `@StateObject` in the parent view and passing it down. If you must create one in a custom initializer, pass the expression directly to `StateObject(wrappedValue:)` so `@autoclosure` prevents redundant allocations:

```swift
// Inside a View's init(movie:):
// WRONG — assigning to a local first defeats @autoclosure
let vm = MovieDetailsViewModel(movie: movie)
_viewModel = StateObject(wrappedValue: vm)

// CORRECT — inline expression defers creation
_viewModel = StateObject(wrappedValue: MovieDetailsViewModel(movie: movie))
```

**Modern Alternative**: Use `@Observable` with `@State` instead.

## Do Not Store Parent-Owned Inputs as @State

Do not declare a changing parent-owned input as `@State` or `@StateObject`. State accepts an initial value and then remains owned by the child, so SwiftUI ignores subsequent parent updates.

```swift
// WRONG - child ignores parent updates
struct ChildView: View {
    @State var item: Item  // Shows initial value forever!
    var body: some View { Text(item.name) }
}

// CORRECT - child receives updates
struct ChildView: View {
    let item: Item  // Or @Binding if child needs to modify
    var body: some View { Text(item.name) }
}
```

Mark `@State` and `@StateObject` as `private` so they do not appear in a generated initializer. A custom initializer can intentionally seed private, view-owned state once. Make that ownership explicit, and do not expect later argument changes to replace the state. See [SDK 27 `@State` Macro](#sdk-27-state-macro) for initialization diagnostics.

## @Bindable (iOS 17+)

Use `@Bindable` when a view receives an `@Observable` object from outside and needs bindings:

```swift
@Observable
final class UserModel {
    var name = ""
    var email = ""
}

struct ParentView: View {
    @State private var user = UserModel()

    var body: some View {
        EditUserView(user: user)
    }
}

struct EditUserView: View {
    @Bindable var user: UserModel  // Received from parent, needs bindings

    var body: some View {
        Form {
            TextField("Name", text: $user.name)
            TextField("Email", text: $user.email)
        }
    }
}
```

## Passed Value Inputs

Use `let` for read-only values passed from a parent. A view can still observe replacement values with `.onChange`, so the property does not need to be `var`.

```swift
struct ProfileHeader: View {
    let username: String
    let avatarURL: URL

    var body: some View {
        HStack {
            AsyncImage(url: avatarURL)
            Text(username)
        }
    }
}
```

### Pass Only the Fields a View Reads

SwiftUI compares value-type inputs field by field. A child that accepts an entire struct can re-evaluate when any field changes, even if its body displays only one field. Passing a large value can also make comparison walk nested fields and collections.

```swift
// AVOID: unrelated User changes can invalidate AvatarBadge.
struct AvatarBadge: View {
    let user: User

    var body: some View {
        AsyncImage(url: user.avatarURL)
    }
}

// PREFER: the input matches what the view reads.
struct AvatarBadge: View {
    let avatarURL: URL

    var body: some View {
        AsyncImage(url: avatarURL)
    }
}
```

Forwarding a field to a subview counts as reading it, so do not flag a parent that takes `avatarURL` only to pass it to `AvatarBadge`.

This rule primarily applies to value types. Class references compare by identity, and an `@Observable` class additionally tracks the individual properties read during `body`. Compound properties still have broad granularity. Reading one element of an observed array or one field of an observed struct depends on the whole stored property.

## Isolate Side-Effect-Only Dependencies

An `.onChange(of:)` expression reads its value in the enclosing view's body scope. If a dependency exists only to trigger a side effect, every change still re-evaluates that view's body.

For a non-trivial parent, move the dependency and `.onChange` into a focused `ViewModifier`. This gives the side effect its own invalidation boundary:

```swift
private struct CounterSyncModifier: ViewModifier {
    @Environment(\.counter) private var counter
    let model: Model

    func body(content: Content) -> some View {
        content.onChange(of: counter) {
            model.counter = counter
        }
    }
}
```

If the dependency also affects rendering or the parent body is trivial, do not add this indirection. It does not reduce meaningful work.

## Environment

For custom environment values, `@Entry`, focused values, stable defaults, and invalidation costs, consult `references/environment-patterns.md`.

## Decision Flowchart

```
Is this value owned by this view?
├─ YES: Is it a simple value type?
│       ├─ YES → @State private var
│       └─ NO (class):
│           ├─ Use @Observable → @State private var (mark class @MainActor)
│           └─ Legacy ObservableObject → @StateObject private var
│
└─ NO (passed from parent):
    ├─ Does child need to MODIFY it?
    │   ├─ YES → @Binding var
    │   └─ NO: Does child need BINDINGS to its properties?
    │       ├─ YES (@Observable) → @Bindable var
    │       └─ NO: Does child react to changes?
    │           ├─ YES → let + .onChange()
    │           └─ NO → let
    │
    └─ Is it a legacy ObservableObject from parent?
        └─ YES → @ObservedObject var (consider migrating to @Observable)
```

## State Privacy Rules

**Mark all view-owned state as `private`:**

```swift
// Correct - clear what's created vs passed
struct MyView: View {
    // Created by view - private
    @State private var isExpanded = false
    @State private var viewModel = ViewModel()
    @AppStorage("theme") private var theme = "light"
    @Environment(\.colorScheme) private var colorScheme
    
    // Passed from parent - not private
    let title: String
    @Binding var isSelected: Bool
    @Bindable var user: User
    
    var body: some View {
        // ...
    }
}
```

**Why**: This makes dependencies explicit and improves code completion for the generated initializer.

## Avoid Nested ObservableObject

**Note**: This limitation applies only to `ObservableObject`. `@Observable` fully supports nested observed objects.

SwiftUI cannot track changes through nested `ObservableObject` properties. As a workaround, pass the nested object directly to child views as `@ObservedObject`. With `@Observable`, nesting works automatically.

## Key Principles

1. **Always prefer `@Observable` over `ObservableObject`** for new code.
2. **Mark `@Observable` classes with `@MainActor` for thread safety** (unless using default actor isolation).
3. Use `@State` with `@Observable` classes (not `@StateObject`).
4. Use `@Bindable` for injected `@Observable` objects that need bindings.
5. **Always mark `@State` and `@StateObject` as `private`.**
6. Do not store changing parent-owned inputs as `@State` or `@StateObject`; use private state only for intentional child ownership.
7. With `@Observable`, nested objects work automatically; with `ObservableObject`, pass nested objects directly to child views.
8. **Never put `@AppStorage`, `@SceneStorage`, or `@Query` inside `@Observable` classes** — keep them in the `View`. `@Query` does not compile there. `@AppStorage` and `@SceneStorage` need `@ObservationIgnored` to compile, and then silently fail to update views that read them through the model.
9. **Prefer `Equatable` types for frequently written `@Observable` properties** so the generated setter skips redundant invalidations.
10. Pass value-type views only the fields they read.
11. Isolate side-effect-only dependencies when they would invalidate an expensive parent.
12. Follow `references/environment-patterns.md` for custom environment and focused values.
13. **Prefer KeyPath or subscript bindings over closure bindings**; use a computed property, not a marker-enum subscript, for argumentless projections.
14. **Declare a binding you react to as `@Binding`, not a plain `Binding` property**. SwiftUI ignores plain properties.
15. Do not pass a parent `@Observable` plus an index into a row. Pass the element or only the fields the row reads.
