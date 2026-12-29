---
name: gsd-core-hooks
description: >-
  Claude Code hook suite that machine-enforces project workflow rules instead of leaving them as prose. Use when an agent skips "ABSOLUTE" or "MANDATORY" rules in CLAUDE.md or AGENTS.md, when a CI or test gate must prevent self-attestation, when local test runs leave orphan processes or container relics, or when a long remote poll loop hits the harness timeout. Covers commit-SHA test verdicts before push, blocking local `node --test`, blast-radius evidence on PR approvals, artifact gating, and poll/timeout guards. For a generic gate that also runs in Codex and Antigravity, use `artifact-gates`.
compatibility: Written for Claude Code. Requires bash, jq, git, gh, Node, and the gsd-core toolchain.
---

# gsd-core-hooks

> A rule an agent can read once and forget is not enforced — it's remembered, which is a different thing.

## What this is

This suite copies the `.claude/hooks/` directory directly from one production project (`gsd-core`). Authors created each hook after a specific incident to close a verified failure mode. Each script header documents the incident name, date, and failure mode. Rather than serving as a generic framework, this suite preserves incident remediations in installable form.

These hooks enforce the rules documented in [`../commands/`](../commands/) (`bug-fixer.md`, `feature-builder.md`, `triage-review.md`, and `test.md`). Those documents require `gsd-test` to exit 0 before any `git push` and forbid local `node --test` runs. The hooks enforce those rules mechanically regardless of whether the agent recalls reading them.

## The three failure classes it guards against

1. **Self-attestation.** Agents can claim tests or reviews passed without proof. `pre-pr-gate.sh` and `record-gsd-verdict.sh` bind a push or PR action to a machine-recorded verdict for the exact commit SHA. Only the sanctioned writer records that verdict, and the gate checks it at push time.
2. **Prose that goes stale mid-session.** Long sessions push initial instructions out of context. `gsd-phase-gate.cjs` is the project-specific incident hook that led to [`../artifact-gates/`](../artifact-gates/). Read the note in [`README.md`](README.md) before installing both.
3. **Harness ceiling false negatives.** Long-running dispatches exit at the tool harness timeout (commonly 600000ms). No signal separates a timeout from a real failure. In addition, a `pgrep -f "<cmd>"` loop can match its own command line and spin forever. `gsd-async-poll-guard.sh`, `gsd-foreground-poll-guard.sh`, `gsd-pgrep-waiter-guard.sh`, `gsd-bench-pin-guard.sh`, and `gsd-test-single-flight-guard.sh` each close one verified instance.

One housekeeping script is included: `gsd-test-merged-cleanup.cjs` (`SessionStart` and `Stop`) deletes test runs, worktrees, and local branches after PR merge. Because it deletes files, read "Cleaning up after a merge" in [`README.md`](README.md) and run a dry run before registering it.

## Read this before installing

**None of this is generic.** Every script assumes the `gsd-core` toolchain. This includes `gsd-test` emitting `{"type":"verdict","outcome":"passed"}` and pass-markers under `<git-common-dir>/gsd-passes/`. It also includes Memtrace or CodeGraph for `require-memtrace-evidence.sh`, and a `.cts` to `.cjs` pipeline for `emitted-cjs-read-guard.cjs`. Installing these scripts unmodified in another project causes denials referencing missing tools.

**Installing is the user's decision.** A registered hook runs automatically with the user's permissions on every matching tool call. As the agent, follow these rules:

- Read each script before proposing it, and state in one line what it blocks, records, or deletes.
- Show the exact files to copy and the `settings.json` diff, then wait for user approval. Back up `settings.json` and merge changes instead of replacing it.
- Install only the hooks the user selects; the list in [`README.md`](README.md) is a menu, not a default.
- Request separate approval for `gsd-test-merged-cleanup.cjs` after the user reviews its dry-run output.
- When a hook denies an action, report the denial. Do not edit, unregister, or bypass a guard to avoid a denial.

See [`README.md`](README.md) for the full per-hook breakdown, assumptions, and adaptation steps.

## When to reach for this vs. `artifact-gates/`

- Use [`../artifact-gates/`](../artifact-gates/) when you want a generic, config-driven engine that checks produced artifacts with tests and example contracts.
- Use this folder when you want the original incident-driven hooks as a starting point. It includes test-verdict gating, local-test blocks, and poll-loop guards.

Installing both runs two independent artifact gates on `Edit|Write|Bash` matchers. Select one engine or assign them to disjoint tool matchers.
