# iPhone Duo SwiftUI Guidance

> The iPhone Duo APIs shipped with Xcode 27.1 and iOS 27.1. An app built with Xcode 26 or earlier does not extend under the status bar and camera. Vertical bars need a build with Xcode 27.1 or later.

## Displays and Continuity

iPhone Duo has an outer display and a larger inner display. In portrait, the outer display uses the standard compact-horizontal, regular-vertical iPhone context. The inner display can provide regular width and height, including sidebar and multi-column presentations. Use the current proposal and size classes rather than a device check, orientation, fixed breakpoint, or global screen.

Opening, closing, rotating, partially folding, Split View multitasking, and pinned video all resize the same app experience. Preserve navigation state, content hierarchy, and functionality across these transitions. Do not restrict a feature to one pose, and do not prescribe a custom layout for every pose. Generic resizability, safe-area, and display-scale rules remain in [layout-best-practices.md](layout-best-practices.md) and [image-optimization.md](image-optimization.md).

Hardware placement is asymmetric. The outer and inner cameras occupy different positions, and system controls can use a vertical bar on a hardware-aligned side. Never assume opposite safe-area or margin values are equal. Let standard SwiftUI containers and directional safe areas place foreground controls, while full-bleed backgrounds extend behind them. See [toolbar-patterns.md](toolbar-patterns.md) for vertical-bar APIs.

## Choose the Technique by Screen Structure

Classify the screen by structure before you choose a fold technique. Starting from `ArrangementView` or `reservedRegions` tends to misread the screen. Check in this order:

1. **Rows push further screens** (settings, mailboxes, folders, or a short list): `NavigationSplitView` needs no Duo-specific code. It collapses on compact width and scales to iPad and resizable windows. See [sheet-navigation-patterns.md](sheet-navigation-patterns.md#large-displays).
2. **Cards or a feed in one `ScrollView`** (dashboards, collection grids): [reflow into two columns](layout-best-practices.md#two-column-reflow-for-card-screens). Place the gutter over a vertical fold, and do not split at a horizontal fold.
3. **Two peer regions without navigation** (media and controls, visual and copy): use `ArrangementView` with `.split` outside any scroll view.
4. **Content plus a supplementary queue or panel**: consider keeping the compact pattern. For example, use a persistent bar that pushes the full view. If you use `.inspector`, attach it around the `NavigationStack` rather than on a pushed screen. Test pushes with the inspector open. The system keeps bars in an inspector horizontal.
5. **Custom edge-to-edge chrome only**: read `reservedRegions` directly.

Do not assume that a portrait-only app never sees a landscape proposal. Test it on both displays.

## Fold and Camera Regions

The outer camera is always active as an `.occlusion` region on the outer display, and standard safe areas and bars account for it. On the inner display, an active fold is a `.division` reserved region because it separates the available area. The active FaceTime camera is an `.occlusion` region because it covers a smaller frame. Inner regions can change activity as the device pose and camera use change.

System components (`NavigationStack`, `NavigationSplitView`, `TabView`, sheets, alerts, menus, `List`, `ScrollView`) already adapt around the camera and system UI. Split views, sheets, alerts, and menus also move clear of the fold. `List` and `ScrollView` do not split their content around a fold, so a row can cross it. Do not displace continuously scrolling articles, feeds, documents, or lists merely because a fold exists. Select the technique from the list above, then see [`ArrangementView`](layout-best-practices.md#two-region-arrangements-ios-271) and [reserved regions](layout-best-practices.md#reserved-regions-ios-271).

## Duo Displacement Heuristics

Displacement moves or resizes an existing element around a reserved region rather than creating a pose-specific feature. Keep related elements together, move the smallest coherent group, and avoid large jumps that weaken visual relationships.

When a partially folded book-like pose requires displacement, a trailing region supports continuity as the device closes toward the outer display. In a table-like pose, the upper region suits content viewed at a distance and the lower stable region suits touch controls. Treat these as heuristics after purpose, reachability, and context, not as pose detection rules. Keep the same controls and general hierarchy everywhere.

## Hinge Effects, Not Layout

`onHingeChange` provides live hinge state and angle for optional interactions or effects. Do not use it to drive layout; use size classes, `ArrangementView`, and reserved regions instead. `DeviceHingeContext.hinge` is optional, so reset effect state when no hinge exists or when the relevant hinge status ends.

```swift
@available(iOS 27.1, *)
struct HingeReactiveArtwork: View {
    @State private var foldEffect = 0.0

    var body: some View {
        Artwork()
            .scaleEffect(1 + foldEffect * 0.04)
            .onHingeChange { _, context in  // called first with the initial context
                if let hinge = context.hinge,
                   hinge.status == .partiallyOpen {
                    foldEffect = min(max(hinge.angle.degrees / 180, 0), 1)
                } else {
                    foldEffect = 0
                }
            }
    }
}
```

Select this view behind `#available(iOS 27.1, *)` so the fallback omits the optional effect.

## Scene Accessories

Scene accessories pair supplementary content with the main scene on another display. However, the system controls their availability, which can change at runtime. Keep enablement state synchronized with `onAvailabilityChange`. Disable unavailable controls and handle failed scene requests rather than inferring availability from pose. Attach accessories with `sceneAccessory(content:)` (iOS 27+). `CameraCaptureAccessory` (iOS 27.1+) shows content on the outer display while the device is open and a camera capture session is active. Register camera accessories with the relevant camera view. Defer capture session, camera selection, preview, and rotation behavior to AVFoundation guidance.

## Verifying Layouts

Before claiming a fold or landscape layout works, check it in each pose. Device Hub in Xcode shows the iPhone Duo simulator in its poses. With Xcode 27.3, the preview canvas has an iPhone Duo category in its device picker. The `RenderPreview` MCP tool can select the "Inner Display Partially Open" preview variant. UI tests can also set the hinge angle with `XCUIDevice` and `XCUIHinge` from XCUIAutomation. If none of these tools are available to you, ask the developer to confirm the folded and landscape poses.

Resizing is continuous, so check the extremes as well as named poses: narrowest, widest, shortest, tallest, and roughly square. Look for clipped content, overlapping controls, and text that sprawls at wide sizes. If the root is a `TabView`, see [Tab Bar and Sidebar](sheet-navigation-patterns.md#tab-bar-and-sidebar-ios-27) for the iPhone sidebar presentation.

## Official Sources

- [Get ready for iPhone Duo](https://developer.apple.com/iphone-duo/)
- [Preparing your app for iPhone Duo](https://developer.apple.com/documentation/technologyoverviews/preparing-your-app-for-iphone-duo)
- [Adjusting bar behavior on iPhone Duo](https://developer.apple.com/documentation/technologyoverviews/adjusting-bar-behavior-on-iphone-duo)
- [Designing for iPhone Duo](https://developer.apple.com/design/human-interface-guidelines/designing-for-iphone-duo)
- Apple Tech Talks 111461–111466, especially [Prepare your app](https://developer.apple.com/videos/play/tech-talks/111461/), [Raise the bar](https://developer.apple.com/videos/play/tech-talks/111462/), [Strike a pose](https://developer.apple.com/videos/play/tech-talks/111463/), and [Leverage multiple displays and scenes](https://developer.apple.com/videos/play/tech-talks/111464/)
