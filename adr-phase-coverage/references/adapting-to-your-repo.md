# Adapting to your repo — locating decisions & phases

The checker is convention-agnostic: it reads a small JSON trace that you write, not your project
files directly. Your main task is extracting that trace from how your project records decisions and
phases. This guide maps both inputs onto common conventions.

## Input 1 — the design (where decisions live)

Extract the list of **decisions** that the design makes, plus the **user-facing capabilities** it
promises. Common conventions store these items in different places:

| Convention | Where decisions live | How projects label them |
|---|---|---|
| **Nygard ADR** | One decision per file; "Decision" + "Consequences" sections | File title; consequences as bullets |
| **MADR** | "Decision Drivers", "Considered Options", "Decision Outcome", "Confirmation" | The "Confirmation" line is the acceptance criterion |
| **Multi-decision ADR** | One file with several decisions | Headings such as `## D1 — …` or `### Decision 3` |
| **RFC** | "Proposal" / "Detailed design" sections | Numbered sub-sections or requirement IDs |
| **PRD / spec** | "Requirements" / user stories | `REQ-…` IDs; "As a user I can …" stories |

Normalize each item to a `decisions[]` row with a `title` and a stable `id`. Reuse existing `D1` or
`REQ-…` IDs when present, or invent clear IDs such as `UX-install`.

**Do not skip the user-facing pass.** Read the design and companion docs for commands, flags,
routes, screens, or API calls. Add each item as a `decisions[]` row with `user_facing: true`, even
when the design gives it no heading. Projects often orphan these implied capabilities. Treat
published documentation as truth. If a doc states that `tool foo install` exists, a phase must own
and wire it.

## Input 2 — the decomposition (where phases live)

Extract `owns`, `accepts`, and `defers` for each phase across your planning convention:

| Convention | Where phases live | Where owns / accepts / defers come from |
|---|---|---|
| **Roadmap file** (`ROADMAP.md`, `PLAN.md`) | "Phase N: …" sections | "Requirements:" → `owns`; "Success criteria" → `accepts`; "Depends on / later" → `defers` |
| **Tracker epic** | Epic + sub-issues / milestones | Sub-issue scope → `owns`; acceptance checklist → `accepts`; "follow-up" / "tracked in #X" → `defers` |
| **The ADR's own plan** | "Implementation phases" / "Rollout" section | Numbered phase list → `owns`; prose "later" notes → `defers` |
| **Project boards** | Columns / swimlanes per phase | Card titles → `owns`; card acceptance → `accepts` |

Record `defers` thoroughly. Treat "see Phase N", "handled in the next milestone", "deferred to", or
"tracked separately" as hand-off edges. Each edge must land in a named phase that owns or accepts
it, or the checker flags a dangling deferral.

## Requirement IDs

If the project uses stable requirement IDs (`REQ-AUTH-01`, `FEED-03`, `D7`), reuse them as trace IDs.
This keeps the matrix readable and lets you cross-check against existing plan coverage tools. If no
IDs exist, invent consistent IDs across `decisions[]`, `owns`, and `defers.what`.

## If your process already has coverage checks

Many planning systems verify that every requirement reaches a plan and that implemented code connects
across phases. Those checks run **downstream** after a roadmap exists or after code exists, and they
trust the input requirement set. This skill runs **upstream** on the design decisions before you lock
the plan. It catches decisions or user-facing capabilities that never entered any phase, which
downstream checks cannot see. Run this check first, and keep your downstream checks.

## Worked example (one convention)

Assume a repository stores multi-decision ADRs in `docs/adr/NNNN-*.md` with `### D1 — …` headings
and keeps a roadmap of `### Phase N` sections with "Success Criteria" lists:

1. Search the ADR for `^### D\d` to collect internal `decisions[]` rows.
2. Search the ADR and reference docs for promised commands, routes, or screens, and add them with
   `user_facing: true`.
3. For each `### Phase N`, map requirements to `owns` and "Success Criteria" to `accepts`. Map
   "deferred to Phase M" notes to `defers`.
4. Write the trace file, run `check_coverage.py`, fix every `ERROR`, and run the checker again.

Apply these same four steps to an RFC with a tracker epic or a PRD with a project board. Only the
source locations change, not the extraction steps.
