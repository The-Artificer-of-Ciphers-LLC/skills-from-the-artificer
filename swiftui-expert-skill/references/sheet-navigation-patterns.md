# SwiftUI Sheet, Navigation & Inspector Patterns Reference

## Contents

- [Sheet Patterns](#sheet-patterns)
- [Item-Driven Alerts and Confirmation Dialogs (SDK 27)](#item-driven-alerts-and-confirmation-dialogs-sdk-27)
- [Navigation Patterns](#navigation-patterns)
- [Multi-Column Navigation with NavigationSplitView](#multi-column-navigation-with-navigationsplitview)
- [Inspector](#inspector)
- [Presentation Modifiers](#presentation-modifiers)
- [Summary Checklist](#summary-checklist)

## Sheet Patterns

### Item-Driven Sheets (Preferred)

Use `.sheet(item:)` instead of `.sheet(isPresented:)` when you present model-based content.

```swift
// Good - item-driven
@State private var selectedItem: Item?

var body: some View {
    List(items) { item in
        Button(item.name) {
            selectedItem = item
        }
    }
    .sheet(item: $selectedItem) { item in
        ItemDetailSheet(item: item)
    }
}

// Avoid - boolean flag requires separate state
@State private var showSheet = false
@State private var selectedItem: Item?

var body: some View {
    List(items) { item in
        Button(item.name) {
            selectedItem = item
            showSheet = true
        }
    }
    .sheet(isPresented: $showSheet) {
        if let selectedItem {
            ItemDetailSheet(item: selectedItem)
        }
    }
}
```

**Why**: `.sheet(item:)` manages presentation state automatically and avoids optional unwrapping in the sheet body.

### Sheets Own Their Actions

Sheets must handle their own dismissal and actions internally by using `@Environment(\.dismiss)`. Do not pass `onSave` or `onCancel` closures from the parent view. Passing closures creates callback prop-drilling and reduces reusability.

```swift
struct EditItemSheet: View {
    @Environment(\.dismiss) private var dismiss
    let item: Item
    @State private var name: String

    init(item: Item) {
        self.item = item
        _name = State(initialValue: item.name)
    }

    var body: some View {
        NavigationStack {
            Form { TextField("Name", text: $name) }
                .navigationTitle("Edit Item")
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                    ToolbarItem(placement: .confirmationAction) { Button("Save") { /* save and dismiss */ } }
                }
        }
    }
}
```

### Enum-Based Sheet Management

When you present multiple different sheets, use an `Identifiable` enum with `.sheet(item:)` instead of multiple Boolean state properties:

```swift
struct ArticlesView: View {
    enum Sheet: Identifiable {
        case add, edit(Article), categories
        var id: String {
            switch self {
            case .add: "add"
            case .edit(let a): "edit-\(a.id)"
            case .categories: "categories"
            }
        }
    }

    @State private var presentedSheet: Sheet?

    var body: some View {
        List { /* ... */ }
            .toolbar {
                Button("Add") { presentedSheet = .add }
            }
            .sheet(item: $presentedSheet) { sheet in
                switch sheet {
                case .add: AddArticleView()
                case .edit(let article): EditArticleView(article: article)
                case .categories: CategoriesView()
                }
            }
    }
}
```

**Why**: One `@State` property and one `.sheet(item:)` modifier replace N Boolean properties and N sheet modifiers. This improves readability and prevents only-one-sheet-at-a-time conflicts.

### Placement, Transition, and Control Environment (SDK 27)

- `presentationPlacement(_:)` (all platforms 27+) places a sheet at `.center`, `.leading`, or `.trailing`. Apply it to the sheet content. Other presentations ignore it.
- `.navigationTransition(.crossFade)` (iOS, tvOS, watchOS, visionOS 27+; not macOS) on the sheet content makes it fade in instead of sliding up.
- In apps built with the 27 SDKs, sheets and popovers no longer inherit `controlSize`, `buttonSizing`, `buttonRepeatBehavior`, `menuIndicatorVisibility`, or the button border shape. Set them again inside the presented content if the content needs them.

## Item-Driven Alerts and Confirmation Dialogs (SDK 27)

SDK 27 adds `alert(_:item:actions:message:)` and `confirmationDialog(_:item:titleVisibility:actions:message:)`. The optional binding drives presentation, SwiftUI passes the unwrapped value to the action and message closures, and dismissal resets the binding to `nil`. The item does not need to conform to `Identifiable`.

```swift
@State private var photoToDelete: Photo?

var body: some View {
    PhotoList { photoToDelete = $0 }
        .confirmationDialog(
            "Delete photo?",
            item: $photoToDelete
        ) { photo in
            Button("Delete \(photo.name)", role: .destructive) {
                delete(photo)
            }
        } message: { photo in
            Text("\(photo.name) will be removed.")
        }
}
```

`alert(error:actions:)` and `alert(error:actions:message:)` provide the same behavior for an optional `LocalizedError` and use its `errorDescription` as the title.

Prefer the item overload for an action tied to an optional value instead of synchronizing a separate Boolean or pairing `isPresented` with `presenting:`. Do not use the older `Alert`-returning `alert(item:)`. These overloads require the SDK 27 toolchain but back-deploy to iOS 15, macOS 12, tvOS 15, watchOS 8, and visionOS 1. No runtime availability gate is necessary at those deployment targets.

## Navigation Patterns

### Keep Navigation Titles When Hiding Their Display

Give each navigation screen a meaningful `.navigationTitle`, even when the design hides it in the bar. On iOS, the long-press menu of the back button uses titles to identify earlier screens. Omitting the title or setting it to an empty string makes those destinations difficult to identify.

A custom `ToolbarItem(placement: .title) { Text("Title") }` supplies visible toolbar content. However, it does not replace `.navigationTitle` as the source of the title text on a subsequent screen's back button. Keep a meaningful `.navigationTitle` even when a custom `.title` item displays the screen heading. Verify the back-button text after you push another screen, because the system can shorten it when space is limited.

On iOS 18+, keep `.navigationTitle` and use `.toolbar(removing: .title)` to hide the system title displayed in `.large`, `.inlineLarge`, or `.inline` mode. For example:

```swift
@available(iOS 18.0, *)
struct RecipeScreen: View {
    var body: some View {
        RecipeContent()
            .navigationTitle("Recipe")
            .toolbarTitleDisplayMode(.large)
            .toolbar(removing: .title)
    }
}
```

The `.title` item kind requires iOS 18+, macOS 15+, or visionOS 2+, even though `toolbar(removing:)` is older. For earlier deployment targets, gate title removal and keep the title visible as a fallback instead of clearing it.

Title removal can also hide custom `.principal` content. For example, a principal toolbar item can contain a custom title:

```swift
.toolbar {
    ToolbarItem(placement: .principal) {
        Text("Title")
    }
}
.toolbar(removing: .title)
```

When a progress indicator or another custom view must remain visible in `.principal`, omit `.toolbar(removing: .title)`. Keep a meaningful `.navigationTitle`. On iOS, the custom principal content takes precedence over its visible title. Verify the result on supported OS versions.

Custom `ToolbarItem` placements `.largeTitle` and `.largeSubtitle` (iOS 26+) can remain visible with `.toolbar(removing: .title)`. The `.large` display mode and the `.largeTitle` toolbar placement are different APIs. Hiding the system large navigation title does not hide custom content placed at `.largeTitle`. If you must hide that custom content, conditionally omit its toolbar item. Verify placement behavior on supported OS versions.

To verify this behavior, push another screen and long-press its standard back button. Check the standard back-button text. Verify that the previous screen shows a meaningful title in the history menu. Also verify that custom `.principal` content remains visible where intended.

References: Apple's [toolbar(removing:)](https://developer.apple.com/documentation/swiftui/view/toolbar(removing:)) and [ToolbarDefaultItemKind.title](https://developer.apple.com/documentation/swiftui/toolbardefaultitemkind/title). For custom title content, see Apple's [principal placement](https://developer.apple.com/documentation/swiftui/toolbaritemplacement/principal).

### Type-Safe Navigation with NavigationStack

```swift
struct ContentView: View {
    var body: some View {
        NavigationStack {
            List {
                NavigationLink("Profile", value: Route.profile)
                NavigationLink("Settings", value: Route.settings)
            }
            .navigationDestination(for: Route.self) { route in
                switch route {
                case .profile:
                    ProfileView()
                case .settings:
                    SettingsView()
                }
            }
        }
    }
}

enum Route: Hashable {
    case profile
    case settings
}
```

### Programmatic Navigation

```swift
struct ContentView: View {
    @State private var navigationPath = NavigationPath()
    
    var body: some View {
        NavigationStack(path: $navigationPath) {
            List {
                Button("Go to Detail") {
                    navigationPath.append(DetailRoute.item(id: 1))
                }
            }
            .navigationDestination(for: DetailRoute.self) { route in
                switch route {
                case .item(let id):
                    ItemDetailView(id: id)
                }
            }
        }
    }
}

enum DetailRoute: Hashable {
    case item(id: Int)
}
```

## Multi-Column Navigation with NavigationSplitView

### Two-Column Layout

Use `NavigationSplitView` for sidebar-driven navigation. This view is available on iOS 16+, macOS 13+, tvOS 16+, watchOS 9+, and visionOS 1+.

```swift
struct ContentView: View {
    @State private var selectedItem: Item.ID?

    var body: some View {
        NavigationSplitView {
            List(items, selection: $selectedItem) { item in
                Text(item.name)
            }
            .navigationTitle("Items")
        } detail: {
            if let selectedItem, let item = items.first(where: { $0.id == selectedItem }) {
                ItemDetailView(item: item)
            } else {
                ContentUnavailableView("Select an Item", systemImage: "doc")
            }
        }
    }
}
```

### Three-Column Layout

```swift
struct ContentView: View {
    @State private var departmentId: Department.ID?
    @State private var employeeIds = Set<Employee.ID>()

    var body: some View {
        NavigationSplitView {
            List(model.departments, selection: $departmentId) { dept in
                Text(dept.name)
            }
        } content: {
            if let department = model.department(id: departmentId) {
                List(department.employees, selection: $employeeIds) { emp in
                    Text(emp.name)
                }
            } else {
                Text("Select a department")
            }
        } detail: {
            EmployeeDetails(for: employeeIds)
        }
    }
}
```

### Configuration

- **Column visibility**: `NavigationSplitView(columnVisibility: $visibility)` with `NavigationSplitViewVisibility` (`.detailOnly`, `.doubleColumn`, `.all`)
- **Column widths**: `.navigationSplitViewColumnWidth(min:ideal:max:)` on each column
- **Compact column**: `NavigationSplitView(preferredCompactColumn: $column)` to control which column shows on narrow devices
- **Style**: `.navigationSplitViewStyle(.automatic)` (default), `.balanced`, or `.prominentDetail` (keeps the detail size when leading columns show or hide)

### Platform Behavior

| Platform | Behavior |
|----------|----------|
| **macOS** | Columns appear side by side; users can hide the sidebar, but the content column stays visible; users resize columns by dragging |
| **iPadOS (regular)** | Sidebar can overlay or push detail; supports column visibility toggle via toolbar button |
| **iOS / iPadOS (compact)** | Collapses into a single `NavigationStack`; `NavigationLink` rows show disclosure chevrons; back button navigates between columns |
| **iOS / iPadOS (regular)** | Shows columns tiled or as overlays, depending on available size and context |
| **watchOS / tvOS** | Collapses into a single stack |
| **iPhone Duo inner display** | Regular width: shows multiple columns and adjusts column widths and margins around the fold |

Do not infer split-view behavior from the device family. Respond to the space SwiftUI offers. An iPhone can provide a regular-width context, such as the inner display of iPhone Duo, where `NavigationSplitView` shows multiple columns. The same scene can later become compact and collapse, so keep selection and navigation state consistent through the transition.

### Large Displays

When rows push further screens (settings, mailboxes, folders), `NavigationSplitView` shows the next level beside the list on large displays and collapses on compact width. See [the screen-structure rule](iphone-duo.md#choose-the-technique-by-screen-structure).

- If hiding the list would strand the user, keep the sidebar visible. Set `columnVisibility` to `.all` and add `toolbar(removing: .sidebarToggle)` on the sidebar content.
- Use `navigationSplitViewColumnWidth(min:ideal:)` if sidebar cards or buttons wrap at the default width. Test `max:` with the device partly folded, because the system adjusts column widths to the fold.
- Consider choosing the default detail by importance instead of position. When pushed pages are secondary, select a regular-width overview page from a top sidebar summary row (as in Settings). This approach can outperform automatic selection of the first row.
- Check the selection after each collapse and expand. If the selection is `nil` at regular width, populate it again. Clear regular-only selections on collapse so compact width returns to the list.
- Use a `NavigationStack` in the detail column for deeper pushes.

### Tab Bar and Sidebar (iOS 27+)

On iPadOS, a `TabView` with `.tabViewStyle(.sidebarAdaptable)` morphs between a tab bar and a sidebar. On iPhone, macOS, tvOS, and visionOS, it cannot morph, so it shows only one representation. On iOS 27, an iPhone app can opt into the sidebar representation with `defaultTabBarPlacement(_:)`. On iPadOS, that modifier has no effect and `defaultAdaptableTabBarPlacement(_:)` applies instead.

```swift
@available(iOS 27.0, *)
struct RootTabs: View {
    var body: some View {
        TabView {
            Tab("Home", systemImage: "house") { HomeView() }
            Tab("Favorites", systemImage: "star") { FavoritesView() }
        }
        .tabViewStyle(.sidebarAdaptable)
        .defaultTabBarPlacement(.sidebar)
    }
}
```

`defaultTabBarPlacement(_:)` is a preference, and users cannot switch the representation on these platforms. Read `@Environment(\.isTabViewSidebarAvailable)` inside the tab content to learn whether a sidebar is visible or can become visible. It returns `false` outside the content of a sidebar-capable `TabView`. Use this environment value instead of inspecting size classes. When no sidebar is available, ensure that content inside nested tabs or sections remains reachable another way. Keep a plain `TabView` fallback for earlier systems.

`Tab(role: .prominent)` (all platforms 27+) puts one tab in a separate, trailing position with more visual weight. Use it for at most one tab. Without a prominent tab, the `.search` tab can receive that treatment.

In apps built with the iOS 27 SDK, `TabView` enforces that its selection is a visible tab and might crash when it is not. Move the selection before you hide or disable the selected tab.

## Inspector

**Availability:** iOS 17.0+, macOS 14.0+

An inspector is a trailing-edge panel for supplementary information.

On wider size classes (macOS, iPad landscape), it appears as a trailing column. On compact size classes (most iPhones), it adapts to a sheet automatically.

### Basic Inspector

```swift
struct ShapeEditor: View {
    @State private var showInspector = false

    var body: some View {
        MyEditorView()
            .inspector(isPresented: $showInspector) {
                InspectorContent()
            }
            .toolbar {
                ToolbarItem {
                    Button {
                        showInspector.toggle()
                    } label: {
                        Label("Inspector", systemImage: "info.circle")
                    }
                }
            }
    }
}
```

### Inspector with Column Width

```swift
MyEditorView()
    .inspector(isPresented: $showInspector) {
        InspectorContent()
            .inspectorColumnWidth(min: 200, ideal: 250, max: 400)
    }
```

### Inspector with Fixed Width

```swift
MyEditorView()
    .inspector(isPresented: $showInspector) {
        InspectorContent()
            .inspectorColumnWidth(300)
    }
```

### Platform Behavior

| Platform | Behavior |
|----------|----------|
| **macOS** | Trailing-edge sidebar panel; resizable by dragging edge; integrates with window toolbar |
| **iPadOS (regular)** | Trailing column alongside content; toggleable via toolbar button |
| **iOS / iPadOS (compact)** | Adapts to a sheet presentation; swipe-to-dismiss supported |
| **iOS / iPadOS (regular)** | Appears as a trailing column when the presentation context provides enough space |

Tip: Use `InspectorCommands` in your app's `.commands` to include the default keyboard shortcut for toggling the inspector.

## Presentation Modifiers

### Full Screen Cover

```swift
struct ContentView: View {
    @State private var showFullScreen = false
    
    var body: some View {
        Button("Show Full Screen") {
            showFullScreen = true
        }
        .fullScreenCover(isPresented: $showFullScreen) {
            FullScreenView()
        }
    }
}
```

### Popover

```swift
struct ContentView: View {
    @State private var showPopover = false
    
    var body: some View {
        Button("Show Popover") {
            showPopover = true
        }
        .popover(isPresented: $showPopover) {
            PopoverContentView()
                .presentationCompactAdaptation(.popover)  // Don't adapt to sheet on iPhone
        }
    }
}
```

For older `alert` and `confirmationDialog` API patterns, see `latest-apis.md`. Prefer the SDK 27 item overloads above when the presentation is tied to an optional value.

## Summary Checklist

- [ ] Use `.sheet(item:)` for model-based sheets
- [ ] Sheets own their actions and dismiss internally
- [ ] Use `NavigationStack` with `navigationDestination(for:)` for type-safe navigation
- [ ] Use `NavigationPath` for programmatic navigation
- [ ] Navigation screens retain meaningful titles when hidden; `.toolbar(removing: .title)` is availability-gated and omitted when custom `.principal` content must remain visible
- [ ] Use `NavigationSplitView` for sidebar-driven multi-column layouts
- [ ] `sidebarAdaptable` tab sidebars on iPhone use `defaultTabBarPlacement(_:)` behind `#available(iOS 27.0, *)`, with nested-tab content reachable when no sidebar is shown
- [ ] Use `Inspector` for trailing-edge supplementary panels
- [ ] `TabView` selection never points at a hidden or unavailable tab
- [ ] Set column widths with `navigationSplitViewColumnWidth(min:ideal:max:)` or `inspectorColumnWidth(min:ideal:max:)`
- [ ] Use appropriate presentation modifiers (`sheet`, `fullScreenCover`, `popover`)
- [ ] Alerts and confirmation dialogs use modern API with actions; prefer the SDK 27 `item:` overload for an optional value
- [ ] Avoid passing dismiss or save callbacks to sheets
- [ ] Use an enum-based `Identifiable` type with `.sheet(item:)` when presenting multiple sheets
- [ ] Save and restore navigation state when needed
