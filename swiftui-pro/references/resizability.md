# Resizable windows and adaptive layouts

Treat window dimensions as changeable throughout a scene's lifetime. The iPad supports freely resized windows. The iPhone Duo opens and closes, changing available space. Its outer display is wider and much shorter than other iPhones, while its larger inner display has a central fold. Most guidance below applies across devices. Rules marked iOS 27.1+ require that deployment target or an `if #available(iOS 27.1, *)` branch.

Do not introduce newer layout APIs solely to modernize working code. Recommend additions only for requested behavior or a concrete layout problem, and apply them within the requested scope. Keep deployment targets unchanged, and preserve an older-system fallback when adding an availability branch.

Strongly recommend Xcode 27.1 or newer. Builds from Xcode 26 run on iPhone Duo in a conventional iPhone-shaped area. Xcode 27.0 expands inner-display use, and Xcode 27.1 enables the full display and vertical bars.


## Choosing layouts

- Base layout choices on `@Environment(\.horizontalSizeClass)` and `@Environment(\.verticalSizeClass)`. Do not use device idiom or orientation. The iPhone Duo is a phone, yet its width changes from compact outside to regular inside. Neither `UIDevice.current.userInterfaceIdiom` nor rotation describes the space.
- Test for `== .regular` when choosing an expanded layout. Size classes are optional, so `!= .compact` incorrectly treats `nil` as spacious.
- Flag forced size-class overrides, such as `.environment(\.verticalSizeClass, .regular)`, for review. They prevent descendants from responding to real window changes; Apple warns that they likely interfere with adaptation, rather than forbidding every use.
- A portrait-only orientation policy does not guarantee a narrow window. iPhone Duo's inner display supplies regular width and height regardless of supported rotations.
- Give screens that assume everything fits scrolling or a `ViewThatFits` fallback. Examples include account setup, purchase screens, and introductions. The iPhone Duo outer display is wide and short, nearer a square than other iPhones. A tall-phone layout can push bottom actions out of reach.
- Folding resizes the current scene, just as iPhone Mirroring does; it needs no dedicated save and restore flow. When size classes select different view hierarchies, keep selections and navigation paths above the branch. State inside a replaced hierarchy loses its view identity and resets.
- Two apps, or two windows of a multi-scene app, can share the inner display. New windows cannot open on the outer display, so handle errors from scene requests.
- In a grid, prefer an even number of columns on iPhone Duo's inner display so content divides cleanly at the fold. Pass `options: .includeInactive` to `reservedRegions(kind:options:)` to detect a fold while the display is flat.


## Safe areas

- Remove padding that imitates a system safe-area inset, such as a fixed bottom gap intended to clear the home indicator. SwiftUI already respects that boundary, and its size varies. Do not substitute `safeAreaPadding()` for a guessed inset, because it adds a design margin appropriate only for intentional extra spacing.
- Do not assume opposite safe-area insets or margins match. A vertical bar sits on one side only, which can be leading or trailing.
- On iOS 27.1+, `contentMargins(for: .container, edges:)` aligns custom content with the container's own margins instead of a guessed constant.
- When interactive or readable content must extend beyond a safe area, specify the intended edges, such as `.ignoresSafeArea(edges: .top)`. Unqualified `ignoresSafeArea()` suits decoration like backgrounds, gradients, images, and scrims; on content it can place text and controls beneath system bars, including vertical ones.
- On iOS 26+, attach custom control bars with `safeAreaBar()` instead of layering them in a `ZStack` or overlay and guessing clearance with padding. It reserves space and provides system scroll-edge treatment for readable content underneath. Use `safeAreaInset()` for other pinned content, such as notices, or as the bar fallback on earlier targets. Pure decoration needs neither modifier.
- On iOS 26+, extend imagery behind sidebars, inspectors, or vertical bars with `backgroundExtensionEffect()`. Its mirrored, blurred extension preserves the visible original image, whereas `ignoresSafeArea()` can hide part of it behind the bar. Apple recommends one extension per screen.


## Tab bars and toolbars

