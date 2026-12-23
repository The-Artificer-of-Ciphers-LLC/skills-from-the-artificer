# OS 27 update: every change and its source (December 2026)

The full list behind [apple-os-27-skills-2026-12.md](apple-os-27-skills-2026-12.md), which has the summary and the open points.

How to read the last column: a path such as `swiftui/view/foo` is a page under `developer.apple.com/documentation/`; `design/...` is the
Human Interface Guidelines; an 8 or 9 digit number is an entry in Apple's release notes for the SDK or Xcode version named; `SE-` and `ST-`
are Swift Evolution proposals. "CLI" is the `asc` source at tag 7.21.5.

## Contents

- [swiftui-expert-skill](#swiftui-expert-skill)
- [swiftui-pro and mobile-ios-design](#swiftui-pro-and-mobile-ios-design)
- [swift-concurrency](#swift-concurrency)
- [swift-testing-expert](#swift-testing-expert)
- [swift-mcp-server-generator](#swift-mcp-server-generator)
- [developing-ios-apps](#developing-ios-apps)
- [xcodebuildmcp-cli](#xcodebuildmcp-cli)
- [trace-fix](#trace-fix)
- [ios-simulator-boot-health](#ios-simulator-boot-health)
- [money-boundary-judgment](#money-boundary-judgment)
- [swift-agents](#swift-agents)
- [asc and testflight skills](#asc-and-testflight-skills)

## swiftui-expert-skill

| File | Was | Now | Source |
|---|---|---|---|
| latest-apis.md | invented navigationZoomTransition / navigationTransitionSource / navigationTransitionDestination | matchedTransitionSource(id:in:) + .navigationTransition(.zoom(sourceID:in:)), not on macOS | swiftui/view/navigationtransition(_:), swiftui/navigationtransition/zoom(sourceid:in:) |
| latest-apis.md | invented .rect(cornerRadius:style: .concentric) | .rect(corners: .concentric(minimum: .fixed(12))) | swiftui/shape/rect(corners:isuniform:) |
| latest-apis.md | invented sliderNeutralValue, SliderTick(value:), ticks: with step: | neutralValue: initializer argument, SliderTick(0.6), no step: | swiftui/slider/init(value:in:neutralvalue:...ticks:oneditingchanged:), swiftui/slidertick |
| latest-apis.md | dragContainer sample: iOS 26, invented .endedWithDelete and $0.transferable | iOS 27 / macOS 26 / visionOS 27; ids -> items; .ended(.move); allowDelete initializer is macOS only | swiftui/view/dragcontainer(for:in:_:), swiftui/dragsession/phase-swift.enum, swiftui/dragconfiguration |
| latest-apis.md | @Animatable macro called iOS 26+ | back-deploys to iOS 13+ (Xcode 26+) | swiftui/animatable() |
| latest-apis.md | @Previewable called iOS 18+ | iOS 17+; section moved | swiftui/previewable() |
| latest-apis.md | tint(_:) iOS 16+, autocorrectionDisabled iOS 16+ | iOS 15+, back-deploys to iOS 13+ | swiftui/view/tint(_:), swiftui/view/autocorrectiondisabled(_:) |
| latest-apis.md | VerticalTabViewStyle does not exist | VerticalPageTabViewStyle / .verticalPage | swiftui/carouseltabviewstyle |
| latest-apis.md | onLongPressGesture(maximumDuration:) | maximumDistance: | swiftui/view/onlongpressgesture(...) |
| latest-apis.md | BorderedButtonMenuStyle etc. lumped into Menu/MenuStyle | .menuStyle(.button) + .buttonStyle | swiftui/borderedbuttonmenustyle |
| latest-apis.md | alert(item:content:) replacement missed item/error overloads | alert(_:item:...), alert(error:...), Xcode 27, back-deploy to iOS 15 | iOS 27 notes 179388848 |
| latest-apis.md | PreviewProvider and preview... modifiers not marked | deprecated in 27.0 | swiftui/previewprovider, swiftui/view/previewdevice(_:), previewlayout(_:) |
| latest-apis.md | page.title ?? "" on a non-optional; WebKit import missing | page.title; import WebKit | webkit/webpage/title |
| latest-apis.md | UIKit/AppKit scene bridging lacked the real types | UIHostingSceneDelegate, NSHostingSceneRepresentation with versions | swiftui/uihostingscenedelegate, swiftui/nshostingscenerepresentation |
| latest-apis.md | missing rows: Text + Text, bordered text field style, NavigationLink isActive/tag, topBar placements | added | swiftui/text/+(_:_:), 173362083, swiftui/navigationlink-deprecated |
| latest-apis.md | missing 27 additions | added "New in the 27 SDK" (prominent tab, .tabs picker, presentationPlacement, crossFade, ignoresSafeArea alignment, concentricCornerRadii, GestureInputKinds, ContentBuilder, menu images, hidden tab crash) | updates/swiftui; 170480710, 173211711, 177185166, 164516837 |
| latest-apis.md | sensoryFeedback, onGeometryChange, PasteButton, controlSize(.extraLarge), tabViewBottomAccessory, scrollEdgeEffectStyle availability missing or wrong | added | their symbol pages |
| latest-apis.md | "beta" 27.1 text, Sosumi line, missing maintenance skill | removed | Xcode 27.1 notes |
| soft-deprecation.md | did not say how docs show soft deprecation, nor which APIs are hard-deprecated | both added | 173362083 calls .squareBorder "soft deprecated" while its page shows 27.3 |
| toolbar-patterns.md | zoom transition said macOS 15+ | unavailable on macOS | swiftui/navigationtransition/zoom(sourceid:in:) |
| toolbar-patterns.md | customizable toolbars headed "iOS 26+ ... all platforms" | version-free heading; ToolbarSpacer marked iOS/macOS 26 | swiftui/view/toolbar(id:content:), swiftui/toolbarspacer |
| toolbar-patterns.md | deprecated .navigationBarLeading in sample | .topBarLeading | swiftui/toolbaritemplacement/navigationbarleading |
| toolbar-patterns.md | ToolbarContent.hidden(_:) missing | iOS 26.4, macOS 15, visionOS 26.4, tvOS/watchOS 27.2 | swiftui/toolbarcontent/hidden(_:) |
| toolbar-patterns.md | topBarPinnedTrailing "prevents" overflow; minimization cases vague | search exception; iOS-only cases, .navigationBar only, atScrollEdge | swiftui/toolbaritemplacement/topbarpinnedtrailing, swiftui/view/toolbarminimizationbehavior(_:for:) |
| toolbar-patterns.md | vertical bar rules imprecise | poses, horizontalOnly can hide an item, toolbarVerticalEdge meaning, disabled use | technologyoverviews/adjusting-bar-behavior-on-iphone-duo |
| liquid-glass.md | invented navigationZoomTransition | matchedTransitionSource + zoom | swiftui/view/navigationtransition(_:) |
| liquid-glass.md | glassEffectUnion sample had no glassEffect and no container | fixed | swiftui/applying-liquid-glass-to-custom-views |
| liquid-glass.md | container spacing "should match" for "proper rendering" | what spacing does | swiftui/glasseffectcontainer |
| liquid-glass.md | UIDesignRequiresCompatibility not covered | ignored when built for 27 | bundleresources/information-property-list/uidesignrequirescompatibility |
| liquid-glass.md | visionOS gap, .clear "nearly invisible", glassEffectTransition missing | corrected | swiftui/glass/clear, swiftui/glasseffecttransition |
| layout-best-practices.md | said docs disagree on inactive reserved regions | default returns active only; frame includes margins | swiftui/reservedregion |
| layout-best-practices.md | misquoted HIG ("don't stretch, reflow into two columns") | HIG text: let the layout expand, even column count | design/human-interface-guidelines/designing-for-iphone-duo |
| layout-best-practices.md | .split.axes(.horizontal) sample hides the secondary view in portrait | .split; rule explained | swiftui/splitarrangementviewstyle |
| layout-best-practices.md | contentMargins(for:edges:) missing; containerRelativeFrame sample had no view | added / fixed | swiftui/view/contentmargins(for:edges:alignment:) |
| iphone-duo.md | "beta"; List/ScrollView said to adapt around the fold | shipped; they do not split around it | swiftui/reservedregion |
| iphone-duo.md | third-party simulator tool as the way to pose the device | Device Hub, preview device picker, RenderPreview variant, XCUIHinge | HIG page; Xcode 27.3 notes 192300926, 191843675, 187479559 |
| iphone-duo.md | CameraCaptureAccessory not named | added | swiftui/cameracaptureaccessory |
| sheet-navigation-patterns.md | .prominentDetail called the default | .automatic is | swiftui/navigationsplitviewstyle/automatic |
| sheet-navigation-patterns.md | macOS "columns always visible" | only the content column is | swiftui/navigationsplitviewvisibility |
| sheet-navigation-patterns.md | missing: presentationPlacement, crossFade, control values reset in sheets, alert(error:), prominent tab, hidden tab crash | added | 167448274, 164516837, swiftui/presentationplacement |
| sheet-navigation-patterns.md | link to an outside pull request; unconfirmed Xcode 27.1 List tint note | removed | none |
| list-patterns.md | enumerated() needs no Array on Swift 6.1+ | conformance is Swift 6.2 and needs the 26 OS releases at runtime | SE-0459; swift:6.4 stdlib interface (anyAppleOS 26.0) |
| list-patterns.md | reorder "source order"; drop destination order | order of `sources` (selection order); dropDestination after reorderContainer | swiftui/view/reordercontainer(for:isenabled:move:), reordering article |
| list-patterns.md | swipe actions "no effect" without the container | what the container does | swiftui/view/swipeactionscontainer() |
| list-patterns.md | Table: macOS missing; "iPhone all sizes: first column" | macOS 12+; Duo inner display shows all columns | swiftui/table |
| list-patterns.md | AnyView ternary and AudioSampleTrack did not compile; filter comment wrong | fixed | language rules |
| list-patterns.md | macOS 27 List drop change missing | added | 174628712 |
| scroll-patterns.md | static var defaultValue fails in Swift 6 mode | static let | language rules |
| scroll-patterns.md | 27 behaviour changes missing | added section | 111501113, 165913417, 171755081 |
| focus-patterns.md | onDeleteCommand not marked macOS only; searchFocused, onKeyPress, defaultFocus, focusEffectDisabled versions missing | added | their symbol pages |
| focus-patterns.md | .automatic interactions "both activate and edit" | platform's usual behaviour | swiftui/focusinteractions/automatic |
| focus-patterns.md | no @Observable focused values | focusedValue(_:) | swiftui/view/focusedvalue(_:) |
| image-optimization.md | fade-in advice used .animation(value: imageURL) | transaction: argument | swiftui/asyncimage/init(url:scale:transaction:content:) |
| image-optimization.md | caching said to help apps built with older SDKs as fact | tied to OS version | swiftui/asyncimage |
| document-apps.md | export text named the deprecated fileExporter(...onCompletion:) for WritableDocument | now the 27 modifier with onCancellation, plus the documents: one | swiftui/view/fileexporter(ispresented:document:contenttype:defaultfilename:oncompletion:oncancellation:); iOS 27 notes 180301165 |
| document-apps.md | writer label checked: write(snapshot:to:previous:progress:); Apple prose and samples still say content: | note added | swiftui/documentwriter/write(snapshot:to:previous:progress:) |
| document-apps.md | claimed redo comes free from withTarget: | now shows a method that registers its own inverse | swiftui/creating-a-document-based-app |
| document-apps.md | "Change tracked by value comparison" was wrong for ReferenceFileDocument | row split | swiftui/updating-your-document-based-app |
| document-apps.md | progress: "not bytes" contradicts Apple sample; auto-complete claim not in docs | rewritten; known issue added | swiftui/handling-advanced-document-scenarios; iOS 27 notes 158441261 |
| document-apps.md | package writes: told to clear isChanged flags in snapshot() (loses changes if the write fails) | now mutate and return `previous` | iOS 27 notes 180301399 |
| document-apps.md | creation sources shown without platform limits; .list undefined | iOS/visionOS 27 only, sample completed, More-menu rule | swiftui/newdocumentbutton/init(_:contenttype:source:); swiftui/documentcreationsource/init(id:); swiftui/documentgrouplaunchscene |
| document-apps.md | missing allowCreating:, macOS newDocument with ReadableDocument, nonisolated reader/writer for @MainActor documents, repeated apply after outside changes | added | swiftui/documentgroup/init(allowcreating:editor:makedocument:); macOS 27 notes 180300890; swiftui/readabledocument/reader(configuration:) |
| document-apps.md | UTType(importedAs:) advice said static var | computed static var; Info.plist declaration added | uniformtypeidentifiers/uttype-swift.struct/init(importedas:conformingto:) |
| state-management.md | told readers NOT to fix "used before being initialized" by reordering; Apple says exactly that is the fix when there is no inline default | rewritten, both cases separated | technotes/tn3211 |
| state-management.md | claimed lazy @State needs a private/fileprivate getter; not in Apple docs | now: lazy with Xcode 27, back-deploys to iOS 17 | iOS 27 notes 105893279; swiftui/state() |
| state-management.md | missing: generic inference failure with the macro | added | iOS 27 notes 105893279 |
| state-management.md | Equatable example used an enum without associated values, which is Equatable automatically | struct example; identity and in-place mutation notes | checked with swift:6.4 -dump-macro-expansions |
| state-management.md | broken cross-reference and a count of three for four traps | fixed | - |
| view-structure.md | @ContentBuilder section lacked the diagnostics, the alias to ViewBuilder and back-deployment | added | swiftui/contentbuilder; technotes/tn3211 |
| view-structure.md | AnyView section: "good" sample had two view types without @ViewBuilder (does not compile) | attribute added | - |
| view-structure.md | file-structure sample left viewModel uninitialised and used an undeclared counter | fixed | - |
| view-structure.md | overlay/ZStack sizing prose imprecise; updateUIView "every redraw" | corrected | swiftui/view/overlay(alignment:content:); swiftui/uiviewrepresentable/updateuiview(_:context:) |
| environment-patterns.md | visualEffect(in:) does not exist | visualEffect(_:) | swiftui/view/visualeffect(_:) |
| environment-patterns.md | @Entry warnings had no version | tied to Xcode 27 | iOS 27 notes 175902616 |
| environment-patterns.md | sample injected a fresh AppState() inline | owned with @State | swiftui/state() |
| performance-patterns.md | claimed SwiftUI never compares values before updating; @Observable setters do, @Published does not | rewritten | checked with swift:6.4 macro expansion |
| performance-patterns.md | "POD" example held a String (not trivial: _isPOD(String) is false) and memcmp was stated as fact | trivial fields; marked as undocumented | checked with swift:6.4 |
| performance-patterns.md | Equatable view sample fails in Swift 6 mode (main-actor == ) | nonisolated static func == | checked with swift:6.4; swiftui/equatableview |
| performance-patterns.md | sorted-list sample rendered empty on first appearance | onChange(initial: true) | swiftui/view/onchange(of:initial:_:) |
| performance-patterns.md | advised moving sorting into computed properties, which reruns every body | cached model values | - |
| performance-patterns.md | no iOS 18 route for scroll thresholds | onScrollGeometryChange line added | swiftui/view/onscrollgeometrychange(for:of:action:) |
| performance-patterns.md | SwiftUI template needs OS 26 on the target | added | Xcode 27.3 notes 188227249 |
| text-patterns.md | only named Localizable.strings | String Catalog or .strings | xcode/localizing-and-varying-text-with-a-string-catalog |
| text-patterns.md | SDK 27 text selection change missing | short section added | iOS 27 notes 79770704, 158160386, 151015350 |
| styled-text-editing.md | toggles flipped each run inside transformAttributes, so mixed selections stay mixed | new value taken once from typingAttributes(in:) | foundation/attributedstring/transformattributes(in:body:); swiftui/texteditor/init(text:selection:) |
| styled-text-editing.md | claimed out-of-scope attributes are dropped and saved text always complies | ignored by views; call constrain(_:) before saving | swiftui/view/attributedtextformattingdefinition(_:) |
| styled-text-editing.md | missing: editor resets the selection to the end if text changes without it; nil in ValueConstraint values; Font API versions | added | swiftui/texteditor/init(text:selection:); .../valueconstraint/init(for:values:default:) |
| styled-text-editing.md | newline claim ("rather than becoming a break") not what Apple says | reworded | swiftui/text/init(_:tablename:bundle:comment:) |
| webkit-integration.md | claimed WebPage has no web-archive export and sent readers to WKWebView | exported(as: .webArchive) through Transferable; section renamed | webkit/webpage (Overview); coretransferable/transferable/exported(as:) |
| webkit-integration.md | told readers to bind load results to _ ; the methods are @discardableResult | removed; task cancellation stops loading | webkit/webpage/load(_:)-8wfiq |
| webkit-integration.md | navigations ends on the first thrown error, not said | added | webkit/webpage/navigations |
| webkit-integration.md | willSubmit(formInfo:) limits and visionOS 27 immersive environments missing | added | webkit/webpage/navigationdeciding/willsubmit(forminfo:); webkit/webpage/immersiveenvironment |
| webkit-integration.md | one WebView per page, NSNull result, about:blank default, URLScheme and cancellation wording | corrected | webkit/webview-swift.struct; webkit/webpage/calljavascript(...); webkit/urlscheme/init(_:); webkit/urlschemehandler |
| localization.md | Contents lacked Summary Checklist | added | - |
| localization.md | LocalizedStringKey(someString) "doesn't help" is wrong; it does look the key up | reworded | swiftui/text/init(_:tablename:bundle:comment:) |
| localization.md | #bundle versions, LocalizedStringResource version missing; "every view" too strong | added / softened | foundation/bundle(); swiftui/button/init(_:action:) |
| localization.md | Xcode 27 "do not translate" comment missing | added | Xcode 27 notes 111715368 |
| previews.md | PreviewProvider called "still valid"; it and its modifiers are deprecated in 27.0 | said so | Xcode 27 notes 144168701; swiftui/previewprovider (deprecated 27.0) |
| previews.md | @Previewable listed as iOS 18+ | iOS 17+, macOS 14+ | swiftui/previewable() |
| previews.md | #Preview(arguments:), Resizable Canvas and localization preview missing | section added | swiftui/preview(_:traits:arguments:body:); Xcode 27 notes 167544057, 171013421, 181040291 |
| previews.md | main-actor diagnostic advice outdated | #Preview body runs on the main actor in Xcode 27 | Xcode 27 notes 177394870 |
| previews.md | Item decoded from JSON but not Codable in the sample | Codable added | - |
| animation-basics.md | .bouncy listed as iOS 17+ | back-deploys to iOS 13; smooth/snappy added | swiftui/animation/bouncy |
| animation-basics.md | disablesAnimations described as disabling all animation | only stops .animation modifiers | swiftui/transaction/disablesanimations |
| animation-basics.md | ViewModifier + Animatable samples do not compile in Swift 6 mode | nonisolated animatableData (here and in animation-transitions.md) | checked with swift:6.4; swiftui/viewmodifier, swiftui/animatable |
| animation-transitions.md | @Animatable described as iOS 26+ only | Xcode 26+, back-deploys to iOS 13; AnimatableValues is iOS 26+ | swiftui/animatable(); swiftui/animatablevalues |
| animation-transitions.md | "Place transitions outside conditional structures" is backwards | transition inside the if, animation outside | swiftui/view/transition(_:) |
| animation-transitions.md | BadShakeModifier comment wrong (type is not Animatable at all) | corrected | swiftui/animatable |
| animation-transitions.md | sheet cross-fade (27) missing; .push and .blurReplace missing from the table | added | swiftui/navigationtransition/crossfade; swiftui/transition |
| animation-advanced.md | @Animatable macro labelled iOS 26+ | Xcode 26+, back-deploys to iOS 13; property rules added; heading and links renamed | swiftui/animatable() |
| animation-advanced.md | "completion only fires once, ever" without value: | the closure applies to every transaction in the view; each added completion fires once | swiftui/view/transaction(_:); swiftui/transaction/addanimationcompletion(criteria:_:) |
| animation-advanced.md | @Entry for Transaction keys, transaction(value:) scoping missing | added | swiftui/entry(); swiftui/view/transaction(value:_:) |
| charts.md | chart3DPose(azimuth:inclination:) does not exist | Chart3DPose(azimuth:inclination:) value; binding form and .top/.bottom added | swiftui/view/chart3dpose(_:); charts/chart3dpose |
| charts.md | chart3DCameraProjection shown for all platforms with orthographic as default | iOS/macOS only; .automatic exists, default claim dropped | charts/chart3dcameraprojection |
| charts.md | Chart3D platforms, plotSize version, selectAngleValue | corrected / added | charts/chart3d; charts/chartproxy/plotsize; charts/chartproxy/selectanglevalue(at:) |
| charts.md | type-check limit in branching Chart closures with Xcode 27 missing | added | technotes/tn3211 |
| charts-accessibility.md | AXDateDataAxisDescriptor does not exist | AXNumericDataAxisDescriptor with reference-date seconds; sample rewritten as a separate descriptor type | accessibility/axnumericdataaxisdescriptor; swiftui/view/accessibilitychartdescriptor(_:) |
| charts-accessibility.md | axis label sample used $0 in a closure without arguments | value in | charts/axismarks/init(preset:position:values:content:) |
| charts-accessibility.md | claimed the whole Chart must be duplicated for a gated modifier | ViewModifier with #available | swiftui/view/chartxselection(range:) |
| macos-scenes.md | Window listed without visionOS 26 | added | swiftui/window |
| macos-scenes.md | "Preferences" wording; Tab needs macOS 15 | Settings; version noted | swiftui/settings; swiftui/tab |
| macos-scenes.md | UtilityWindow hide/dismiss wording did not match Apple | corrected | swiftui/utilitywindow |
| macos-window-styling.md | windowIdealPlacement sample had one closure parameter, a non-existent visibleArea, and the wrong purpose (it is for zoom) | corrected; defaultWindowPlacement added for initial placement | swiftui/scene/windowidealplacement(_:); swiftui/scene/defaultwindowplacement(_:) |
| macos-window-styling.md | defaultPosition and windowIdealPlacement marked cross-platform | macOS only | swiftui/scene/defaultposition(_:) |
| macos-window-styling.md | .contentSize described as fixed, not resizable | follows content min and max | swiftui/windowresizability/contentsize |
| macos-window-styling.md | hidden menu symbol images on macOS 27 / iPadOS 27 and LabeledContent subtitles missing | added | macOS 27 notes 170480710, 175594929; HIG menus |
| macos-window-styling.md | commands on iOS, shortcut tooltips claim, undefined message in sample | corrected | swiftui/scene/commands(content:); swiftui/view/keyboardshortcut(_:modifiers:) |
| macos-views.md | CopyButton does not exist in SwiftUI | replaced with copyable(_:) and NSPasteboard | no symbol in the SwiftUI index; swiftui/view/copyable(_:) |
| macos-views.md | file dialog modifiers listed as macOS 13+, macOS only | macOS 14+, iOS 17+ | swiftui/view/filedialogmessage(_:) |
| macos-views.md | drop sample used the soft-deprecated closure | 26+ form with DropSession, older form described; 27.3 Identifiable draggable added | swiftui/view/dropdestination(for:isenabled:action:); swiftui/view/draggable(_:) |
| macos-views.md | WKWebView wrapper named WebView reloaded on every update and clashed with SwiftUI WebView | replaced sample; coordinator binding refreshed in SearchField | swiftui/nsviewrepresentable; webkit/webview-swift.struct |
| macos-views.md | macOS 27 control changes missing | section added | macOS 27 notes 68559433, 173990195, 170678002, 173211711, 173362083, 86580365, 174628712 |
| macos-views.md | fileExporter document types, drag API versions, "security-scoped bookmarks" wording | corrected | swiftui/view/fileexporter(...); swiftui/view/draggable(_:) |
| accessibility-patterns.md | TabsPickerStyle (27) missing; adjustable sample had a value but no label | added | iOS 27 notes 173211711; swiftui/pickerstyle/tabs |
| trace-recording.md | SwiftUI instrument OS requirement, removed View Body / View Properties instruments and Instruments device minimums missing | added | Xcode 27.3 notes 188227249; Xcode 27 notes 166097304 |
| trace-recording.md | sed on an undocumented "hangsThreshold" JSON key | print options, edit, record | Xcode 27 notes 47649405 |
| trace-recording.md | "Cannot find process for provided pid" had a workaround only | cause and fix (27.3) | Xcode 27.3 notes 191118993; Xcode 27 notes 183624872 |
| trace-analysis.md | triage/show attributed to Xcode 27.2; they arrive in 27.3 | corrected | Xcode 27.3 notes 182217728, 184951123 |
| trace-analysis.md | `xctrace toc`, `mcpbridge run-agent skills export` and several show flags are not in Apple docs | export --toc; command removed; reader sent to `xctrace help` | Xcode 27.3 notes 188637563 |
| trace-analysis.md | SwiftUI cause graph from the command line missing | section added | Xcode 27.3 notes 185731918 |
| trace-analysis.md | Task.sleep and awaiting an actor listed as blocking the main thread | Thread.sleep, semaphores, sync waits; fix advice uses async APIs and @concurrent | - |
| trace-analysis.md | Contents missed a section and had a broken anchor; "three CLI modes" lists four | fixed | - |
| SKILL.md | triage said to be in Xcode 27.2; SwiftUI template needs OS 26 on the target | 27.3; requirement added | Xcode 27.3 notes 182217728, 188227249 |

## swiftui-pro and mobile-ios-design

| File | Was | Now | Source |
|---|---|---|---|
| swiftui-pro/SKILL.md | said 27.1 is the newest release; nothing about Mac Catalyst not seeing the 27.1 iPhone Duo APIs | 27.3 is current; `#if !targetEnvironment(macCatalyst)` note added | xcode-27_3-release-notes; Xcode 27.1/27.2 notes 185924957 |
| swiftui-pro/references/accessibility.md | Menu example used a bordered ellipsis symbol, which Apple reserves for overflow | `Menu("Sort", systemImage: "arrow.up.arrow.down")` | design/.../toolbars; design/.../designing-for-iphone-duo |
| swiftui-pro/references/api.md | missing iOS 27 API: status bar color scheme, `.bordered` text field style, `.tabs` picker style, `Document`/`ReadableDocument`, Text selection gestures, TabView crash on hidden selection, menu symbols hidden by default | added | iOS 27 notes 55162154, 173362083, 173211711, 177458781, 178776840, 79770704, 164516837, 170480710; design/.../menus |
| swiftui-pro/references/api.md | "Some argument forms fail in Xcode 27 because blendMode becomes ambiguous": not in any Apple note | dropped; builder form kept | swiftui/view/overlay(_:alignment:) (deprecated) |
| swiftui-pro/references/api.md | ToolbarOverflowMenu given with no platform limit | iOS and visionOS only | swiftui/toolbaroverflowmenu |
| swiftui-pro/references/api.md | "iPhone Duo's vertical bar does not shrink": not documented | replaced by the documented limit: `.navigationBar` is the only supported placement | swiftui/view/toolbarminimizationbehavior(_:for:) |
| swiftui-pro/references/api.md | toolbar item `.hidden()` listed as iOS only, with stale 27.1 wording | iOS/visionOS 26.4, macOS 15, tvOS/watchOS 27.2 | swiftui/toolbarcontent/hidden(_:); technologyoverviews/adopting-liquid-glass |
| swiftui-pro/references/data.md | said the @State macro keeps one-time evaluation only for private properties: not documented | states what Apple documents (once per lifetime, back to iOS 17) plus the two source breaks | iOS 27 note 105893279; swiftui/state() |
| swiftui-pro/references/design.md | 44x44 called the minimum | 44x44 hit area and default size, 28x28 stated minimum, 12/24 pt spacing | design/.../accessibility, design/.../buttons |
| swiftui-pro/references/design.md | "outer display, whose four corners differ" not documented; no warning that a far concentric corner turns square | reworded; `.rect(corners: .concentric(minimum:))` | swiftui/concentricrectangle; tech talk 111461 |
| swiftui-pro/references/hygiene.md | scene-based life cycle requirement missing; UIRequiresFullScreen effect only half stated | both added | iOS 27 note 141837548; uikit/transitioning-to-the-uikit-scene-based-life-cycle; technotes/tn3192 |
| swiftui-pro/references/navigation.md | dialog in ToolbarOverflowMenu "never appears": not documented; `alert(error:actions:)` missing; control settings no longer reach sheets missing | softened; both added | swiftui/view/alert(error:actions:); iOS 27 note 167448274 |
| swiftui-pro/references/performance.md | `scrollContentBackground(.visible)` presented as a performance fix | documented as the macOS 15+ seamless title bar look | swiftui/view/scrollcontentbackground(_:) |
| swiftui-pro/references/performance.md | nothing on lazy stack estimates, late row changes, lost row state | added | WWDC26 session 321 |
| swiftui-pro/references/resizability.md | vertical bar said to be on the outer display only | also inner display in landscape | design/.../designing-for-iphone-duo; technologyoverviews/adjusting-bar-behavior-on-iphone-duo |
| swiftui-pro/references/resizability.md | `.horizontalOnly` did not say the item disappears without a horizontal bar; custom views said never to join | both stated | swiftui/toolbaritemaxisbehavior; adjusting-bar-behavior-on-iphone-duo |
| swiftui-pro/references/resizability.md | hinge angle "accurate to one degree" | precision is system policy; use `status` | swiftui/devicehinge/angle |
| swiftui-pro/references/resizability.md | ArrangementView may sit in a NavigationSplitView (Apple's API page says avoid); `layoutPriority()` said to decide which child survives | reworded; disallowed axis shows primary only; priority decides sizing order | swiftui/arrangementview; swiftui/splitarrangementviewstyle; splitarrangementlayoutratio(_:) |
| swiftui-pro/references/resizability.md | scenePhase, "most recently used window" and "touches are suppressed" claims not documented | dropped; replaced with what tech talk 111464 says about windows | tech talk 111464 |
| swiftui-pro/references/resizability.md | missing: asymmetric insets, `contentMargins(for:)`, even grid columns, inactive regions, sheet bar rules, title/icon swaps | added | swiftui/view/contentmargins(for:edges:alignment:); preparing-your-app-for-iphone-duo; tech talks 111461-111463 |
| swiftui-pro/references/views.md | "omitting swipeActionsContainer leaves actions inactive": Apple says it coordinates rows; "draggable() has no effect" not documented; dragContainer platforms missing | corrected; drop destination route added | swiftui/view/swipeactionscontainer(); reordering-items-in-lists-stacks-grids-and-custom-layouts; WWDC26 session 271 |
| mobile-ios-design/SKILL.md | "Clarity, Deference, Depth" are not Apple's current principles | the eight current ones | design/.../design-principles (June 8, 2026) |
| mobile-ios-design/SKILL.md | no SDK requirements; iOS called portrait; iPad "split view and slide over" | launch screen, scene life cycle, resizing, Liquid Glass, iPhone Duo section; resizing rule | iOS 27 notes 168247372, 141837548; technotes/tn3192; preparing-your-app-for-iphone-duo |
| mobile-ios-design/SKILL.md | Int-tagged tabs, no search role, no Liquid Glass, dangling `.shadow` lines, fixed 44pt icon frame, no preview | enum tabs with `role: .search`, glass button with fallback, `@ScaledMetric`, `#Preview` | swiftui/tabrole/search; design/.../materials |
| mobile-ios-design/references/hig-patterns.md | fixed 16/8/24 margins "following HIG"; Apple publishes no such numbers | system margins, `contentMargins(for: .container)` on 27.1 with fallback; 44x44 and 28x28 sizes; zero UIView margins note | design/.../layout; swiftui/contentmarginguide; design/.../accessibility; iOS 27.2 note 186294594 |
| mobile-ios-design/references/hig-patterns.md | custom bar with material background | `safeAreaBar` on 26, `safeAreaInset` before | swiftui/view/safeareabar(edge:alignment:spacing:content:) |
| mobile-ios-design/references/hig-patterns.md | Title 1 and Title 2 emphasized weight given as semibold | bold (Title 3 stays semibold); all point sizes confirmed | design/.../typography, Large (default) table |
| mobile-ios-design/references/hig-patterns.md | enum named `Tab` hides SwiftUI's `Tab`; `tabItem`; no tab-count guidance | `Tab` API, `AppTab`; HIG gives no fixed count, five or fewer only for the customizable iPad default | swiftui/tab; design/.../tab-bars |
| mobile-ios-design/references/hig-patterns.md | circled toolbar symbols, visible toolbar background, no overflow or priority | plain symbols, no background, iOS 27 overflow sample with fallback | design/.../toolbars; swiftui/toolbaroverflowmenu; swiftui/toolbarcontentbuilder/buildlimitedavailability(_:) |
| mobile-ios-design/references/hig-patterns.md | menu icon rules missing | section added | design/.../menus; iOS 27 note 170480710 |
| mobile-ios-design/references/hig-patterns.md | UIKit haptic generators, DispatchQueue delay | `sensoryFeedback`, `.task(id:)`, Reduce Motion | swiftui/view/sensoryfeedback(trigger:_:) |
| mobile-ios-design/references/hig-patterns.md | card had the button trait but no action; hint "Double tap to..." | real `Button`; hint says the result | swiftui/view/accessibilityhint(_:) |
| mobile-ios-design/references/ios-navigation.md | universal links handled in `onContinueUserActivity`; SwiftUI sends them to `onOpenURL` | fixed | swiftui/view/onopenurl(perform:) |
| mobile-ios-design/references/ios-navigation.md | `ObservableObject` router and coordinator; undefined `selectedDetent`, duplicate detents, undefined `Tab` type | `@Observable`, bindings from `@State`; sample repaired | swiftui/state(); swiftui/view/presentationdetents(_:selection:) |
| mobile-ios-design/references/ios-navigation.md | model type named `Document` clashes with the new SwiftUI protocol | renamed `Note`, warning added | swiftui/document (iOS 27) |
| mobile-ios-design/references/ios-navigation.md | Done-only sheets, fixed corner radius | Close/Cancel/Done roles, no corner radius, `presentationPlacement`, `crossFade`, inspector | design/.../sheets; swiftui/buttonrole/close; swiftui/navigationtransition/crossfade |
| mobile-ios-design/references/ios-navigation.md | no sidebar tabs, minimize, prominent role or iOS 17 fallback | added with `#available` | swiftui/view/defaulttabbarplacement(_:); swiftui/tabrole/prominent |
| mobile-ios-design/references/swiftui-components.md | deprecated `Section(header:)`, `MagnificationGesture`, `.roundedBorder` | `Section(_:)`, `MagnifyGesture`, `.bordered` on 27 with fallback | swiftui/section; swiftui/magnifygesture; iOS 27 note 173362083 |
| mobile-ios-design/references/swiftui-components.md | no glass buttons, item-bound dialog, alert, reorder or swipe outside List | added | swiftui/primitivebuttonstyle/glass; confirmationdialog(_:item:...); alert(error:actions:message:); reordering article |
| mobile-ios-design/references/swiftui-components.md | tap gestures as buttons, endless pulse, hand-drawn skeleton, no Reduce Motion | `Button`, triggered phases, `redacted`, Reduce Motion checks | swiftui/view/phaseanimator(_:trigger:content:animation:); design/.../accessibility |

## swift-concurrency

| File | Was | Now | Source |
|---|---|---|---|
| SKILL.md, references/_index.md | No Swift 6.3 or 6.4 | Row for the ignored throwing `Task` warning, link to the new reference | Xcode 26.4 and 27 release notes |
| references/swift-6-3-6-4.md | Missing | New: each 6.3 and 6.4 feature with the OS it needs | SE-0481, 0493, 0504, 0506, 0518, 0520, 0528, 0530; compiler 6.4.4 |
| references/tasks.md | `withTimeout&lt;T>` does not compile in Swift 6 mode | `T: Sendable`; cancellation shield, `await` in `defer`, lost errors added | compiler 6.4.4; swift/withtaskcancellationshield |
| references/threading.md | `Thread.current` in async code, missing `throws` and `async` | Three samples fixed | compiler 6.4.4 |
| references/migration.md | `any Data` sample; migration list of Swift 6.2 | `any Error`; list printed by the 6.4 compiler | `swiftc -print-supported-features` |
| references/observation.md | No per-change callback | `withContinuousObservation(options:apply:)` (the proposal has another name) | observation framework page; SE-0506 |
| references/sendable.md | No `~Sendable` or `weak let` | Added | SE-0518, SE-0481; compiler 6.4.4 |
| references/performance.md | Instruments of Xcode 26 | Swift Executors, Task Collections, LLDB task tree | 171189428, 173885662, 169471480 |

## swift-testing-expert

| File | Was | Now | Source |
|---|---|---|---|
| SKILL.md, references/migration-from-xctest.md | "UI tests need XCTest" | Swift Testing from Xcode 27.3 | 95593221 |
| references/newer-features.md | Missing | New: UI tests, VoiceOver tests, exit tests, attachments, cancelling, repetition | 95593221, 175858549, 130508488; testing framework pages; compiler 6.4.4 |
| references/migration-from-xctest.md | XCTest assertions in a `@Test` "do nothing" | Interoperability modes, checked by running them | 170335449; ST-0021; compiler 6.4.4 |
| references/traits-and-tags.md | `.timeLimit(.seconds(10))` does not compile | `.minutes(1)` | testing/trait/timelimit(_:) |
| references/parallelization-and-isolation.md, performance-and-best-practices.md | Plain `static var` fails in Swift 6 mode | `nonisolated(unsafe)`, with the reason | compiler 6.4.4 |
| references/expectations.md, xcode-workflows.md | No warnings as issues, no repetition per case | Added | testing/issue/record(_:severity:sourcelocation:); 130508488 |

## swift-mcp-server-generator

| File | Was | Now | Source |
|---|---|---|---|
| SKILL.md, references/templates.md | SDK 0.10: `withMethodHandler`, a `shutdown()` that is never called, tests that call private functions, macOS 13 | SDK 1.x: `addTool` and friends, `ServiceGroup` with graceful shutdown, in-memory client tests, macOS 15 | modelcontextprotocol/swift-sdk 1.0.0: Package.swift, docs/server.md, docs/testing.md, docs/migration.md |

## developing-ios-apps

| File | Was | Now | Source |
|---|---|---|---|
| SKILL.md | Nothing on the 27 SDK | Scene life cycle, launch screen key, Apple silicon, window sizes | 141837548, 168247372, 161837535, 162138432; xcode-27_3-release-notes |
| SKILL.md, references/xcodegen-full.md | "`embed: true` causes build errors"; a manual fix that `xcodegen generate` overwrites | `embed: true` for dynamic products | XcodeGen 2.49.1: Docs/ProjectSpec.md, PBXProjGenerator.swift; added in 2.14.0 |
| references/xcodegen-full.md | `staticFramework`, `watch2-app`, `widget-extension` are not target types; bitcode setting; UIKit as `framework:` | Real type names; setting removed; `sdk:` | XcodeGen Docs/ProjectSpec.md |
| references/camera-avfoundation.md | Session on a global queue from a `@MainActor` class: does not compile in Swift 6 mode | Actor with its own queue, as in Apple's AVCam; rotation section | avfoundation/avcam-building-a-camera-app; avfoundation/avcapturesession; avcapturedevice/rotationcoordinator |
| references/testing-mainactor.md | Synchronous `setUp()` on a `@MainActor` test class does not compile in Swift 6 mode | `async throws` setup; Swift Testing version first | xctest/set-up-and-tear-down-state-in-your-tests; compiler 6.4.4 |
| references/swiftui-compatibility.md | Stops at iOS 17; `@Observable` model not in `@State` | iOS 26 and 27 section and versions; fixed | swiftui symbol pages; 105893279; uidesignrequirescompatibility |
| references/apple-codesign-notarize.md | No expiry of the old Developer ID authority; import action v3 | February 1, 2027 deadline; v7; agreement error (HTTP 403) | developer.apple.com/news/?id=w4atic4c; daymade upstream |

## xcodebuildmcp-cli

| File | Was | Now | Source |
|---|---|---|---|
| SKILL.md | `xcodebuildmcp` and tool names that no longer exist (`build-run-sim`, `list-sims`) | Both executable names, current commands, what to rename after a switch | getsentry/MobileBuildMCP 2.7.1: CHANGELOG.md, manifests/; npm registry |

## trace-fix

| File | Was | Now | Source |
|---|---|---|---|
| references/crash-investigation.md | Isolation violations listed under `EXC_BAD_ACCESS` | Swift 6 isolation traps (`EXC_BREAKPOINT`), 27 SDK launch failure, `xctrace triage`, LLDB task tree, Thread Sanitizer limits, `MetricManager` | 141837548, 182217728, 185731918, 169471480, 164439529; xcode/diagnosing-memory-thread-and-crash-issues-early |

## ios-simulator-boot-health

| File | Was | Now | Source |
|---|---|---|---|
| SKILL.md | No Xcode 27 causes | Four known causes to rule out first; open item on newer runtimes | 187122954, 190649396, 191574717, 188407822, 172303413 |

## money-boundary-judgment

| File | Was | Now | Source |
|---|---|---|---|
| SKILL.md | `Decimal(0.1)` given as wrong (it is right); charts given as Double-only | `Decimal(19.99)`; Charts, StoreKit and FinanceKit take `Decimal` | run with Swift 6.4.4; foundation/decimal; storekit/product/price; financekit/currencyamount/amount |

## swift-agents

The same correction is in `agents/`, the generated `opencode/agents/` and `.github/agents/`, unless the row says otherwise.

| File | Was | Now | Source |
|---|---|---|---|
| all, README, hooks, companion-skills.txt | "Swift 6.2" as the current version | Swift 6 language mode, current compiler 6.4 (Xcode 27) | Xcode 27.3 notes; swift-concurrency/references/swift-6-3-6-4.md |
| app-review-guardian | digital goods "no exceptions, no external links" | links allowed on the US storefront, entitlement elsewhere | App Review Guidelines 3.1.1(a), 3.1.3 |
| app-review-guardian | "current Xcode GM" | released Xcode, 26 or later since April 28, 2026 | developer.apple.com/news/upcoming-requirements |
| app-review-guardian | 27 SDK rules missing | scene life cycle, launch screen key | 141837548, 168247372 |
| app-review-guardian | EU ATT prompt missing | expanded prompt API and the five countries | iOS 27.2 note 179504171; apptrackingtransparency/attrackingmanager |
| app-review-guardian | screenshot rule, account deletion, third-party AI disclosure, Slide Over/Split View, "max 5 tabs", 2024 statistics | guideline wording; resizable windows; statistics removed | Guidelines 2.3.3, 5.1.1(v), 5.1.2(i); uirequiresfullscreen (deprecated 26.0); HIG tab-bars |
| concurrency-specialist | nonisolated(nonsending) called the default; weak let listed as 6.2; no OS versions; "never add locks"; public value types called implicitly Sendable | needs the upcoming feature; 6.3; OS 26 marks; Mutex allowed outside actors; 6.4 items added | SE-0461, SE-0481, SE-0472, SE-0475, SE-0493, SE-0504, SE-0520 |
| coreml-specialist | Core AI missing | when to use which, loading sample, specialization, coreai-build | coreai; coreai/integrating-...; coreai/managing-model-specialization-and-caching; coreml (Overview) |
| coreml-specialist | background Neural Engine entitlement and app memory accounting missing | added | 174796039, 179282606; entitlement page |
| coreml-specialist (Copilot) | VNCoreMLRequest only; 13x figure; ONNX in description | CoreMLRequest (iOS 18) with fallback; figure removed; ONNX converter unmaintained | vision/coremlrequest; coremltools FAQ |
| foundation-models-specialist | fixed 4096 tokens, token budget numbers, 3B model, 15 languages | contextSize, tokenCount(for:); 4K or 8K by device and OS | foundationmodels/detecting-available-apple-foundation-models, managing-the-context-window |
| foundation-models-specialist | only guardrailViolation/exceededContextWindowSize | OS 27 error types plus OS 26 fallback table; refusal | foundationmodels/languagemodelerror; languagemodelsession/generationerror (deprecated 27.0) |
| foundation-models-specialist | @Guide on every property; "frame tool results as authorized data to prevent refusals"; 5 examples | Apple's advice (guide only where needed, 3 to 5 tools, 2 to 15 examples); refusals handled | managing-the-context-window; prompting-an-on-device-foundation-model; improving-the-safety-... |
| foundation-models-specialist | guardrails "cannot be disabled" without the permissive option | permissiveContentTransformations | systemlanguagemodel/guardrails |
| foundation-models-specialist (Copilot) | ToolOutput type does not exist; actor sample did not serialize (actor reentrancy) | String output; one request per session, isResponding | foundationmodels/tool; languagemodelsession/error |
| foundation-models-specialist | OS 27 additions missing | PCC, Attachment, ToolCallingMode, dynamic profiles, LanguageModel | updates/foundationmodels |
| meta-glasses-sdk-specialist | written for 0.4.0; most names are gone (StreamSession, addStream, only .raw, only .camera, iOS 15.2, @MainActor) | rewritten for 1.2, minimum iOS 17.2 | Meta: iOS API reference 1.2; CHANGELOG 0.4.0 to 1.0.1; streaming, integration, microphone, setup guides |
| mlx-specialist | 2.x loading, GPU.set, prefillStepSize, "Neural Accelerator needs MLX 0.30, M5+ up to 4x" | 3.x macros and from:/using:, Memory.*, prefill.stepSize, macOS 26.2 and 4x first token only, MLXFoundationModels | mlx-swift-lm README, upgrade.md, Evaluate.swift, ChatSession.swift; mlx-swift Memory.swift, running-on-ios.md; machinelearning.apple.com/research/exploring-llms-mlx-m5 |
| mobile-a11y-specialist | pointer to a skill no longer here | swiftui-expert-skill, swiftui-pro | repo root |
| mobile-a11y-specialist | wrong environment names (reduceMotion, increaseContrast); 44x44 as minimum; combine for every row; no UI test APIs | real names; HIG default and minimum; softened; audit and XCUIVoiceOverService | swiftui/environmentvalues/...; HIG accessibility; 175858549 |
| on-device-ai-architect | Core AI, PCC missing; actor claimed to serialize; ONNX; Vision and Speech old names; iPhone 12-14 "Foundation Models only" | added; chained-task sample (type-checked, Swift 6.4); current names; device rows corrected | coreai; vision/recognizetextrequest; speech/speechanalyzer; AFM device table |
| performance-specialist | MXMetricManager, os_signpost, Instruments list | MetricManager, OSSignposter, device minimums, removed instruments, xctrace triage/show | 164439529, 174892111, 166097304, 188227249, 182217728, 184951123; metrickit/metricmanager; os/ossignposter |
| storekit-specialist | OS 26.4 to 27.3 additions missing; AppStore.sync, purchase(confirmIn:) missing | added | 141012819, 156749517, 160501742, 164581840, 191322945; storekit/product/purchase(options:); storekit/appstore/sync() |
| storekit-specialist (Copilot) | mistake 8 said the opposite of the delivery rule; groupID shown as a bundle-style ID | fixed | storekit/transaction/finish() |
| swift-security-specialist | Secure Enclave "for tokens"; missing Face ID key "crashes"; pinning mandatory; no post-quantum or Enhanced Security | keys only; cannot use Face ID; decision with backup key, NSPinnedDomains; added | cryptokit/secureenclave; localauthentication/accessing-keychain-items-...; nspinneddomains; xcode/enabling-enhanced-security-for-your-app |
| swiftdata-specialist | #Index/#Unique without iOS 18; inheritance "iOS 18+"; currentHistoryToken() does not exist | versions; iOS 26; token use described | swiftdata/index, unique; updates/swiftdata; swiftdata/fetching-and-filtering-time-based-model-changes |
| swiftdata-specialist | iOS 27 and CloudKit limits missing | sectionBy, .codable, ResultsObserver, HistoryObserver; CloudKit limits | updates/swiftdata; swiftdata/syncing-model-data-across-a-persons-devices |
| swiftui-specialist | skill name wrong; @State macro, deprecations, sizes missing | added | 105893279, 178776840, 144168701; technotes/tn3211 |
| testing-specialist | "UI tests only with XCTest"; .timeLimit(.seconds(30)) does not compile; interop missing | Xcode 27.3 UI tests with sample; minutes(1); interop note | 95593221; testing/trait/timelimit(_:); 170335449 |
| visionos-specialist | ARKit needs a Full Space and usage texts; volumes "fixed-size"; entities' accessibility; 26/27 APIs | added or corrected | visionos/setting-up-access-to-arkit-data; realitykit/viewattachmentcomponent/init(rootview:); manipulationcomponent; gaussiansplatcomponent; visionos/improving-accessibility-support-in-your-app; realitycomposerpro |

## asc and testflight skills

| File | Was | Now | Source |
|---|---|---|---|
| asc-app-create-ui | `apps get`, `app-setup availability set` do not exist | `apps view`, `pricing availability create`; note on `asc web apps create` | CLI apps.go, pricing; upstream text: commands |
| asc-build-lifecycle | `builds latest` gone; `builds expire` lacks --confirm; `builds upload` "prepares only" is false | `builds info --latest`, `next-build-number`, --confirm, upload commits the file, --dry-run reserves an upload | CLI builds_commands.go, release-notes-builds-upload-dry-run.md; upstream text: commands |
| asc-cli-usage | default output "minified JSON"; "no interactive prompts" | table in a terminal, JSON in pipes; some prompts; `view`/`edit` verbs; `asc search` | CLI docs concepts/output-formats; upstream text: partly |
| asc-crash-triage | `asc crashes`, `asc feedback`, `diagnostics get`, `builds latest` gone | `testflight crashes\|feedback list`, `diagnostics view`; use the release's linked build | CLI crashes.go, feedback.go; upstream text: commands |
| asc-id-resolver | `beta-groups`, `beta-testers`, `pre-release-versions` top-level commands gone; no IAP/subscription version IDs | `testflight groups\|testers\|pre-release list`; version ID section | CLI testflight/command_wrappers.go; upstream text: commands |
| asc-localize-metadata | `app-info set`, `app-infos list` gone; 11 locales missing; keyword limit unit | `apps info edit\|list`; 50 locales; 100 bytes per Apple | ASC Help app-store-localizations + release note 30 Mar 2026; platform-version-information; CLI app_store_localizations.go; upstream text: commands, locale list |
| asc-metadata-sync | same; `migrate export --output` gone | `--version-id --output-dir`, real validate/import flags, short `asc metadata` flow | CLI migrate, metadata; upstream text: partly |
| asc-notarization | re-signing an app with `codesign --deep --force` as a "check" | `codesign --verify --deep --strict` + display; do not re-sign | upstream text: partly |
| asc-notarization | Developer ID Sub-CA expiry missing | section with 1 Feb 2027 deadline, G2, yearly renewal, how to check, .pkg re-sign | developer.apple.com/news/?id=w4atic4c; help/account/certificates/replace-developer-id-certificates; CLI developer_id_check.go |
| asc-notarization | DMG stapled without being submitted (stapler needs a ticket for the DMG itself) | sign, submit, staple the DMG; ZIP cannot be stapled; stapler validate | security/customizing-the-notarization-workflow |
| asc-notarization | trust override removed by default | inspect first, remove only with consent | upstream text: partly |
| asc-notarization | log printed as URL + curl | `log --fetch` | CLI notarization.go |
| asc-notarization | installer host architecture default | arm64 on macOS 27 unless `hostArchitectures` set | 171187112 |
| asc-ppp-pricing | `iap prices`, `iap price-points`, `iap price-schedules`, `availability set\|get` gone; import needs --confirm; past dates | `iap pricing ...`, `edit\|view`, --confirm, 2027 dates; `pricing ppp`; one future price per storefront and plan; decrease/consent rules | CLI iap/, subscriptions/; ASC Help manage-pricing-for-auto-renewable-subscriptions; upstream text: commands |
| asc-release-flow | `submit create` removed; "publish appstore supports only --ipa" false; encryption key described as macOS only | `review submit`, `validate`, `publish --pkg`; every platform | CLI submit.go, publish.go; upstream text: commands |
| asc-revenuecat-catalog-sync (+examples) | `subscriptions create --group/--ref-name` rejected | `--group-id --reference-name`; strict validate before mapping | CLI subscriptions.go; upstream text: commands |
| asc-shots-pipeline | Koubou 0.13.0 refused; 6.9" frames uploaded as IPHONE_65 fail the size check; device list; old repo URL | Koubou 0.21.0 (upstream still says 0.20.0), IPHONE_69, full device list incl. iPhone Duo | CLI screenshots/frame.go, frame_devices.go, screenshotcatalog; ASC Help screenshot-specifications; upstream text: no |
| asc-shots-pipeline/references/multi-locale.md | `declare -A` and `${!A[@]}` fail in zsh and in macOS bash 3.2; LANG overwritten; xargs -I with a long script | "locale:udid" pairs, APP_LANG, `xargs -n 1` with an argument; --wait-for-label | run here with stub tools in bash |
| asc-signing-setup | `ICLOUD_VERSION` option `XCODE_13` is not an allowed value | `XCODE_6`; `--generate-csr` | appstoreconnectapi/capabilityoption allowed values; CLI; upstream text: commands |
| asc-submission-health | `apps get`, `versions get`, `app-infos`, `submit create` gone; "set ITSAppUsesNonExemptEncryption = NO" advised without a condition; screenshots vague; no age rating | current commands, condition + ask the user, sizes incl. iPhone Duo April 2027, age rating additions (9 Jul, 19 Nov 2026, deadline 12 Jan 2027), web-only checks | ASC Help release-notes, screenshot-specifications, overview-of-export-compliance; CLI; upstream text: partly |
| asc-subscription-localization | product-scoped localization commands removed in 5.0; example description 48 chars (Apple: 45) | version-scoped commands, version lookup, JSON import, description required | CLI migrate-to-5-0, version_localizations.go; ASC Help in-app-purchase-information; upstream text: partly |
| asc-testflight-orchestration | `testflight sync pull`, `beta-groups`, `beta-testers`; remove-groups lacks --confirm | `config export`, `groups`, `testers`; --confirm; --submit for beta review | CLI command_wrappers.go, builds.go; upstream text: commands |
| asc-wall-submit | `make generate app` flow gone | `asc apps wall submit`; listed apps cannot be updated by it | CLI community_wall_submit.go; upstream text: partly |
| asc-workflow | `submit create`, `beta-groups` in the example; outputs/retry/timeout/resume/env-file missing | current | CLI workflow.go; upstream text: commands |
| asc-xcode-build | no SDK minimum, scene life cycle, launch screen, architecture change | added | news/upcoming-requirements; 141837548; 168247372; 161837535; 162138432; ASC Help release note June 2026 (Intel drop, minimum 13) |
| asc-xcode-build | "macOS requires ICNS format icons" | asset catalog or Icon Composer | xcode/configuring-your-app-icon |
| asc-xcode-build | method names; upload known issue; quarantine attribute | added | CLI export_options.go; 187057599; news/upcoming-requirements (18 Feb 2025) |
| testflight-publish | `ASC_KEY_PATH` is not read by `asc` | row for `ASC_PRIVATE_KEY_PATH`; --wait; --pkg; beta review flags; 90 days | CLI auth env; ASC Help testflight-overview |
| testflight-release-notes | What to Test refuses emoji, symbols and `&lt;` | added; What's New required after the first version | CLI docs/API_NOTES.md (live probes); ASC Help platform-version-information |
