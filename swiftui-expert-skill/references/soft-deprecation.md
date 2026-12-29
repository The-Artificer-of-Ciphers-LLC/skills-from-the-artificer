# Handling Soft-Deprecated APIs

This reference defines how to handle soft-deprecated SwiftUI APIs. For the list of deprecated-to-modern transitions, see `references/latest-apis.md`.

## What "Soft-Deprecated" Means

A soft-deprecated API has a deprecation attribute in the SDK headers with a placeholder version (`100000.0`) that suppresses compiler warnings. It compiles and works correctly, but signals that new code must not use it.

Common replacements:

- Use `NavigationStack` or `NavigationSplitView` instead of `NavigationView`.
- Use `.confirmationDialog` or `.alert` modifiers instead of `ActionSheet` or `Alert`.
- Use `MagnifyGesture` instead of `MagnificationGesture`.
- Use `\.dismiss` instead of `PresentationMode`.

Apple documentation pages show soft-deprecated APIs with the current release as the deprecation version, for example "iOS 13.0-27.3 Deprecated". That version number moves with each SDK, so it is not a real cutoff.

The following APIs have a real deprecation version and produce warnings when the deployment target reaches it:

- `animation(_:)` without a value (iOS 15)
- `NavigationLink` with `isActive:` or `tag:selection:` (iOS 16)
- `onChange(of:perform:)` (iOS 17)
- `Text` + `Text` (iOS 26)
- `imagePlaygroundPersonalizationPolicy(_:)` (iOS 26.4)
- `PreviewProvider` with its `preview...` modifiers (27.0)

Because soft-deprecated APIs still work, treat them as informational rather than urgent.

## Scoping Rule

All soft-deprecation guidance applies only to the code that you directly modify. If a file contains several views and the task modifies only one, treat the other views as out of scope.

- Discuss only the views that you edited.
- Do not mention, flag, or offer to migrate soft-deprecated APIs in untouched code.
- Do not add trailing questions such as "Want me to migrate `OtherView`?" for untouched code.
- Apply this scoping rule even if a prompt asks for "observations" or "other notes".

Mentioning soft-deprecated APIs in untouched code creates noise, distracts from the task, and pressures the user into unrelated work.

## When Generating New Code

Do not introduce a new usage of a soft-deprecated API. If you are unsure whether an API is soft-deprecated, check `references/latest-apis.md` before you recommend it. Any API that worked in a prior release could be soft-deprecated in a newer release.

## When Asked to Review, Refactor, Modernize, or Clean Up

Point out soft-deprecated APIs in the code under review and suggest the modern replacement. Keep the tone informational. Because these APIs still compile and run, frame migration as an improvement rather than a bug fix.

## When Asked to Add a Feature or Fix a Bug

If the view that you edit already uses a soft-deprecated API, keep it unchanged. Do not silently replace `NavigationView` with `NavigationStack` while adding a search bar. Silent replacements produce unexpected diffs, risk regressions such as state resets or navigation behavior changes, and make the change harder to review. After you deliver the requested change, you may add a brief one-line offer to migrate the API as a separate step.

If a different view in the same file uses a soft-deprecated API, ignore it according to the scoping rule.

## General Guidance

- Do not introduce new usages of soft-deprecated APIs in code written from scratch.
- Do not proactively scan a codebase for soft-deprecated APIs. Notice them only when they appear in code that you directly modify for the user request.
- Treat migrations as real edits with behavioral risk. Place them in their own focused change instead of bundling them into unrelated work.
