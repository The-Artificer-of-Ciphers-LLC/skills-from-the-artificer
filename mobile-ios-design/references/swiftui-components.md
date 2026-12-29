# SwiftUI Component Library

## Contents

- [Lists and Collections](#lists-and-collections)
- [Forms and Input](#forms-and-input)
- [Buttons and Actions](#buttons-and-actions)
- [Sheets and Modals](#sheets-and-modals)
- [Loading and Progress](#loading-and-progress)
- [Async Content Loading](#async-content-loading)
- [Animations](#animations)
- [Gestures](#gestures)

## Lists and Collections

### Basic List

```swift
struct ItemListView: View {
    @State private var items: [Item] = []

    var body: some View {
        List {
            ForEach(items) { item in
                ItemRow(item: item)
            }
            .onDelete(perform: deleteItems)
            .onMove(perform: moveItems)
        }
        .listStyle(.insetGrouped)
        .refreshable {
            await loadItems()
        }
    }

    private func deleteItems(at offsets: IndexSet) {
        items.remove(atOffsets: offsets)
    }

    private func moveItems(from source: IndexSet, to destination: Int) {
        items.move(fromOffsets: source, toOffset: destination)
    }
}
```

### Sectioned List

```swift
struct SectionedListView: View {
    let groupedItems: [String: [Item]]

    var body: some View {
        List {
            ForEach(groupedItems.keys.sorted(), id: \.self) { key in
                // iOS 26+ shows headers as written, not in capitals. Use title-style capitalization.
                Section(key) {
                    ForEach(groupedItems[key] ?? []) { item in
                        ItemRow(item: item)
                    }
                }
            }
        }
        .listStyle(.insetGrouped)
    }
}
```

### Swipe Actions and Reordering Outside List (iOS 27+)

```swift
@available(iOS 27.0, *)
struct CustomStackView: View {
    @State private var items: [Item] = []

    var body: some View {
        ScrollView {
            LazyVStack {
                ForEach(items) { item in
                    ItemRow(item: item)
                        .swipeActions {
                            Button("Delete", systemImage: "trash", role: .destructive) {
                                items.removeAll { $0.id == item.id }
                            }
                        }
                }
                .reorderable()
            }
            .reorderContainer(for: Item.self) { difference in
                move(difference)
            }
        }
        // Keeps one row open at a time and closes it on scroll
        .swipeActionsContainer()
    }

    private func move(
        _ difference: ReorderDifference<Item.ID, ReorderableSingleCollectionIdentifier>
    ) {
        let moved = difference.sources.compactMap { id in items.first { $0.id == id } }
        items.removeAll { difference.sources.contains($0.id) }

        switch difference.destination.position {
        case .before(let id):
            let index = items.firstIndex { $0.id == id } ?? items.endIndex
            items.insert(contentsOf: moved, at: index)
        case .end:
            items.append(contentsOf: moved)
        }
    }
}
```

`Item.ID` must be `Sendable`. On earlier iOS versions, keep these rows in a `List` with `swipeActions` and `onMove`.

### Search Integration

```swift
struct SearchableListView: View {
    @State private var searchText = ""
    @State private var items: [Item] = []

    private var filteredItems: [Item] {
        if searchText.isEmpty {
            return items
        }
        return items.filter { $0.name.localizedStandardContains(searchText) }
    }

    var body: some View {
        NavigationStack {
            List(filteredItems) { item in
                ItemRow(item: item)
            }
            .overlay {
                if filteredItems.isEmpty && !searchText.isEmpty {
                    ContentUnavailableView.search
                }
            }
            .searchable(text: $searchText, prompt: "Search items")
            .searchSuggestions {
                ForEach(searchSuggestions, id: \.self) { suggestion in
                    Text(suggestion)
                        .searchCompletion(suggestion)
                }
            }
            .navigationTitle("Items")
        }
    }
}
```

## Forms and Input

### Settings Form

```swift
struct SettingsView: View {
    @AppStorage("notifications") private var notificationsEnabled = true
    @AppStorage("soundEnabled") private var soundEnabled = true
    @State private var selectedTheme = Theme.system
    @State private var username = ""

    var body: some View {
        Form {
            Section("Account") {
                TextField("Username", text: $username)
                    .textContentType(.username)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
            }

            Section("Preferences") {
                Toggle("Enable Notifications", isOn: $notificationsEnabled)
                Toggle("Sound Effects", isOn: $soundEnabled)

                Picker("Theme", selection: $selectedTheme) {
                    ForEach(Theme.allCases) { theme in
                        Text(theme.rawValue).tag(theme)
                    }
                }
            }

            Section("About") {
                LabeledContent("Version", value: "1.0.0")

                Link("Privacy Policy", destination: URL(string: "https://example.com/privacy")!)
            }
        }
        .navigationTitle("Settings")
    }
}
```

### Custom Input Fields

```swift
struct ValidatedTextField: View {
    let title: String
    @Binding var text: String
    let errorMessage: String
    let validation: (String) -> Bool

    private var showsError: Bool {
        !text.isEmpty && !validation(text)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title)
                .font(.subheadline)
                .foregroundStyle(.secondary)
                .accessibilityHidden(true) // The field already carries the title

            TextField(title, text: $text)
                .systemBorder()

            if showsError {
                // Symbol and text, so the error does not depend on color
                Label(errorMessage, systemImage: "exclamationmark.circle.fill")
                    .font(.footnote)
                    .foregroundStyle(.red)
            }
        }
    }
}

extension View {
    /// `.roundedBorder` is deprecated in favor of `.bordered` on iOS 27.
    @ViewBuilder
    func systemBorder() -> some View {
        if #available(iOS 27.0, *) {
            textFieldStyle(.bordered)
        } else {
            textFieldStyle(.roundedBorder)
        }
    }
}
```

On iOS 27+, `textInputBorderShape(_:)` changes the shape of the border. In the message, state what to fix ("Use at least 8 characters"), not only that the input is invalid.

## Buttons and Actions

### Button Styles

```swift
// Main action. Keep to one or two prominent buttons per screen.
Button("Continue") {
    // action
}
.buttonStyle(.borderedProminent)
.controlSize(.large)

// Secondary button
Button("Not Now") {
    // action
}
.buttonStyle(.bordered)

// Destructive button
Button("Delete", role: .destructive) {
    // action
}
.buttonStyle(.bordered)

// Custom button style
struct ScaleButtonStyle: ButtonStyle {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .opacity(configuration.isPressed ? 0.7 : 1)
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.95 : 1)
            .animation(.easeInOut(duration: 0.1), value: configuration.isPressed)
    }
}
```

### Liquid Glass Buttons (iOS 26+)

```swift
struct MapControls: View {
    var body: some View {
        if #available(iOS 26.0, *) {
            // A container lets nearby glass shapes blend and draws them faster
            GlassEffectContainer(spacing: 12) {
                VStack(spacing: 12) { controls }
                    .buttonStyle(.glass)
            }
        } else {
            VStack(spacing: 12) { controls }
                .buttonStyle(.bordered)
                .background(.regularMaterial, in: .rect(cornerRadius: 12))
        }
    }

    @ViewBuilder
    private var controls: some View {
        Button("Current Location", systemImage: "location") { }
            .labelStyle(.iconOnly)
        Button("Map Layers", systemImage: "square.3.layers.3d") { }
            .labelStyle(.iconOnly)
    }
}
```

Use `.glass` and `.glassProminent` for controls that float over content. Inside lists, forms, and cards, use `.bordered` and `.borderedProminent`. Toolbar buttons receive glass from the system, so apply no button style to them.

### Menu and Context Menu

```swift
// Menu button. The title is read by VoiceOver even when only the symbol shows.
Menu("More", systemImage: "ellipsis") {
    Button("Edit", systemImage: "pencil") { }
    Button("Duplicate", systemImage: "plus.square.on.square") { }
    Divider()
    Button("Delete", systemImage: "trash", role: .destructive) { }
}
.labelStyle(.iconOnly)

// Context menu on any view
Text("Long press me")
    .contextMenu {
        Button("Copy", systemImage: "doc.on.doc") { }
        Button("Share", systemImage: "square.and.arrow.up") { }
    } preview: {
        ItemPreviewView()
    }
```

- A context menu stays hidden until the user opens it. Provide the same actions in a visible location.
- In a toolbar on iOS 27+, use `ToolbarOverflowMenu` instead of an ellipsis `Menu`.
- iPadOS 27 and macOS 27 hide SF Symbols in the menu bar, and macOS 27 hides them in context menus. Refer to the menu rules in `hig-patterns.md`.

## Sheets and Modals

### Sheet Presentation

```swift
struct ParentView: View {
    @State private var showSettings = false
    @State private var selectedItem: Item?

    var body: some View {
        List(items) { item in
            Button(item.name) {
                selectedItem = item
            }
        }
        .toolbar {
            Button("Settings", systemImage: "gearshape") {
                showSettings = true
            }
        }
        .sheet(isPresented: $showSettings) {
            SettingsSheet()
                .presentationDetents([.medium, .large])
                .presentationDragIndicator(.visible)
        }
        .sheet(item: $selectedItem) { item in
            ItemDetailSheet(item: item)
                .presentationDetents([.height(300), .large])
        }
    }
}

struct SettingsSheet: View {
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            SettingsContent()
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button("Cancel", role: .cancel) {
                            dismiss()
                        }
                    }
                    ToolbarItem(placement: .confirmationAction) {
                        Button("Done") {
                            save()
                            dismiss()
                        }
                    }
                }
        }
    }
}
```

With the iOS 27 SDK, `controlSize` and button border settings on the presenting view do not apply to the sheet. Set those modifiers inside the sheet.

### Confirmation Dialog

```swift
struct DeleteItemButton: View {
    let item: Item
    @State private var itemToDelete: Item?

    var body: some View {
        Button("Delete", systemImage: "trash", role: .destructive) {
            itemToDelete = item
        }
        // Item-bound form: build with Xcode 27 or later, runs on iOS 15 and later.
        .confirmationDialog(
            "Delete this item?",
            item: $itemToDelete,
            titleVisibility: .visible
        ) { item in
            Button("Delete", role: .destructive) {
                delete(item)
            }
            // The system adds Cancel
        } message: { item in
            Text("\(item.name) will be removed from all your devices.")
        }
    }
}
```

With an older Xcode version, use `isPresented:` with `presenting:`. Attach the dialog to the control that opens it because on iOS 26+ the dialog appears from that control. A button inside `ToolbarOverflowMenu` is the exception; attach that dialog to a view outside the menu.

### Alert

```swift
struct SaveView: View {
    @State private var saveError: SaveError? // enum SaveError: LocalizedError

    var body: some View {
        Button("Save") {
            do {
                try save()
            } catch {
                saveError = .couldNotSave
            }
        }
        // Title comes from errorDescription. Xcode 27+, iOS 15+.
        .alert(error: $saveError) { _ in
            Button("Try Again") { }
            Button("Cancel", role: .cancel) { }
        } message: { error in
            Text(error.recoverySuggestion ?? "")
        }
    }
}
```

Use an alert for information that the user must see immediately. Use a confirmation dialog for choices about an action that the user just started. Name each button after its action; use OK only for informational alerts.

## Loading and Progress

### Progress Indicators

```swift
// Indeterminate spinner
ProgressView()

// Determinate progress
ProgressView(value: downloadProgress, total: 1.0) {
    Text("Downloading")
} currentValueLabel: {
    Text(downloadProgress, format: .percent.precision(.fractionLength(0)))
}

// Loading view for work that blocks the whole screen
struct LoadingOverlay: View {
    let message: String

    var body: some View {
        ZStack {
            Rectangle()
                .fill(.black.opacity(0.4))
                .ignoresSafeArea()

            VStack(spacing: 16) {
                ProgressView()
                    .controlSize(.large)

                Text(message)
                    .font(.subheadline)
            }
            .padding(24)
            .background(.regularMaterial, in: .rect(cornerRadius: 16))
        }
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isModal)
    }
}
```

Load content in place when possible and keep the rest of the screen usable. If you know the amount of work, use a determinate indicator.

### Skeleton Loading

```swift
struct SkeletonList: View {
    let items: [Item]?

    var body: some View {
        if let items {
            List(items) { ItemRow(item: $0) }
        } else {
            // Real rows with sample data, drawn as placeholders
            List(Item.samples) { ItemRow(item: $0) }
                .redacted(reason: .placeholder)
                .disabled(true)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("Loading")
        }
    }
}
```

Redacted rows keep the size of the real rows, so the list does not shift when content loads.

## Async Content Loading

### AsyncImage

```swift
AsyncImage(url: imageURL) { phase in
    switch phase {
    case .empty:
        ProgressView()
    case .success(let image):
        image
            .resizable()
            .scaledToFill()
    case .failure:
        Image(systemName: "photo")
            .foregroundStyle(.secondary)
    @unknown default:
        EmptyView()
    }
}
.frame(width: 100, height: 100)
.clipShape(.rect(cornerRadius: 8))
```

On iOS 27+, `AsyncImage` follows the HTTP cache headers from the server in every app. On iOS 27+, apps built with Xcode 27 can also pass a `URLRequest` with `AsyncImage(request:)` or a session with `asyncImageURLSession(_:)`. Before iOS 27, `AsyncImage` does not cache images between appearances.

### Task-Based Loading

```swift
struct AsyncContentView: View {
    enum LoadState {
        case loading
        case loaded([Item])
        case failed(any Error)
    }

    @State private var state = LoadState.loading

    var body: some View {
        Group {
            switch state {
            case .loading:
                ProgressView("Loading")
            case .failed(let error):
                ContentUnavailableView {
                    Label("Unable to Load", systemImage: "exclamationmark.triangle")
                } description: {
                    Text(error.localizedDescription)
                } actions: {
                    Button("Try Again") {
                        Task { await loadItems() }
                    }
                }
            case .loaded(let items) where items.isEmpty:
                ContentUnavailableView(
                    "No Items",
                    systemImage: "tray",
                    description: Text("Add your first item to get started.")
                )
            case .loaded(let items):
                List(items) { item in
                    ItemRow(item: item)
                }
            }
        }
        // Cancelled automatically when the view goes away
        .task {
            await loadItems()
        }
    }

    private func loadItems() async {
        state = .loading
        do {
            state = .loaded(try await api.fetchItems())
        } catch is CancellationError {
            // The view went away. Nothing to show.
        } catch {
            state = .failed(error)
        }
    }
}
```

## Animations

### Implicit Animations

```swift
struct AnimatedCard: View {
    @State private var isExpanded = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        Button {
            withAnimation(.snappy) {
                isExpanded.toggle()
            }
        } label: {
            VStack {
                Text("Tap to expand")

                if isExpanded {
                    Text("Additional content here")
                        .transition(
                            reduceMotion ? .opacity : .move(edge: .top).combined(with: .opacity)
                        )
                }
            }
            .padding()
            .frame(maxWidth: .infinity)
            .background(.tint.opacity(0.1), in: .rect(cornerRadius: 12))
        }
        .buttonStyle(.plain)
        .accessibilityValue(isExpanded ? "Expanded" : "Collapsed")
    }
}
```

### Custom Transitions

```swift
// iOS 17+: conform to Transition
struct ScaleAndFadeTransition: Transition {
    func body(content: Content, phase: TransitionPhase) -> some View {
        content
            .scaleEffect(phase.isIdentity ? 1 : 0.8)
            .opacity(phase.isIdentity ? 1 : 0)
    }
}

extension Transition where Self == ScaleAndFadeTransition {
    static var scaleAndFade: Self { Self() }
}

// Built-in transitions combine without a new type
extension AnyTransition {
    static var slideAndFade: AnyTransition {
        .asymmetric(
            insertion: .move(edge: .trailing).combined(with: .opacity),
            removal: .move(edge: .leading).combined(with: .opacity)
        )
    }
}
```

### Phase Animator (iOS 17+)

```swift
struct FavoriteButton: View {
    @State private var favoriteCount = 0

    var body: some View {
        Button("Favorite", systemImage: "heart") {
            favoriteCount += 1
        }
        .buttonStyle(.borderedProminent)
        // Runs when the count changes. Without a trigger it repeats forever.
        .phaseAnimator([false, true], trigger: favoriteCount) { content, phase in
            content
                .scaleEffect(phase ? 1.1 : 1.0)
        } animation: { _ in
            .snappy(duration: 0.2)
        }
    }
}
```

When Reduce Motion is enabled, avoid repeating, scaling, and sliding effects; use a fade transition instead.

## Gestures

### Drag Gesture

```swift
struct DraggableCard: View {
    @State private var offset = CGSize.zero
    @State private var isDragging = false

    var body: some View {
        RoundedRectangle(cornerRadius: 16)
            .fill(.tint)
            .frame(width: 200, height: 150)
            .offset(offset)
            .scaleEffect(isDragging ? 1.05 : 1.0)
            .gesture(
                DragGesture()
                    .onChanged { value in
                        offset = value.translation
                        isDragging = true
                    }
                    .onEnded { _ in
                        withAnimation(.spring) {
                            offset = .zero
                            isDragging = false
                        }
                    }
            )
    }
}
```

### Simultaneous Gestures

```swift
struct ZoomableImage: View {
    @State private var scale = 1.0
    @State private var lastScale = 1.0

    var body: some View {
        Image("photo")
            .resizable()
            .scaledToFit()
            .scaleEffect(scale)
            // MagnifyGesture (iOS 17+) replaces the deprecated MagnificationGesture
            .gesture(
                MagnifyGesture()
                    .onChanged { value in
                        scale = lastScale * value.magnification
                    }
                    .onEnded { _ in
                        lastScale = scale
                    }
            )
            .simultaneousGesture(
                TapGesture(count: 2)
                    .onEnded {
                        withAnimation {
                            scale = 1.0
                            lastScale = 1.0
                        }
                    }
            )
    }
}
```

- Provide an alternative control for every gesture, such as a button or an accessibility action.
- With the iOS 27 SDK, `Text` with `.textSelection(.enabled)` includes system selection gestures. If your custom gesture must take precedence, attach it with `.highPriorityGesture()`.
- Use `Button` instead of `onTapGesture` for single-tap actions.
