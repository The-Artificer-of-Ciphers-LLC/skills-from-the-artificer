# Styled Text Editing

> Attributed `TextEditor`, `AttributedTextSelection`, and `AttributedTextFormattingDefinition` require the 26 releases (iOS, macOS, visionOS, and other platforms). `TextEditor` is unavailable on watchOS and tvOS. For the decision between verbatim and localized strings on `Text`, see `references/text-patterns.md`.

## Contents

- [Attributed TextEditor](#attributed-texteditor)
- [AttributedTextSelection](#attributedtextselection)
- [Reading Attributes at the Selection](#reading-attributes-at-the-selection)
- [Transforming Attributes](#transforming-attributes)
- [Resolving Fonts](#resolving-fonts)
- [Editing Text While Keeping the Selection Valid](#editing-text-while-keeping-the-selection-valid)
- [Formatting Definitions](#formatting-definitions)
- [Text and Markdown](#text-and-markdown)

---

## Attributed TextEditor

`TextEditor` provides three initializers. The attributed initializer accepts an optional selection binding:

```swift
TextEditor(text: Binding<String>)                                  // iOS 14+
TextEditor(text: Binding<String>, selection: Binding<TextSelection?>)   // iOS 18+
TextEditor(text: Binding<AttributedString>, selection: Binding<AttributedTextSelection>? = nil)  // iOS 26+
```

Bind an `AttributedString` to get a rich-text editor without extra code. The system handles bold, italic, and standard formatting commands.

```swift
struct RichTextEditor: View {
    @State private var text = AttributedString("Editable styled text")
    @State private var selection = AttributedTextSelection()

    var body: some View {
        TextEditor(text: $text, selection: $selection)
    }
}
```

Pass a selection binding whenever you need custom formatting controls. Without it, you cannot read or transform what the user selects.

## AttributedTextSelection

`AttributedTextSelection` is an opaque `Equatable` and `Sendable` value. Resolve it against the text to inspect the selection:

```swift
switch selection.indices(in: text) {
case .insertionPoint(let index):
    // caret only, no characters selected
case .ranges(let rangeSet):
    // one or more selected ranges
}
```

Available initializers are `init()`, `init(range:)`, `init(ranges:)`, and `init(insertionPoint:typingAttributes:)`. `affinity(in:)` returns a `TextSelectionAffinity` value for the caret direction.

A selection can hold a `RangeSet` with discontiguous ranges, so do not assume a single `Range`. Use the provided helpers instead of reading indices directly.

## Reading Attributes at the Selection

`typingAttributes(in:)` returns the `AttributeContainer` that applies to newly typed text. Use it to drive control state, because it works for both an insertion point and a range:

```swift
private var selectionColor: Color {
    selection.typingAttributes(in: text).foregroundColor ?? .primary
}
```

`attributes(in:)` returns a lazy `Sequence` of `AttributeContainer` values that cover the selection, with a subscript for a single key. Use it to detect mixed values across a selection:

```swift
let underlines = selection.attributes(in: text)[\.underlineStyle]
let allUnderlined = underlines.allSatisfy { $0 != nil }
```

## Transforming Attributes

`AttributedString.transformAttributes(in:body:)` is the mutating entry point for formatting commands. It takes the selection as `inout` and passes an `inout AttributeContainer` to modify. The closure runs once for each run in the selection. For a toggle, determine the new value once from the typing attributes before the transform. If the closure flips each run instead, a mixed selection stays mixed:

```swift
private func toggleUnderline() {
    let isUnderlined = selection.typingAttributes(in: text).underlineStyle != nil
    text.transformAttributes(in: &selection) { container in
        container.underlineStyle = isUnderlined ? nil : .single
    }
}

private func setColor(_ color: Color) {
    text.transformAttributes(in: &selection) { container in
        container.foregroundColor = color
    }
}
```

When the selection is an insertion point, the change applies to the typing attributes instead of any characters. The next typed character then receives the formatting. Because the transform updates the selection, the selection parameter is `inout`.

## Resolving Fonts

`Font` values are declarative and can be relative (such as `.body` or `.headline`). You cannot read a weight or an italic flag from them directly. Read `\.fontResolutionContext` from the environment (a `Font.Context`). Call `resolve(in:)` to get a `Font.Resolved` with concrete `isBold`, `isItalic`, and `weight` values:

```swift
struct FormattingBar: View {
    @Binding var text: AttributedString
    @Binding var selection: AttributedTextSelection
    @Environment(\.fontResolutionContext) private var fontResolutionContext

    var body: some View {
        HStack {
            Button("Bold", systemImage: "bold") { toggleBold() }
            Button("Italic", systemImage: "italic") { toggleItalic() }
        }
    }

    private var currentFont: Font.Resolved {
        let font = selection.typingAttributes(in: text).font ?? .default
        return font.resolve(in: fontResolutionContext)
    }

    private func toggleBold() {
        let makeBold = !currentFont.isBold
        text.transformAttributes(in: &selection) { container in
            container.font = (container.font ?? .default).bold(makeBold)
        }
    }

    private func toggleItalic() {
        let makeItalic = !currentFont.isItalic
        text.transformAttributes(in: &selection) { container in
            container.font = (container.font ?? .default).italic(makeItalic)
        }
    }
}
```

Notice the `?? .default` fallback, because an unstyled run has no `font` attribute. `Font.default` represents the font inherited from the environment, so the toggle stays correct under inherited font modifiers. `Font.default`, `resolve(in:)`, `bold(_:)`, and `italic(_:)` on `Font` require the 26 releases. `\.fontResolutionContext` is available on earlier releases.

## Editing Text While Keeping the Selection Valid

Mutating an `AttributedString` invalidates indices and can leave a stored selection pointing at the wrong location. If you change `text` without updating the bound selection, the editor moves the selection to the end of the text. Use the selection-aware replacement APIs so SwiftUI updates the selection with the text:

```swift
text.replaceSelection(&selection, with: AttributedString("replacement"))
text.replaceSelection(&selection, withCharacters: "plain replacement")
```

Foundation's `transform(updating:)` accepts attributed-string index ranges, not `AttributedTextSelection`. Use it only after you resolve and manage those ranges yourself.

## Formatting Definitions

An `AttributedTextFormattingDefinition` constrains which attribute values an editor accepts, so the editor normalizes pasted or system-applied formatting instead of rejecting it. It affects nested `Text` and `TextEditor` views that display an `AttributedString`. The protocol defines a `Scope` (an `AttributeScope`) and a `body` built from constraints:

```swift
struct BrandFormatting: AttributedTextFormattingDefinition {
    struct Scope: AttributeScope {
        let foregroundColor: AttributeScopes.SwiftUIAttributes.ForegroundColorAttribute
        let font: AttributeScopes.SwiftUIAttributes.FontAttribute
    }

    var body: some AttributedTextFormattingDefinition<Scope> {
        ValueConstraint(for: \.foregroundColor, values: [.primary, .brandRed], default: .primary)
    }
}
```

`ValueConstraint` takes a key path (or attribute type), a `Set` of allowed values, and a default that replaces values outside the set. The values are optional, so include `nil` in the set to allow text without the attribute. Custom constraints conform to `AttributedTextValueConstraint` and implement `constrain(_:)`, which receives a mutable proxy over the attribute container.

Apply a definition with `attributedTextFormattingDefinition(_:)`. Overloads also accept an `AttributeScope` type or a `KeyPath<AttributeScopes, S.Type>` to limit which attributes the views use:

```swift
TextEditor(text: $text, selection: $selection)
    .attributedTextFormattingDefinition(BrandFormatting())
```

Use the modifier `attributedTextFormattingDefinition(_:)`, not `textFormattingDefinition(_:)`.

The affected views ignore attributes outside the scope, and the system hides or disables formatting controls that do not fit the definition. The editor does not guarantee that the bound text complies, because it can skip constraints for off-screen parts. Before you save, run the definition's `constrain(_:)` on each run's `AttributeContainer`.

## Text and Markdown

`Text` accepts Markdown in a localized string literal, but only an inline subset. Interpolating a `String` variable bypasses both localization and Markdown parsing.

```swift
Text("This is **bold** and *italic*")
Text("Visit [Apple](https://www.apple.com)")
```

Supported features: emphasis, strong emphasis, strikethrough, inline code, and links. Unsupported features: headings, lists, block quotes, code blocks, tables, images, and hard or soft line breaks. `Text` parses with `inlineOnlyPreservingWhitespace`, so a `#` or `-` renders literally. It also keeps whitespace and newlines in the literal as typed instead of following Markdown line-break rules.

For block-level Markdown, parse the text into an `AttributedString` with a full `AttributedString.MarkdownParsingOptions` configuration, and lay out the blocks as separate views.

For read-only styled content, build an `AttributedString` and pass it to `Text`:

```swift
var styled = AttributedString("Red and Blue")
if let range = styled.range(of: "Red") {
    styled[range].foregroundColor = .red
}
Text(styled)
```

Prefer `foregroundStyle(_:)` over `foregroundColor(_:)` on `Text`, because `foregroundStyle(_:)` accepts any `ShapeStyle`, including gradients and materials.
