---
name: mobile-ios-design
description: Apply iOS Human Interface Guidelines and SwiftUI patterns to build native iOS apps. Use this skill when you design iOS interfaces, implement SwiftUI views, or check Apple design principles.
---

# iOS Mobile Design

Apply iOS Human Interface Guidelines (HIG) and SwiftUI patterns to build native iOS applications for Apple platforms.

## When to Use This Skill

- Designing iOS application interfaces that follow Apple HIG
- Building SwiftUI views and layouts
- Implementing iOS navigation patterns (`NavigationStack`, `TabView`, sheets)
- Creating adaptive layouts for iPhone, iPhone Duo, and iPad
- Using SF Symbols and system typography
- Building accessible iOS interfaces
- Implementing iOS gestures and interactions
- Designing for Dynamic Type and Dark Mode
- Updating older SwiftUI screens to Liquid Glass and the iOS 27 SDK

## Best Practices

1. **Use Semantic Colors**: Always use `.primary`, `.secondary`, and `.background` for automatic light and dark mode support.
2. **Use SF Symbols**: Use system symbols for consistency and scaling, and give each symbol a text label.
3. **Support Dynamic Type**: Use semantic fonts such as `.body` and `.headline` instead of fixed sizes.
4. **Add Accessibility**: Use real `Button` and `Label` views first. Add `.accessibilityLabel()` when text is missing. Add `.accessibilityHint()` when the result is not obvious.
5. **Use Safe Areas**: Pin bars with `safeAreaInset` or `safeAreaBar`, and avoid hardcoded padding at screen edges.
6. **Implement State Restoration**: Use `@SceneStorage` to preserve user state.
7. **Support Resizing**: Lay out views by size class and available space, not by device type or orientation.
8. **Test on a Device**: The simulator does not capture the full haptic and performance experience.
9. **Let the System Draw Bars**: Standard bars, sheets, and controls use Liquid Glass automatically. Remove custom bar backgrounds.

## Common Issues

- **Layout Breaking**: Use `.fixedSize()` sparingly, and prefer flexible layouts.
- **Performance Issues**: Use `LazyVStack` or `LazyHStack` for long scrolling lists.
- **Navigation Bugs**: Ensure `NavigationLink` values conform to `Hashable`.
- **Dark Mode Problems**: Avoid hardcoded colors, and use semantic or asset catalog colors.
- **Accessibility Failures**: Test the application with VoiceOver enabled.
- **Memory Leaks**: Check closures for strong reference cycles.

## Versions and SDK Requirements

Xcode 27.3 and iOS 27.3 are the current versions. Samples in this guide work back to iOS 17 unless a heading or comment states otherwise. Newer APIs use `if #available` checks.

Building with the iOS 27 SDK adds these requirements:

- **Launch screen**: `Info.plist` must include `UILaunchScreen`, `UILaunchScreens`, `UILaunchStoryboardName`, or `UILaunchStoryboards`. App Store Connect rejects builds without one.
- **Scene life cycle**: The application must use scenes, or it fails to launch. A SwiftUI `App` already uses scenes. A UIKit application delegate that owns the window must migrate to scenes.
- **Resizing**: iPhone applications resize in iPhone Mirroring, on iPad, and on iPhone Duo. `UIRequiresFullScreen` no longer disables resizing.
- **Liquid Glass**: Standard components use Liquid Glass automatically on iOS 26 and later. On iOS 17 and iOS 18, the same code keeps the older appearance.
- **iPhone Duo**: Build with Xcode 27.1 or later to fill both displays and get vertical bars.

## Core Concepts

### 1. Human Interface Guidelines Principles

The current Apple design principles are purpose, agency, responsibility, familiarity, flexibility, simplicity, craft, and delight. In practice:

- **Familiarity**: Use standard components and patterns, and keep behavior consistent across screens.
- **Agency**: Let users skip, go back, undo, and leave a flow.
- **Flexibility**: Support every text size, appearance, window size, and input method.
- **Simplicity**: Show only what the task needs, with a clear hierarchy.

**Platform Considerations:**

- **iOS**: Touch-first interface where users switch between portrait and landscape, and windows can resize.
- **iPhone Duo**: Compact width on the outer display, regular width and height inside, a fold in the middle, and side bars in some poses.
- **iPadOS**: Larger canvas, freely resized windows, pointer and keyboard support, and a menu bar.
- **visionOS**: Spatial computing with eye and hand input.

### 2. SwiftUI Layout System

**Stack-Based Layouts:**

```swift
// Vertical stack with alignment
VStack(alignment: .leading, spacing: 12) {
    Text("Title")
        .font(.headline)
    Text("Subtitle")
        .font(.subheadline)
        .foregroundStyle(.secondary)
}

// Horizontal stack with flexible spacing
HStack {
    Image(systemName: "star.fill")
    Text("Featured")
    Spacer()
    Button("View All") { }
}
```

**Grid Layouts:**

```swift
// Adaptive grid that fills available width
LazyVGrid(columns: [
    GridItem(.adaptive(minimum: 150, maximum: 200))
], spacing: 16) {
    ForEach(items) { item in
        ItemCard(item: item)
    }
}

// Fixed column grid
LazyVGrid(columns: [
    GridItem(.flexible()),
    GridItem(.flexible()),
    GridItem(.flexible())
], spacing: 12) {
    ForEach(items) { item in
        ItemThumbnail(item: item)
    }
}
```

### 3. Navigation Patterns

**NavigationStack (iOS 16+):**