- Prefer `TabView` and system toolbars for tabs and navigation. The iPhone Duo combines them into a vertical bar on the outer display and on the inner display in landscape. Custom bars do not automatically relocate, overflow, or clear cameras, and no API adds those behaviors. If a custom bar is necessary, position it using `toolbarVerticalEdge` and reserved-region geometry on supported systems.
- Supply both text and an icon for each tab and toolbar action, such as `Button("Compose", systemImage: "square.and.pencil", action: compose)`. Vertical bars display icons, while overflow menus also display titles. Title-only or custom-view items do not join the vertical bar by default. When one control swaps between a title and an icon, such as Select and a checkmark, apply `.axisBehavior(.horizontalOnly)` so it does not jump between bars.
- Follow the semantic toolbar placement rules in `api.md`. Vertical bars arrange actions by purpose rather than horizontal leading or trailing position.
- In `NavigationSplitView`, attach toolbar declarations to the column whose content they control. Only detail-column actions migrate to the vertical bar; sidebar and content-column actions remain above their own columns.
- On iOS 27.1+ (iPhone Duo), read `@Environment(\.toolbarVerticalEdge)` when aligning custom UI to the bar. Its side follows device orientation and does not mirror in right-to-left languages, so a fixed edge is unreliable. The value is `nil` in contexts that never use a vertical bar.
- On iOS 27.1+ (iPhone Duo), use `axisBehavior(.horizontalOnly)` sparingly to keep an item horizontal. Keeping a top bar consumes content height, and the item hides completely when no horizontal bar exists. `.verticalPreferred` favors the vertical bar when both bars exist and lets a custom view that fits its fixed width join it.
- On iOS 27.1+, report `toolbarVerticalBehavior(.disabled)` except where horizontal bars serve better. Valid cases include a Done-only sheet, a bottom dial pad or calculator, or a full-screen video player with controls. Treat the choice as fixed rather than toggling it at runtime. Preserve default vertical adaptation elsewhere, and never propose adding this opt-out.
- Recommend `toolbarVerticalCompressionBehavior(.prefersToolbarItems)` only when a requested iPhone Duo layout must prioritize actions over tabs, or when testing shows an action visibility problem. It requires an iOS 27.1+ target or a guarded branch with an older-system fallback. Tabs normally take precedence in the shared vertical bar and push actions into overflow. This modifier keeps actions visible and condenses tabs into one control, which suits focused workflows like composing a document.
- On iOS 27+, to turn tabs into a sidebar on wide iPhone layouts, including iPhone Duo's inner display, combine `.tabViewStyle(.sidebarAdaptable)` with `.defaultTabBarPlacement(.sidebar)`. This conversion is not automatic on iPhone.


## Presentations

- Prefer system sheets with `presentationDetents()`, popovers, and alerts. They adjust around the fold, whereas a custom sheet built from a `ZStack`, offsets, and a drag gesture does not.
- Recommend `.presentationPlacement(.trailing)` or `.leading` only when side placement is requested or a sheet hides content that must stay visible. It requires an iOS 27+ target or a guarded branch keeping the existing presentation on older systems. This suits wide iPad windows and iPhone Duo's inner display, where sheets otherwise appear centrally. On the inner display, a trailing sheet displays its toolbar vertically, while centered and leading sheets keep it horizontal. The modifier applies only to sheets.
- Use `inspector(isPresented:content:)` for an adjacent settings or detail panel. It becomes a trailing column at regular width and a sheet at compact width, replacing separate panel and sheet hierarchies.


## Fold and camera geometry

These APIs require iOS 27.1+.

- Add reserved-region handling only when a full-screen custom layout must avoid the fold or cameras, or when overlap occurs. System containers already account for these regions. Require an iOS 27.1+ target or a guarded branch preserving the older layout. Read `reservedRegions(kind: .division)` for the fold or `reservedRegions(kind: .occlusion)` for cameras from a `GeometryProxy` via `GeometryReader` or `onGeometryChange()`. Use each region's `frame` and check `isActive`; the fold matters when partly folded. Do not hardcode dimensions or positions. Frames already account for right-to-left mirroring.
- Keep content and controls clear of active camera regions, which cover anything underneath. A region's `frame` already includes margins, so do not add them again. The outer camera always reserves space; the inner camera occludes content only while active.
- Consider `ArrangementView` only for a requested adaptive primary and secondary layout, or a demonstrated resizing or fold issue. Examples include a document with notes or a video with a transcript. Require an iOS 27.1+ target or a guarded branch preserving the older layout. `.arrangementViewStyle(.split)` chooses side-by-side or stacked placement; `.split.axes(.horizontal)` limits the direction. `.arrangementViewStyle(.overlay)` layers the primary above the secondary, then separates them across a partial fold. This works on every device running iOS 27.1, but is not a general replacement for stacks.
- Place an `ArrangementView` inside a `NavigationStack` or a tab, never the reverse, because it provides no navigation. Never nest one in a `ScrollView`, `List`, or grid, where part of it can become unreachable. Apple's API documentation also advises keeping it out of `NavigationSplitView`, which already adapts to the fold.
- Ensure essential secondary content has another access route. On an unsupported axis or on the outer display in landscape, a split shows only the primary. Set sizes with `splitArrangementLayoutRatio()` or `splitArrangementLayoutSize()`; the child with the higher `layoutPriority()` is sized first.
- Inside an arrangement, read `@Environment(\.splitArrangementAxis)` to adapt to the split direction. In an overlay arrangement, the primary's `@Environment(\.overlayArrangementZIndex)` is 1 while above the secondary and 0 after separating around the fold. Neither environment value indicates whether the other child is hidden.
- Reserve `onHingeChange()` for effects or interactions tied to hinge movement; it reports angle and status. Layout decisions belong to size classes, reserved regions, and `ArrangementView`. The hinge is `nil` on devices without one. If only the pose matters, read `status` (`.closed`, `.partiallyOpen`, `.fullyOpen`) rather than angle, because angle update rate and precision are system policy and can change.
- Do not plan simultaneous app content on both displays. The outer display cannot host app content while the device is open, except for a camera app during capture.


## Checking changes

For iPhone Duo work, inspect every screen, sheet, and popover on both displays in all rotations. Include vertical bars, controls near a partial fold, Split View on either side, and a right-to-left language. Folding and rotation in the simulator require manual Device Hub interaction. Check the outer-display cases available to you. Then ask the user to test the remaining manual cases and state which cases remain untested.
