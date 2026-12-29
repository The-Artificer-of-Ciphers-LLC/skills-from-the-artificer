# Design

## Creating a uniform design in this app

Place standard fonts, sizes, colors, spacing, padding, rounding, and animation timings into a shared enum of constants. All views can then reuse them. This keeps the app's design consistent and easy to adjust.


## Requirements for flexible, accessible design

- Never rely on `UIScreen.main`. For available space, prefer `containerRelativeFrame()`, `visualEffect()`, or `GeometryReader`. For pixel scale, read `@Environment(\.displayScale)`. iPhone Duo has two displays, so a single main screen is invalid. `UIScreen.main` is also deprecated from iOS 26.
- Prefer flexible frames unless a fixed size comfortably holds the content. Where space is tight, use `ViewThatFits`. It tries the preferred layout first and then a compact alternative, such as a vertical stack. Account for longer translations, larger Dynamic Type, and narrower windows.
- On iOS 26+, use `ConcentricRectangle()` for shapes next to a screen or sheet boundary so their corners follow the container. A fixed radius cannot match every display, including both iPhone Duo screens. A corner far from the container corner can resolve to square; use `.rect(corners: .concentric(minimum: 12))` to keep it rounded. Shapes away from boundaries can continue using `.rect(cornerRadius:)`.
- Preserve access to all features at every window size. Flag functionality gated to regular size classes or controls dropped from compact layouts. Folding iPhone Duo must not hide a feature. Additional width can expose more of an existing hierarchy, such as list and detail together, without changing app capabilities.
- Give every tappable control a hit area of at least 44x44 points. That is Apple's rule and the default control size on iOS. Apple sets 28x28 as an absolute minimum for controls. Flag anything between 28x28 and 44x44 to fix, and flag anything smaller as an error. Leave about 12 points of space around controls with a visible bezel and 24 points around controls without a bezel.


## Standard system styling

- Prefer `ContentUnavailableView` when data is missing or empty instead of building a custom view.
- When using `searchable()`, show empty results with `ContentUnavailableView.search`, which includes the search term automatically without passing `ContentUnavailableView.search(text: searchText)`.
- When placing an icon and text side by side horizontally, prefer `Label` over `HStack`.
- Prefer system hierarchical styles (such as secondary and tertiary) over manual opacity so the system adapts to context automatically.
- Inside `Form`, wrap controls such as `Slider` in `LabeledContent` so the title and control lay out correctly.
- `LabeledContent` also works outside `Form` for title-value displays; define a custom `LabeledContentStyle` if you need a consistent layout across views.
- `RoundedRectangle` uses `.continuous` rounding by default, so you do not need to specify it explicitly.


## Ensuring designs work for everyone

- Use `bold()` instead of `fontWeight(.bold)` so the system chooses the right weight for the current context.
- Use `fontWeight()` for weights other than bold only for a strong reason; scattering `fontWeight(.medium)` or `fontWeight(.semibold)` is counterproductive.
- Avoid hard-coded values for padding and stack spacing unless specifically requested.
- Avoid UIKit colors (`UIColor`) in SwiftUI code; use SwiftUI `Color` or asset catalog colors.
- Avoid `.caption2` because it is extremely small, and use `.caption` carefully because it is also small.
