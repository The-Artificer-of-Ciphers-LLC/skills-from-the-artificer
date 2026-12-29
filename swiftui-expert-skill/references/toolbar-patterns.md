# SwiftUI Toolbar Patterns

## Contents

- [Hiding the navigation title](#hiding-the-navigation-title)
- [Customizable toolbars](#customizable-toolbars)
- [System-defined toolbar content](#system-defined-toolbar-content)
- [Search](#search)
- [Transitioning from toolbar controls](#transitioning-from-toolbar-controls)
- [Adaptive vertical bars (iOS 27.1+)](#adaptive-vertical-bars-ios-271)
- [SDK 27 overflow and visibility](#sdk-27-overflow-and-visibility)
- [Minimization, margins, and status bar](#minimization-margins-and-status-bar)
- [Dynamic toolbar content](#dynamic-toolbar-content)

## Hiding the navigation title

Keep a meaningful `.navigationTitle` when you hide its bar display. The screen then stays identifiable in the back button history menu. A custom `ToolbarItem(placement: .title)` does not replace `.navigationTitle` for the text on a subsequent screen's back button. On iOS 18+, use `.toolbar(removing: .title)` instead of an empty title. That modifier hides the system title in `.large`, `.inlineLarge`, or `.inline` display mode and can also hide custom `.principal` content. Omit title removal if that custom content must remain visible. Custom items at `.largeTitle` or `.largeSubtitle` can remain visible; conditionally omit those items when you want them hidden. Do not confuse the `.large` title display mode with the `.largeTitle` item placement. See [navigation title guidance](sheet-navigation-patterns.md#keep-navigation-titles-when-hiding-their-display) for availability, a fallback, and an example.

## Customizable toolbars

Use `.toolbar(id:)` when users must add, remove, or rearrange toolbar content. Give every customizable `ToolbarItem` a stable, unique string ID. Tie IDs to the meaning of the action rather than to a changing array position.

```swift
.toolbar(id: "main-toolbar") {
    ToolbarItem(id: "tag") {
        TagButton()
    }
    ToolbarItem(id: "share") {
        ShareButton()
    }
    ToolbarSpacer(.fixed)  // iOS 26+, macOS 26+
    ToolbarItem(id: "more") {
        MoreButton()
    }
}
```

`toolbar(id:content:)` and `ToolbarItem(id:placement:content:)` support iOS 14+, macOS 11+, tvOS 14+, and watchOS 7+ (visionOS 1+). The `showsByDefault:` overload is soft-deprecated; use `defaultCustomization(.hidden)` (iOS 16+, macOS 13+) instead.

`ToolbarSpacer` separates groups of toolbar content. `ToolbarSpacer(.fixed)` creates a fixed-width gap, and `ToolbarSpacer(.flexible)` expands to push content apart. The initializer also accepts a placement. `ToolbarSpacer` supports iOS 26+ and macOS 26+, and it does not support tvOS, watchOS, or visionOS.

To show or hide one item, apply `hidden(_:)` to the toolbar item instead of the view inside it. An item with a hidden view leaves an empty slot. `ToolbarContent.hidden(_:)` requires iOS 26.4+, macOS 15+, visionOS 26.4+, tvOS 27.2+, or watchOS 27.2+. For older targets, use an `if` statement in the toolbar builder.

## System-defined toolbar content

`DefaultToolbarItem` places a system-defined item, such as search or the sidebar toggle, at a chosen placement. It supports iOS 26+, macOS 26+, tvOS 26+, watchOS 26+, and visionOS 26+.

```swift
.toolbar {
    DefaultToolbarItem(kind: .search, placement: .bottomBar)
    DefaultToolbarItem(kind: .sidebarToggle, placement: .topBarLeading)
}
```

The `.search` kind supports iOS, macOS, and visionOS 26+, and it does not support tvOS or watchOS. The `.sidebarToggle` kind supports every platform that `DefaultToolbarItem` supports.

The `.largeSubtitle` placement supplies content in the subtitle area of a large navigation title. It takes precedence over the value from `navigationSubtitle(_:)`, and it supports iOS 26+ only.

On iOS 26+ and macOS 26+, apply `sharedBackgroundVisibility(.hidden)` to a `ToolbarItem` to exclude it from the shared Liquid Glass background. This modifier does not support tvOS, watchOS, or visionOS. Apply `badge(_:)` to the item view to show an indicator:

```swift
.toolbar {
    ToolbarItem(placement: .topBarTrailing) {
        Button("Notifications", systemImage: "bell") { }
            .badge(unreadCount)
    }
    ToolbarItem(placement: .topBarTrailing) {
        ProfileButton()
    }
    .sharedBackgroundVisibility(.hidden)
}
```

## Search

Use `.searchToolbarBehavior(.minimize)` to opt into a compact, button-like search control that expands when selected. The modifier supports all aligned 26 releases, but `.minimize` supports only iOS and visionOS; use `.automatic` elsewhere.

## Transitioning from toolbar controls

Attach `matchedTransitionSource(id:in:)` to toolbar content that presents another view. Then use a zoom navigation transition with the same ID and namespace in the destination.

```swift
@Namespace private var namespace

.toolbar {
    ToolbarItem(placement: .topBarTrailing) {
        Button("Show details", systemImage: "info") {
            isPresented = true
        }
    }
    .matchedTransitionSource(id: "details", in: namespace)
}
.sheet(isPresented: $isPresented) {
    DetailsView()
        .navigationTransition(.zoom(sourceID: "details", in: namespace))
}
```

The view `matchedTransitionSource(id:in:)` supports iOS 18+, macOS 15+, tvOS 18+, watchOS 11+, and visionOS 2+. Its toolbar-content form supports iOS 26+ and does not support macOS, tvOS, watchOS, or visionOS. The zoom navigation transition supports iOS 18+, tvOS 18+, watchOS 11+, and visionOS 2+, and it does not support macOS.

## Adaptive vertical bars (iOS 27.1+)

Build with Xcode 27.1 or later and attach `.toolbar` content to a system `NavigationStack`, `NavigationSplitView`, or `TabView`. Those containers move eligible controls between horizontal and vertical bars as space and context change. A hand-built bar lacks this behavior. On iPhone Duo, controls appear vertically on the outer display and on the inner display in landscape. The inner display in portrait keeps horizontal bars.

Describe every action with both a title and an icon, even when the visible control is symbol-only. The system needs the title for accessibility, expanded representations, and overflow:

```swift
NavigationStack {
    ContentView()
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button("Close", systemImage: "xmark") { close() }
            }
            ToolbarItem(placement: .topBarPinnedTrailing) {
                Button("Done", systemImage: "checkmark") { finish() }
            }
        }
}
```

Keep semantic placements so ordering remains meaningful on either axis. Place navigation and cancellation actions first, use `.topBarPinnedTrailing` for prominent actions such as Done, and group bottom-bar actions together. Do not position items by reading a physical edge.

SwiftUI infers axis eligibility from the item. A `Button` or `Menu` with a title and an icon can move vertically. Title-only items and custom views, such as a `ProgressView`, stay horizontal. Override that inference only when needed:

```swift
ToolbarItem {
    SelectOrDoneButton()
}
.axisBehavior(.horizontalOnly)

ToolbarItem {
    CompactCompassControl()
}
.axisBehavior(.verticalPreferred)
```

Use `.horizontalOnly` when an item switches between a title and an icon. That prevents the item from jumping between bars. The system hides an item marked `.horizontalOnly` when no horizontal bar exists. Use `.verticalPreferred` only when a custom view has a compact vertical representation; otherwise keep `.automatic`.

For custom presentation details, an iOS 27.1-only view can read `@Environment(\.toolbarVerticalEdge)`. A non-`nil` value gives the edge that the system prefers for a vertical bar, even when no bar is visible. Use this value to select a compact representation, not to add safe-area spacing. Keep the property declaration in an `@available(iOS 27.1, *)` type selected behind `#available`.

When a view combines a toolbar and tab bar, `.toolbarVerticalCompressionBehavior(.prefersToolbarItems)` keeps toolbar actions visible longer, while `.prefersTabBar` favors destinations. The default `.automatic` compresses toolbar items first. Choose based on the primary task, then use the SDK 27 [overflow and visibility](#sdk-27-overflow-and-visibility) APIs to prioritize individual actions. Do not duplicate overflow controls.

Most interfaces must keep automatic vertical behavior. Use `.toolbarVerticalBehavior(.disabled)` only for a narrow exception, such as a non-scrolling, full-width interface or a sheet with only Close. Make the choice once per screen, and do not toggle it as state changes. To hide the bars, use `toolbarVisibility(_:for:)`. All vertical-bar APIs require iOS 27.1; preserve the ordinary system toolbar as the earlier-OS fallback.

## SDK 27 overflow and visibility

When toolbar content does not fit, the system can move lower-priority items into an overflow menu. `visibilityPriority(_:)` supports iOS 27+, macOS 26.1+, watchOS 27+, tvOS 27+, and visionOS 27+. `.automatic` supports every supported platform, while `.low` and `.high` support only iOS and macOS. `ToolbarItemVisibilityPriority(higherThan:)` and `(lowerThan:)` support iOS 27+ and macOS 27+.

```swift
.toolbar {
    ToolbarItemGroup {
        UndoButton()
        RedoButton()
    }
    .visibilityPriority(.high)
}
```

`ToolbarOverflowMenu` is toolbar content whose children always appear in the overflow menu. The `View.toolbarOverflowMenu { ... }` modifier provides the same behavior outside a toolbar builder. Both support iOS 27+ and visionOS 27+ only, and the type and modifier use different syntaxes:

```swift
.toolbar {
    ToolbarOverflowMenu {
        ExportButton()
        ClearButton()
    }
}

content
    .toolbarOverflowMenu {
        ExportButton()
        ClearButton()
    }
```

`.topBarPinnedTrailing` keeps a `ToolbarItem` at the trailing edge and out of the overflow menu. An active search that leaves too little room is the only exception. `.topBarPinnedTrailing` supports iOS 27+ and visionOS 27+ only.

For deployment targets below SDK 27, prefer one availability check around the toolbar content when you use these APIs:

```swift
.toolbar {
    if #available(iOS 27, *) {
        ToolbarItem(placement: .topBarPinnedTrailing) {
            ShareButton()
        }
        ToolbarOverflowMenu {
            ExportButton()
        }
    } else {
        ToolbarItem {
            ShareButton()
        }
    }
}
```

## Minimization, margins, and status bar

`toolbarMinimizationBehavior(_:for:)`, `toolbarMinimizationSafeAreaAdjustment(_:for:)`, and `toolbarMinimizationRestoration(_:for:)` support all Apple platforms in SDK 27. Only `.navigationBar` is a supported placement. The behavior cases `.onScrollDown`, `.onScrollUp`, and `.never` and the safe-area cases `.enabled` and `.disabled` support iOS, iPadOS, and Mac Catalyst only. Use `.automatic` in cross-platform code. By default, a minimized bar returns when users scroll in the opposite direction. `.toolbarMinimizationRestoration(.atScrollEdge, for: .navigationBar)` waits for the scroll edge (iOS only, and only with `.onScrollDown`). `toolbarMinimizeBehavior` existed in early Xcode 27 betas and does not exist in the released SDK.

```swift
ScrollView {
    Content()
}
.toolbarMinimizationBehavior(.onScrollDown, for: .navigationBar)
.toolbarMinimizationSafeAreaAdjustment(.automatic, for: .navigationBar)
```

`contentMarginsRemoved(_:)` removes the system margins around toolbar content. It supports iOS 27+, macOS 27+, tvOS 27+, watchOS 27+, and visionOS 27+.

On iOS 27+, pass `ToolbarPlacement.statusBar` to `toolbarVisibility(_:for:)` to control status-bar visibility. It is iOS-only; keep `statusBarHidden(_:)` in an earlier deployment fallback, and do not suggest a replacement on visionOS. `toolbarColorScheme(_:for: .statusBar)` sets the preferred color scheme of the status bar.

```swift
.toolbarVisibility(.hidden, for: .statusBar)
```

## Dynamic toolbar content

`ForEach` conforms to `ToolbarContent` when built with the SDK 27 toolchain and back-deploys to iOS 16+, macOS 13+, watchOS 9+, tvOS 16+, and visionOS 1+. Give the collection elements stable identity. `EmptyView` as toolbar content requires iOS 27+, macOS 27+, tvOS 27+, watchOS 27+, and visionOS 27+.

```swift
.toolbar {
    ForEach(actions) { action in
        ToolbarItem {
            Button(action.title) {
                action.perform()
            }
        }
    }
}
```

For broader Liquid Glass styling, see [liquid-glass.md](liquid-glass.md). For macOS window and toolbar concerns, keep platform-specific guidance in the macOS references.
