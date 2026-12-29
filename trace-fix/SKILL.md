---
name: trace-fix
description: >-
  Evidence-gated debugging protocol for iOS/macOS and Swift apps: trace the execution
  path, locate the exact divergence, prove the root cause, and only then fix. Use for
  any bug where code compiles but behaves wrongly (hangs, freezes, wrong or missing
  data, silent failures, intermittent issues) and for crashes (`EXC_BREAKPOINT`,
  `EXC_BAD_ACCESS`, `SIGABRT`, launch crashes). Trigger on "debug this", "app is
  crashing", "SIGTRAP", "crash log", "it hangs", "it works sometimes", or `/trace-fix`.
---

# /trace-fix: Trace Before You Fix

## Why this protocol exists

Guess-and-ship debugging wastes build, test, and release cycles. Worse, a wrong fix can shift timing, pass one manual test, and ship with false confidence. Structured traces find root causes in minutes instead of many cycles.

**Do not write fix code until you pass Gate 3.**

## Gate checklist

Track the protocol with this list. Mark a gate complete only after you write its `CHECKPOINT` sentence with evidence.

- [ ] Gate 1 TRACE: full path with `file:line`; every call followed; logs read and interpreted (crashes: first in-app frame identified, notes file created)
- [ ] Gate 2 LOCATE: "At [file:line], [actual] but should be [expected]"
- [ ] Gate 3 VERIFY: mechanism explained; evidence (code read, measurement, or repro); prediction confirmed
- [ ] Gate 4 FIX: targets the Gate 3 cause; minimal; WHY comment; same pattern checked elsewhere
- [ ] Gate 5 VERIFY: repro passes; mechanism explained; adjacent flows and leftover state checked; regression test if possible
- [ ] After: `post-fix-trace` comes back clean, then `debug-test-capture`

Attempt budget: two fix attempts. If the second attempt fails, stop and re-trace from Gate 1.

## The pattern that wastes cycles

Illustrative example:

```
Attempt 1: "It hangs. I bet it's parsing." -> Fix parsing -> Ship
Attempt 2: "Still hangs sometimes. Maybe main-thread work?" -> Wrap in Task -> Ship
Attempt 3: "Worked in one manual test" -> Ship with false confidence
Attempt 4: "It's back." -> ...
```

In this example, the true cause is unmeasured: a loop of several hundred synchronous calls on the main actor starves the run loop. Parsing was not the bottleneck, and `Task { @MainActor in }` does not yield to the UI by itself.

## The Gates

### GATE 1: TRACE the execution path

Answer these questions with `file:line` evidence rather than guesses:

1. What user action triggers the bug?
2. What is the full execution path from that action to the failure?
3. At which exact point does actual behavior diverge from expected behavior?

Follow these steps to trace:
- Start at the user trigger (button tap, view appear, notification, or timer).
- Follow every call and record what each function does, calls next, and returns.
- Write the chain: `UserTaps -> ViewAction -> ViewModel.method -> Service.method -> ...`
- For crashes, find the first frame in your own code and trace backward to the trigger.

**CHECKPOINT:** write the trace with `file:line` for each step. If you cannot trace the full path, investigate the gap instead of guessing.

**Anti-pattern:** adding logs without reading them. Read the log output and state what it showed. If the logs show nothing, the path did not execute, which updates your hypothesis.

### GATE 2: LOCATE the divergence point

Identify the exact line where behavior diverges rather than a broad area.

1. At line X, the value or behavior matches expectations.
2. At line Y, it is wrong.
3. Therefore, the bug lies between line X and line Y.

For crashes, the divergence is the crash site: identify the unexpected value or state and why the runtime trapped.

**CHECKPOINT:** `"At [file:line], [variable/state] is [actual] but should be [expected]."`

**Anti-pattern:** `"The import hangs, so I will make the import async."` That skips LOCATE without finding the blocking line.

### GATE 3: VERIFY the root cause

Explain why the divergence occurs using proof:

1. **Mechanism:** `"A calls B which calls C, and C blocks because [specific reason]."`
2. **Proof:** a measurement, a confirming code read, or a minimal reproduction.
3. **Prediction:** `"If this is the cause, then [specific observable] should be true"`, and then test the prediction.

**CHECKPOINT:** `"The bug happens because [mechanism]. I confirmed this by [evidence]. If I am right, then [prediction], and I verified it is [true/false]."`

**Anti-pattern:** `"I think it is a threading issue, so let me try a Task."` Identify the thread, contention, and evidence first.

### GATE 4: FIX the root cause

Write fix code only after Gate 3 passes. Ensure the fix meets four rules:

1. Address the specific root cause from Gate 3.
2. Keep the change minimal; do not refactor unrelated code.
3. Add a comment explaining WHY so future readers do not revert it.
4. Search the codebase for the same pattern and fix sibling occurrences.

### GATE 5: VERIFY with behavioral proof and adjacent flows

One manual test is insufficient because timing shifts can hide regressions.

