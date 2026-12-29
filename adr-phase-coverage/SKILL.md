---
name: adr-phase-coverage
description: >-
  Use this skill to convert a design document, ADR, RFC, or specification into a phased
  implementation plan, or to verify that a phase breakdown covers every design promise. It
  catches deliverables that Phase N defers to Phase N+1 when Phase N+1 never claims them. Trigger
  when users say 'break this into phases', 'turn this ADR/RFC into a roadmap', 'is my phase plan
  complete', 'what slips between phases', 'sanity check my phase breakdown', 'audit this epic for
  coverage gaps', or ask to sequence architectural work into milestones. Also trigger on
  `/adr-phase-coverage`. Do not trigger for authoring a new ADR, updating ADR rationale, writing a
  PRD, debugging a failed deploy, or reviewing dependencies.
---

# ADR phase coverage: nothing falls between phases

## Why this exists

When you slice a design document into implementation phases, a deliverable can become nobody's job.
Each phase has coherent local acceptance criteria and can report itself as complete. Meanwhile, a
cross-cutting deliverable falls into the seam between two phase boundaries.

In a typical failure, Phase 4 builds the library and defers the user-facing command to Phase 5.
Phase 5 covers a different scope, so no phase owns the command, even though documentation describes
it as shipping. See `references/anti-patterns.md` for a full case study.

This skill makes that gap visible before you lock the plan. You extract a small trace of decisions
and phases. A deterministic checker then performs the cross-referencing that humans often miss. The
checker works with any language, framework, or process because it reads your decisions and phases.

See `references/methodology.md` for the background on requirements traceability, walking skeletons,
vertical slicing, and horizontal layering. You do not need that background to run the check.

## The four gaps it catches

1. **Orphaned decision** — No phase owns the ADR decision.
2. **Dangling deferral** — Phase N defers an item to Phase M, but Phase M neither owns nor accepts
   that item.
3. **Multi-owner ambiguity** — Two phases claim the same decision. Confirm that this split is
   intentional rather than an assumption.
4. **Keystone unwired** — A phase owns a user-facing capability, but no owning phase requires a
   user-reachable surface. A library can be complete while users cannot reach it. This check forces
   an explicit "user can invoke X" criterion.

## Workflow

Run this workflow when you decompose a design into phases, or when you audit an existing plan.

### 1. Gather the two inputs

- **The design**: the ADR, RFC, specification, or design document.
- **The decomposition**: the proposed or existing phase breakdown, roadmap, or epic.

Locate these documents in your project (such as `docs/adr/*.md`, a wiki RFC, or a roadmap). See
`references/adapting-to-your-repo.md` for ways to find decisions and phases across common
conventions.

### 2. Extract decisions and separate internal from user-facing

1. List every decision in the design (numbered decisions, Decision or Consequences bullets, or
   requirements).
2. Add a row for every user-facing capability that the design promises, including every "user can"
   story, command, route, or screen.
3. Mark each user-facing capability with `user_facing: true`.

Design documents often imply user-facing capabilities without giving them a separate heading. If
any document describes a command or endpoint as shipping, treat it as a user-facing capability that
a phase must own and wire.

### 3. Extract each phase's owns, accepts, and defers

For each phase, record these three fields:

- `owns`: the decision or capability IDs that this phase must deliver.
- `accepts`: the observable acceptance criteria that prove the phase is complete. For a user-facing
  capability, include a criterion that names the wired surface. For example, write "user can run
  `foo`" or "route `/x` returns 200."
- `defers`: explicit hand-offs `{to: <phaseId>, what: <id or text>}` for items that this phase
  postpones to a later phase. Record every "see Phase N", "handled later", or "deferred to" note.

### 4. Write the trace file and run the checker

Write a JSON trace file that follows `assets/trace.example.json`. Then run the checker:

```bash
python3 scripts/check_coverage.py <your-trace>.json
```

The checker prints the traceability matrix and findings, and exits 1 if any `ERROR` exists. Pass
`--json` for machine-readable output in CI. The matrix highlights gaps immediately, such as a
decision row showing `owning phase(s): — NONE`. This script uses only Python 3 stdlib and needs no
external dependencies.

### 5. Fix every ERROR before locking the plan

- **orphan-decision**: Assign the decision to a phase's `owns` list with a concrete acceptance
  criterion.
- **dangling-deferral**: Open the target phase and add the deferred item to its `owns` or `accepts`
  list. A deferral is not covered until the target phase claims it.
- **keystone-unwired**: Add an acceptance criterion naming the surface and wiring (such as "user can
  run `X`"). If no phase wires the surface, schedule that work now.
- **multi-owner** (warning): Confirm that the split is intentional, or consolidate ownership into one
  phase.

Run the checker again until all checks pass. Then you can lock the decomposition safely.

### 6. After the owning phase ships (optional, code-layer)

The checker operates at the planning layer before code exists. After implementation, run a
reachability check. Verify that a registered entry point (CLI parser, HTTP router, or event handler)
reaches each new export. If an export has no path from an entry point, the phase built an unwired
layer. See `references/methodology.md` §4 for ecosystem tools (Knip, `ts-prune`, Go `deadcode`, and
Vulture). Use the plan check to prevent gaps and the code check to prove they stay closed.

## Authoring the trace from messy docs

The script performs set-math rather than reading comprehension. You must read the source documents,
extract decisions and user-facing capabilities, infer implied commands, and record `defers`
accurately. Your accuracy in step 2 (naming implied user-facing capabilities) and step 3 (recording
every deferral) determines what the checker can catch.

Ask whether the design, PRD, or docs tell a user "I can do X". If yes, mark it `user_facing` and
assign a phase to wire it.

## Files

- `scripts/check_coverage.py` — deterministic checker using Python 3 stdlib with no dependencies.
- `assets/trace.example.json` — passing trace example you can copy.
- `assets/trace.adr1244-broken.json` — real-world gap example; run the checker on it to see a live
  catch.
- `references/methodology.md` — RTM, walking skeleton, tracer bullet, and vertical slicing with
  sources.
- `references/adapting-to-your-repo.md` — guide to locating decisions and phases across conventions
  with a worked example.
- `references/anti-patterns.md` — anti-pattern catalog with an end-to-end case study.
