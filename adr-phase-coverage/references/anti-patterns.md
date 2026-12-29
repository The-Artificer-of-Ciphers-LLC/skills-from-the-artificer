# Anti-pattern catalog

This catalog lists the decomposition failures that this skill catches, along with each symptom, check,
and fix.

## Contents

- [1. The orphaned decision](#1-the-orphaned-decision)
- [2. The dangling deferral ("see Phase N+1") — the ADR-1244 bug](#2-the-dangling-deferral-see-phase-n1-the-adr-1244-bug)
- [3. The unwired keystone (lib-without-entry-point)](#3-the-unwired-keystone-lib-without-entry-point)
- [4. Multi-owner ambiguity](#4-multi-owner-ambiguity)
- [5. Docs describe what no phase builds](#5-docs-describe-what-no-phase-builds)

## 1. The orphaned decision

**Smell.** No phase claims a decision in the ADR. The ADR's implementation list looks complete, but a
decision implies a deliverable that no phase scheduled.

**Catch.** `orphan-decision` — a decision ID appears in `decisions[]` but in no phase's `owns[]`.

**Fix.** Assign the decision to a phase and give that phase a concrete acceptance criterion for it.

## 2. The dangling deferral ("see Phase N+1") — the ADR-1244 bug

**Smell.** Phase N notes that item X lands in Phase M, while Phase M covers a different scope and
never lists X. No phase owns X, yet everyone assumes it is covered because Phase N handed it off.
Each phase passes its own review.

**Catch.** `dangling-deferral` — a phase lists `defers: [{to: M, what: X}]`, but phase M neither owns
X nor includes it in `accepts`.

**Fix.** Open phase M and add X to its `owns` or `accepts` list using the same ID. A hand-off is
valid only when the receiving phase claims it.

### Case study: a real "capability ecosystem" ADR

Rationale: an earlier ADR defined a plugin capability ecosystem with manifests, a registry, an
importer, a trust gate, and a management command. The team decomposed that ADR into six phases:

| Phase | Scope |
|---|---|
| 1 | Versioned manifest (D1) |
| 2 | Registry overlay (D2) |
| 3 | Source resolver + ledger (D3, D4) |
| 4 | Trust gate + upgrade — **`installCapability`/`upgradeCapability`/`removeCapability` library** (D5, D6) |
| 5 | Registry-driven dispatch (D7) |
| 6 | Capability matrix + docs (D9) |

Phase 4 built the lifecycle library and deferred the `gsd capability install/update/remove/list`
command to Phase 5. However, Phase 5 covered registry-driven dispatch for capability-declared command
families (D7), which was a different feature. Consequently, no phase owned the management command,
even though `gsd-capability-command.md` and the how-to guides described it as shipping. The team
discovered the missing command only during Phase 6 diátaxis verification.

Run the checker on the broken trace to see the deterministic catch:

```
$ python3 scripts/check_coverage.py assets/trace.adr1244-broken.json
🔴 orphan-decision  — UX-manage is owned by NO phase.
🔴 dangling-deferral — Phase 4 defers 'UX-manage' to phase 5, but phase 5 neither owns nor accepts it.
```

The fixed trace in `assets/trace.example.json` moves `UX-manage` into Phase 6's `owns` list with an
acceptance criterion that names the wired command, and passes the check.

## 3. The unwired keystone (lib-without-entry-point)

**Smell.** A phase owns a user-facing capability, but its acceptance criterion only checks that the
library function exists and passes tests. No command, route, or UI calls the function, so users
cannot reach it. This is the horizontal-layering trap: the bottom layer finishes while the top layer
remains stranded (see `methodology.md` §3).

**Catch.** `keystone-unwired` — a phase owns a `user_facing: true` decision, but no owning phase's
`accepts` list names a user-reachable surface (command, route, UI, or "user can invoke").

**Fix.** Add an acceptance criterion naming the surface and wiring (for example, "user can run
`foo`"). If no phase wires the surface, schedule that owning work now. After that phase ships, run
a dead-code or unused-export check to confirm that the entry point stays wired.

## 4. Multi-owner ambiguity

**Smell.** Two phases list the same decision. Sometimes teams intend to split the work, but other
times each phase assumes the other phase handles the hard part.

**Catch.** `multi-owner` (warning) — a decision appears in the `owns[]` list of two or more phases.

**Fix.** Confirm that the split is deliberate and that the phases' acceptance criteria define
non-overlapping parts. Otherwise, consolidate ownership into one phase.

## 5. Docs describe what no phase builds

**Smell.** Reference documents or how-to guides describe a command or behavior as shipping, while no
phase owns it. Documentation often reflects the ADR's intent rather than the scheduled phases, which
masks a missing deliverable.

**Catch (process, not script).** In workflow step 2, extract `user_facing` capabilities from the
documentation. If a document states that `gsd foo` exists, add `foo` as a `user_facing` decision.
The checker then reports `orphan-decision` or `keystone-unwired` if no phase wires it.
