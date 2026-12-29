# Crash investigation

This reference supports the `trace-fix` skill for `EXC_BREAKPOINT`, `EXC_BAD_ACCESS`, and `SIGABRT` crashes. The five gates in `SKILL.md` apply unchanged; this file holds the crash-specific material used inside them.

## Contents

- [Crash notes file](#crash-notes-file)
- [Crash type reference](#crash-type-reference)
- [Common crash classes](#common-crash-classes)
- [Evidence gathering](#evidence-gathering)
- [Fix comment pattern](#fix-comment-pattern)

## Crash notes file

Create a short debug note immediately in your project's debug-notes location:

```markdown
---
status: investigating
trigger: "[one-line description]"
created: [ISO timestamp]
---
## Symptoms
expected: [what should happen]
actual: [crash type + first frame in your code]
reproduction: [exact steps]
## Eliminated
[hypotheses ruled out, added as you go]
## Evidence
[timestamped entries]
```

## Crash type reference

| Exception | Meaning | Common causes |
|-----------|---------|---------------|
| `EXC_BREAKPOINT (SIGTRAP)` | Swift runtime trap or assertion | Force unwraps, failed preconditions, array out-of-bounds, persistence-framework predicate failures, continuation misuse, closure running off its declared actor |
| `EXC_BAD_ACCESS (SIGSEGV/SIGBUS)` | Invalid memory access | Data races, use-after-free, unsafe pointers |
| `EXC_CRASH (SIGABRT)` | Deliberate abort | `fatalError()`, uncaught Objective-C exceptions, framework validation failures |

## Common crash classes

**Predicate / query crashes.** Symptom: `EXC_BREAKPOINT` inside a persistence framework while building a query. Typical cause: a predicate uses constructs that the framework cannot translate at runtime (such as generic type parameters with protocol-declared key paths). Fix: simplify the predicate or filter in memory, then search for sibling uses of the same pattern.

**Threading / isolation crashes.** Symptom: non-deterministic `EXC_BAD_ACCESS` in a persistence or data stack. Typical cause: code uses a context or model object off its owning actor, or passes model objects across actors. Fix: restore actor isolation and pass identifiers instead of model objects.

**Isolation checks (Swift 6 language mode).** Symptom: `EXC_BREAKPOINT` with `_dispatch_assert_queue_fail` or `swift_task_isCurrentExecutor` at the top of a background thread, often inside a framework callback. Typical cause: a closure in `@MainActor` code is inferred as main-actor isolated, and the framework calls it on its own queue. Fix: mark the closure `@Sendable` (or mark the function `nonisolated`) and hop to the actor inside it. Do not revert to Swift 5 mode.

**Launch crashes.** Symptom: crash before any UI appears. Typical cause: synchronous work during app initialization (schema setup, migration, config parsing, or force-unwrapped resources). Check all synchronous launch work. If the crash started with a new Xcode and no code change, compare SDKs. Apps built with the 27 SDK (iOS, iPadOS, tvOS, visionOS, or Mac Catalyst) require the scene-based life cycle.

**Hangs during heavy work.** Symptom: freeze during import or processing. Typical cause: heavy synchronous work on the main thread or main actor, or an unhandled error path. Verify that the work runs off the main actor and that all error paths are handled.

## Evidence gathering

- Read the code at the crash site, including the function, its callers, and its callees.
- Verify that the stack trace is symbolicated with dSYMs; unsymbolicated frames are not evidence.
- Check recent changes to the crashing file:
  ```bash
  git log --oneline -10 -- <crashing-file>
  git diff <last-known-good>..HEAD -- <crashing-file>
  ```
- Search the codebase for the same pattern because sibling sites can crash for the same reason.
- For hangs and slow paths, profile with Instruments (Time Profiler, Hangs, or signposts) instead of guessing. With Xcode 27.3, `xctrace triage` writes a report of every hang in a recorded trace. Also, `xctrace show --object-graph` prints the SwiftUI cause-and-effect graph or Swift task forest.
- For a stuck `await`, pause in the debugger and run `language swift task tree` in LLDB (Xcode 27) to print every known Swift task.
- For a suspected data race, run the reproduction with Thread Sanitizer (`-enableThreadSanitizer YES`). Thread Sanitizer works in Simulator and for macOS apps, not on an iOS device.
- Pull crash and hang reports from telemetry or MetricKit/Xcode Organizer when available. On OS 27, MetricKit delivers reports through `MetricManager`; older systems use `MXMetricManager`.

## Fix comment pattern

Explain the trap so no developer reintroduces it (illustrative):

```swift
/// NOTE: We intentionally avoid `#Predicate` on a generic `T` here. The framework cannot
/// resolve protocol-declared key paths on a generic type at runtime and traps.
/// Filter in memory instead. See your debug notes for the original crash.
```
