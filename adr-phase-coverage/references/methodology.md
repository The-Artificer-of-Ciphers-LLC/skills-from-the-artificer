# Methodology: why nothing should fall between phases

The checker is small, and it relies on well-established engineering practices. This document explains
the rationale and primary sources behind the rules.

## 1. Requirements traceability (the matrix)

A **Requirements Traceability Matrix (RTM)** maps each requirement or decision across artifact types
(need → design → implementation → test → verification). It shows coverage clearly and exposes gaps as
empty cells.

ISO/IEC/IEEE 29148:2018 §5.2.6 defines three traceability directions:

- **Forward** (need → design → code → test): catches an **orphaned requirement** (a decision with no
  downstream owner). This corresponds to `orphan-decision`.
- **Backward** (test → code → need): catches an **orphaned artifact** (code or effort with no
  backing requirement).
- **Bidirectional**: checks both directions together so gaps in either direction appear immediately.

The checker enforces forward traceability at the ADR-to-phase boundary: every decision must have at
least one owning phase. That single check would have caught the ADR-1244 gap during planning.

Sources:
- ReqView — Requirements Traceability Matrix: https://www.reqview.com/blog/requirements-traceability-matrix/
- INCOSE — Traceability across the lifecycle (2024): https://www.incose.org/docs/default-source/working-groups/requirements-wg/monthlymeetings2024/traceability_110524.pdf

## 2. ADR decomposition → phase ownership

An ADR (Michael Nygard, 2011; formalized as MADR) records Context, Decision, and Consequences. Each
consequence that requires implementation must map to one owning phase. MADR adds a **Confirmation**
field ("how we will know this decision was implemented correctly"), which acts as an acceptance
criterion. Stage-Gate and PMI phase-gate practices allow a phase to exit only when its decisions meet
their acceptance criteria, not merely when tasks finish.

Enforce one owner per decision. Fail if a decision has zero owners (orphan) or multiple owners without
an explicit split (ambiguity). The checker verifies both.

Sources:
- Martin Fowler — Architecture Decision Record: https://martinfowler.com/bliki/ArchitectureDecisionRecord.html
- MADR: https://adr.github.io/madr/decisions/0000-use-markdown-architectural-decision-records.html
- Nygard ADR template: https://github.com/joelparkerhenderson/architecture-decision-record

## 3. The horizontal-layering trap (and the keystone check)

Horizontal decomposition builds the full library layer, then the dispatch layer, and finally the UI.
This leaves lower layers unintegrated until the last phase, where teams discover missing or broken
wiring. The user-facing entry point becomes stranded because earlier phases assumed later phases
would connect it.

Two practices prevent this failure by changing slice shape:

- **Walking skeleton** (Alistair Cockburn): build a thin full-stack path first, then expand it
  incrementally. Cockburn defines it as:

> "a tiny implementation of the system that performs a small end-to-end function … linking together the main architectural components."

- **Tracer bullet** (Hunt & Thomas, *The Pragmatic Programmer*, 1999): send a minimal payload from
  entry point to storage to prove the path works.

Both practices share the `keystone-unwired` rule: "done" must include "user-reachable." A user-facing capability ships only when a command, route, or UI calls its library.
Therefore, a user-facing decision needs an owning phase whose acceptance criteria name the wired
surface.

Sources:
- Code Climate — Walking Skeleton (quotes Cockburn): https://codeclimate.com/blog/kickstart-your-next-project-with-a-walking-skeleton
- *The Pragmatic Programmer*, Hunt & Thomas (1999), "Tracer Bullets."

## 4. Reachability = coverage (the mechanical analog)

An exported symbol that nothing wires is dead code: no entry point can reach it. Dead-code detectors
build a dependency graph from entry points (CLI argument parser, HTTP router, or event listener) and
flag unreachable symbols. The same check finds implemented commands that nothing registers.

This code check complements the planning keystone check. After an owning phase ships a user-facing
capability, run a reachability tool in CI to confirm that an entry point reaches the new export:

- **Knip** (JS/TS) — unused files, exports, and dependencies from configured entry points:
  https://knip.dev/ · https://knip.dev/typescript/unused-exports
- **Go** `deadcode`, **ts-prune** (TS), and **Vulture** (Python) — equivalent tools per ecosystem.

The checker in this skill validates the planning layer before code exists, and a reachability tool
validates the code layer afterward. Use both to prevent gaps and prove they stay closed.

## The one-line summary

Forward traceability requires one owner per decision. The keystone rule requires a wired surface per
user-facing capability. The dangling-deferral rule requires the receiver to claim deferred items.
Together, those three rules would have caught ADR-1244.
