# macOS Views & Components Reference

> macOS-specific SwiftUI views, file operations, drag and drop, and AppKit interop. This reference covers `HSplitView`, `VSplitView`, `Table`, `PasteButton`, file dialogs, cross-app drag and drop, and `NSViewRepresentable`.

## Contents

- [Quick Lookup Table](#quick-lookup-table)
- [HSplitView & VSplitView (macOS-only)](#hsplitview-vsplitview-macos-only)
- [Table](#table)
- [PasteButton & Copying](#pastebutton-copying)
- [File Operations](#file-operations)
- [Drag, Drop & Pasteboard](#drag-drop-pasteboard)
- [AppKit Interop](#appkit-interop)
- [macOS 27 SDK Changes](#macos-27-sdk-changes)
- [Best Practices](#best-practices)

---

## Quick Lookup Table

### Views

| API | Availability | macOS-Only? | Usage |
|-----|-------------|:-----------:|-------|
| `HSplitView` | macOS 10.15+ | Yes | Horizontal resizable split layout with user-draggable dividers |
| `VSplitView` | macOS 10.15+ | Yes | Vertical resizable split layout with user-draggable dividers |
| `Table` | macOS 12.0+ | No | Full multi-column layout with sorting; on iOS compact, columns collapse |
| `PasteButton` | macOS 10.15+ | No | System button that reads clipboard; does not auto-validate on macOS |
| `copyable(_:)` | macOS 13.0+ (iOS 27.0+) | No | Supplies `Transferable` items for the system Copy command |

### File Operations

| API | Availability | macOS-Only? | Usage |
|-----|-------------|:-----------:|-------|
| `fileImporter()` | macOS 11.0+ | No | Native NSOpenPanel with column/list/gallery view, sidebar, tags, QuickLook |
| `fileExporter()` | macOS 11.0+ | No | Native NSSavePanel with format dropdown, tags field |
| `fileMover()` | macOS 11.0+ | No | Native macOS move panel with Finder-like navigation |
| `fileDialogMessage(_:)` | macOS 14.0+ | No (iOS 17.0+) | Custom message text in file dialogs |
| `fileDialogConfirmationLabel(_:)` | macOS 14.0+ | No (iOS 17.0+) | Custom confirm button text in file dialogs |
| `fileExporterFilenameLabel(_:)` | macOS 14.0+ | No (iOS 17.0+) | Custom filename field label in file exporter |

### Drag, Drop & Pasteboard

| API | Availability | macOS-Only? | Usage |
|-----|-------------|:-----------:|-------|
| `onDrag(_:)` / `draggable(_:)` | macOS 10.15+ / 13.0+ | No | Drag image follows cursor; items draggable between apps |
| `onDrop(of:delegate:)` / `dropDestination(for:isEnabled:action:)` | macOS 11.0+ / 26.0+ | No | Accepts drops from any macOS app including Finder |

### AppKit Interop

| API | Availability | macOS-Only? | Usage |
|-----|-------------|:-----------:|-------|
| `NSViewRepresentable` | macOS 10.15+ | Yes | Wrap an AppKit `NSView` in SwiftUI |
| `NSViewControllerRepresentable` | macOS 10.15+ | Yes | Wrap an AppKit `NSViewController` in SwiftUI |
| `NSHostingController` | macOS 10.15+ | Yes | Host SwiftUI inside an AppKit view controller |
| `NSHostingView` | macOS 10.15+ | Yes | Host SwiftUI inside an AppKit `NSView` hierarchy |

---

## HSplitView & VSplitView (macOS-only)

`HSplitView` and `VSplitView` create resizable split layouts with user-draggable dividers. Use them for IDE-style panes where all panels are equal peers. `VSplitView` works identically to `HSplitView` but splits vertically. Use `minHeight` instead of `minWidth` for `VSplitView`.

```swift
HSplitView {
    FileTreeView()
        .frame(minWidth: 200)
    CodeEditorView()
        .frame(minWidth: 400)
    PreviewPane()
        .frame(minWidth: 200)
}
```

> **When to use which:**
> - **`NavigationSplitView`**: Sidebar-based navigation where the sidebar drives content or detail.
> - **`HSplitView` and `VSplitView`**: IDE-style layouts where all panes are equal peers.

---

## Table

For `Table` basics (creation, selection, sorting, and adaptive compact layout), see `list-patterns.md`. This section covers macOS-specific table styling.

### Table styles

```swift
// Bordered with visible grid lines (macOS-only)
Table(people) { /* columns */ }
    .tableStyle(.bordered)

// Bordered with alternating row backgrounds
Table(people) { /* columns */ }
    .tableStyle(.bordered)
    .alternatingRowBackgrounds()

// Inset (no borders)
Table(people) { /* columns */ }
    .tableStyle(.inset)

// Hide column headers
Table(people) { /* columns */ }
    .tableColumnHeaders(.hidden)
```

`alternatingRowBackgrounds(_:)` and `tableColumnHeaders(_:)` require macOS 14.0+. Apply `.alternatingRowBackgrounds()` as a separate modifier instead of passing `alternatesRowBackgrounds:` to `.bordered`, which is soft-deprecated.

---

## PasteButton & Copying

### PasteButton

`PasteButton` is a system button that reads clipboard content through `Transferable`. Unlike iOS, macOS does not automatically validate pasteboard changes for `PasteButton`.

```swift
struct ClipboardView: View {
    @State private var pastedText = ""

    var body: some View {
        HStack {
            PasteButton(payloadType: String.self) { strings in
                pastedText = strings.first ?? ""
            }
            Divider()
            Text(pastedText)
            Spacer()
        }
    }
}
```

### Copying

SwiftUI has no built-in copy button. Use `copyable(_:)` so the Copy command (Cmd+C) works on a focused view or list selection. Use `NSPasteboard` for a custom copy button:

```swift
struct CopyableContent: View {
    let shareableText = "Hello, world!"

    var body: some View {
        HStack {
            Text(shareableText)
            Button("Copy", systemImage: "doc.on.doc") {
                NSPasteboard.general.clearContents()
                NSPasteboard.general.setString(shareableText, forType: .string)
            }
        }
        .focusable()
        .copyable([shareableText])
    }
}
```

`cuttable(for:action:)` and `pasteDestination(for:action:validator:)` support the Cut and Paste commands. All three modifiers require macOS 13.0+ or iOS 27.0+.

---

## File Operations

### fileImporter

On macOS, `fileImporter` presents a native `NSOpenPanel` with column, list, and gallery views, sidebar favorites, tags, and QuickLook.

```swift
.fileImporter(
    isPresented: $showImporter,
    allowedContentTypes: [.pdf],
    allowsMultipleSelection: false
) { result in
    if case .success(let urls) = result, let url = urls.first {
        guard url.startAccessingSecurityScopedResource() else { return }
        defer { url.stopAccessingSecurityScopedResource() }
        // use url
    }
}
```

> **Important:** Always call `startAccessingSecurityScopedResource()` on returned URLs, and call `stopAccessingSecurityScopedResource()` when done. The returned URLs are security-scoped, so file access can fail without these calls. To keep access after a relaunch, save a security-scoped bookmark.

### fileExporter

On macOS, `fileExporter` presents a native `NSSavePanel` with a format dropdown and tags. The sample below works with `FileDocument`, or with `WritableDocument` on macOS 27.0+ (see `document-apps.md`). For a plain `Transferable` value, use `fileExporter(isPresented:item:contentTypes:defaultFilename:onCompletion:onCancellation:)` on macOS 14.0+.

```swift
.fileExporter(
    isPresented: $showExporter,
    document: document,
    contentType: .plainText,
    defaultFilename: "MyFile.txt"
) { result in
    // handle Result<URL, Error>
}
```

### File dialog customization (macOS 14.0+)

Customize text in file dialogs with these modifiers:

```swift
// Custom message and confirm button on file importer
.fileImporter(
    isPresented: $showImporter,
    allowedContentTypes: [.image]
) { result in
    // handle result
}
.fileDialogMessage("Select an image to use as your profile photo")
.fileDialogConfirmationLabel("Use This Photo")

// Custom filename label on file exporter
.fileExporter(
    isPresented: $showExporter,
    document: myDocument,
    contentType: .png
) { result in
    // handle result
}
.fileExporterFilenameLabel("Export As:")
```

---

## Drag, Drop & Pasteboard

On macOS, drag and drop works **across applications**, such as dragging from your app to Finder or Mail.

### Modern approach (Transferable)

```swift
// Drag source
struct DraggableCard: View {
    let item: MyItem

    var body: some View {
        Text(item.title)
            .draggable(item)  // Requires Transferable conformance
    }
}

// Drop target
struct DropZone: View {
    @State private var droppedItems: [MyItem] = []

    var body: some View {
        VStack {
            ForEach(droppedItems) { item in
                Text(item.title)
            }
        }
        .dropDestination(for: MyItem.self) { items, session in
            droppedItems.append(contentsOf: items)
        }
        .frame(width: 300, height: 200)
        .border(.secondary)
    }
}
```

The drop closure above takes a `DropSession` and returns nothing. It requires macOS 26.0+ or iOS 26.0+. For older targets, use `dropDestination(for:action:isTargeted:)`, which is soft-deprecated. Its closure takes a location and returns a `Bool`.

In the 27.3 SDKs, `draggable(_:)` provides an overload for items that also conform to `Identifiable` on iOS 27.3 and macOS 27.3. It stores the item ID in the drag session so a drop in the same app can read it with `draggedItemIDs(for:)`.

### Legacy approach (NSItemProvider)

```swift
// Drag source
Image(systemName: "doc")
    .onDrag {
        NSItemProvider(object: fileURL as NSURL)
    }

// Drop target
Text("Drop files here")
    .onDrop(of: [.fileURL], isTargeted: nil) { providers in
        // handle providers
        return true
    }
```

---

## AppKit Interop

### NSViewRepresentable (macOS-only)

`NSViewRepresentable` wraps an AppKit `NSView` for use in SwiftUI. Implement `makeNSView(context:)` and `updateNSView(_:context:)`. SwiftUI can call the update method often, so update the view only when the value differs:

```swift
struct LevelIndicator: NSViewRepresentable {
    let level: Double
    func makeNSView(context: Context) -> NSLevelIndicator { NSLevelIndicator() }
    func updateNSView(_ nsView: NSLevelIndicator, context: Context) {
        if nsView.doubleValue != level { nsView.doubleValue = level }
    }
}
```

For web content on macOS 26.0+, use the native `WebView` instead of wrapping `WKWebView` (see `webkit-integration.md`).

### NSViewRepresentable with Coordinator

Use a Coordinator to forward delegate or target-action callbacks to SwiftUI.

```swift
struct SearchField: NSViewRepresentable {
    @Binding var text: String

    func makeNSView(context: Context) -> NSSearchField {
        let field = NSSearchField()
        field.delegate = context.coordinator
        return field
    }
    func updateNSView(_ nsView: NSSearchField, context: Context) {
        context.coordinator.text = $text
        if nsView.stringValue != text { nsView.stringValue = text }
    }
    func makeCoordinator() -> Coordinator { Coordinator(text: $text) }

    class Coordinator: NSObject, NSSearchFieldDelegate {
        var text: Binding<String>
        init(text: Binding<String>) { self.text = text }
        func controlTextDidChange(_ obj: Notification) {
            if let field = obj.object as? NSSearchField {
                text.wrappedValue = field.stringValue
            }
        }
    }
}
```

> **Warning:** Never set `frame` or `bounds` directly on the managed `NSView`. SwiftUI owns the layout.

### NSViewControllerRepresentable (macOS-only)

`NSViewControllerRepresentable` wraps an AppKit `NSViewController` for use in SwiftUI.

```swift
struct MapViewWrapper: NSViewControllerRepresentable {
    func makeNSViewController(context: Context) -> MapViewController {
        MapViewController()
    }

    func updateNSViewController(_ nsViewController: MapViewController, context: Context) {
        // Update the controller when SwiftUI state changes
    }
}
```

### NSHostingController & NSHostingView (macOS-only)

`NSHostingController` and `NSHostingView` host SwiftUI content inside AppKit so an AppKit app can embed SwiftUI views.

```swift
// Host SwiftUI as a view controller
let hostingController = NSHostingController(rootView: MySwiftUIView())
window.contentViewController = hostingController

// Host SwiftUI directly as an NSView
let hostingView = NSHostingView(rootView: MySwiftUIView())
someNSView.addSubview(hostingView)
```

---

## macOS 27 SDK Changes

These changes apply to apps built with the macOS 27 SDK. Check code that depends on the previous behavior.

- Bordered `Menu` and `Picker` buttons no longer use `NSPopUpButton`, and `Slider` no longer uses `NSSlider`. Code that searches the view hierarchy for those AppKit classes stops working.
- `.pickerStyle(.tabs)` is for pickers that switch content; keep `.segmented` for choosing a value. A `TabView` in an inspector or sidebar uses the tabs style automatically.
- `.textFieldStyle(.bordered)` with `.textInputBorderShape(_:)` replaces the soft-deprecated `.roundedBorder` and `.squareBorder` text field styles.
- `TextField` respects font and color styling on the `Text` that you pass as its `prompt`.
- `List` accepts drops that it ignored before: a `.dropDestination` on a list item now runs, and reorderable content accepts compatible drags from elsewhere.

---

## Best Practices

- **Use `NavigationSplitView`** for sidebar-driven navigation, and reserve `HSplitView` and `VSplitView` for IDE-style equal peer panes.
- **Make `Table` adaptive** by handling compact size classes and showing combined information in the first column.
- **Always call `startAccessingSecurityScopedResource()`** on URLs from `fileImporter` because they are security-scoped.
- **Use `Transferable`** for modern drag and drop, and fall back to `NSItemProvider` only for legacy compatibility.
- **Use `NSViewRepresentable` with Coordinator** when you need delegate callbacks from AppKit views.
- **Never set `frame` or `bounds`** directly on views managed by `NSViewRepresentable` because SwiftUI owns the layout.
- **Prefer native SwiftUI** over AppKit interop when possible, and use `NSViewRepresentable` only for features SwiftUI does not provide.