1. Confirm that the specific reproduction case passes.
2. Explain WHY the fix prevents the bug rather than stating that it seems to work.
3. Add a regression test when possible.
4. For crashes, verify that all shipped platforms build, the app launches, and the original trigger no longer crashes.

**Adjacent flow check.** A fix shares state with other flows. Check the relevant items below:

- **Sync or persistence:** verify that import, reset, and relaunch behave correctly, and that sync or progress indicators settle without looping.
- **Flags or guards:** verify that logout, data wipe, and relaunch reset the guard. Confirm that the guard never blocks legitimate operations.
- **Side-path writes:** verify that caches, change tokens, and pending queues track records written through side paths.

**State pollution check.** Verify that the fix leaves no residual state (pending operations, dirty flags, session guards, or cache entries). Residual state can confuse a later operation. For example, a cleanup step that deletes data without clearing queued operations causes infinite retries.

**Anti-pattern:** `"I ran it once and it works now."` If you cannot explain the mechanism, Gate 5 is incomplete.

## The Fix Cascade Anti-Pattern

Illustrative example:

```
Fix 1: "Duplicate records after reset" -> add post-sync dedup -> Ship
Fix 2: "Need a single sync path" -> large refactor that also runs dedup -> Ship
Fix 3: "Dedup causes an infinite sync loop" -> add session guard -> Ship
Fix 4: "Stuck pending changes make the UI flicker" -> clear orphaned queue entries -> Ship
```

Each fix addressed one symptom and introduced a secondary bug because nobody checked residual state or feedback loops.

After every fix, answer what state it leaves behind and what the next operation will do with it. If you cannot answer, Gate 5 is not finished.

## Attempt budget

You have 2 fix attempts per bug. If the second attempt fails:

1. Stop. Do not attempt a third fix.
2. Return to Gate 1 and re-read the code from scratch.
3. Evaluate whether the failure stems from architecture rather than a local bug.
4. Verify that you are fixing the cause rather than a symptom.

**Three-fix stop:** if 3 or more fix commits land on the same subsystem in one session, stop patching symptoms. Trace the full lifecycle of the interacting flows and fix the root interaction.

## Debug session boundary

The session remains active while the user supplies diagnostic input. A mid-session fix commit is a hypothesis, not a conclusion.

Do not build, bump versions, or push while any of these conditions hold:
- The user pastes logs, crash reports, console output, or new symptoms.
- The user adds new findings ("also...", "and another thing...").
- Your regression trace (`post-fix-trace`) has not returned clean.
- The user has not confirmed that the session is complete.

Even when a fix looks complete, report the verified fix and wait. Treat a push to any CI-triggering branch as a deploy, because fixing and releasing are separate lifecycles.

## The log verification rule

If you add logging or instrumentation, follow these steps:

1. Run the reproduction.
2. Read the output.
3. State what the output showed: `"Log at line X shows [value], which means [implication]."`
4. If silent, state that: `"Log at line X produced NO OUTPUT, so the path is not hit. This eliminates [hypothesis]."`

Never add logs and immediately propose a fix without reading the output.

## Crash investigation

For crashes (`EXC_BREAKPOINT`, `EXC_BAD_ACCESS`, `SIGABRT`), follow the same five gates. Read [`references/crash-investigation.md`](references/crash-investigation.md) for the crash notes template, exception-type table, common crash classes, evidence gathering, and fix-comment pattern.

## Trace patterns by symptom

**UI hang or freeze.** Trace `user action -> view -> view model -> service` and measure main-actor work. Common causes:
- Many iterations of a synchronous operation on the main actor without yielding
- Unbounded fetches on large tables
- Synchronous network, disk, or cloud calls on the main thread
- Batch loops with no `Task.yield()` or chunking

**Wrong or missing data.** Trace `data source -> service -> view model -> view` to find where the value diverges. Common causes:
- A field omitted from a serialization or mapping layer
- Soft-deleted or inactive records included or excluded by a missing filter
- Derived values (totals, counts) not recalculated after a change

**Silent failure.** Trace the expected path with checkpoint logging at each step to find the unreached checkpoint. Common causes:
- A remote service or serializer dropping unknown fields (schema drift)
- An error swallowed by a helper that returns an empty result
- A conditional taking the wrong branch

## Lessons log

Before investigating, read your project's debug or lessons log (if one exists) and test any matching past root cause first. After resolving the bug, append the symptom, red herrings, root cause, fix, attempts used, and a one-sentence lesson.

## When to use

Use this skill for any bug where code compiles but behaves wrongly. Examples include hangs, wrong data, silent failures, logic bugs, slow paths, intermittent bugs, and crashes.

Do not use this skill for plain compile errors or missing feature requests.

## After the fix

After Gate 5, run a regression trace (`post-fix-trace`) to map the blast radius of the change. Then capture regression tests from the session (`debug-test-capture`). The session is complete only after `post-fix-trace` returns clean.

## Related skills

- `post-fix-trace`: second-pass regression trace after every fix
- `debug-test-capture`: turn the debug session into regression tests
