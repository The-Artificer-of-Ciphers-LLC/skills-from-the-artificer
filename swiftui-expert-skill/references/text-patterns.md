# SwiftUI Text Patterns Reference

> For broader localization guidance, see `references/localization.md`. That file covers String Catalogs, `#bundle` for packages, `LocalizedStringResource`, locale-aware formatting, RTL layout, and translator comments. This file covers only the decision between verbatim and localized strings for a single `Text` view.
>
> For rich text, see `references/styled-text-editing.md`. That file covers attributed `TextEditor`, `AttributedTextSelection`, `transformAttributes(in:)`, font resolution, formatting definitions, and the supported Markdown subset for `Text`.

## Contents

- [Text Initialization: Verbatim vs Localized](#text-initialization-verbatim-vs-localized)
- [Selectable Text in SDK 27](#selectable-text-in-sdk-27)

## Text Initialization: Verbatim vs Localized

Always use `Text("…")` by default. Use `Text(verbatim:)` only when you must prevent localization for a string literal.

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

In apps built with the iOS 27 SDK, `Text` with `.textSelection(.enabled)` uses the system text selection UI. Users can select part of the text. Earlier iOS versions offered a menu only for the full text.

- System selection adds gestures to the `Text` view. If a custom gesture stops working, attach that gesture with `.highPriorityGesture(_:)`.
- A custom `TextRenderer` applied with `.textRenderer(_:)` now takes effect on selectable text. Earlier versions ignored it.
