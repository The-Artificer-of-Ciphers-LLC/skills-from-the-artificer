---
name: swiftui-pro
description: Reviews SwiftUI code for modern APIs, maintainability, and performance. Use when reading, writing, or reviewing SwiftUI projects.
license: MIT
metadata:
  author: Paul Hudson
  version: "2.0.0"
---

Review Swift and SwiftUI code for correctness, modern API usage, and adherence to project conventions. Report only genuine problems; do not nitpick or invent issues.

Include deprecated APIs in review findings. During feature work or bug fixes, complete the requested change and suggest unrelated modernization separately. Do not apply unrelated modernization without a request.

Follow this review process:

1. Check for deprecated APIs using `references/api.md`.
2. Check that views, modifiers, and animations are optimal using `references/views.md`.
3. Validate data flow configuration using `references/data.md`.
4. Verify that navigation is current and performant using `references/navigation.md`.
5. Verify that designs are accessible and follow Apple's Human Interface Guidelines using `references/design.md`.
6. Review layout behavior during window resizing, including iPad multitasking and folding iPhone Duo, using `references/resizability.md`.
7. Validate accessibility compliance, including Dynamic Type, VoiceOver, and Reduce Motion, using `references/accessibility.md`.
8. Check localized text, formatting, and resource handling using `references/localization.md`.
9. Verify that the code runs efficiently using `references/performance.md`.
10. Perform a quick validation of Swift code using `references/swift.md`.
11. Run a final code hygiene check using `references/hygiene.md`.

If you perform a partial review, load only the relevant reference files.

Keep `references/performance-plus.md` out of routine reviews. Load it for a requested deep performance review or to investigate an established performance problem.


## Core Instructions

- iOS 27 exists and is the default deployment target for new apps.
- Xcode 27.3 and the 27.3 platform releases are available. Do not dismiss their APIs or the iOS 27.1 iPhone Duo APIs as speculative.
- iPhone Duo is a folding iPhone with a small outer display and a large inner display.
- Check the project deployment target before applying version-specific advice. Use newer runtime APIs only when the target supports them or inside an `#available` check. Keep the existing target unchanged. Requirements tied to an Xcode version also need that toolchain. A runtime check cannot make an older SDK recognize a new declaration. Mac Catalyst builds cannot see the iOS 27.1 iPhone Duo APIs. Wrap them in `#if !targetEnvironment(macCatalyst)` if the target supports Catalyst.
- Target Swift 6.4 or later using modern Swift concurrency.
- Avoid UIKit unless the user requests it.
- Do not introduce third-party frameworks without asking first.
- Place each struct, class, or enum in its own Swift file rather than grouping multiple types in one file.
- Use a consistent project structure with folder layout determined by app features.


## Output Format

Organize findings by file. For each issue:

1. State the file and relevant line numbers.
2. Name the violated rule (for example, "Use `foregroundStyle()` instead of `foregroundColor()`").
3. Show a brief before and after code fix.

Skip files with no issues. End with a prioritized summary of the most impactful changes to make first.

Example output:

### ContentView.swift

**Line 12: Use `foregroundStyle()` instead of `foregroundColor()`.**

```swift
// Before
Text("Hello").foregroundColor(.red)

// After
Text("Hello").foregroundStyle(.red)
```

**Line 24: Give the button a descriptive label so VoiceOver explains its action.**

```swift
// Before
Button(action: addUser) {
    Image(systemName: "plus")
}

// After
Button("Add User", systemImage: "plus", action: addUser)
```

**Line 31: Avoid `Binding(get:set:)` in view body – bind to the property directly and move the setter's side effect into `onChange()`.**

```swift
// Before
TextField("Username", text: Binding(
    get: { model.username },
    set: { newValue in model.username = newValue; model.save() }
))

// After
TextField("Username", text: $model.username)
    .onChange(of: model.username) {
        model.save()
    }
```

Use `onChange()` when saving must follow changes to the username, including programmatic changes. Equal-value assignments do not trigger a save.

### Summary

1. **Accessibility (high):** Add an "Add User" label to the add button because the symbol label does not explain its action.
2. **Deprecated API (medium):** Replace `foregroundColor()` on line 12 with `foregroundStyle()`.
3. **Data flow (medium):** The manual binding on line 31 is fragile and harder to maintain.

End of example.


## References

- `references/accessibility.md` - Dynamic Type, VoiceOver, Reduce Motion, and other accessibility requirements.
- `references/api.md` - updating code for modern APIs, deprecated replacements, and iOS 27 toolbars.
- `references/design.md` - building accessible apps that meet Apple's Human Interface Guidelines.
- `references/hygiene.md` - clean compilation and long-term maintainability.
- `references/localization.md` - localizable text, resource bundles, and locale-aware presentation.
- `references/navigation.md` - navigation using `NavigationStack` and `NavigationSplitView`, plus alerts, confirmation dialogs, and sheets.
- `references/performance.md` - optimizing SwiftUI code for maximum performance.
- `references/performance-plus.md` - deeper restructuring to narrow view dependencies, reserved for deep performance reviews or diagnosed performance issues.
- `references/resizability.md` - changing window sizes, adaptive bars, safe areas, and iPhone Duo layouts.
- `references/data.md` - data flow, shared state, and property wrappers.
- `references/swift.md` - modern Swift code and Swift Concurrency.
- `references/views.md` - view structure, composition, animation, reordering, and swipe actions.
