---
name: swiftui-expert-skill
description: >-
  Use when writing, reviewing, or refactoring SwiftUI code for iOS or macOS,
  including state and `@Observable` data flow, view composition, resizable
  layouts, safe areas, display scale, performance, lists, environment,
  localization, animation, Liquid Glass, and API migration. Also use for iPhone
  Duo, foldable, or large-display layouts (`NavigationSplitView` on large
  displays, iPhone tab sidebar, two-column reflow, foldable grids,
  `ArrangementView`, `ReservedRegion`), hinge effects, vertical bars, `@State`
  initialization or synthesized-property diagnostics, `@ContentBuilder`
  ambiguity, `reorderable` drag/drop, custom `AsyncImage` `URLSession`, swipe
  actions outside List, item-bound `alert`/`confirmationDialog`,
  `ToolbarOverflowMenu`, `AnimatableValues`, Document APIs
  (`Document`/`DocumentReader`), and Instruments `.trace` capture or inspection.
---

# SwiftUI Expert Skill

## Operating Rules

- Treat each `View` type as an invalidation boundary. Give it only the data it reads, and keep frequently changing dependencies close to the smallest affected subtree.
- Search `references/latest-apis.md` when you write, review, or migrate API usage. Look up only the APIs relevant to the task.
- Replace hard-deprecated APIs with modern equivalents. During feature work, flag soft-deprecated APIs and leave them in place (see `references/soft-deprecation.md`).
- Prefer native SwiftUI APIs over UIKit or AppKit bridging unless bridging is necessary.
- Focus on correctness and performance. Do not enforce specific architectures such as MVVM or VIPER.
- Encourage separating business logic from views for testability without mandating how.
- Follow Apple's Human Interface Guidelines and API design patterns.
- Adopt Liquid Glass only when the user explicitly requests it (see `references/liquid-glass.md`).
- Present performance optimizations as suggestions, not requirements.
- Use `#available` gating with sensible fallbacks for version-specific APIs.
- For layout and rendering inputs, read the value nearest the SwiftUI view that consumes it. Do not substitute process-global screen state.
- Give navigation screens meaningful titles even when hidden from the bar. Use `.toolbar(removing: .title)` on iOS 18+ to hide the title without clearing it (see `references/sheet-navigation-patterns.md`).

## Task Workflow

### Review existing SwiftUI code

- Read the code under review and identify which topics apply.
- Flag deprecated APIs by comparing against `references/latest-apis.md`. Replace hard-deprecated APIs, and flag soft-deprecated APIs without rewriting them unless the user asks to migrate.
- Run the Topic Router below for each relevant topic.
- Validate `#available` gating and fallback paths for version-specific features.
- For broad codebase reviews, identify smaller focus areas first and present them one at a time. If the user requests a whole-codebase review, divide it into a TODO list.

### Improve existing SwiftUI code

- Audit the current implementation against the Topic Router topics.
- Replace hard-deprecated APIs with modern equivalents from `references/latest-apis.md`. Flag soft-deprecated APIs and do not rewrite them during feature work.
- Refactor hot paths to reduce unnecessary state updates.
- Extract complex view bodies into separate subviews.
- Suggest image downsampling when `UIImage(data:)` appears (optional optimization, see `references/image-optimization.md`).

### Implement new SwiftUI feature

- Design data flow first: identify owned versus injected state.
- Structure views for optimal diffing by extracting subviews early.
- Apply correct animation patterns (implicit versus explicit, and transitions).
- Use `Button` for all tappable elements, and add accessibility grouping and labels.
- Gate version-specific APIs with `#available` and provide fallbacks.

### Record a new Instruments trace

Trigger this workflow when the user asks to "record a trace", "profile the app", or "capture a session". Full reference: `references/trace-recording.md`.

1. **Confirm target**: If the user did not specify a target, ask how to record. Options are attach, launch, or all processes. List connected devices when useful:
   ```bash
   python3 "${SKILL_DIR}/scripts/record_trace.py" --list-devices
   ```
