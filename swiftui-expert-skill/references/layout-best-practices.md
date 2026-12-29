# SwiftUI Layout Best Practices Reference

## Contents

- [Relative Layout Over Constants](#relative-layout-over-constants)
- [Context-Agnostic Views](#context-agnostic-views)
- [Adaptive and Resizable Interfaces](#adaptive-and-resizable-interfaces)
- [Adaptive Safe Areas](#adaptive-safe-areas)
- [Two-Column Reflow for Card Screens](#two-column-reflow-for-card-screens)
- [Two-Region Arrangements (iOS 27.1+)](#two-region-arrangements-ios-271)
- [Reserved Regions (iOS 27.1+)](#reserved-regions-ios-271)
- [Own Your Container](#own-your-container)
- [Layout Performance](#layout-performance)
- [View Logic and Testability](#view-logic-and-testability)
- [Full-Width Views](#full-width-views)
- [Action Handlers](#action-handlers)
- [Summary Checklist](#summary-checklist)

## Relative Layout Over Constants

**Use dynamic layout calculations instead of hard-coded values.**

```swift
// Good - relative to actual layout
GeometryReader { geometry in
    VStack {
        HeaderView()
            .frame(height: geometry.size.height * 0.2)
        ContentView()
    }
}

// Avoid - magic numbers that don't adapt
VStack {
    HeaderView()
        .frame(height: 150)  // Doesn't adapt to different screens
    ContentView()
}
```

**Rationale**: Hard-coded values do not adapt to different screen sizes, orientations, or dynamic content such as status bars during phone calls.

Avoid fixed frames that match one device (for example, `.frame(width: 390, height: 844)`) and hard-coded safe-area insets. Both break when the window resizes.

## Context-Agnostic Views

**Design views to work in any context.** Never assume a presentation style or screen size.

```swift
// Good - adapts to given space
struct ProfileCard: View {
    let user: User
    
    var body: some View {
        VStack {
            Image(user.avatar)
                .resizable()
                .aspectRatio(contentMode: .fit)
            Text(user.name)
            Spacer()
        }
        .padding()
    }
}

// Avoid - assumes full screen
struct ProfileCard: View {
    let user: User
    
    var body: some View {
        VStack {
            Image(user.avatar)
                .frame(width: UIScreen.main.bounds.width)  // Wrong!
            Text(user.name)
        }
    }
}
```

**Rationale**: Views must work as full screens, modals, sheets, popovers, or embedded content.

## Adaptive and Resizable Interfaces

Size views from the **proposed size**, not from a fixed screen or orientation. Prefer `@Environment(\.horizontalSizeClass)`, `verticalSizeClass`, `ViewThatFits`, and `AnyLayout` when you choose a layout variant. Avoid `UIScreen.main`, `UIScreen.main.bounds`, and portrait or landscape assumptions. Those values do not track the space offered to the view in split view, Stage Manager, windows, or sheets.

```swift
struct AdaptiveStack<Content: View>: View {
    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    @ViewBuilder let content: Content

    var body: some View {
        let layout = horizontalSizeClass == .compact
            ? AnyLayout(VStackLayout())
            : AnyLayout(HStackLayout())
        layout { content }
    }
}
```

Use `ViewThatFits` when a compact alternative should replace a layout that overflows the proposal. Do not branch layout on device orientation or a cached screen size.

Use size classes to choose *what* to show, such as fewer or more columns. Use the proposed size, `containerRelativeFrame`, or `GeometryReader` to determine *how big* to draw an element. If a layout decision only changes at a breakpoint, prefer `onChange(of: horizontalSizeClass)` over `onChange(of: geometry.size)`. The `geometry.size` observer fires on every resize step.

Avoid branching on a size class between two containers that already adapt on their own, such as `TabView` and `NavigationSplitView`. Swapping the container changes view identity during a resize and discards navigation state and collapse animations. Branch only when the two layouts are genuinely different. Let `NavigationSplitView` and toolbar overflow handle compact-to-regular transitions. For `TabView`, see [Tab Bar and Sidebar](sheet-navigation-patterns.md#tab-bar-and-sidebar-ios-27).

At wide sizes, consider capping the width of long-form text with `.frame(maxWidth:)` so line lengths stay readable.

Read `@Environment(\.horizontalSizeClass)` or `@Environment(\.verticalSizeClass)` in the `View` or `ViewModifier` nearest the layout decision. Do not cache a size class in an `App`, `Scene`, model, or view model. Those objects do not own the current proposal of the view and can become stale during resizing. Move the decision into the view. If non-view code genuinely needs the value, pass the current value at the point of use.

At a representable boundary, use `context.environment.horizontalSizeClass` or `context.environment.verticalSizeClass` in `makeUIView`, `updateUIView`, and the corresponding view-controller methods. This carries the SwiftUI layout context into the bridge without process-global state.

Classify an idiom check before replacing it. Use a size class only when the underlying question is available width or height. A genuine platform, device-idiom, or product-capability decision is not equivalent to a size-class decision. SwiftUI exposes no user-interface-idiom environment value. Preserve that distinction instead of inventing a size-class mapping or encouraging a global idiom read for ordinary layout.

## Adaptive Safe Areas

Make layout decisions from the size that SwiftUI proposes to the view. Flag code that subtracts the safe-area insets of a `GeometryProxy` from its size. Also flag code that reapplies those insets as padding inside the reporting view. `GeometryProxy.size` already describes the offered content region, so reapplying insets double-counts space that SwiftUI reserved. Reading insets for diagnostics or passing geometry to a container with a different proposal is not a bug. The bug is applying the same inset twice.

Choose the safe-area modifier by content:

- Use `safeAreaBar(edge:)` for bar content on iOS 26 and aligned releases. It reserves space and supplies bar appearance and scroll-edge behavior. Use `safeAreaInset(edge:)` as the fallback for older targets.
- Use `safeAreaInset(edge:)` for other controls or content that should occupy an inset region.
- If interactive bar content in a `ZStack` or overlay covers scrolling or other content, move the bar to `safeAreaBar(edge:)` so SwiftUI reserves its space. Do not apply this replacement to a full-bleed background, gradient, artwork layer, or scrim.
- Use `safeAreaPadding` only for an intentional fixed design margin measured inward from the safe area. It does not read or track the current inset. Do not replace a hard-coded stand-in for a bar or device inset with `safeAreaPadding`. Remove the stand-in and let safe-area layout reserve the space.
- On iOS 27.1+, use `contentMargins(for: .container, edges:)` to align a custom view with the margins of its container instead of a hard-coded inset. Read the value with `GeometryProxy.contentMargins(for:edges:)` when the view draws its own content.
- Scope `ignoresSafeArea(_:edges:)` to only the intended edges. Ignoring all edges is appropriate for a truly full-bleed visual layer such as a background or scrim, not for readable or interactive content.

Avoid `GeometryReader` when its only purpose is to read and reapply safe-area insets. Prefer `safeAreaBar`, `safeAreaInset`, or an intentional fixed `safeAreaPadding` because they express placement without manually carrying inset values.

For vertical toolbar behavior, including `toolbarVerticalEdge`, see [toolbar-patterns.md](toolbar-patterns.md).

## Two-Column Reflow for Card Screens

Apple iPhone Duo guidance recommends letting the existing layout expand into the available space. Prefer an even number of columns in a grid so content divides cleanly at the fold ([HIG](https://developer.apple.com/design/human-interface-guidelines/designing-for-iphone-duo)). For a scrolling card screen whose cards look stretched at regular width, reflow into two columns. Write a custom `Layout` that reads each child column from a `LayoutValueKey` set through a small `.column(_:)` modifier. Children without a column span the full width.

- When the cards own `@State`, choose between the custom layout and `VStackLayout` through `AnyLayout`. This preserves state during resizing (see [Adaptive and Resizable Interfaces](#adaptive-and-resizable-interfaces)). A plain branch recreates the cards, works when state lives above them, and keeps a compact `LazyVStack`.
- For differently sized cards, assign columns explicitly (masonry). For uniform cards, use a row-major grid that proposes the tallest height of the row to both cells. Make the card surface opt in with `frame(maxHeight: .infinity)` before the background.
- Keep reading and VoiceOver order equal to the single-column order, and keep accessibility Dynamic Type sizes in one column.
- Each column is narrower than the compact screen, so grids nested inside may need fewer columns.
- With default `MainActor` isolation, mark `LayoutValueKey` types and helpers called from `Layout` methods as `nonisolated` if the compiler reports isolated-conformance errors.

## Two-Region Arrangements (iOS 27.1+)

`ArrangementView` is a layout container for a primary and secondary view. Prefer the system adaptive navigation and presentation containers when they already express the interface. Use an arrangement for an existing custom two-region layout that would otherwise use an `HStack`, `VStack`, or `ZStack`:

- `.split` fits a main/detail or peer relationship where neither region should obscure the other.
- `.overlay` fits a foreground/background relationship where temporary overlap is acceptable.

```swift
struct AdaptivePlayer: View {
    var body: some View {
        if #available(iOS 27.1, *) {
            ArrangementView {
                PlayerView()
            } secondary: {
                UpNextView()
            }
            .arrangementViewStyle(.split)
        } else {
            ViewThatFits {
                HStack {
                    PlayerView()
                    UpNextView()
                }
                VStack {
                    PlayerView()
                    UpNextView()
                }
            }
        }
    }
}
```

Both split and overlay styles accept `axes(_:)`. Leave the axes unconstrained when either orientation is valid. On an omitted axis, the arrangement shows only the primary view, so restrict the set only when the secondary view may disappear. A split also shows only the primary view on a closed iPhone Duo in landscape. A split puts the primary view leading or on top. An overlay puts the primary view above the secondary view, and moves it to the trailing or bottom side when the device folds. Keep the earlier-OS fallback equivalent in hierarchy and functionality.

Apple documentation specifies avoiding these nesting combinations:

- Do not put `NavigationSplitView` or `TabView` inside `ArrangementView`, or `ArrangementView` inside `NavigationSplitView`.
- Do not put `ArrangementView` inside `List`, `ScrollView`, a grid, or another layout container.

An arrangement supplies layout, not navigation infrastructure. Keep it inside a `NavigationStack` when the arranged content needs stack navigation. Each region handles its own scrolling.

Apple favors small adjustments over rearrangement. Switching between an arrangement and a different layout rebuilds the regions and drops state such as playback or slider position. Consider keeping one arranged branch on the flat inner display (chosen by size classes) and varying only the split axis. Own any state that must survive above the branch. Use accessibility sort priorities when the arranged visual order differs from the logical order.

Tuning modifiers (iOS 27.1+): `splitArrangementLayoutRatio`, `splitArrangementLayoutSize`, `splitArrangementFixedLayoutSize`, and `overlayArrangementEdge`. Read `@Environment(\.splitArrangementAxis)` and `@Environment(\.overlayArrangementZIndex)` for the current axis and z-index.

## Reserved Regions (iOS 27.1+)

Start with system containers and presentations because they already adapt around relevant system UI and hardware regions. Query `GeometryProxy.reservedRegions(kind:options:layoutDirectionBehavior:)` only for custom edge-to-edge UI or manually laid-out controls that cannot use those containers.

```swift
GeometryReader { proxy in
    let divisions = proxy.reservedRegions(kind: .division)
    let occlusions = proxy.reservedRegions(kind: .occlusion)

    CustomCanvas(
        divisionFrames: divisions.map(\.frame),
        occlusionFrames: occlusions.map(\.frame)
    )
}
```

A `.division` region separates the bounds of the view into usable areas. Use it to move or resize a coherent element into one area rather than spanning the divider. An `.occlusion` region covers a smaller frame within the bounds. Keep important visible or interactive content out of that frame. Each `ReservedRegion` also exposes `margins` and `isActive`. The `frame` already includes the margins, so do not add them again.

A default query returns only active regions. On iPhone Duo, the fold is active only while the device is partially open, and the inner camera only while it is in use. Pass `options: .includeInactive` when a decision needs to know that a region exists while inactive:

```swift
let possibleDivisions = proxy.reservedRegions(
    kind: .division,
    options: .includeInactive
)
```

Do not treat an inactive region as a current obstruction. Inspect `isActive` before displacement. An inactive region still has a frame. You can leave room for it to avoid a jump when it becomes active.

### Sizing a custom layout around a fold

To put a gutter over a fold (for example, in [Two-Column Reflow for Card Screens](#two-column-reflow-for-card-screens)), call `onGeometryChange` on the laid-out view. This ensures the region frame shares its coordinate space. Store the result in `@State`. The transform closure is `@Sendable` and must return `Equatable & Sendable` values (`nonisolated` under default `MainActor` isolation).

- Keep only vertical divisions (`height > width`) for column layouts. A horizontal fold through scrolling content needs no displacement.
- Query with `.includeInactive` so columns do not jump while folding. Fall back to an even split when there is no usable frame, and widen the gutter only while `isActive`.
- For grids, Apple recommends an even column count. While the fold is active, size each side separately (margins can be asymmetric). Let the trailing edge of the last leading column cover the fold.

The `layoutDirectionBehavior` parameter of the query defaults to `.mirrors`, so directional geometry follows right-to-left layout. Preserve that default for interface content. Override it only when coordinates intentionally represent physical hardware placement rather than leading or trailing UI, and keep the reason explicit.

These APIs require Xcode 27.1 or later and iOS 27.1 at runtime. Put declarations that name the new types in an `@available(iOS 27.1, *)` scope and select them with `#available`. Keep a safe-area or ordinary adaptive-layout fallback for earlier systems.

## Own Your Container

**Custom views should own static containers, not lazy or repeatable ones.**

```swift
// Good - owns static container
struct HeaderView: View {
    var body: some View {
        HStack {
            Image(systemName: "star")
            Text("Title")
            Spacer()
        }
    }
}

// Avoid - missing container
struct HeaderView: View {
    var body: some View {
        Image(systemName: "star")
        Text("Title")
        // Caller must wrap in HStack
    }
}

// Good - caller owns lazy container
struct FeedView: View {
    let items: [Item]
    
    var body: some View {
        LazyVStack {
            ForEach(items) { item in
                ItemRow(item: item)
            }
        }
    }
}
```

## Layout Performance

### Avoid Layout Thrash

**Minimize deep view hierarchies and excessive layout dependencies.**

```swift
// Bad - deep nesting, excessive layout passes
VStack {
    HStack {
        VStack {
            HStack {
                VStack {
                    Text("Deep")
                }
            }
        }
    }
}

// Good - flatter hierarchy
VStack {
    Text("Shallow")
    Text("Structure")
}
```

**Avoid excessive `GeometryReader` and preference chains:**

```swift
// Bad - multiple geometry readers cause layout thrash
GeometryReader { outerGeometry in
    VStack {
        GeometryReader { innerGeometry in
            // Layout recalculates multiple times
        }
    }
}

// Good - single geometry reader or use alternatives (iOS 17+)
Image("hero")
    .resizable()
    .containerRelativeFrame(.horizontal) { width, _ in
        width * 0.8
    }
```

**Gate frequent geometry updates:**

```swift
// Bad - updates on every pixel change
.onPreferenceChange(ViewSizeKey.self) { size in
    currentSize = size
}

// Good - gate by threshold
.onPreferenceChange(ViewSizeKey.self) { size in
    let difference = abs(size.width - currentSize.width)
    if difference > 10 {  // Only update if significant change
        currentSize = size
    }
}
```

## View Logic and Testability

### Keep Business Logic in Services and Models

**Keep business logic in services and models, not in views.** Views should stay simple and declarative, orchestrating UI state rather than implementing business rules. This makes logic independently testable without requiring view instantiation.

> **iOS 17+**: Use `@Observable` with `@State`.

```swift
@Observable
final class AuthService {
    var email = ""
    var password = ""
    var isValid: Bool {
        !email.isEmpty && password.count >= 8
    }

    func login() async throws {
        // Business logic here — testable without the view
    }
}

struct LoginView: View {
    @State private var authService = AuthService()

    var body: some View {
        Form {
            TextField("Email", text: $authService.email)
            SecureField("Password", text: $authService.password)
            Button("Login") {
                Task {
                    try? await authService.login()
                }
            }
            .disabled(!authService.isValid)
        }
    }
}
```

For iOS 16 and earlier, use `ObservableObject` with `@StateObject`. See `state-management.md` for the legacy pattern.

Avoid embedding business logic directly in view closures (for example, validation checks inside a `Button` action). That pattern makes logic untestable without view instantiation.

**Note**: This rule makes business logic testable rather than enforcing a specific architecture. Keep logic outside views where tests can run independently.

## Full-Width Views

**When a single view needs to fill the available width, use `.frame(maxWidth: .infinity, alignment:)` instead of wrapping it in a stack with a `Spacer`.**

```swift
// Good - frame modifier
Text("Hello")
    .frame(maxWidth: .infinity, alignment: .leading)

// Avoid - unnecessary stack and spacer
HStack {
    Text("Hello")
    Spacer()
}
```

**Rationale**: `.frame(maxWidth:alignment:)` is a single modifier that clearly communicates intent. Wrapping in an `HStack` with a `Spacer` adds an extra container to the view hierarchy for no benefit.

## Action Handlers

**Separate layout from logic.** View bodies should reference action methods rather than containing inline logic.

```swift
// Good - action references method
Button("Publish Project", action: publishService.handlePublish)

// Avoid - multi-line logic in closure
Button("Publish Project") {
    isLoading = true
    apiService.publish(project) { result in /* ... */ }
}
```

## Summary Checklist

- [ ] Use relative layout over hard-coded constants
- [ ] Ensure views work in any context without assuming screen size
- [ ] Adapt with proposed size, size classes, `ViewThatFits`, or `AnyLayout`, not `UIScreen.main` or orientation
- [ ] Read size classes nearest the consuming view or from representable context, not from app or model state
- [ ] Use size classes for available-space decisions, not genuine idiom or product-capability decisions
- [ ] Avoid device-sized fixed frames and hard-coded safe-area insets
- [ ] Observe the size class for breakpoint decisions, not every `geometry.size` change, and do not swap self-adapting containers by branch
- [ ] Use `safeAreaBar` with an availability fallback for bar content, and `safeAreaInset` for other inset content
- [ ] Move overlay bars that cover content to `safeAreaBar`, while keeping full-bleed visual layers as overlays or backgrounds
- [ ] Use `safeAreaPadding` only for a fixed design margin, not as a stand-in for a dynamic inset
- [ ] Limit `ignoresSafeArea` to intended edges unless the layer is truly full-bleed
- [ ] Do not use `GeometryReader` solely to read and reapply safe-area insets
- [ ] Use `ArrangementView` for a two-region layout with an earlier-OS fallback, and avoid unsupported container nesting
- [ ] Prefer system containers before custom `reservedRegions` handling
- [ ] Distinguish `.division` from `.occlusion` in reserved-region queries, and use `.includeInactive` intentionally
- [ ] Preserve RTL mirroring in directional reserved-region geometry unless physical coordinates are explicitly required
- [ ] Ensure custom views own static containers
- [ ] Avoid deep view hierarchies that cause layout thrash
- [ ] Gate frequent geometry updates by thresholds
- [ ] Keep business logic in services and models, not in views
- [ ] Reference methods in action handlers instead of inline logic
- [ ] Use `.frame(maxWidth: .infinity, alignment:)` for full-width views instead of `HStack` and `Spacer`
- [ ] Avoid excessive `GeometryReader` usage
- [ ] Use `containerRelativeFrame()` when appropriate
