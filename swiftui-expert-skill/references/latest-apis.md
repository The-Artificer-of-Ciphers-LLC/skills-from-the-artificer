# Latest SwiftUI APIs Reference

> This reference is current for the Apple documentation and the release notes of Xcode 27.3 (iOS, iPadOS, macOS, tvOS, watchOS, and visionOS 27.3).

> This file lists the modern replacements. For behavior rules when you find a soft-deprecated API (when to migrate, when to keep it, and the scope rule for unrelated edits), see `references/soft-deprecation.md`.

> "Back-deploys" means the API requires a newer Xcode to compile, but it needs no `#available` check for the older OS versions shown.

## Contents
- [Always Use (iOS 15+)](#always-use-ios-15)
- [When Targeting iOS 16+](#when-targeting-ios-16)
- [When Targeting iOS 17+](#when-targeting-ios-17)
- [When Targeting iOS 18+](#when-targeting-ios-18)
- [When Targeting iOS 26+](#when-targeting-ios-26)
- [When Targeting iOS 27+](#when-targeting-ios-27)
- [When Targeting iOS 27.1+](#when-targeting-ios-271)
- [Quick Lookup Table](#quick-lookup-table)

---

## Always Use (iOS 15+)

Apple deprecated these APIs long ago, so do not use the old variants.

### Compact Replacements

These replacements require minimal API shape changes. Most are direct swaps. A few require an additional parameter or a structural adjustment:

- **`navigationTitle(_:)`** instead of `navigationBarTitle(_:)`
- **`toolbar { ToolbarItem(...) }`** instead of `navigationBarItems(...)` (structural change)
- **`ignoresSafeArea(_:edges:)`** instead of `edgesIgnoringSafeArea(_:)`
- **`preferredColorScheme(_:)`** instead of `colorScheme(_:)`
- **`tint(_:)`** instead of `accentColor(_:)`
- **`foregroundStyle(_:)`** instead of `foregroundColor(_:)` (for example, `.foregroundStyle(.primary)`)
- **`clipShape(.rect(cornerRadius:))`** instead of `cornerRadius()`
- **`background(alignment:content:)`** instead of `background(_:alignment:)`
- **`overlay(alignment:content:)`** instead of `overlay(_:alignment:)`
- **`mask(alignment:_:)`** instead of `mask(_:)`
- **`frame(width:height:alignment:)`** or `frame(minWidth:idealWidth:maxWidth:minHeight:idealHeight:maxHeight:alignment:)` instead of parameterless `frame()`
- **`textInputAutocapitalization(_:)`** instead of `autocapitalization(_:)` (note: `.never` replaces `.none`)
- **`autocorrectionDisabled(_:)`** instead of `disableAutocorrection(_:)` (back-deploys to iOS 13+)
- **`animation(_:value:)`** instead of `animation(_:)` (adds required `value:` parameter; back-deploys to iOS 13+)
- **`dismiss` or `isPresented` environment values** instead of `PresentationMode` or `presentationMode`
- **`DynamicTypeSize` / `dynamicTypeSize`** instead of `ContentSizeCategory` / `sizeCategory`
- **Closure-based `NavigationLink` destinations** instead of eager `destination:` values
- **Direct `Animatable` conformance** instead of `AnimatableModifier` (the `@Animatable` macro back-deploys to iOS 13+)

### Lists and Forms

**Use trailing-closure `Section` initializers instead of the positional header and footer View initializers.**

The single-title form remains current. Do not treat it as deprecated:

```swift
// Current - single-title LocalizedStringKey initializer
Section("Settings") {
    Toggle("Notifications", isOn: .constant(true))
}

// Replacement - content/header/footer trailing-closure initializer
Section {
    Toggle("Notifications", isOn: .constant(true))
} header: {
    Text("Settings")
} footer: {
    Text("Changes apply immediately.")
}

// Deprecated/renamed - positional header/footer View arguments
Section(header: Text("Settings"), footer: Text("Changes apply immediately.")) {
    Toggle("Notifications", isOn: .constant(true))
}

Section(header: Text("Settings")) {
    Toggle("Notifications", isOn: .constant(true))
}

Section(footer: Text("Changes apply immediately.")) {
    Toggle("Notifications", isOn: .constant(true))
}
```

### Presentation

- **Always use `.confirmationDialog(_:isPresented:actions:message:)`** instead of `actionSheet(...)`.
- **Always use `.alert(_:isPresented:actions:message:)`** instead of `alert(isPresented:content:)`.
- **Always use `.alert(_:item:actions:message:)`** instead of `alert(item:content:)`. It is new in Xcode 27 and back-deploys to iOS 15+. On older Xcode versions, use `.alert(_:isPresented:presenting:actions:message:)` and pass the optional model as `presenting:`. `confirmationDialog(_:item:titleVisibility:actions:message:)` works the same way. See [`sheet-navigation-patterns.md`](sheet-navigation-patterns.md#item-driven-alerts-and-confirmation-dialogs-sdk-27).
- **Use `.alert(error:actions:message:)`** (Xcode 27, back-deploys to iOS 15+) to present an optional `LocalizedError`. Its `errorDescription` becomes the title.

The `isPresented` forms accept a title `String`, `isPresented: Binding<Bool>`, an `actions` builder with `Button` items, and an optional `message` builder. The `Button` items support `role: .destructive` and `.cancel`.

```swift
.alert("Delete Item?", isPresented: $showAlert) {
    Button("Delete", role: .destructive) { deleteItem() }
    Button("Cancel", role: .cancel) { }
} message: {
    Text("This action cannot be undone.")
}
```

### Text Input

**Always use `onSubmit(of:_:)` and `focused(_:equals:)` instead of `TextField` `onEditingChanged` and `onCommit` callbacks.**

```swift
@FocusState private var isFocused: Bool

TextField("Search", text: $query)
    .focused($isFocused)
    .onSubmit { performSearch() }
```

### Accessibility

**Always use dedicated accessibility modifiers instead of the generic `accessibility(...)` variants.**

Use `.accessibilityLabel()`, `.accessibilityValue()`, `.accessibilityHint()`, `.accessibilityAddTraits()`, and `.accessibilityHidden()` instead of `.accessibility(label:)` or `.accessibility(value:)`.

### Custom Environment / Container Values

**Always use the `@Entry` macro instead of manual `EnvironmentKey` conformance.** Xcode 16 introduced the `@Entry` macro, and it back-deploys to all OS versions.

```swift
// Modern — one line replaces ~10 lines of EnvironmentKey boilerplate
extension EnvironmentValues {
    @Entry var myCustomValue: String = "Default value"
}
```

When you build with Xcode 27, `@Entry` warns about possible problems if the default value is a class instance or a closure.

### Previews

**Always use the `#Preview` macro instead of `PreviewProvider`.** The 27.0 releases deprecate `PreviewProvider`, `previewDevice(_:)`, `previewLayout(_:)`, `previewDisplayName(_:)`, `previewInterfaceOrientation(_:)`, and `previewContext(_:)`. The plain macro back-deploys. Layout traits such as `.sizeThatFitsLayout` and `.fixedLayout(width:height:)` require iOS 17+. Select the device in the Xcode canvas instead of using `previewDevice(_:)`.

```swift
// Modern
#Preview {
    CircleImage()
}

// Modern (iOS 17+)
#Preview(traits: .sizeThatFitsLayout) {
    CircleImage()
}

// Deprecated
struct CircleImage_Previews: PreviewProvider {
    static var previews: some View {
        CircleImage()
            .previewLayout(.sizeThatFits)
            .previewDevice("iPhone 16")
    }
}
```

`@Previewable` for dynamic properties inside `#Preview` requires iOS 17+. See the iOS 17 section below.

### Styling

**Always use `Button` instead of `onTapGesture()` unless you need the tap location or tap count.**

```swift
Button("Tap me") { performAction() }

// Use onTapGesture only when you need location or count
Image("photo")
    .onTapGesture(count: 2) { handleDoubleTap() }
```

---

## When Targeting iOS 16+

### Navigation

**Use `NavigationStack` (or `NavigationSplitView`) instead of `NavigationView`.** Value-based `NavigationLink(value:)` with `.navigationDestination(for:)` replaces destination-based links. Replace `navigationViewStyle(_:)` the same way: remove the style modifier when you leave `NavigationView`.

```swift
NavigationStack {
    List(items) { item in
        NavigationLink(value: item) { Text(item.name) }
    }
    .navigationDestination(for: Item.self) { DetailView(item: $0) }
}
```

### Scroll Indicators and Search Suggestions

- Replace `ScrollView(..., showsIndicators:)` with `ScrollView(...)` plus `scrollIndicators(_:axes:)`.
- Replace `searchable` overloads that take an inline suggestions builder by composing `searchable(...)` with `searchSuggestions { ... }`.

### Clipboard

**Prefer `PasteButton` (iOS 16+, macOS 10.15+, visionOS 1+) for user-initiated paste UI** to avoid paste prompts. It handles permissions automatically. Use `UIPasteboard` only when you need programmatic or non-`Transferable` clipboard access, which triggers the paste permission prompt.

```swift
PasteButton(payloadType: String.self) { strings in
    pastedText = strings.first ?? ""
}
```

---

## When Targeting iOS 17+

### State Management

- **Prefer `@Observable` over `ObservableObject` for new code.** Use `@State` instead of `@StateObject`; use `@Bindable` instead of `@ObservedObject`. See `state-management.md` for full `@Observable` migration patterns.

### Events

**Use `onChange(of:initial:_:)` or `onChange(of:) { }` instead of `onChange(of:perform:)`.**

The deprecated variant passes only the new value. The modern variants provide either both old and new values, or a no-parameter closure.

- **No-parameter** (most common): `.onChange(of: value) { doSomething() }`
- **Old and new values**: `.onChange(of: value) { old, new in ... }`
- **With initial trigger**: `.onChange(of: value, initial: true) { ... }`
- **Deprecated**: `.onChange(of: value) { newValue in ... }` (single-parameter closure)

### Sensory Feedback

**Prefer `sensoryFeedback(_:trigger:)` and related overloads instead of `UIImpactFeedbackGenerator`, `UISelectionFeedbackGenerator`, and `UINotificationFeedbackGenerator` in SwiftUI views.** visionOS supports `sensoryFeedback` only from version 26.0.

Attach haptics declaratively to the view that owns the state change, rather than firing UIKit generators inside button actions.

```swift
@State private var isFavorite = false

Button("Favorite", systemImage: isFavorite ? "heart.fill" : "heart") {
    isFavorite.toggle()
}
.sensoryFeedback(.selection, trigger: isFavorite)
```

Use the conditional overload when feedback must fire only for specific transitions:

```swift
.sensoryFeedback(.selection, trigger: phase) { old, new in
    old == .inactive || new == .expanded
}
```

### Gestures

- **`MagnifyGesture`** instead of `MagnificationGesture` (access magnitude via `value.magnification`)
- **`RotateGesture`** instead of `RotationGesture` (access angle via `value.rotation`)

### Focus

**Use `focusable(_:)` instead of `focusable(_:onFocusChange:)`.** The replacement does not take a focus-change closure. It runs on macOS 12+, tvOS 15+, watchOS 8+, and iOS 17+.

### Layout

**Consider `containerRelativeFrame()` or `visualEffect()` as alternatives to `GeometryReader` for sizing and position-based effects.**

SwiftUI does not deprecate `GeometryReader`. It remains necessary for many measurement-based layouts.

```swift
Image("hero")
    .resizable()
    .containerRelativeFrame(.horizontal) { length, axis in length * 0.8 }
```

- **`visualEffect { content, geometry in ... }`** — position-based effects (parallax, offsets) without a `GeometryReader` wrapper.
- **`onGeometryChange(for:of:action:)`** (back-deploys to iOS 16+) — react to geometry changes of a specific view; useful for driving state and effects. `GeometryReader` remains better when layout itself depends on geometry. Note the two-closure shape:
  ```swift
  .onGeometryChange(for: CGFloat.self) { proxy in proxy.size.height } action: { newHeight in height = newHeight }
  ```
- **`.coordinateSpace(.named("scroll"))`** instead of `.coordinateSpace(name: "scroll")`.

### Title Display Mode

**Prefer `toolbarTitleDisplayMode(_:)` over `navigationBarTitleDisplayMode(_:)`.** `ToolbarTitleDisplayMode` covers every `NavigationBarItem.TitleDisplayMode` case (`.automatic`, `.inline`, `.large`) and adds `.inlineLarge`. The modifier also runs on macOS 14+ and tvOS 17+, where `navigationBarTitleDisplayMode(_:)` is unavailable. The 27.3 SDK does not deprecate `navigationBarTitleDisplayMode(_:)`. Treat existing usages as informational, and keep it only for deployment targets below iOS 17.

```swift
.navigationTitle("Inbox")
.toolbarTitleDisplayMode(.inlineLarge)
```

Case availability differs by platform. `.large` is unavailable on macOS and tvOS. `.inlineLarge` runs on iOS, macOS, and visionOS, but not on tvOS or watchOS.

Prefer overloads that accept `CoordinateSpaceProtocol` for `SpatialTapGesture`, location-aware `onTapGesture`, `onContinuousHover`, and `GeometryProxy.frame(in:)`.

Resolve a color in the current environment before you access Core Graphics:

```swift
let cgColor = color.resolve(in: environment).cgColor
```

### Dynamic Properties in Previews

**Use `@Previewable` for dynamic properties in previews.** It requires Xcode 16+ and iOS 17+, macOS 14+, tvOS 17+, or watchOS 10+.

```swift
#Preview {
    @Previewable @State var isOn = false
    Toggle("Setting", isOn: $isOn)
}
```

---

## When Targeting iOS 18+

### Toolbar Visibility

Use `toolbarVisibility(_:for:)` instead of `navigationBarHidden(_:)` or the older `toolbar(_:for:)` visibility overload. For deployment targets below iOS 18, keep the older modifier in the fallback branch.

Use `toolbarBackgroundVisibility(_:for:)` instead of the `toolbarBackground(_:for:)` overload whose first argument is `Visibility`.

On iOS, prefer `.topBarLeading` and `.topBarTrailing` over `.navigationBarLeading` and `.navigationBarTrailing`. The new names back-deploy to iOS 14+.

### Tabs

**Use the `Tab` API instead of `tabItem(_:)`.**

```swift
TabView {
    Tab("Home", systemImage: "house") { HomeView() }
    Tab("Search", systemImage: "magnifyingglass") { SearchView() }
    Tab("Profile", systemImage: "person") { ProfileView() }
}
```

When you use `Tab(role:)`, all tabs must use the `Tab` syntax. Mixing `Tab(role:)` with `.tabItem()` causes compilation errors.

On iOS 18.4+ and macOS 15.4+, use the typed customization accessors:

- `customization[section: id].tabOrder`
- `customization[tab: id].sidebarVisibility`
- `customization[section: id].resetTabOrder()`

On iOS 27+, `defaultTabBarPlacement(_:)` chooses a sidebar or tab bar on iPhone, macOS, tvOS, and visionOS. On those platforms, a `.sidebarAdaptable` `TabView` cannot switch between the two. `@Environment(\.isTabViewSidebarAvailable)` reports whether a tab sidebar is available inside the tab content. See [`sheet-navigation-patterns.md`](sheet-navigation-patterns.md#tab-bar-and-sidebar-ios-27).

---

## When Targeting iOS 26+

For Liquid Glass APIs (`glassEffect`, `GlassEffectContainer`, glass button styles), see [liquid-glass.md](liquid-glass.md).

### Scroll Edge Effects

**Use `scrollEdgeEffectStyle(_:for:)` to configure scroll edge behavior.** It is unavailable on visionOS.

```swift
ScrollView {
    // content
}
.scrollEdgeEffectStyle(.soft, for: .top)
```

### Background Extension

**Use `backgroundExtensionEffect()` for edge-extending blurred backgrounds.**

Views behind a Liquid Glass sidebar can appear clipped. This modifier mirrors and blurs content outside the safe area so artwork remains visible.

```swift
Image("hero")
    .backgroundExtensionEffect()
```

> Source: "Build a SwiftUI app with the new design" (WWDC25, session 323)

### Tab Bar

**Use `tabBarMinimizeBehavior(_:)` to control tab bar minimization on scroll.**

```swift
TabView {
    // tabs
}
.tabBarMinimizeBehavior(.onScrollDown)
```

**Use `tabViewBottomAccessory(content:)` for persistent controls above the tab bar.** It runs on iOS, iPadOS, and Mac Catalyst only, and `tabViewBottomAccessory(isEnabled:content:)` requires 26.1. Read `tabViewBottomAccessoryPlacement` from the environment to adapt content when the accessory collapses into the tab bar area.

```swift
TabView {
    // tabs
}
.tabViewBottomAccessory {
    NowPlayingBar()
}
```

**Use `Tab(role: .search)` for a dedicated search tab.** The role itself requires iOS 18+. With the iOS 26 design, the tab separates from the rest and morphs into a search field when selected.

```swift
TabView {
    Tab("Home", systemImage: "house") { HomeView() }
    Tab("Profile", systemImage: "person") { ProfileView() }
    Tab(role: .search) { SearchResultsView() }
}
```

> Source: "What's new in SwiftUI" (WWDC25, session 256) and "Build a SwiftUI app with the new design" (WWDC25, session 323)

### Toolbars

For `ToolbarSpacer`, shared-background visibility, badges, customization, transitions, overflow, and minimization, consult [`toolbar-patterns.md`](toolbar-patterns.md).

### Search

Use `searchToolbarBehavior(.minimize)` on iOS or visionOS 26+ to opt into a minimized search button. See [`toolbar-patterns.md`](toolbar-patterns.md) for platform availability.

### Animations

**Use the `@Animatable` macro instead of manual `animatableData` declarations.** It requires Xcode 26+, but it back-deploys to iOS 13+ with no availability check. The macro synthesizes `animatableData` from all animatable properties. Use `@AnimatableIgnored` to exclude specific properties.

```swift
@Animatable
struct Wedge: Shape {
    var startAngle: Angle
    var endAngle: Angle
    @AnimatableIgnored var drawClockwise: Bool

    func path(in rect: CGRect) -> Path { /* ... */ }
}
```

> Source: "What's new in SwiftUI" (WWDC25, session 256)

### Presentations

**Use `.navigationTransition(.zoom(sourceID:in:))` with `matchedTransitionSource(id:in:)` to morph sheets out of their source view.** Both require iOS 18+. Applying `matchedTransitionSource` to toolbar content, as shown here, requires iOS 26+. The zoom transition is unavailable on macOS.

```swift
.toolbar {
    ToolbarItem {
        Button("Add", systemImage: "plus") { showSheet = true }
    }
    .matchedTransitionSource(id: "addSheet", in: namespace)
}
.sheet(isPresented: $showSheet) {
    AddItemView()
        .navigationTransition(.zoom(sourceID: "addSheet", in: namespace))
}
```

> Source: "Build a SwiftUI app with the new design" (WWDC25, session 323)

### Controls

**Use `controlSize(.extraLarge)` for extra-large prominent action buttons.** The case is available from iOS 17 and macOS 14.

```swift
Button("Get Started") { }
    .buttonStyle(.borderedProminent)
    .controlSize(.extraLarge)
```

**Use the `.concentric` corner style for shapes that match their container corners.**

Set a minimum so corners far from the container corners stay rounded. In a custom container, set the shape with `containerShape(_:)`.

```swift
Button("Confirm") { }
    .clipShape(.rect(corners: .concentric(minimum: .fixed(12))))
```

**Sliders support tick marks and a neutral value.** Pass `neutralValue:` to the initializer. A slider with `step:` draws tick marks automatically. Use `ticks:` without `step:` to place tick marks manually.

```swift
Slider(value: $speed, in: 0.5...2.0, neutralValue: 1.0) {
    Text("Speed")
} ticks: {
    SliderTick(0.6)
    SliderTick(0.9)
}
```

> Source: "Build a SwiftUI app with the new design" (WWDC25, session 323)

### Rich Text

**Use `TextEditor` with an `AttributedString` binding for rich text editing.**

It supports bold, italic, underline, strikethrough, custom fonts, foreground and background colors, paragraph styles, and Genmoji.

```swift
@State private var text: AttributedString = "Hello, world!"

var body: some View {
    TextEditor(text: $text)
}
```

> Source: "Cook up a rich text experience in SwiftUI with AttributedString" (WWDC25, session 280)

### Web Content

**Use `WebView` to display web content.** It is in WebKit, so import both `SwiftUI` and `WebKit`. It runs on iOS, macOS, and visionOS. For richer interaction, create a `WebPage` observable model.

```swift
// Simple URL display
WebView(url: URL(string: "https://example.com")!)

// With observable model
@State private var page = WebPage()

WebView(page)
    .onAppear { page.load(URLRequest(url: myURL)) }
    .navigationTitle(page.title)
```

> Source: "Meet WebKit for SwiftUI" (WWDC25, session 231)

### Image Playground

**Use `imagePlaygroundOptions(_:)` instead of `imagePlaygroundPersonalizationPolicy(_:)`.** Pass personalization through `ImagePlaygroundOptions.Personalization`. The replacement runs on iOS, iPadOS, Mac Catalyst, macOS, and visionOS 26.4+.

### Drag and Drop

**Use `dragContainer` for multi-item drag operations.** `dragContainer`, `draggable(containerItemID:)`, `dragContainerSelection(_:)`, `dragConfiguration(_:)`, and `onDragSessionUpdated(_:)` require **iOS 27, macOS 26, or visionOS 27**. The payload closure receives the dragged item identifiers. By default, a drag only copies. Opt in to move with `DragConfiguration(allowMove: true)`. `DragConfiguration(allowMove:allowDelete:)` runs on macOS only.

```swift
PhotoGrid(photos: photos)  // each cell uses .draggable(containerItemID: photo.id)
    .dragContainer(for: Photo.self) { ids in
        photos.filter { ids.contains($0.id) }
    }
    .dragContainerSelection(selectedIDs)
    .dragConfiguration(DragConfiguration(allowMove: true))
    .onDragSessionUpdated { session in
        if session.phase == .ended(.move) {
            removePhotos(session.draggedItemIDs(for: Photo.ID.self))
        }
    }
```

When targeting iOS, macOS, or visionOS 26+, migrate the older `dropDestination` overload to `dropDestination(for:isEnabled:action:)`. Its action receives a `DropSession` and returns `Void`, which changes behavior rather than only renaming labels.

> Source: "What's new in SwiftUI" (WWDC25, session 256)

### Scene Bridging

**UIKit and AppKit lifecycle apps can present SwiftUI scenes.** In UIKit (iOS 26+, visionOS 26+, tvOS 27+), conform a scene delegate to `UIHostingSceneDelegate`. Declare the scenes in its static `rootScene`, and pass a `UISceneSessionActivationRequest(hostingDelegateClass:id:)` to `UIApplication.shared.activateSceneSession(for:errorHandler:)`. In AppKit (macOS 26+), use `NSHostingSceneRepresentation`. This opens SwiftUI-only scene types such as `MenuBarExtra` (macOS) and `ImmersiveSpace` (visionOS) to those apps.

> Source: "What's new in SwiftUI" (WWDC25, session 256)

---

## When Targeting iOS 27+

Use the focused topic references for detailed guidance:

- [`state-management.md`](state-management.md)
- [`view-structure.md`](view-structure.md)
- [`list-patterns.md`](list-patterns.md)
- [`image-optimization.md`](image-optimization.md)
- [`layout-best-practices.md`](layout-best-practices.md)
- [`sheet-navigation-patterns.md`](sheet-navigation-patterns.md)
- [`toolbar-patterns.md`](toolbar-patterns.md)

On iOS 27+, use `toolbarVisibility(_:for: .statusBar)` instead of `statusBarHidden(_:)`. `ToolbarPlacement.statusBar` is iOS-only, so visionOS has no replacement. `toolbarColorScheme(_:for: .statusBar)` sets the preferred status bar color scheme.

### New in the 27 SDK

- `.textFieldStyle(.bordered)` with `textInputBorderShape(_:)` replaces the `.roundedBorder` and `.squareBorder` text field styles.
- `Tab(role: .prominent)` puts one tab in a separate, trailing position. Without it, a `.search` tab may get that treatment.
- `.pickerStyle(.tabs)` is for pickers that switch between views. VoiceOver reads the options as tabs. It is unavailable on watchOS.
- `presentationPlacement(_:)` puts a sheet at the center, leading, or trailing edge. `.navigationTransition(.crossFade)` fades a sheet in (not on macOS).
- `ignoresSafeArea(_:edges:alignment:)` aligns a fixed-size view in the expanded bounds.
- `GeometryProxy.concentricCornerRadii` and `concentricCornerRadii(in:)` return corner radii that are concentric with the container shape.
- Gesture initializers and `onTapGesture(count:coordinateSpace:inputKinds:perform:)` take `GestureInputKinds`, such as `.pencil` or `.pointer`.
- `ContentBuilder` replaces the type-specific builders in new code. It is an alias of `ViewBuilder` and back-deploys to iOS 13+.
- Menu items hide symbol images by default in the iPadOS 27 menu bar and in macOS 27 menus. Add `.labelStyle(.titleAndIcon)` to a `Label` whose icon must stay visible.
- A `TabView` built with the iOS 27 SDK might crash when its selection is a hidden or unavailable tab. Update the selection before you hide a tab.

### Additional SDK 27 soft-deprecated families

Use `Menu` and `MenuStyle` instead of `MenuButton`, `MenuButtonStyle`, and the legacy menu-button styles (`PullDownMenuButtonStyle`, `BorderlessPullDownMenuButtonStyle`, `BorderlessButtonMenuButtonStyle`, and `DefaultMenuButtonStyle`). Instead of `BorderedButtonMenuStyle` and `BorderlessButtonMenuButtonStyle`, use `.menuStyle(.button)` with `.buttonStyle(.bordered)` or `.buttonStyle(.borderless)`. Use `.pickerStyle(.menu)` instead of `PopUpButtonPickerStyle`.

Other lookup entries from the SDK include:

- `ContextMenu` and `contextMenu(_:)` -> `contextMenu(menuItems:)`
- `Section(header:...)/Section(footer:...)/Section(header:footer:...)` -> trailing-closure `Section(content:header:footer:)` forms
- `GroupBox(label:content:)` -> `GroupBox(content:label:)`
- `Picker(selection:label:content:)` -> `Picker(selection:content:label:)`
- `Color(_:)` platform and `CGColor` initializers -> `Color(uiColor:)`, `Color(nsColor:)`, and `Color(cgColor:)`; `Color.cgColor` -> `resolve(in:).cgColor`
- `onLongPressGesture` overloads with `pressing:` -> `onLongPressGesture(minimumDuration:maximumDistance:perform:onPressingChanged:)` or, on tvOS, the form without `maximumDistance:`
- `Font.system(_:design:)` and legacy `Font.system(size:weight:design:)` forms -> `system(_:design:weight:)` and the current size, weight, and design overloads
- `Slider` initializers with `onEditingChanged:` before `label:` -> `Slider(value:in:label:onEditingChanged:)` and its `step:` and `minimumValueLabel:maximumValueLabel:` counterparts
- `Stepper` initializers with `onEditingChanged:` before `label:` -> `Stepper(value:step:label:onEditingChanged:)`, `Stepper(value:in:step:label:onEditingChanged:)`, and `Stepper(label:onIncrement:onDecrement:onEditingChanged:)`
- `SecureField` initializers with `onCommit:` -> `SecureField(_:text:)` plus `onSubmit(of:_:)`
- `Section.collapsible(_:)` (macOS) -> a `Section` initializer without `isExpanded:` when the section must not collapse
- string-type paste and drop APIs (`PasteButton`, `onPasteCommand`, `onDrop`, `onInsert`, `DropInfo.hasItemsConforming`, and `DropInfo.itemProviders`) -> UTType-based APIs; `PasteButton` with `validator:` -> `PasteButton(payloadType:onPaste:)`
- `fileExporter` overloads for `FileDocument` -> `fileExporter(isPresented:document:contentType:defaultFilename:onCompletion:onCancellation:)` with a `WritableDocument`

Platform-specific entries include `CarouselTabViewStyle` -> `VerticalPageTabViewStyle` (`.tabViewStyle(.verticalPage)`) and `listRowPlatterColor(_:)` -> `listItemTint(_:)` on watchOS, `ControlActiveState` -> `appearsActive` on macOS, and `SurroundingsEffect.systemDark` -> `.dark` on visionOS.

Search the lookup table in this file when you migrate an API that the 27 SDK marks soft-deprecated. Do not introduce unrelated migrations during feature work; follow [`soft-deprecation.md`](soft-deprecation.md).

---

## When Targeting iOS 27.1+

- `ArrangementView`, `.split` / `.overlay`, and arrangement axis constraints provide adaptive two-region layout and tuning modifiers such as `splitArrangementLayoutRatio`. See [`layout-best-practices.md`](layout-best-practices.md).
- `ReservedRegion` and `GeometryProxy.reservedRegions(kind:options:layoutDirectionBehavior:)` expose division and occlusion geometry for custom layouts. See [`layout-best-practices.md`](layout-best-practices.md).
- `ToolbarContent.axisBehavior(_:)`, `toolbarVerticalEdge`, `toolbarVerticalCompressionBehavior(_:)`, and `toolbarVerticalBehavior(_:)` support adaptive vertical bars. See [`toolbar-patterns.md`](toolbar-patterns.md).
- `contentMargins(for: .container, edges:)` insets a view by the margins of its container, and `GeometryProxy.contentMargins(for:edges:)` reads them. See [`layout-best-practices.md`](layout-best-practices.md).
- `onHingeChange` and the optional `DeviceHingeContext.hinge` support live effects and interactions, not layout decisions. For iPhone Duo-specific use, see [`iphone-duo.md`](iphone-duo.md).

These APIs shipped in Xcode 27.1 and exist on all Apple platforms at version 27.1. Gate runtime use with `#available(iOS 27.1, *)` and provide an earlier-system fallback.

---

## Quick Lookup Table

| Deprecated | Recommended | Since |
|-----------|-------------|-------|
| `navigationBarTitle(_:)` | `navigationTitle(_:)` | iOS 15+ |
| `navigationBarItems(...)` | `toolbar { ToolbarItem(...) }` | iOS 15+ |
| `navigationBarHidden(_:)` | `toolbarVisibility(.hidden, for: .navigationBar)` | iOS 18+; retain old API in earlier fallback |
| `statusBar(hidden:)` / `statusBarHidden(_:)` | `toolbarVisibility(_:for: .statusBar)` | iOS 27+; retain old API in earlier fallback |
| `edgesIgnoringSafeArea(_:)` | `ignoresSafeArea(_:edges:)` | iOS 15+ |
| `colorScheme(_:)` | `preferredColorScheme(_:)` | iOS 15+ |
| `foregroundColor(_:)` | `foregroundStyle(_:)` | iOS 15+ |
| `cornerRadius(_:)` | `clipShape(.rect(cornerRadius:))` | iOS 15+ |
| `background(_:alignment:)` | `background(alignment:content:)` | iOS 15+ |
| `overlay(_:alignment:)` | `overlay(alignment:content:)` | iOS 15+ |
| `mask(_:)` | `mask(alignment:_:)` | iOS 15+ |
| `frame()` (no arguments) | `frame(width:height:alignment:)` or the min/ideal/max overload | iOS 15+ |
| `actionSheet(...)` | `confirmationDialog(...)` | iOS 15+ |
| `alert(isPresented:content:)` | `alert(_:isPresented:actions:message:)` | iOS 15+ |
| `alert(item:content:)` | `alert(_:item:actions:message:)` | iOS 15+ (Xcode 27+); `alert(_:isPresented:presenting:actions:message:)` on older Xcode |
| `PreviewProvider` | `#Preview` | Back-deploys (Xcode 15+); old API deprecated in 27.0 |
| `previewLayout(_:)` | `#Preview` traits such as `.sizeThatFitsLayout` or `.fixedLayout(width:height:)` | iOS 17+; old API deprecated in 27.0 |
| `previewDevice(_:)` | Device picker in the Xcode preview canvas | Xcode 15+; old API deprecated in 27.0 |
| `autocapitalization(_:)` | `textInputAutocapitalization(_:)` | iOS 15+ |
| `accessibility(label:)` etc. | `accessibilityLabel()` etc. | iOS 15+ |
| `TextField` `onCommit`/`onEditingChanged` | `onSubmit` + `focused` | iOS 15+ |
| `animation(_:)` (no value) | `animation(_:value:)` | Back-deploys (iOS 13+) |
| `Section(header:content:)` | `Section(content:header:)` | Future-deprecated |
| `Section(footer:content:)` | `Section(content:footer:)` | Future-deprecated |
| `Section(header:footer:content:)` | `Section(content:header:footer:)` | Future-deprecated |
| Manual `EnvironmentKey` | `@Entry` macro | Back-deploys (Xcode 16+) |
| `NavigationView` | `NavigationStack` / `NavigationSplitView` | iOS 16+ |
| `navigationViewStyle(_:)` | `NavigationStack` / `NavigationSplitView` | iOS 16+ |
| `accentColor(_:)` | `tint(_:)` or the asset catalog accent color | iOS 15+ |
| `disableAutocorrection(_:)` | `autocorrectionDisabled(_:)` | Back-deploys (iOS 13+) |
| `navigationBarLeading` / `navigationBarTrailing` placements | `topBarLeading` / `topBarTrailing` | Back-deploys (iOS 14+) |
| `Text` + `Text` | String interpolation: `Text("Hello \(name)")` | `+` deprecated in 26.0 |
| `.textFieldStyle(.roundedBorder)` / `.squareBorder` | `.textFieldStyle(.bordered)` with `textInputBorderShape(_:)` | iOS 27+; retain old API in earlier fallback |
| `UIPasteboard.general` | `PasteButton` | iOS 16+ |
| `onChange(of:perform:)` | `onChange(of:) { }` or `onChange(of:) { old, new in }` | iOS 17+ |
| `UIImpactFeedbackGenerator` / `UISelectionFeedbackGenerator` / `UINotificationFeedbackGenerator` | `sensoryFeedback(_:trigger:)` | iOS 17+ |
| `MagnificationGesture` | `MagnifyGesture` | iOS 17+ |
| `RotationGesture` | `RotateGesture` | iOS 17+ |
| `coordinateSpace(name:)` | `coordinateSpace(.named(...))` | iOS 17+ |
| `navigationBarTitleDisplayMode(_:)` | `toolbarTitleDisplayMode(_:)` | iOS 17+ / macOS 14+; old API not deprecated |
| `ObservableObject` | `@Observable` | iOS 17+ |
| `focusable(_:onFocusChange:)` | `focusable(_:)` | macOS 12+ / tvOS 15+ / watchOS 8+ / iOS 17+ |
| `tabItem(_:)` | `Tab` API | iOS 18+ |
| Manual 1:1 `animatableData` synthesis | `@Animatable` macro; keep manual logic for clamping/normalization | Back-deploys (iOS 13+, Xcode 26+) |
| `presentationBackground(_:)` on sheets | Default Liquid Glass sheet material | iOS 26+ |
| Custom toolbar background hacks | `scrollEdgeEffectStyle(_:for:)` | iOS 26+ |
| `CarouselTabViewStyle` (watchOS) | `VerticalPageTabViewStyle` / `.verticalPage` | watchOS 10+ |
| `ControlActiveState` / `controlActiveState` (macOS) | `appearsActive` | SDK 27 soft-deprecated |
| `AnimatableModifier` | Conform the modifier to `Animatable` directly | SDK 27 soft-deprecated |
| `FileDocument`, `ReferenceFileDocument`, and legacy `DocumentGroup` initializers | `Document` (`ReadableDocument` / `WritableDocument`) and closure-based `DocumentGroup` | SDK 27 soft-deprecated; replacement requires aligned 27 releases |
| `TabView(selection:content:)` legacy builder | `TabView` initializers whose content is `Tab` values | SDK 27 soft-deprecated |
| `listRowPlatterColor(_:)` (watchOS) | `listItemTint(_:)` | SDK 27 soft-deprecated |
| `toolbarBackground(_:for:)` visibility overload | `toolbarBackgroundVisibility(_:for:)` | iOS 18+ / macOS 15+ |
| `toolbar(_:for:)` visibility overload | `toolbarVisibility(_:for:)` | iOS 18+ / macOS 15+ |
| `searchable(..., suggestions:)` builder overloads | `searchable(...)` plus `searchSuggestions { ... }` | iOS 16+ / macOS 13+ |
| `ScrollView(..., showsIndicators:)` | `ScrollView(...)` plus `scrollIndicators(_:axes:)` | iOS 16+ / macOS 13+ |
| Eager `NavigationLink(destination:)` initializers | Closure destination or value-based navigation | SDK 27 soft-deprecated |
| `NavigationLink` with `isActive:` or `tag:selection:` | `NavigationLink(value:)` with `navigationDestination(for:)` | Deprecated in iOS 16 |
| String type identifiers in paste/drop APIs | `UTType`-based overloads | SDK 27 soft-deprecated |
| Coordinate-space overloads taking `CoordinateSpace` | `CoordinateSpaceProtocol` overloads | iOS 17+ / macOS 14+ |
| Style initializers with `tint:` | Apply `View.tint(_:)` | SDK 27 soft-deprecated |
| Inset/bordered list or table styles with `alternatesRowBackgrounds:` | Base style plus `alternatingRowBackgrounds()` | SDK 27 soft-deprecated |
| `ToolbarItem(..., showsByDefault:)` | `defaultCustomization(_:options:)` with `.hidden` | SDK 27 soft-deprecated |
| `TabViewCustomization` legacy section/sidebar subscripts | Typed `section`/`tab` subscript properties | iOS 18.4+ / macOS 15.4+ |
| Location/`isTargeted` `dropDestination` overload | `dropDestination(for:isEnabled:action:)` with `DropSession` | iOS/macOS/visionOS 26+ |
| `imagePlaygroundPersonalizationPolicy(_:)` | `imagePlaygroundOptions(_:)` with `ImagePlaygroundOptions.Personalization` | iOS 26.4+ |
