# macOS Scenes Reference

> SwiftUI scene types for macOS apps: `Settings`, `MenuBarExtra`, `WindowGroup`, `Window`, `UtilityWindow`, and `DocumentGroup`. This reference covers macOS-only scenes and cross-platform scenes with macOS-specific behavior.

## Contents

- [Quick Lookup Table](#quick-lookup-table)
- [Settings (macOS-only)](#settings-macos-only)
- [MenuBarExtra (macOS-only)](#menubarextra-macos-only)
- [WindowGroup (macOS behavior)](#windowgroup-macos-behavior)
- [Window](#window)
- [UtilityWindow (macOS-only)](#utilitywindow-macos-only)
- [DocumentGroup](#documentgroup)
- [Platform Conditionals](#platform-conditionals)
- [Best Practices](#best-practices)

---

## Quick Lookup Table

| API | Availability | macOS-Only? | macOS-Specific Behavior |
|-----|-------------|:-----------:|------------------------|
| `WindowGroup` | macOS 11.0+ | No | Multiple window instances, tabbed interface, automatic Window menu commands |
| `Window` | macOS 13.0+ (also visionOS 26.0+) | No | App quits when sole window closes; adds itself to Windows menu |
| `UtilityWindow` | macOS 15.0+ | Yes | Floating tool palette; receives `FocusedValues` from active main window |
| `Settings` | macOS 11.0+ | Yes | Presents the Settings window (Cmd+,) |
| `MenuBarExtra` | macOS 13.0+ | Yes | Persistent icon or menu in the system menu bar |
| `DocumentGroup` | macOS 11.0+ | No | Document-based menu bar commands (File > New, Open, Save); multiple document windows |

---

## Settings (macOS-only)

The `Settings` scene presents the app Settings window, accessible through **Cmd+,** or the app menu. SwiftUI automatically enables the Settings menu item and manages the window lifecycle.

```swift
Settings {
    TabView {
        Tab("General", systemImage: "gear") { GeneralSettingsView() }
        Tab("Advanced", systemImage: "star") { AdvancedSettingsView() }
    }
    .scenePadding()
    .frame(maxWidth: 350, minHeight: 100)
}
```

Use `TabView` with `Tab` items on macOS 15.0+ for multi-pane settings. For earlier macOS versions, use `tabItem(_:)`. Each tab typically contains a `Form` with controls backed by `@AppStorage`.

### SettingsLink (macOS 14.0+)

`SettingsLink` is a button that opens the Settings scene.

```swift
struct SidebarFooter: View {
    var body: some View {
        SettingsLink {
            Label("Settings", systemImage: "gear")
        }
    }
}
```

### openSettings environment action (macOS 14.0+)

Use the `openSettings` environment action to open or bring the Settings window to the front programmatically.

```swift
struct OpenSettingsButton: View {
    @Environment(\.openSettings) private var openSettings

    var body: some View {
        Button("Open Settings") {
            openSettings()
        }
    }
}
```

---

## MenuBarExtra (macOS-only)

`MenuBarExtra` renders a persistent control in the system menu bar. Two styles are available:

- **`.menu`** (default): Standard dropdown menu.
- **`.window`**: Popover panel with custom SwiftUI views.

### Menu-style (dropdown)

```swift
MenuBarExtra("My Utility", systemImage: "hammer") {
    Button("Action One") { /* ... */ }
    Button("Action Two") { /* ... */ }
    Divider()
    Button("Quit") { NSApplication.shared.terminate(nil) }
}
```

### Window-style (popover panel)

```swift
MenuBarExtra("Status", systemImage: "chart.bar") {
    DashboardView()
        .frame(width: 240)
}
.menuBarExtraStyle(.window)
```

**Variations:**

- **Toggleable**: Pass `isInserted:` with an `@AppStorage` binding so users can show or hide the extra: `MenuBarExtra("Status", systemImage: "chart.bar", isInserted: $showMenuBarExtra)`.
- **Menu-bar-only app**: Use `MenuBarExtra` as the sole scene and set `LSUIElement = true` in Info.plist to hide the Dock icon. The app terminates automatically if the user removes the extra from the menu bar.

---

## WindowGroup (macOS behavior)

On macOS, `WindowGroup` supports these features:

- **Multiple window instances**: Users can open multiple windows from File > New Window.
- **Tabbed interface**: Users can merge windows into tabs.
- **Automatic Window menu**: Commands for window management appear automatically.

```swift
@main
struct Mail: App {
    var body: some Scene {
        // Basic multi-window support
        WindowGroup {
            MailViewer()
        }

        // Data-presenting window opened programmatically
        WindowGroup("Message", for: Message.ID.self) { $messageID in
            MessageDetail(messageID: messageID)
        }
    }
}

// Open a specific window programmatically
struct NewMessageButton: View {
    var message: Message
    @Environment(\.openWindow) private var openWindow

    var body: some View {
        Button("Open Message") {
            openWindow(value: message.id)
        }
    }
}
```

> **Key difference from `Window`:** `WindowGroup` keeps the app running even after all windows close. `Window` as the sole scene quits the app when the window closes.

---

## Window

`Window` defines a single, unique window scene. The system ensures that only one instance exists.

```swift
@main
struct Mail: App {
    var body: some Scene {
        WindowGroup {
            MailViewer()
        }

        // Supplementary singleton window
        Window("Connection Doctor", id: "connection-doctor") {
            ConnectionDoctor()
        }
    }
}

// Open programmatically — brings to front if already open
struct OpenDoctorButton: View {
    @Environment(\.openWindow) private var openWindow

    var body: some View {
        Button("Connection Doctor") {
            openWindow(id: "connection-doctor")
        }
    }
}
```

### Window as sole scene

If `Window` is the only scene, the app quits when the window closes:

```swift
@main
struct VideoCall: App {
    var body: some Scene {
        Window("VideoCall", id: "main") {
            CameraView()
        }
    }
}
```

> **Recommendation:** In most cases, prefer `WindowGroup` for the primary scene. Use `Window` for supplementary singleton windows.

---

## UtilityWindow (macOS-only)

`UtilityWindow` is a specialized floating window for tool palettes and inspector panels. It is available on macOS 15.0 and later.

**Key behaviors:**

- Receives `FocusedValues` from the focused main scene, like menu bar commands.
- Floats above main windows with a default level of `.floating`.
- Hides when it is no longer active.
- Becomes focused only when explicitly needed, such as when clicking the title bar or a focusable view.
- Dismisses with the Escape key while focused.
- Disables minimization by default.
- Automatically adds a show or hide item to the View menu.

```swift
@main
struct PhotoBrowser: App {
    var body: some Scene {
        WindowGroup {
            PhotoGallery()
        }

        UtilityWindow("Photo Info", id: "photo-info") {
            PhotoInfoViewer()
        }
    }
}

struct PhotoInfoViewer: View {
    // Automatically updates based on whichever main window is focused.
    // PhotoSelection is an @Observable class published with .focusedSceneValue(_:)
    @FocusedValue(PhotoSelection.self) private var selectedPhotos

    var body: some View {
        if let photos = selectedPhotos {
            Text("\(photos.count) photos selected")
        } else {
            Text("No selection")
                .foregroundStyle(.secondary)
        }
    }
}
```

> **Tip:** Remove the automatic View menu item with `.commandsRemoved()` and place a `WindowVisibilityToggle` elsewhere in your commands.

---

## DocumentGroup

`DocumentGroup` supports document-based apps with automatic file management. On macOS, it provides:

- **Document-based menu bar commands**: File > New, Open, Save, and Revert.
- **Multiple document windows**: Simultaneous editing of multiple documents.
- **iOS behavior**: Shows a document browser instead.

> **SDK 27+:** On iOS 27, macOS 27, and visionOS 27 or later, prefer the `Document` protocol (`ReadableDocument` or `WritableDocument`) with the closure-based `DocumentGroup` initializer. See `references/document-apps.md`. The rest of this section covers `FileDocument` and `ReferenceFileDocument`, which are soft-deprecated in SDK 27 but remain compatible for older deployment targets.

```swift
DocumentGroup(newDocument: TextFile()) { config in
    ContentView(document: config.$document)
}
```

For deployment targets earlier than the 27 releases, the document type must conform to `FileDocument` (value type) or `ReferenceFileDocument` (reference type). Key requirements:

```swift
struct TextFile: FileDocument {
    static var readableContentTypes: [UTType] { [.plainText] }
    var text: String = ""
    init() {}
    init(configuration: ReadConfiguration) throws {
        text = String(data: configuration.file.regularFileContents ?? Data(), encoding: .utf8) ?? ""
    }
    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper {
        FileWrapper(regularFileWithContents: Data(text.utf8))
    }
}
```

For multiple document types, add additional `DocumentGroup` scenes. Use `DocumentGroup(viewing:)` for read-only formats.

---

## Platform Conditionals

Always wrap macOS-only scenes in `#if os(macOS)`:

```swift
@main
struct MyApp: App {
    var body: some Scene {
        WindowGroup {
            ContentView()
        }

        #if os(macOS)
        Settings {
            SettingsView()
        }

        MenuBarExtra("Status", systemImage: "bolt") {
            StatusMenu()
        }
        #endif
    }
}
```

---

## Best Practices

- **Use `Settings`** for app settings instead of a custom window.
- **Use `MenuBarExtra`** for menu bar items instead of managing AppKit `NSStatusItem` directly.
- **Use `WindowGroup`** as the primary scene and reserve `Window` for supplementary singletons.
- **Use `UtilityWindow`** for inspectors and palettes because it handles floating, focus, and visibility automatically.
- **Use `DocumentGroup`** for document-based apps to get the full File menu and document lifecycle.
- **Gate macOS-only scenes** with `#if os(macOS)` for multiplatform projects.
- **Use `openWindow(id:)`** to open windows programmatically and bring existing windows to the front.
