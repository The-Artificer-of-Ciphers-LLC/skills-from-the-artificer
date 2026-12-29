# iOS Navigation Patterns

## Contents

- [NavigationStack (iOS 16+)](#navigationstack-ios-16)
- [NavigationSplitView](#navigationsplitview)
- [Sheet Navigation](#sheet-navigation)
- [Tab Navigation](#tab-navigation)
- [Deep Linking](#deep-linking)
- [Navigation Coordinator Pattern](#navigation-coordinator-pattern)
- [Navigation Transitions (iOS 18+)](#navigation-transitions-ios-18)

## NavigationStack (iOS 16+)

### Basic Navigation

```swift
struct BasicNavigationView: View {
    var body: some View {
        NavigationStack {
            List(items) { item in
                NavigationLink(item.title, value: item)
            }
            .navigationTitle("Items")
            .navigationDestination(for: Item.self) { item in
                ItemDetailView(item: item)
            }
        }
    }
}
```

### Programmatic Navigation

```swift
struct ProgrammaticNavigationView: View {
    @State private var path = NavigationPath()

    var body: some View {
        NavigationStack(path: $path) {
            VStack(spacing: 20) {
                Button("Go to Settings") {
                    path.append(Destination.settings)
                }

                Button("Go to Profile") {
                    path.append(Destination.profile)
                }

                Button("Deep Link to Item 123") {
                    path.append(Destination.settings)
                    path.append(Destination.itemDetail(id: 123))
                }
            }
            .navigationTitle("Home")
            .navigationDestination(for: Destination.self) { destination in
                switch destination {
                case .settings:
                    SettingsView()
                case .profile:
                    ProfileView()
                case .itemDetail(let id):
                    ItemDetailView(itemID: id)
                }
            }
        }
    }

    enum Destination: Hashable {
        case settings
        case profile
        case itemDetail(id: Int)
    }
}
```

### Navigation State Persistence

```swift
struct PersistentNavigationView: View {
    @SceneStorage("navigationPath") private var pathData: Data?
    @State private var path = NavigationPath()

    var body: some View {
        NavigationStack(path: $path) {
            ContentView()
                .navigationDestination(for: Item.self) { item in
                    ItemDetailView(item: item)
                }
        }
        .onAppear {
            restorePath()
        }
        .onChange(of: path) { _, newPath in
            savePath(newPath)
        }
    }

    private func savePath(_ path: NavigationPath) {
        // codable is nil unless every value in the path is Codable
        guard let representation = path.codable else { return }
        pathData = try? JSONEncoder().encode(representation)
    }

    private func restorePath() {
        guard let data = pathData,
              let representation = try? JSONDecoder().decode(
                NavigationPath.CodableRepresentation.self,
                from: data
              ) else { return }
        path = NavigationPath(representation)
    }
}
```

Keep the path in the scene, not in a singleton. An app can have two windows on iPad and iPhone Duo's inner display. Each window needs its own path.

## NavigationSplitView

### Two-Column Layout

```swift
struct TwoColumnView: View {
    @State private var selectedCategoryID: ItemCategory.ID?
    @State private var columnVisibility: NavigationSplitViewVisibility = .automatic

    var body: some View {
        NavigationSplitView(columnVisibility: $columnVisibility) {
            // Sidebar
            List(categories, selection: $selectedCategoryID) { category in
                Label(category.name, systemImage: category.icon)
            }
            .navigationTitle("Categories")
        } detail: {
            // Detail
            if let category = categories.first(where: { $0.id == selectedCategoryID }) {
                CategoryDetailView(category: category)
            } else {
                ContentUnavailableView(
                    "Select a Category",
                    systemImage: "sidebar.leading"
                )
            }
        }
    }
}
```

### Three-Column Layout

```swift
struct ThreeColumnView: View {
    @State private var selectedFolderID: Folder.ID?
    @State private var selectedNoteID: Note.ID?

    private var selectedFolder: Folder? {
        folders.first { $0.id == selectedFolderID }
    }

    private var selectedNote: Note? {
        selectedFolder?.notes.first { $0.id == selectedNoteID }
    }

    var body: some View {
        NavigationSplitView {
            // Sidebar
            List(folders, selection: $selectedFolderID) { folder in
                Label(folder.name, systemImage: "folder")
            }
            .navigationTitle("Folders")
        } content: {
            // Content column
            if let selectedFolder {
                List(selectedFolder.notes, selection: $selectedNoteID) { note in
                    NoteRow(note: note)
                }
                .navigationTitle(selectedFolder.name)
            } else {
                ContentUnavailableView("Select a Folder", systemImage: "folder")
            }
        } detail: {
            // Detail column
            if let selectedNote {
                NoteDetailView(note: selectedNote)
            } else {
                ContentUnavailableView("Select a Note", systemImage: "note.text")
            }
        }
    }
}
```

- Columns collapse into one stack in compact width, so you do not need a separate iPhone layout.
- Attach each toolbar to the column that it controls. On iPhone Duo, only the items in the detail column move to the side.
- Do not name a model `Document`. iOS 27 adds a SwiftUI protocol with that name.
- On iOS 26+, `.backgroundExtensionEffect()` on one hero image extends the image under the sidebar.

## Sheet Navigation

### Modal Sheets

```swift
struct SheetNavigationView: View {
    @State private var showSettings = false
    @State private var showNewItem = false
    @State private var editingItem: Item?

    var body: some View {
        NavigationStack {
            ItemList(onEdit: { editingItem = $0 })
                .toolbar {
                    ToolbarItem(placement: .primaryAction) {
                        Button("Add", systemImage: "plus") {
                            showNewItem = true
                        }
                    }
                    ToolbarItem(placement: .topBarLeading) {
                        Button("Settings", systemImage: "gearshape") {
                            showSettings = true
                        }
                    }
                }
        }
        // Boolean-based sheet
        .sheet(isPresented: $showSettings) {
            SettingsSheet()
        }
        // Boolean-based fullscreen cover
        .fullScreenCover(isPresented: $showNewItem) {
            NewItemView()
        }
        // Item-based sheet
        .sheet(item: $editingItem) { item in
            EditItemSheet(item: item)
        }
    }
}
```

Show one sheet at a time. Use a full-screen cover for media or long, multistep work.

### Sheet with Navigation

```swift
enum SettingsPage: Hashable {
    case account, notifications, privacy
}

struct NavigableSheet: View {
    var body: some View {
        NavigationStack {
            Form {
                Section("General") {
                    NavigationLink("Account", value: SettingsPage.account)
                    NavigationLink("Notifications", value: SettingsPage.notifications)
                }

                Section("Advanced") {
                    NavigationLink("Privacy", value: SettingsPage.privacy)
                }
            }
            .navigationTitle("Settings")
            .navigationDestination(for: SettingsPage.self) { page in
                switch page {
                case .account: AccountSettingsView()
                case .notifications: NotificationSettingsView()
                case .privacy: PrivacySettingsView()
                }
            }
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    CloseButton()
                }
            }
        }
    }
}

/// The standard close button on iOS 26+, a titled button before that.
struct CloseButton: View {
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        if #available(iOS 26.0, *) {
            Button(role: .close) { dismiss() }
        } else {
            Button("Close") { dismiss() }
        }
    }
}
```

When a sheet edits data, provide two buttons. Place Cancel on the leading side with `.cancellationAction`. Place Done or Save on the trailing side with `.confirmationAction`. A Done button alone suggests that the user cannot exit without saving. On iOS 26+, `Button(role: .cancel)` and `Button(role: .confirm)` supply the standard labels.

### Sheet Customization

```swift
struct CustomSheetView: View {
    let hasUnsavedChanges: Bool

    @State private var showSheet = false
    @State private var selectedDetent: PresentationDetent = .medium

    var body: some View {
        Button("Show Sheet") {
            showSheet = true
        }
        .sheet(isPresented: $showSheet) {
            SheetContent()
                // Heights, and the one in use. Also: .height(200), .fraction(0.75)
                .presentationDetents([.medium, .large], selection: $selectedDetent)
                // Grabber, for any sheet with more than one height
                .presentationDragIndicator(.visible)
                // Lets people use the content behind the sheet at medium height
                .presentationBackgroundInteraction(.enabled(upThrough: .medium))
                // Prevent swipe to dismiss while there are unsaved changes
                .interactiveDismissDisabled(hasUnsavedChanges)
        }
    }
}
```

- Leave `presentationCornerRadius` and `presentationBackground` unset on iOS 26+. The system rounds sheets to match the display and gives partial-height sheets Liquid Glass.
- iOS 27+: `.presentationPlacement(.trailing)` keeps the content behind a sheet visible on wide windows and on iPhone Duo's inner display. `.navigationTransition(.crossFade)` on the sheet content fades the content in.
- For a settings or detail panel beside content, use `inspector(isPresented:content:)` (iOS 17+). It becomes a sheet in compact width.

## Tab Navigation

### Basic TabView (iOS 18+)

```swift
enum AppTab: Hashable {
    case home, cart, profile, search
}

struct MainTabView: View {
    let cartCount: Int
    @State private var selectedTab: AppTab = .home

    var body: some View {
        TabView(selection: $selectedTab) {
            Tab("Home", systemImage: "house", value: .home) {
                NavigationStack { HomeView() }
            }

            Tab("Cart", systemImage: "cart", value: .cart) {
                NavigationStack { CartView() }
            }
            .badge(cartCount) // 0 shows no badge

            Tab("Profile", systemImage: "person", value: .profile) {
                NavigationStack { ProfileView() }
            }

            // The system supplies the title and symbol, and sets this tab apart from the others.
            Tab(value: .search, role: .search) {
                NavigationStack { SearchView() }
            }
        }
    }
}
```

Give each tab its own `NavigationStack` inside the tab, so every tab keeps its place.

### Adaptive Tabs and Bar Behavior

```swift
struct AdaptiveTabView: View {
    var body: some View {
        TabView {
            Tab("Browse", systemImage: "square.grid.2x2") { BrowseView() }

            // Sections show in the sidebar form
            TabSection("Collections") {
                Tab("Favorites", systemImage: "star") { FavoritesView() }
                Tab("Recent", systemImage: "clock") { RecentView() }
            }
        }
        // iPad: people can switch between a tab bar and a sidebar. iOS 18+.
        .tabViewStyle(.sidebarAdaptable)
        .minimizesTabBarOnScroll()
        .prefersSidebarOnWidePhones()
    }
}

extension View {
    @ViewBuilder
    func minimizesTabBarOnScroll() -> some View {
        if #available(iOS 26.0, *) {
            tabBarMinimizeBehavior(.onScrollDown)
        } else {
            self
        }
    }

    /// iPhone does not convert tabs to a sidebar unless asked. No effect on iPad.
    @ViewBuilder
    func prefersSidebarOnWidePhones() -> some View {
        if #available(iOS 27.0, *) {
            defaultTabBarPlacement(.sidebar)
        } else {
            self
        }
    }
}
```

- iOS 26+: `tabViewBottomAccessory { }` holds a persistent control such as a mini player. Read `@Environment(\.tabViewBottomAccessoryPlacement)` to fit the control to the space.
- iOS 27+: `role: .prominent` sets one tab apart at the trailing end, for example a cart. Without one, the search tab may get that place.

### iOS 17 Fallback

```swift
struct RootView: View {
    @State private var selectedTab: AppTab = .home

    var body: some View {
        if #available(iOS 18.0, *) {
            MainTabView(cartCount: 3)
        } else {
            TabView(selection: $selectedTab) {
                NavigationStack { HomeView() }
                    .tabItem { Label("Home", systemImage: "house") }
                    .tag(AppTab.home)

                NavigationStack { CartView() }
                    .tabItem { Label("Cart", systemImage: "cart") }
                    .tag(AppTab.cart)
                    .badge(3)
            }
        }
    }
}
```

When the deployment target is lower, mark `MainTabView` with `@available(iOS 18.0, *)`. Use the deprecated `tabItem` modifier only in this branch.

## Deep Linking

### URL-Based Navigation

```swift
enum Destination: Hashable {
    case settings
    case itemDetail(id: Int)
}

@MainActor
@Observable
final class NavigationRouter {
    var homePath = NavigationPath()
    var profilePath = NavigationPath()
    var selectedTab: AppTab = .home

    func handle(url: URL) {
        // Custom scheme: myapp://item/123. Universal link: https://example.com/item/123
        let parts = if url.scheme == "myapp" {
            [url.host() ?? ""] + url.pathComponents.filter { $0 != "/" }
        } else {
            url.pathComponents.filter { $0 != "/" }
        }

        switch parts.first {
        case "item":
            guard let id = parts.dropFirst().first.flatMap({ Int($0) }) else { return }
            selectedTab = .home
            homePath = NavigationPath([Destination.itemDetail(id: id)])
        case "settings":
            selectedTab = .profile
            profilePath = NavigationPath([Destination.settings])
        default:
            break
        }
    }
}

struct RootWindow: View {
    // One router per window
    @State private var router = NavigationRouter()

    var body: some View {
        ContentView()
            .environment(router)
            .onOpenURL { url in
                router.handle(url: url)
            }
    }
}

@main
struct DeepLinkableApp: App {
    var body: some Scene {
        WindowGroup {
            RootWindow()
        }
    }
}
```

Views read the router with `@Environment(NavigationRouter.self)`. To bind to the router, declare `@Bindable var router = router` in `body` and pass `$router.homePath`.

### Universal Links

SwiftUI delivers universal links to `onOpenURL` too, so the handler above covers both. Do not wait for universal links in `onContinueUserActivity`; that modifier handles other activities, such as Handoff.

```swift
ContentView()
    .onContinueUserActivity("com.example.viewItem") { activity in
        guard let id = activity.userInfo?["itemID"] as? Int else { return }
        router.homePath.append(Destination.itemDetail(id: id))
    }
```

- Prefer universal links to a custom scheme. Another app cannot claim universal links, and iOS 27 deprecates `canOpenURL(_:)`.
- Check every value in a link before acting on the link. Anyone can open a link.

## Navigation Coordinator Pattern

```swift
@MainActor
@Observable
final class NavigationCoordinator {
    var path = NavigationPath()
    var sheet: Sheet?
    var fullScreenCover: FullScreenCover?

    enum Sheet: Identifiable {
        case settings
        case newItem
        case editItem(Item)

        var id: String {
            switch self {
            case .settings: "settings"
            case .newItem: "newItem"
            case .editItem(let item): "editItem-\(item.id)"
            }
        }
    }

    enum FullScreenCover: String, Identifiable {
        case onboarding
        case camera

        var id: String { rawValue }
    }

    func push(_ destination: Destination) {
        path.append(destination)
    }

    func pop() {
        guard !path.isEmpty else { return }
        path.removeLast()
    }

    func popToRoot() {
        path = NavigationPath()
    }

    func dismiss() {
        if fullScreenCover != nil {
            fullScreenCover = nil
        } else {
            sheet = nil
        }
    }
}

struct CoordinatedView: View {
    @State private var coordinator = NavigationCoordinator()

    var body: some View {
        // @State gives bindings to the properties of an observable object
        NavigationStack(path: $coordinator.path) {
            HomeView()
                .navigationDestination(for: Destination.self) { DestinationView($0) }
        }
        .sheet(item: $coordinator.sheet) { SheetView($0) }
        .fullScreenCover(item: $coordinator.fullScreenCover) { CoverView($0) }
        .environment(coordinator)
    }
}
```

Use this pattern only when several screens must drive navigation. For most apps, `@State` in the root view is enough. On iOS 16 and earlier, use `ObservableObject` with `@Published`, `@StateObject` and `import Combine`.

## Navigation Transitions (iOS 18+)

### Zoom Transition

```swift
struct ZoomTransitionView: View {
    @Namespace private var namespace

    var body: some View {
        NavigationStack {
            ScrollView {
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 150))]) {
                    ForEach(items) { item in
                        NavigationLink(value: item) {
                            ItemCard(item: item)
                                .matchedTransitionSource(id: item.id, in: namespace)
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding()
            }
            .navigationDestination(for: Item.self) { item in
                ItemDetailView(item: item)
                    .navigationTransition(.zoom(sourceID: item.id, in: namespace))
            }
        }
    }
}
```

The same pair works for sheets and full-screen covers. On iOS 26+, a `ToolbarItem` can also be a `matchedTransitionSource`.

### Hero Transitions Within One Screen

Use `matchedGeometryEffect` only when the detail replaces the grid in the same view. It gives no back gesture, so provide a close button.

```swift
struct HeroTransitionView: View {
    @Namespace private var animation
    @State private var selectedItem: Item?
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        ZStack {
            ScrollView {
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 150))]) {
                    ForEach(items) { item in
                        Button { select(item) } label: {
                            ItemCard(item: item)
                        }
                        .buttonStyle(.plain)
                        .matchedGeometryEffect(
                            id: item.id,
                            in: animation,
                            isSource: selectedItem?.id != item.id
                        )
                        .opacity(selectedItem?.id == item.id ? 0 : 1)
                    }
                }
            }
            .accessibilityHidden(selectedItem != nil)

            if let item = selectedItem {
                ItemDetailView(item: item)
                    .matchedGeometryEffect(id: item.id, in: animation)
                    .overlay(alignment: .topTrailing) {
                        Button("Close", systemImage: "xmark") { select(nil) }
                            .labelStyle(.iconOnly)
                            .buttonStyle(.bordered)
                            .padding()
                    }
            }
        }
    }

    private func select(_ item: Item?) {
        withAnimation(reduceMotion ? nil : .snappy) {
            selectedItem = item
        }
    }
}
```
