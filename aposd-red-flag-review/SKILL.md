---
name: aposd-red-flag-review
description: >-
  Review a diff, module, or design for complexity using the red flags from John Ousterhout's "A Philosophy of Software Design"
  (2018). Use when asked to review code or a design for maintainability, "is this too complex", "why is this hard to change",
  "design review", "check for shallow modules", "information leakage", or when a change modifies module boundaries, interfaces,
  or splits one piece of logic into many small classes or steps. Use this skill even when the user does not mention the book. It
  audits an existing change and reports findings; it does not design or deepen an interface from scratch.
---

# APOSD Red-Flag Review

Ousterhout's thesis states that complexity is anything in a system structure that makes software hard to understand or modify. Complexity accumulates in small increments, so review is the cheapest place to stop it. This skill turns the book diagnostics into a review pass. It is an **audit**: it reads a change and reports findings without redesigning code. For redesign, hand off to the `codebase-design` skill if it is installed (deep-module vocabulary, seam placement, design-it-twice).

These checks are judgment heuristics, not metrics. Report concrete evidence and a confidence level, not a numeric score.

## Step 1: Diagnose with the three symptoms

Examine the change and the surrounding area for each symptom. Report a symptom even when no specific red flag explains it.

| Symptom | Test |
|---|---|
| Change amplification | Would a plausible small future change (a new field, a renamed concept) require edits in many places? |
| Cognitive load | How much must a reader track to modify this safely: hidden ordering rules, flags, shared state, special cases? |
| Unknown unknowns | Is it unclear what else must change, or what could break? This is the worst symptom because the code gives no warning. |

Trace each symptom to one of two root causes:

- **Dependencies**: a reader cannot understand or change the code in isolation.
- **Obscurity**: important information is not obvious (vague names, undocumented invariants, hidden coupling).

## Step 2: Scan for red flags

For each red flag found, cite `file:line` and explain what the reader pays for it.

- **Shallow module**: the interface is nearly as complex as the implementation. To test it, imagine deleting the module. If complexity moves to callers, the module earns its keep; if nothing is lost, it is a pass-through.
- **Information leakage**: one design decision (a file format, a protocol, a table layout, an ordering) is encoded in multiple modules, so changes require multiple edits.
- **Temporal decomposition**: modules split by execution order (read, then parse, then write) instead of by hidden knowledge. This often causes leakage because both reader and writer share format knowledge.
- **Pass-through method**: a method that only forwards its arguments to a similar signature elsewhere and adds no abstraction.
- **Pass-through variable**: a value passed through layers that do not use it. Check whether a shared object or a different owner removes the threading.
- **Overexposure**: a common use case forces the caller to learn rarely needed features. Defaults should serve the common case.
- **Vague or hard-to-pick name**: if you cannot find a precise name, the unit probably has multiple responsibilities. A vague name is a design smell, not only a style issue.
- **Special-general mixture**: a general-purpose module contains code specific to one caller or one use case.
- **Conjoined methods**: two separate pieces of code that a reader cannot understand without reading both together.

## Step 3: Weigh findings before reporting

The goal is lower total complexity, not a high count of flags. Before you report a finding, verify three checks:

- If a shallow module is an intentional seam that varies across real adapters, it is justified.
- Verify that apparent duplication is a true leak, not two independent decisions that look similar today.
- Verify that fixing the flag removes more interface complexity than it adds.

Drop findings that fail these checks. A short list of real findings is better than a long list of minor nits.

## Contested areas: present both sides

Do not enforce these topics as strict rules. If one arises, state the default and the dissenting view.

- **Comments**: Ousterhout treats interface comments as a design tool that captures intent, contracts, and non-obvious details. Robert Martin (Clean Code) distrusts comments and prefers descriptive names. Both accept comments for facts that code cannot express. Default: require a comment where intent or a contract is non-obvious; do not demand comments that restate the code.
- **Method length**: Ousterhout warns that very short methods create shallow interfaces and entangled pieces; Clean Code favors small functions. Flag over-decomposition only when the pieces cannot be understood independently, and note the trade-off.

## Output

```
## APOSD review
Scope: <what was reviewed>
Symptoms: <which of the three, with the cause: dependencies / obscurity>
Findings (most costly first):
1. <red flag> — file:line — what it costs a reader/maintainer — suggested direction (one line) — confidence high/med/low
Not flagged on purpose: <seams or short methods you judged justified>
Hand-off: <codebase-design if a finding needs a redesign, otherwise none>
```
