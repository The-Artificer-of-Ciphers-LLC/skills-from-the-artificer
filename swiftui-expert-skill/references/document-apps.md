# Document-Based Apps (SDK 27+)

> The `Document` protocol family replaces `FileDocument` / `ReferenceFileDocument` for new code on iOS 27, macOS 27, and visionOS 27. **Unavailable on watchOS and tvOS.** For older deployment targets, see the `FileDocument` section in `references/macos-scenes.md`.

## Table of Contents

- [Protocol Map](#protocol-map)
- [Read and Write Flow](#read-and-write-flow)
- [Flat-File Document](#flat-file-document)
- [Undo Registration Is Required for Autosave](#undo-registration-is-required-for-autosave)
- [DocumentGroup and Launch Scenes](#documentgroup-and-launch-scenes)
- [Custom Readers and Writers](#custom-readers-and-writers-direct-url-access)
- [Package Documents](#package-documents)
- [Progress Reporting](#progress-reporting-with-subprogress)
- [Coordinated Access Outside Read/Write](#coordinated-access-outside-readwrite)
- [Export](#export)
- [Migrating from FileDocument](#migrating-from-filedocument)
- [Content Types](#content-types)

---

## Protocol Map

| Symbol | Role |
|---|---|
| `ReadableDocument` | Read-only. Requires `readableContentTypes`, `reader(configuration:)`, `apply(snapshot:previous:)`. |
| `WritableDocument` | Saving. Requires `writer(configuration:)` and `snapshot(contentType:)`; `writableContentTypes` defaults to `readableContentTypes` when both protocols are adopted. |
| `Document` | `ReadableDocument & WritableDocument`, no requirements of its own. |
| `DocumentReader` | `@concurrent func read(from:progress:) async throws -> sending Snapshot` |
| `DocumentWriter` | `@concurrent func write(snapshot:to:previous:progress:) async throws`. Some Apple pages still show the older label `content:`; the declared label is `snapshot:`. |
| `FileWrapperDocumentReader<Snapshot>` | Convenience reader; closure `(FileWrapper) async throws -> sending Snapshot`. |
| `FileWrapperDocumentWriter<Snapshot>` | Convenience writer; closure `(Snapshot, FileWrapper?) async throws -> FileWrapper`. |
| `URLDocumentConfiguration` | `@MainActor @Observable`, not `Sendable`. `fileURL`, `lastContentModificationDate`, `creationSource`, `makeFileCoordinator()`. |
| `DocumentCreationContext` | `creationSource: DocumentCreationSource?`. Always `nil` on macOS. |

Documents are `AnyObject`-constrained, so a document is a class. Mark it `@Observable` so SwiftUI tracks individual property changes instead of recreating the model.

A **snapshot** is the document's state at one moment. It can be any type — `String`, a struct, or the document itself — and reading and writing may use different snapshot types. Keep snapshot, reader, and writer types at `internal` access; protocol requirements expose them in signatures, so `private` or `fileprivate` fails to compile.

## Read and Write Flow

**Open:** `reader(configuration:)` → `read(from:progress:)` in the background → `apply(snapshot:previous:)` on the main actor.

**Save:** `snapshot(contentType:)` on the main actor → `writer(configuration:)` → `write(snapshot:to:previous:progress:)` in the background with coordinated file access.

SwiftUI calls `reader(configuration:)` again when another process changes the file, so `apply` must work on a document that already has content.

`snapshot(contentType:)` and `apply(snapshot:previous:)` are `@MainActor async throws` — keep them cheap and serialize inside `read(…)` / `write(…)`. Inside those methods, use the `source` / `destination` parameter rather than `configuration.fileURL`; the framework hands you the URL for *this* operation, which is not necessarily the document's URL.

## Flat-File Document

`FileWrapperDocumentReader` and `FileWrapperDocumentWriter` handle file coordination for you. `readableContentTypes` drives the document browser; `writableContentTypes` drives the save panel. A document can be `@MainActor` or nonisolated. If the class is `@MainActor`, or the module uses `MainActor` default isolation, mark `reader(configuration:)` and `writer(configuration:)` as `nonisolated`; those two requirements are not main-actor isolated.

```swift
import SwiftUI
import UniformTypeIdentifiers

@Observable
final class TextDocument: Document {
    static let readableContentTypes = [UTType.plainText]

    var text: String = ""

    func reader(configuration: sending ReadConfiguration) -> sending FileWrapperDocumentReader<String> {
        FileWrapperDocumentReader(configuration) { fileWrapper in
            guard let data = fileWrapper.regularFileContents else {
                throw CocoaError(.fileReadCorruptFile)
            }
            return String(decoding: data, as: UTF8.self)
        }
    }

    func writer(configuration: sending WriteConfiguration) -> sending FileWrapperDocumentWriter<String> {
        FileWrapperDocumentWriter(configuration) { snapshot, previous in
            FileWrapper(regularFileWithContents: Data(snapshot.utf8))
        }
    }

    @MainActor
    func snapshot(contentType: UTType) async throws -> sending String { text }

    @MainActor
    func apply(snapshot: sending String, previous: sending String?) async throws {
        text = snapshot
    }
}
```

## Undo Registration Is Required for Autosave

SwiftUI detects unsaved changes through the undo stack. **Without registered undo actions, autosave never runs.** Read `\.undoManager` from the environment and register an undo action for every change:

```swift
struct TextDocumentView: View {
    @Bindable var document: TextDocument
    @Environment(\.undoManager) private var undoManager

    var body: some View {
        TextEditor(text: $document.text)
            .onChange(of: document.text) { oldValue, _ in
                undoManager?.registerUndo(withTarget: document) { document in
                    document.text = oldValue
                }
            }
    }
}
```

Redo needs an undo registration made while the undo runs. For edits made in code, put the change in a `@MainActor` method that registers its own inverse, and call that same method from the undo closure:

```swift
@MainActor
func setText(_ newText: String, undoManager: UndoManager?) {
    let oldText = text
    text = newText
    undoManager?.registerUndo(withTarget: self) { document in
        document.setText(oldText, undoManager: undoManager)
    }
}
```

## DocumentGroup and Launch Scenes

`DocumentGroup` (or `DocumentGroupLaunchScene`) must be the app's first scene to opt into autosave, file coordination, file dialogs, undo management, and conflict resolution. On iOS, set `UISupportsDocumentBrowser` to `YES` to present a document browser.

```swift
DocumentGroup { document in
    TextDocumentView(document: document)
} makeDocument: { configuration, context in
    TextDocument()
}
```

The full initializer is `init(allowCreating:editor:makeDocument:)`. Pass `allowCreating: false` for an app that edits existing files but does not create new ones.

Read-only apps conform only to `ReadableDocument` and use `init(viewer:makeReadableDocument:)`, with `CFBundleTypeRole` set to `Viewer` instead of `Editor`.

`makeDocument` is `async` and runs on the main actor, so you can suspend it to show a template picker or import preview before the document appears; throw `CancellationError` to cancel. Apple's pattern stores a `CheckedContinuation`, presents the picker, and resumes the continuation with the choice. In a launch scene, `NewDocumentButton(_:contentType:source:_:)` takes an async closure that returns the URL of a prepared document, or `nil` for an empty one.

In apps built with the macOS 27 SDK, the `\.newDocument` environment action also accepts an in-memory `ReadableDocument`. Use it for "New from Template" commands.

`DocumentGroupLaunchScene` (iOS 18+, visionOS 2+, not macOS) hosts `NewDocumentButton`s, each carrying a `DocumentCreationSource`. `NewDocumentButton(_:contentType:source:)` and `DocumentCreationSource(id:)` need iOS 27 or visionOS 27 and do not exist on macOS. Read `context.creationSource` in `makeDocument` to configure the new document:

```swift
DocumentGroupLaunchScene("My Notes") {
    NewDocumentButton("New Note", source: .note)
    NewDocumentButton("New List", source: .list)
} background: {
    Color.accentColor.gradient
}

extension DocumentCreationSource {
    static let note = DocumentCreationSource(id: "note")
    static let list = DocumentCreationSource(id: "list")
}
```

Put `NewDocumentButton` first, or second when there are exactly two actions. With more than two actions, the rest move to a "More" menu, and people can't create documents from that menu.

## Custom Readers and Writers (Direct URL Access)

Implement `DocumentReader` / `DocumentWriter` directly when you need streaming, custom write logic, or a file URL for frameworks such as Core Graphics, AVFoundation, or PDFKit. Their `Source` and `Destination` associated types default to `URL`; specialize them only when the backing store requires another type.

```swift
struct Reader: DocumentReader {
    @concurrent
    func read(from source: URL, progress: consuming Subprogress) async throws -> sending ImageSnapshot {
        guard let imageSource = CGImageSourceCreateWithURL(source as CFURL, nil),
              let image = CGImageSourceCreateImageAtIndex(imageSource, 0, nil) else {
            throw CocoaError(.fileReadCorruptFile)
        }
        return ImageSnapshot(image: image)
    }
}
```

The writer's `previous` parameter holds the last successfully written snapshot; ignoring it and rewriting everything is the simplest correct behavior.

## Package Documents

A package is a directory the system presents as one item. `FileWrapperDocumentReader` / `FileWrapperDocumentWriter` work here too: read children from `directory.fileWrappers`, and build a fresh `FileWrapper(directoryWithFileWrappers:)` with `preferredFilename` set on each child when writing.

Rewriting the whole package on every save is the default recommendation. `FileWrapper` loads contents **on demand**, so a child can be gone by the time you call `regularFileContents` — always handle errors when reading children.

Incremental writes are worth it only against a measured problem. The writer closure's second parameter holds the `FileWrapper` from the last read or write, or `nil`. To write less, replace only the changed children in that wrapper, remove children that your metadata no longer lists, and return the same wrapper; `FileWrapper` then writes only the children whose contents changed. A custom `DocumentWriter` can compare its `previous` snapshot with the new one instead.

## Progress Reporting with `Subprogress`

Custom readers and writers receive a `Subprogress` (Foundation, 27+). The `FileWrapper` convenience closures do **not**. The parameter is `consuming`: call `start(totalCount:)` on it once to get a `ProgressManager`.

```swift
let progressManager = progress.start(totalCount: 2)
let data = try Data(contentsOf: source)
progressManager.complete(count: 1)
let image = try decodeImage(from: data)
progressManager.complete(count: 1)
```

Count files for a package. For one large file, count bytes but report in chunks (Apple's sample aims for about 100 updates). SwiftUI decides case by case whether to show an indicator, and the iOS 27 and macOS 27 release notes list a known issue where document progress might not appear (158441261).

## Coordinated Access Outside Read/Write

SwiftUI coordinates `read` and `write` for you. For any other disk access — loading one file from a package on tap, for instance — retain the `URLDocumentConfiguration` passed to `makeDocument`, call `makeFileCoordinator()` on it for each operation, then use `coordinate(readingItemAt:options:error:)` (or the writing variant) and check the `NSError` out-parameter. Skipping coordination risks corruption when another process edits the same document.

## Export

Export to another location or format with `fileExporter(isPresented:document:contentType:defaultFilename:onCompletion:onCancellation:)` (27+), passing the `WritableDocument` itself. `contentType`, `defaultFilename`, and `onCancellation` have defaults. Use `fileExporter(isPresented:documents:contentTypes:onCompletion:onCancellation:)` for several documents. Both need a writer whose `Destination` is `URL`. The version without `onCancellation` is the older `FileDocument` one.

## Migrating from FileDocument

| Before | After |
|---|---|
| `FileDocument` struct / `ReferenceFileDocument` class | `@Observable final class` conforming to `Document` |
| `init(configuration:)` | `DocumentReader` + `apply(snapshot:previous:)` |
| `fileWrapper(configuration:)` | `DocumentWriter` + `snapshot(contentType:)` |
| `DocumentGroup(newDocument:editor:)` | `DocumentGroup { editor } makeDocument: { configuration, context in }` |
| Single `Snapshot` type | Separate read and write snapshot types |
| `FileDocument`: SwiftUI tracks edits through the binding. `ReferenceFileDocument`: undo registration | Undo registration required |

`FileDocument`, `ReferenceFileDocument`, and their `DocumentGroup(newDocument:)` APIs are soft-deprecated in SDK 27: the release notes list them as deprecated, but the headers do not give a deprecation version. They remain the compatible option for deployment targets below the aligned 27 releases; follow `references/soft-deprecation.md` when deciding whether migration belongs in the current task. When migrating a `ReferenceFileDocument`, drop `ObservableObject` and `@Published` rather than layering `@Observable` on top.

## Content Types

Built-in formats need no custom type (`UTType.plainText`, `.jpeg`, `.pdf`). Declare a custom type in Info.plist under `UTExportedTypeDeclarations`, with its filename extension, then mirror it in code:

```swift
extension UTType {
    static let notebook = UTType(exportedAs: "com.mycompany.notebook")
}
```

Use `static let` for exported types and a computed `static var` for `UTType(importedAs:)` types. Custom identifiers use reverse-DNS syntax. Flat files conform to `public.data`; packages conform to `com.apple.package`.