2. **Pick a template based on target kind**: Use `SwiftUI` on any **real device** (physical iOS, physical iPadOS, or host Mac). On the **iOS Simulator**, the SwiftUI lane is empty. Switch to `--template "Time Profiler"` for Time Profiler and Hangs without Animation Hitches. The device or Mac must run iOS 26, macOS 26, or an aligned release. Use `Time Profiler` on older systems. Always check `--list-devices`: `simulators` kind maps to `Time Profiler`, while `devices` kind maps to `SwiftUI`. See the full decision table in `references/trace-recording.md`.
3. **Start the recording**: For agent-driven sessions, start in the background and use a stop-file:
   ```bash
   python3 "${SKILL_DIR}/scripts/record_trace.py" \
       --device "<name|udid>" --attach "<AppName>" \
       --stop-file /tmp/stop-trace --output ~/Desktop/session.trace
   ```
   For interactive sessions, instruct the user to press Ctrl+C when done.
4. **Signal stop**: When the user finishes exercising the app, run `touch /tmp/stop-trace`. The script sends SIGINT to xctrace and waits up to 60 seconds for finalization.
5. **Analyze** the resulting trace with the "Trace-driven improvement" workflow below.

### Trace-driven improvement (Instruments `.trace` provided)

Trigger this workflow whenever the user's request references a `.trace` file. A target SwiftUI source file is **optional**. If given, cite specific lines. Otherwise, recommend files based on view names and symbols in the trace.

Full reference: `references/trace-analysis.md`.

**Hangs:** If `xctrace help` lists `triage` (Xcode 27.3+), start with `xctrace triage <trace> --style hangs`. Then drill in with `xctrace show`, which can also print the SwiftUI cause graph (`--object-graph`). The bundled parser remains the tool for hitches, SwiftUI updates, and log or signpost windows.

Summary of the parser's composition pattern:

1. **Scope the review**: Determine whether the user wants the whole trace or a slice.
   - If the request includes "focus on X", "after X", "between X and Y", or "during X", **resolve to a window first** (see step 2).
   - If no scoping cue is present, analyze the whole trace.
2. **Resolve a window (only if the user scoped)**: The parser exposes two discovery modes:
   ```bash
   # Find a log that marks the start/end of the region of interest:
   python3 "${SKILL_DIR}/scripts/analyze_trace.py" --trace <path> \
       --list-logs --log-message-contains "loaded feed" --log-limit 5
   # Or list os_signpost intervals (paired begin/end), filterable by name:
   python3 "${SKILL_DIR}/scripts/analyze_trace.py" --trace <path> \
       --list-signposts --signpost-name-contains "ImageDecode"
   ```
   Both modes accept `--window START_MS:END_MS` to scope discovery. Pick the `time_ms` (for logs) or `start_ms` and `end_ms` (for signposts) that match the user's description. Build a window like `--window 10400:11700`.
3. **Run the main trace inspection** (with or without `--window`):
   ```bash
   python3 "${SKILL_DIR}/scripts/analyze_trace.py" --trace <path> \
       --json-only --top 10 [--window START_MS:END_MS]
   ```
4. **Interpret with `references/trace-analysis.md`**: Check key diagnostics:
   - `main_running_coverage_pct` inside each correlation (<25% means blocked; >=75% means CPU-bound).
   - `swiftui-causes.top_sources` reveals *why* updates keep happening. High-edge-count sources like `UserDefaultObserver.send()` or wide `EnvironmentWriter` entries are structural invalidation bugs, and fixing one often collapses many downstream hot views.
5. **Find invalidation sources for an expensive view**: Run `--fanin-for "<view name>"` to get the ranked list of source nodes driving the updates.
6. **Optionally ground in source**: If the user specified a file, read it. Match view names or user-code symbols against its identifiers. If not, recommend which files to open based on the view names that SwiftUI reported.
7. **Return a prioritized plan**: Cite evidence such as coverage percentage, hot symbol, overlapping view, log timestamp, and cause-graph edges. Route each recommendation to a Topic Router reference.
8. Edit code only if the user asked for edits.

