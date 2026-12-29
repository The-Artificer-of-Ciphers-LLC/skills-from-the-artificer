# SwiftUI Modifier and Identity Patterns

Use this reference when a modifier is conditional or when modifier composition changes the structural identity of a view.

## Avoid Conditional `.if` Modifiers

Do not create a `@ViewBuilder` extension that switches between `transform(self)` and `self`. Its branches produce different view types, so toggling the condition can replace the subtree, reset state, and break animations.

```swift
// AVOID
extension View {
    @ViewBuilder
    func `if`<Content: View>(
        _ condition: Bool,
        transform: (Self) -> Content
    ) -> some View {
        if condition { transform(self) } else { self }
    }
}
```

When two states describe the same view, keep one structural identity and vary the modifier value:

```swift
Text("Hello")
    .foregroundStyle(isHighlighted ? .red : .primary)
    .opacity(isEnabled ? 1 : 0.5)
```

Use `if` when the branches represent different views or when content is optional. Do not refactor an existing `.if` modifier silently during unrelated work. Instead, report the identity risk and keep the behavioral change focused.

## Use `AnyShapeStyle` When Style Types Differ

Some `ShapeStyle` branches do not unify in a ternary expression. Preserve the view identity by erasing the styles instead of the view:

```swift
Text("Status")
    .foregroundStyle(
        isActive
            ? AnyShapeStyle(.primary)
            : AnyShapeStyle(.tint)
    )
```

`AnyShapeStyle` is a value-type eraser that avoids the structural-identity cost of `AnyView`. Add it only when the original ternary expression does not compile. Many `Color` combinations, such as `.yellow` and `.primary`, already unify.

## Prefer No-Effect Values for Visual State

For visibility or styling changes where the same view must retain state, use an always-present modifier with a no-effect value:

```swift
DetailsView()
    .opacity(isVisible ? 1 : 0)
```

Opacity keeps the view in layout and accessibility by default. Use conditional inclusion when you must remove hidden content from layout, interaction, or accessibility.

## Checklist

- [ ] Conditional styling changes modifier values instead of branching the whole view
- [ ] Report existing `.if` helpers as focused identity risks instead of rewriting them incidentally
- [ ] Use `AnyShapeStyle` only when different style types fail to unify
- [ ] Do not introduce `AnyView` to solve a modifier type mismatch
- [ ] Verify that visibility behavior accounts for layout, hit testing, and accessibility