```swift
struct ContentView: View {
    @State private var path = NavigationPath()

    var body: some View {
        NavigationStack(path: $path) {
            List(items) { item in
                NavigationLink(value: item) {
                    ItemRow(item: item)
                }
            }
            .navigationTitle("Items")
            .navigationDestination(for: Item.self) { item in
                ItemDetailView(item: item)
            }
        }
    }
}
```

**TabView (iOS 18+):**

```swift
struct MainTabView: View {
    enum AppTab: Hashable { case home, profile, search }

    @State private var selectedTab: AppTab = .home

    var body: some View {
        TabView(selection: $selectedTab) {
            Tab("Home", systemImage: "house", value: .home) {
                HomeView()
            }

            Tab("Profile", systemImage: "person", value: .profile) {
                ProfileView()
            }

            // The search role supplies the label and icon and puts the tab at the trailing end.
            Tab(value: .search, role: .search) {
                SearchView()
            }
        }
    }
}
```

For iOS 17, use `tabItem` and `tag`. See `references/ios-navigation.md`.

### 4. System Integration

**SF Symbols:**

```swift
// Basic symbol
Image(systemName: "heart.fill")
    .foregroundStyle(.red)

// Symbol with rendering mode
Image(systemName: "cloud.sun.fill")
    .symbolRenderingMode(.multicolor)

// Variable symbol (iOS 16+)
Image(systemName: "speaker.wave.3.fill", variableValue: volume)

// Symbol effect (iOS 17+)
Image(systemName: "bell.fill")
    .symbolEffect(.bounce, value: notificationCount)
```

**Dynamic Type:**

```swift
// Use semantic fonts
Text("Headline")
    .font(.headline)

Text("Body text that scales with user preferences")
    .font(.body)

// Custom font that respects Dynamic Type
Text("Custom")
    .font(.custom("Avenir", size: 17, relativeTo: .body))
```

### 5. Visual Design

**Liquid Glass (iOS 26+):**

Liquid Glass belongs to controls and navigation that float above content. Do not apply it to content such as cards or list rows. Use it sparingly on custom controls.

```swift
struct FloatingAddButton: View {
    let action: () -> Void

    var body: some View {
        if #available(iOS 26.0, *) {
            Button("Add", systemImage: "plus", action: action)
                .labelStyle(.iconOnly)
                .buttonStyle(.glassProminent)
                .controlSize(.large)
        } else {
            Button("Add", systemImage: "plus", action: action)
                .labelStyle(.iconOnly)
                .buttonStyle(.borderedProminent)
                .controlSize(.large)
        }
    }
}
```

For custom shapes, use `.glassEffect(.regular.interactive(), in: .capsule)` and wrap neighboring glass views in a `GlassEffectContainer`.

**Colors and Materials:**

```swift
// Semantic colors that adapt to light/dark mode
Text("Primary")
    .foregroundStyle(.primary)
Text("Secondary")
    .foregroundStyle(.secondary)

// Standard materials separate elements within the content layer
Text("Caption over a photo")
    .padding()
    .background(.regularMaterial, in: .rect(cornerRadius: 12))
```

**Shadows and Depth:**

```swift
// Content card. A filled background reads in both appearances; a shadow alone vanishes in Dark Mode.
RoundedRectangle(cornerRadius: 16)
    .fill(Color(uiColor: .secondarySystemGroupedBackground))
    .shadow(color: .black.opacity(0.1), radius: 8, y: 4)
```

Do not add shadows to bars, sheets, or glass controls. The system draws their depth.

## Quick Start Component

```swift
import SwiftUI

struct FeatureCard: View {
    let title: String
    let description: String
    let systemImage: String

    @ScaledMetric private var iconSize = 44.0

    var body: some View {
        HStack(spacing: 16) {
            Image(systemName: systemImage)
                .font(.title2)
                .foregroundStyle(.tint)
                .frame(width: iconSize, height: iconSize)
                .background(.tint.opacity(0.1), in: .circle)
                .accessibilityHidden(true)

            VStack(alignment: .leading, spacing: 4) {
                Text(title)
                    .font(.headline)
                Text(description)
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
            }

            Spacer()

            Image(systemName: "chevron.forward")
                .foregroundStyle(.tertiary)
                .accessibilityHidden(true)
        }
        .padding()
        .background(Color(uiColor: .secondarySystemGroupedBackground), in: .rect(cornerRadius: 12))
    }
}

#Preview {
    // Wrap the card in a control so it is reachable with VoiceOver and Voice Control.
    Button { } label: {
        FeatureCard(
            title: "Offline Maps",
            description: "Download an area before you travel.",
            systemImage: "map"
        )
    }
    .buttonStyle(.plain)
    .padding()
}
```

## References

Each reference file opens with a contents list. Read only the section you need:

- [`references/hig-patterns.md`](references/hig-patterns.md): layout and spacing, resizing and iPhone Duo, typography, color, navigation, toolbars, menus, feedback, accessibility, and error UI
- [`references/ios-navigation.md`](references/ios-navigation.md): `NavigationStack`, `NavigationSplitView`, sheets, tabs, deep linking, coordinator pattern, and transitions
- [`references/swiftui-components.md`](references/swiftui-components.md): lists, forms, buttons, sheets, loading states, async content, animations, and gestures

## Resources

- [Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/)
- [SwiftUI Documentation](https://developer.apple.com/documentation/swiftui)
- [SF Symbols App](https://developer.apple.com/sf-symbols/)
- [WWDC SwiftUI Sessions](https://developer.apple.com/videos/swiftui/)
