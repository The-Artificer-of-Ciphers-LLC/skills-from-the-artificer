# macOS Window & Toolbar Styling Reference

> This reference covers window configuration, toolbar styles, sizing, positioning, and navigation patterns for macOS SwiftUI apps.

## Contents

- [Quick Lookup Table](#quick-lookup-table)
- [Toolbar Styles](#toolbar-styles)
- [Window Style](#window-style)
- [Window Sizing](#window-sizing)
- [MenuBarExtra Style (macOS-only)](#menubarextra-style-macos-only)
- [Navigation Layout (macOS behavior)](#navigation-layout-macos-behavior)
- [Commands and Keyboard](#commands-and-keyboard)
- [Best Practices](#best-practices)

---

## Quick Lookup Table

| API | Availability | macOS-Only? | Usage |
|-----|-------------|:-----------:|-------|
| `windowToolbarStyle(_:)` | macOS 11.0+ | Yes | Sets toolbar style to `.unified`, `.unifiedCompact`, or `.expanded` |
| `windowStyle(_:)` | macOS 11.0+ | No (also visionOS) | Supports `.hiddenTitleBar` for chromeless windows |
| `windowResizability(_:)` | macOS 13.0+ | No | Controls the resize handle and green zoom button behavior |
| `defaultSize(width:height:)` | macOS 13.0+ | No | Sets initial frame size when a user creates a new window |
| `defaultPosition(_:)` | macOS 13.0+ | Yes | Sets initial window position on screen |
| `defaultWindowPlacement(_:)` | macOS 15.0+ | No (also visionOS) | Computes initial size and position for a new window |
| `windowIdealPlacement(_:)` | macOS 15.0+ | Yes | Computes size and position when a window zooms |
| `menuBarExtraStyle(_:)` | macOS 13.0+ | Yes | Sets MenuBarExtra to `.menu` or `.window` style |
| `NavigationSplitView` | macOS 13.0+ | No | Displays columns side by side with a translucent sidebar on macOS |
| `inspector(isPresented:content:)` | macOS 14.0+ | No | Displays a trailing-edge sidebar panel that users can resize by dragging |

---

## Toolbar Styles

### windowToolbarStyle (macOS-only)

This modifier controls how SwiftUI displays the toolbar and title bar. Apply it to a scene.

```swift
@main
struct MyApp: App {
    var body: some Scene {
        WindowGroup {
            ContentView()
        }
        // Title bar and toolbar in a single row
        .windowToolbarStyle(.unified)
    }
}
```

**Available styles:**

| Style | Description |
|-------|-------------|
| `.automatic` | System default |
| `.unified` | Displays the title bar and toolbar in a single combined row |
| `.unifiedCompact` | Matches `.unified` with reduced vertical height |
| `.expanded` | Displays the title bar above the toolbar for more toolbar space |

```swift
// Unified compact — minimal chrome
.windowToolbarStyle(.unifiedCompact)

// Expanded — title bar above toolbar
.windowToolbarStyle(.expanded)

// Unified with title hidden
.windowToolbarStyle(.unified(showsTitle: false))
```

### Toolbar content

```swift
struct ContentView: View {
    @State private var searchText = ""

    var body: some View {
        NavigationSplitView {
            SidebarView()
        } detail: {
            DetailView()
        }
        .toolbar {
            ToolbarItem(placement: .automatic) {
                Button(action: addItem) {
                    Label("Add", systemImage: "plus")
                }
            }
        }
        .searchable(text: $searchText, placement: .sidebar)
    }
}
```

---

## Window Style

### windowStyle

Set the visual style of a window. Use `.hiddenTitleBar` for chromeless, immersive windows.

```swift
// Standard title bar (default)
WindowGroup {
    ContentView()
}
.windowStyle(.titleBar)

// Hidden title bar — chromeless window
WindowGroup {
    ContentView()
}
.windowStyle(.hiddenTitleBar)
```

> **Use case:** Use `.hiddenTitleBar` for media players, custom-chrome apps, or immersive experiences that do not need a standard title bar.

---

## Window Sizing

### windowResizability, defaultSize, defaultPosition

These modifiers work together to configure window sizing and placement:

```swift
WindowGroup {
    ContentView()
        .frame(minWidth: 600, minHeight: 400)
}
.defaultSize(width: 900, height: 600)
.defaultPosition(.center)
.windowResizability(.contentMinSize)
```

**`windowResizability` options:**

| Value | Behavior |
|-------|----------|
| `.automatic` | Uses `.contentSize` for `Settings` windows and `.contentMinSize` for other windows |
| `.contentSize` | Matches window minimum and maximum sizes to content limits; allows resizing only between them |
| `.contentMinSize` | Matches window minimum size to content minimum size with no maximum |

**`defaultPosition` options:** `.center`, `.topLeading`, `.top`, `.topTrailing`, `.leading`, `.trailing`, `.bottomLeading`, `.bottom`, `.bottomTrailing`

**Guidelines:**
- Set `minWidth` and `minHeight` with `.frame()` on content, and enforce them with `.contentMinSize`.
- Use `.defaultSize()` for initial dimensions that are larger than the minimum dimensions.
- `defaultSize` also accepts `CGSize`.

### defaultWindowPlacement and windowIdealPlacement (macOS 15.0+)

Both modifiers take a closure with two parameters: a proxy for the window content and a context with display geometry. Use `defaultWindowPlacement` to set the initial size and position of a new window:

```swift
.defaultWindowPlacement { content, context in
    let bounds = context.defaultDisplay.visibleRect
    let size = content.sizeThatFits(.unspecified)
    let position = CGPoint(x: bounds.midX - size.width / 2,
                           y: bounds.maxY - size.height - 140)
    return WindowPlacement(position, size: size)
}
```

Use `windowIdealPlacement` to set the size and position that a window takes when the user zooms it:

```swift
.windowIdealPlacement { content, context in
    let bounds = context.defaultDisplay.visibleRect
    let size = content.sizeThatFits(ProposedViewSize(width: nil, height: bounds.height))
    return WindowPlacement(width: size.width, height: size.height)
}
```

---

## MenuBarExtra Style (macOS-only)

Choose between a dropdown menu and a popover panel for `MenuBarExtra`.

```swift
// Dropdown menu (default)
MenuBarExtra("Status", systemImage: "chart.bar") {
    Button("Action") { /* ... */ }
}
.menuBarExtraStyle(.menu)

// Popover panel with custom SwiftUI content
MenuBarExtra("Status", systemImage: "chart.bar") {
    DashboardView()
}
.menuBarExtraStyle(.window)
```

---

## Navigation Layout (macOS behavior)

### NavigationSplitView

On macOS, `NavigationSplitView` displays columns side by side with system sidebar styling. Users can resize columns within the limits that you set.

```swift
NavigationSplitView {
    List(items, selection: $selectedId) { item in
        Text(item.name)
    }
    .navigationSplitViewColumnWidth(min: 180, ideal: 220, max: 300)
} detail: {
    DetailView(id: selectedId)
}
.navigationSplitViewStyle(.balanced)
```

Use the three-column variant (`sidebar`, `content`, and `detail`) for master-detail-detail layouts. Customize column widths with `.navigationSplitViewColumnWidth(min:ideal:max:)`.

### Inspector (macOS 14.0+)

An inspector is a trailing-edge panel for supplementary information. On macOS, it appears as a sidebar-style panel that users can resize by dragging its edge.

```swift
struct ContentView: View {
    @State private var showInspector = false

    var body: some View {
        MainContent()
            .inspector(isPresented: $showInspector) {
                InspectorView()
                    .inspectorColumnWidth(min: 200, ideal: 250, max: 400)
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

---

## Commands and Keyboard

### Commands, CommandGroup, CommandMenu

Define menu bar commands with these types. On macOS, they populate the menu bar directly. On iPadOS 26+, they appear in the menu bar. They also appear in the shortcut list when the user holds Command.

```swift
.commands {
    CommandMenu("Tools") {
        Button("Run Analysis") { /* ... */ }
            .keyboardShortcut("r", modifiers: [.command, .shift])
    }
    CommandGroup(after: .newItem) {
        Button("New From Template...") { /* ... */ }
    }
}
```

The `CommandGroup` placement options include `.replacing(_:)` to replace a system group, and `.before(_:)` or `.after(_:)` to insert adjacent to it. Common placements include `.newItem`, `.saveItem`, `.help`, `.toolbar`, and `.sidebar`.

**Menu icons (macOS 27, iPadOS 27):** The menu bar and macOS context menus hide menu item symbol images by default. Non-symbol images stay visible, and SwiftUI still shows icons for some system items such as Settings, Share, and Print. Give an item an icon only when it represents an object or concept, not an action. Force the icon with `.labelStyle(.titleAndIcon)`:

```swift
Button { open(project) } label: {
    Label(project.name, systemImage: "folder")
}
.labelStyle(.titleAndIcon)
```

In apps built with the 27 SDKs, a `LabeledContent` inside a `Menu` shows its value as the item subtitle.

### KeyboardShortcut

On macOS, the system displays shortcuts alongside menu items. When several controls share a shortcut, SwiftUI uses the first control it finds in this order: key window, main window, then command groups.

```swift
Button("Save") {
    save()
}
.keyboardShortcut("s", modifiers: .command)

Button("Delete") {
    delete()
}
.keyboardShortcut(.delete, modifiers: .command)
```

### openWindow

Use `openWindow` to open a window programmatically. If the target window is already open, `openWindow` brings it to the front.

```swift
struct ToolbarActions: View {
    let message: Message
    @Environment(\.openWindow) private var openWindow

    var body: some View {
        Button("Connection Doctor") {
            openWindow(id: "connection-doctor")
        }

        Button("Show Message") {
            openWindow(value: message.id)  // Type-matched to WindowGroup
        }
    }
}
```

---

## Best Practices

- **Use `.unified` or `.unifiedCompact`** for most apps; use `.expanded` only when you need many toolbar items.
- **Set minimum frame sizes on content** and use `.windowResizability(.contentMinSize)` to enforce them.
- **Always provide `defaultSize`** so new windows start at a reasonable size.
- **Use `NavigationSplitView`** for sidebar navigation instead of `HSplitView`.
- **Use `.inspector(isPresented:)`** for supplementary panels because it integrates with the toolbar automatically.
- **Define `Commands`** for all repeatable actions because macOS users expect keyboard shortcuts.
- **Use `#if os(macOS)`** to wrap macOS-only window configuration in multiplatform projects.
