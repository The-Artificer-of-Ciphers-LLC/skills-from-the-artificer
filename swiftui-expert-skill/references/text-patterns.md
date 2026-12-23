# SwiftUI Text Patterns Reference

> For broader localization guidance — String Catalogs, `#bundle` for packages, `LocalizedStringResource`, locale-aware formatting, RTL layout, and translator comments — see `references/localization.md`. This file covers only the verbatim-vs-localized decision for a single `Text`.
>
> For rich text — attributed `TextEditor` with `AttributedTextSelection`, `transformAttributes(in:)`, font resolution, formatting definitions, and the Markdown subset `Text` supports — see `references/styled-text-editing.md`.

## Table of Contents

- [Text Initialization: Verbatim vs Localized](#text-initialization-verbatim-vs-localized)
- [Selectable Text in SDK 27](#selectable-text-in-sdk-27)

## Text Initialization: Verbatim vs Localized

**Default: always use `Text("…")`.** Only use `Text(verbatim:)` when explicitly required for a string literal that must not be localized.

```swift
// Localized literal - "Save" is used as the localization key and looked up in the Localizable table (String Catalog or .strings), or shown as is if there is no entry
Text("Save")

// String variable - bypasses localization automatically; no verbatim needed
let filename: String = model.exportFilename
Text(filename)

// Non-localized literal - use verbatim only when the literal must not be localized
Text(verbatim: "pencil")
```

### Decision Flow

```
Is the input a String variable or dynamic value?
└─ YES → Text(variable)          // bypasses localization automatically

Is the string literal intended for localization?
├─ YES → Text("…")               // default; key looked up in the Localizable table
└─ NO  → Text(verbatim: "…")     // only when explicitly non-localized
```

## Selectable Text in SDK 27

In apps built with the iOS 27 SDK, `Text` with `.textSelection(.enabled)` uses the system text selection UI: people can select part of the text. Before that, iOS only offered a menu for the whole text.

- System selection adds gestures to the `Text`. If a custom gesture on it stops working, attach that gesture with `.highPriorityGesture(_:)`.
- A custom `TextRenderer` applied with `.textRenderer(_:)` now also takes effect on selectable text. Earlier versions dropped it.