### Topic Router

Consult the reference file for each topic relevant to the current task:

| Topic | Reference |
|-------|-----------|
| State management | `references/state-management.md` |
| Environment and `@Entry`, including "Storing a closure/class type in '@Entry var'" warnings | `references/environment-patterns.md` |
| View composition | `references/view-structure.md` |
| View modifiers and identity | `references/modifier-patterns.md` |
| Performance | `references/performance-patterns.md` |
| Lists and ForEach | `references/list-patterns.md` |
| Resizable layout, safe areas, two-column reflow, foldable grids, arrangements, and reserved regions | `references/layout-best-practices.md` |
| iPhone Duo, foldable, or large-display screens (read first to choose the technique) | `references/iphone-duo.md` |
| Sheets, navigation, `NavigationSplitView` on large displays, and tab bar/sidebar (`sidebarAdaptable`) | `references/sheet-navigation-patterns.md` |
| ScrollView, scroll position, and scroll geometry | `references/scroll-patterns.md` |
| Focus management | `references/focus-patterns.md` |
| Animations (basics) | `references/animation-basics.md` |
| Animations (transitions) | `references/animation-transitions.md` |
| Animations (advanced) | `references/animation-advanced.md` |
| Accessibility | `references/accessibility-patterns.md` |
| Swift Charts | `references/charts.md` |
| Charts accessibility | `references/charts-accessibility.md` |
| Image optimization and display scale | `references/image-optimization.md` |
| Toolbars | `references/toolbar-patterns.md` |
| Document-based apps | `references/document-apps.md` |
| WebKit | `references/webkit-integration.md` |
| Styled text editing | `references/styled-text-editing.md` |
| Liquid Glass (iOS 26+) | `references/liquid-glass.md` |
| macOS scenes | `references/macos-scenes.md` |
| macOS window styling | `references/macos-window-styling.md` |
| macOS views | `references/macos-views.md` |
| Text patterns | `references/text-patterns.md` |
| Localization | `references/localization.md` |
| Deprecated API lookup | `references/latest-apis.md` |
| Handling soft-deprecated APIs | `references/soft-deprecation.md` |
| Previews | `references/previews.md` |
| Instruments trace inspection | `references/trace-analysis.md` |
| Instruments trace recording | `references/trace-recording.md` |

## Correctness Checklist

These are hard rules, and violations are always bugs:

- [ ] `@State` properties are `private`
- [ ] `@Binding` is used only where a child modifies parent state
- [ ] Changing parent-owned inputs are not stored as `@State` or `@StateObject`; intentional state seeds are documented as one-time
- [ ] `@StateObject` is used for view-owned objects; `@ObservedObject` is used for injected objects
- [ ] iOS 17+: `@State` is used with `@Observable`; `@Bindable` is used for injected observables needing bindings
- [ ] `ForEach` uses stable identity (never `.indices` or `\.offset`; id outlives the view and is not derived from mutable content)
- [ ] Constant number of views per `ForEach` element; `List` rows are unary
- [ ] No closures stored in custom `@Environment` or `@FocusedValue` keys
- [ ] Custom `@Entry` default values are stable (no `Model()`, `Date()`, or `UUID()` expressions)
- [ ] SwiftUI display scale comes from `@Environment(\.displayScale)`, not global screen state
- [ ] Safe-area content does not double-apply `GeometryProxy.safeAreaInsets`
- [ ] `.animation(_:value:)` always includes the `value` parameter
- [ ] `@FocusState` properties are `private`
- [ ] No redundant `@FocusState` writes inside tap gesture handlers on `.focusable()` views
- [ ] Version-specific APIs are gated with `#available` and have sensible fallbacks
- [ ] `import Charts` is present in files using chart types
- [ ] Previews use self-contained mock data with no dependency on live services or network
