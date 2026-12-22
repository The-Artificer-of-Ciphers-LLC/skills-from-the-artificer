# iOS Human Interface Guidelines Patterns

## Contents

- [Layout and Spacing](#layout-and-spacing)
- [Resizing and iPhone Duo](#resizing-and-iphone-duo)
- [Typography Hierarchy](#typography-hierarchy)
- [Color System](#color-system)
- [Navigation Patterns](#navigation-patterns)
- [Toolbar Patterns](#toolbar-patterns)
- [Menu Patterns](#menu-patterns)
- [Feedback Patterns](#feedback-patterns)
- [Accessibility](#accessibility)
- [Error Handling UI](#error-handling-ui)

## Layout and Spacing

### Standard Margins and Padding

Apple gives no fixed margin for iOS. The system picks margins from the device, size class and presentation, so ask for the default instead of typing 16.

```swift
extension View {
    /// Aligns custom content with the margins of its container.
    @ViewBuilder
    func containerMargins() -> some View {
        if #available(iOS 27.1, *) {
            contentMargins(for: .container, edges: .horizontal)
        } else {
            padding(.horizontal) // System default amount
        }
    }
}
```

- `List`, `Form` and navigation titles already use the right margins. Leave their insets alone.
- Use `contentMargins(.horizontal, 24, for: .scrollContent)` (iOS 17+) to inset scroll content without clipping it or moving the scroll indicators.
- Give a control a hit area of at least 44x44 points. Apple's stated minimum size for a control is 28x28.
- Leave about 12 points around controls that have a bezel and about 24 around those that do not.
- On iOS 27.1 and later a plain `UIView` has zero layout margins. In UIKit code, set `preservesSuperviewLayoutMargins` to inherit the view controller's margins.

### Safe Area Handling

```swift
struct SafeAreaAwareView: View {
    var body: some View {
        ScrollView {
            LazyVStack(spacing: 16) {
                ForEach(items) { item in
                    ItemRow(item: item)
                }
            }
            .padding(.horizontal)
        }
        .bottomActionBar {
            HStack {
                Button("Cancel", role: .cancel) { }
                    .buttonStyle(.bordered)
                Spacer()
                Button("Confirm") { }
                    .buttonStyle(.borderedProminent)
            }
            .padding()
        }
    }
}

extension View {
    /// `safeAreaBar` adds the system scroll edge effect on iOS 26, so it needs no background.
    @ViewBuilder
    func bottomActionBar(@ViewBuilder content: () -> some View) -> some View {
        if #available(iOS 26.0, *) {
            safeAreaBar(edge: .bottom, content: content)
        } else {
            safeAreaInset(edge: .bottom) {
                content().background(.regularMaterial)
            }
        }
    }
}
```

Prefer a real toolbar where one fits. Custom bars do not move to the side on iPhone Duo.

### Adaptive Layouts

```swift
struct AdaptiveGridView: View {
    @Environment(\.horizontalSizeClass) private var sizeClass
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    private var columns: [GridItem] {
        // Even counts divide cleanly at the fold of iPhone Duo.
        let count = if dynamicTypeSize.isAccessibilitySize {
            1
        } else if sizeClass == .regular {
            4
        } else {
            2
        }
        return Array(repeating: GridItem(.flexible(), spacing: 16), count: count)
    }

    var body: some View {
        ScrollView {
            LazyVGrid(columns: columns, spacing: 16) {
                ForEach(items) { item in
                    ItemCard(item: item)
                }
            }
            .padding()
        }
    }
}
```

## Resizing and iPhone Duo

- Use `horizontalSizeClass` and `verticalSizeClass` for layout. Do not use `UIDevice.current.userInterfaceIdiom`, interface orientation or `UIScreen.main`.
- Outer display: compact width in both orientations. Inner display: regular width and height, whatever orientations the app declares.
- Keep every feature available at every size. A larger window may show more of the hierarchy at once, never different features.
- Safe-area insets can differ between opposite edges. Never double one side.
- `NavigationSplitView`, `TabView`, sheets, alerts and menus already adapt to the fold.
- Bars from `NavigationStack`, `NavigationSplitView` and `TabView` move to the side on the outer display, and on the inner display in landscape. Give each item a title and a symbol, because an item without a symbol stays in a horizontal bar.
- For a custom full-screen layout on iOS 27.1+, read `reservedRegions(kind:)` from a `GeometryProxy`, or use `ArrangementView` for a primary and secondary pair.
- Test in Xcode's Device Hub: both displays, every rotation, partly folded, and Split View on each side.

## Typography Hierarchy

### System Font Styles

```swift
// Point sizes are for the default (Large) text size. All of them scale with Dynamic Type.
enum Typography {
    // Titles, with the emphasized weight from Apple's type tables
    static let largeTitle = Font.largeTitle.bold()             // 34pt bold
    static let title = Font.title.bold()                       // 28pt bold
    static let title2 = Font.title2.bold()                     // 22pt bold
    static let title3 = Font.title3.bold()                     // 20pt semibold

    // Headlines and body
    static let headline = Font.headline                        // 17pt semibold
    static let body = Font.body                                // 17pt regular
    static let callout = Font.callout                          // 16pt regular

    // Supporting text
    static let subheadline = Font.subheadline                  // 15pt regular
    static let footnote = Font.footnote                        // 13pt regular
    static let caption = Font.caption                          // 12pt regular
    static let caption2 = Font.caption2                        // 11pt regular
}
```

Without `.bold()`, the four title styles are regular weight. 11 points is Apple's minimum text size on iOS. Avoid the ultralight, thin and light weights.

### Custom Font with Dynamic Type

```swift
extension Font {
    static func customBody(_ name: String) -> Font {
        .custom(name, size: 17, relativeTo: .body)
    }

    static func customHeadline(_ name: String) -> Font {
        .custom(name, size: 17, relativeTo: .headline)
            .weight(.semibold)
    }
}

// Usage
Text("Custom styled text")
    .font(.customBody("Avenir Next"))
```

## Color System

### Semantic Colors

```swift
// Use semantic colors for automatic light/dark mode and Increase Contrast support
extension Color {
    // Labels
    static let primaryLabel = Color(uiColor: .label)
    static let secondaryLabel = Color(uiColor: .secondaryLabel)
    static let tertiaryLabel = Color(uiColor: .tertiaryLabel)

    // Backgrounds for plain content
    static let plainBackground = Color(uiColor: .systemBackground)
    static let secondaryBackground = Color(uiColor: .secondarySystemBackground)

    // Backgrounds for grouped lists and forms
    static let groupedBackground = Color(uiColor: .systemGroupedBackground)
    static let groupedCell = Color(uiColor: .secondarySystemGroupedBackground)

    // Fills
    static let primaryFill = Color(uiColor: .systemFill)
    static let secondaryFill = Color(uiColor: .secondarySystemFill)

    // Separators
    static let thinSeparator = Color(uiColor: .separator)
    static let opaqueSeparator = Color(uiColor: .opaqueSeparator)
}
```

In plain SwiftUI, `.foregroundStyle(.secondary)` and `.background(.background)` cover most cases without these names. Use each color for its stated purpose: a separator color is not a text color.

### Tint Colors

```swift
// Set the app-wide accent in the asset catalog (AccentColor). Name status colors in one place.
enum StatusColor {
    static let success = Color.green
    static let warning = Color.orange
    static let error = Color.red
}

// Status needs more than color
Label("Payment failed", systemImage: "exclamationmark.triangle.fill")
    .foregroundStyle(StatusColor.error)

// Override the accent for one part of the interface
ContentView()
    .tint(.indigo)
```

- Text up to 17 points needs a contrast ratio of 4.5:1. Text of 18 points or more, and bold text, needs 3:1.
- On Liquid Glass, keep symbols and text in the default monochrome. Tint only the background of the main action, as `.glassProminent` and `.borderedProminent` do.

## Navigation Patterns

### Hierarchical Navigation

```swift
struct SidebarDetailView: View {
    @State private var selectedItemID: Item.ID?

    var body: some View {
        NavigationSplitView {
            // Sidebar. Selection matches each row's ID.
            List(items, selection: $selectedItemID) { item in
                ItemRow(item: item)
            }
            .navigationTitle("Items")
            .toolbar {
                ToolbarItem(placement: .primaryAction) {
                    Button("Add", systemImage: "plus") { }
                }
            }
        } detail: {
            // Detail view
            if let item = items.first(where: { $0.id == selectedItemID }) {
                ItemDetailView(item: item)
            } else {
                ContentUnavailableView(
                    "Select an Item",
                    systemImage: "sidebar.leading"
                )
            }
        }
    }
}
```

The split view collapses to a stack in compact width, so it needs no size-class branch.

### Tab-Based Navigation

```swift
enum AppTab: Hashable {
    case home, notifications, profile, search
}

struct MainTabView: View {
    @State private var selectedTab: AppTab = .home

    var body: some View {
        // Tab is iOS 18+. For iOS 17, see ios-navigation.md.
        TabView(selection: $selectedTab) {
            Tab("Home", systemImage: "house", value: .home) {
                NavigationStack { HomeView() }
            }

            Tab("Notifications", systemImage: "bell", value: .notifications) {
                NavigationStack { NotificationsView() }
            }

            Tab("Profile", systemImage: "person", value: .profile) {
                NavigationStack { ProfileView() }
            }

            Tab(value: .search, role: .search) {
                NavigationStack { SearchView() }
            }
        }
    }
}
```

- Tabs are for navigation, not actions. Put actions in a toolbar.
- Apple sets no fixed tab count. Use as few as the app needs and avoid the More tab that appears when they do not fit. If people can customize the bar on iPad, start with five or fewer.
- Do not hide or disable a tab because its section is empty; explain the empty state inside it. With the iOS 27 SDK, selecting a hidden tab may crash the app.
- Give each tab a one-word label. Use badges only for critical information.

## Toolbar Patterns

### Standard Toolbar Items

```swift
struct ItemListScreen: View {
    let itemCount: Int

    var body: some View {
        NavigationStack {
            List { /* content */ }
            .navigationTitle("Items")
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    EditButton()
                }

                // One group shares one glass background on iOS 26+
                ToolbarItemGroup(placement: .topBarTrailing) {
                    Button("Filter", systemImage: "line.3.horizontal.decrease") { }
                    Button("Add", systemImage: "plus") { }
                }

                // Bottom bar
                ToolbarItemGroup(placement: .bottomBar) {
                    Button("Archive", systemImage: "archivebox") { }
                    Spacer()
                    Text("\(itemCount) items")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                    Spacer()
                    Button("Share", systemImage: "square.and.arrow.up") { }
                }
            }
        }
    }
}
```

- Use plain symbols such as `plus` and `ellipsis`, not circled ones: the bar supplies the shape.
- Remove `toolbarBackground` colors and materials on iOS 26+. They cover Liquid Glass and the scroll edge effect.
- Separate groups with `ToolbarSpacer(.fixed)` (iOS 26+), and aim for three groups at most.
- Prefer placements that state a purpose: `.cancellationAction`, `.confirmationAction`, `.primaryAction`. iPhone Duo orders its vertical bar by them.

### Overflow and Priority (iOS 27+)

```swift
struct EditorScreen: View {
    var body: some View {
        EditorView()
            .toolbar {
                // `if #available` in a toolbar needs a deployment target of iOS 17.5 or later.
                if #available(iOS 27.0, *) {
                    ToolbarItemGroup {
                        Button("Undo", systemImage: "arrow.uturn.backward") { }
                        Button("Redo", systemImage: "arrow.uturn.forward") { }
                    }
                    .visibilityPriority(.high)

                    ToolbarOverflowMenu {
                        Button("Export") { }
                        Button("Page Setup") { }
                    }

                    ToolbarItem(placement: .topBarPinnedTrailing) {
                        Button("Share", systemImage: "square.and.arrow.up") { }
                    }
                } else {
                    ToolbarItemGroup(placement: .primaryAction) {
                        Button("Undo", systemImage: "arrow.uturn.backward") { }
                        Button("Redo", systemImage: "arrow.uturn.forward") { }
                        Button("Share", systemImage: "square.and.arrow.up") { }
                        Menu("More", systemImage: "ellipsis") {
                            Button("Export") { }
                            Button("Page Setup") { }
                        }
                    }
                }
            }
    }
}
```

On iOS 27 the system moves items that do not fit into its own overflow menu. A hand-built ellipsis menu would become a submenu there.

### Search Integration

```swift
struct SearchableView: View {
    @State private var searchText = ""
    @State private var searchScope: SearchScope = .all

    enum SearchScope: String, CaseIterable {
        case all, titles, content
    }

    var body: some View {
        NavigationStack {
            List(filteredItems) { item in
                ItemRow(item: item)
            }
            .navigationTitle("Library")
            // The automatic placement suits each device. Force one only for a reason.
            .searchable(text: $searchText, prompt: "Titles and content")
            .searchScopes($searchScope) {
                ForEach(SearchScope.allCases, id: \.self) { scope in
                    Text(scope.rawValue.capitalized).tag(scope)
                }
            }
            .overlay {
                if filteredItems.isEmpty && !searchText.isEmpty {
                    ContentUnavailableView.search
                }
            }
        }
    }
}
```

- App-wide search: use a tab with the `.search` role.
- Search in one screen: let it sit in the bottom toolbar where there is room. Add `.searchToolbarBehavior(.minimized)` (iOS 26+) to start it as a button.
- Filtering one list: an inline field above that list, with `placement: .navigationBarDrawer(displayMode: .always)`.
- Start with the broadest scope and let people narrow it.

## Menu Patterns

```swift
Menu("Sort", systemImage: "arrow.up.arrow.down") {
    Button("Name") { }
    Button("Date Added") { }
    Divider()
    // Shown with its icon even where menus hide symbols by default
    Button { } label: {
        Label("Favorites Folder", systemImage: "folder")
            .labelStyle(.titleAndIcon)
    }
}
```

- Every item needs a title. In the menu bars of iPadOS 27 and macOS 27, and in macOS context menus, SF Symbols on menu items are hidden by default.
- Use icons sparingly: for common actions, key features, locations, devices, visual concepts such as rotate, and people's own folders and documents.
- Within a group, give every item an icon or none.
- Put the actions a row offers on swipe at the top of its context menu.

## Feedback Patterns

### Haptic Feedback

```swift
struct SubmitButton: View {
    @State private var submissionCount = 0
    @State private var didFail = false

    var body: some View {
        Button("Submit") {
            didFail = !submit()
            submissionCount += 1
        }
        // Plays when the trigger changes. iOS 17+.
        .sensoryFeedback(trigger: submissionCount) {
            didFail ? .error : .success
        }
    }
}
```

Standard controls such as pickers, toggles and sliders already play haptics. Use a pattern for its stated meaning, and pair important haptics with something people can see or hear.

### Visual Feedback

```swift
struct FeedbackButton: View {
    let title: String
    let action: () -> Void

    @State private var confirmationCount = 0
    @State private var showSuccess = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        Button(title) {
            action()
            confirmationCount += 1
        }
        .overlay(alignment: .trailing) {
            if showSuccess {
                Image(systemName: "checkmark.circle.fill")
                    .foregroundStyle(.green)
                    .accessibilityLabel("Done")
                    .transition(reduceMotion ? .opacity : .scale.combined(with: .opacity))
            }
        }
        // Restarts on each press and stops when the view goes away.
        .task(id: confirmationCount) {
            guard confirmationCount > 0 else { return }
            withAnimation { showSuccess = true }
            try? await Task.sleep(for: .seconds(1.5))
            guard !Task.isCancelled else { return }
            withAnimation { showSuccess = false }
        }
    }
}
```

## Accessibility

### VoiceOver Support

```swift
struct AccessibleCard: View {
    let item: Item
    let showDetails: () -> Void

    var body: some View {
        // A Button supplies the trait, the action and Voice Control support.
        Button(action: showDetails) {
            VStack(alignment: .leading, spacing: 8) {
                Text(item.title)
                    .font(.headline)
                Text(item.subtitle)
                    .font(.subheadline)
                    .foregroundStyle(.secondary)

                Label {
                    Text(item.rating, format: .number.precision(.fractionLength(1)))
                } icon: {
                    Image(systemName: "star.fill")
                }
            }
            .padding()
        }
        .buttonStyle(.plain)
        .accessibilityLabel("\(item.title), \(item.subtitle)")
        .accessibilityValue("Rating: \(item.rating.formatted()) stars")
        // Say what happens, not how to do it. VoiceOver already explains the gesture.
        .accessibilityHint("Shows details")
    }
}
```

### Dynamic Type Support

```swift
struct DynamicTypeView: View {
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    var body: some View {
        // Switching the layout keeps the identity and state of the views inside.
        let layout = dynamicTypeSize.isAccessibilitySize
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: 12))
            : AnyLayout(HStackLayout())

        layout {
            Label("Items", systemImage: "folder")
            if !dynamicTypeSize.isAccessibilitySize {
                Spacer()
            }
            Text("12")
                .foregroundStyle(.secondary)
        }
    }
}
```

People should be able to enlarge text by at least 200 percent without losing content.

## Error Handling UI

### Error States

```swift
struct ErrorView: View {
    let error: any Error
    let retryAction: () async -> Void

    var body: some View {
        ContentUnavailableView {
            Label("Unable to Load", systemImage: "exclamationmark.triangle")
        } description: {
            Text(error.localizedDescription)
        } actions: {
            Button("Try Again") {
                Task {
                    await retryAction()
                }
            }
            .buttonStyle(.borderedProminent)
        }
    }
}
```

### Empty States

```swift
struct EmptyStateView: View {
    let title: String
    let description: String
    let systemImage: String
    let action: (() -> Void)?
    let actionTitle: String?

    var body: some View {
        ContentUnavailableView {
            Label(title, systemImage: systemImage)
        } description: {
            Text(description)
        } actions: {
            if let action, let actionTitle {
                Button(actionTitle, action: action)
                    .buttonStyle(.borderedProminent)
            }
        }
    }
}

// Usage
EmptyStateView(
    title: "No Photos",
    description: "Take your first photo to get started.",
    systemImage: "camera",
    action: { showCamera = true },
    actionTitle: "Take Photo"
)
```
