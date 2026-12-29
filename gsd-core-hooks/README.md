# gsd-core-hooks

> A rule an agent can read once and forget is not enforced.

This directory contains the `.claude/hooks/` suite copied directly from one production project. Authors wrote each of the 16 scripts to close one specific incident rather than designing a speculative framework. See [`SKILL.md`](SKILL.md) for the full rationale.

**These hooks are not generic.** Like [`../commands/README.md`](../commands/README.md), they target one specific toolchain and do not work as a direct replacement. Read "What to adapt" below before installing them.

## What you get

```
gsd-core-hooks/
├── SKILL.md                          rationale, the three failure classes, when to use vs. artifact-gates/
├── README.md                         this file
└── hooks/
    ├── pre-pr-gate.sh                 PreToolUse(Bash)      — blocks push/PR unless THIS sha has a recorded passing verdict
    ├── record-gsd-verdict.sh          PostToolUse(Bash)     — the one sanctioned writer of that verdict, from a real gsd-test verdict line
    ├── gsd-verify-and-record.cjs      manual CLI            — spawns gsd-test itself and records a pass; works around sub-agent/backgrounded runs never reaching the PostToolUse hook
    ├── gsd-test-merged-cleanup.cjs    SessionStart, Stop    — once a PR is merged, deletes its test runs, failure dumps, worktree and local branch, plus old gh run logs. See "Cleaning up after a merge"
    ├── gsd-test-clean-tree-guard.sh   PreToolUse(Bash)      — denies a gsd-test dispatch against a dirty working tree (gsd-test is ref-based; uncommitted changes are never tested)
    ├── gsd-test-single-flight-guard.sh PreToolUse(Bash)     — denies a second gsd-test/verify-and-record dispatch while this worktree has one in flight
    ├── gsd-async-poll-guard.sh        PreToolUse(Bash)      — denies dispatching a long remote run through the tool harness's own background/timeout knobs (they silently kill at ~600s with no verdict)
    ├── gsd-bench-pin-guard.sh         PreToolUse(Bash)      — denies a gsd-test/verify-and-record dispatch that omits an explicit bench pin (unpinned runs pile onto one shared box)
    ├── gsd-test-viability-guard.sh    PreToolUse(Bash)      — denies a dispatch the runner cannot actually execute (no local docker client, legacy pre-Go gsd-test on PATH, missing config.toml, bench absent from config, bench daemon unreachable). Every sibling enforces the FORM of a dispatch; this one enforces that it can RUN
    ├── gsd-foreground-poll-guard.sh   PreToolUse(Bash)      — denies a foreground `while`/`until` poll loop with a long sleep (dies at the harness ceiling, indistinguishable from the watched job failing)
    ├── gsd-pgrep-waiter-guard.sh      PreToolUse(Bash\|Monitor) — denies a `pgrep -f "<cmd>"` wait-loop whose own argv matches its search pattern (never terminates)
    ├── block-local-node-test.sh       PreToolUse(Bash)      — hard-denies local `node --test` / `npm test` (orphans the workstation; route through the remote runner)
    ├── require-memtrace-evidence.sh   PreToolUse(Bash)      — blocks `gh pr review --approve/--request-changes` unless the review body has a `### Graph Evidence` section naming a blast-radius call (`get_impact`, or `codegraph impact` when Memtrace is unavailable)
    ├── gsd-phase-gate.cjs             PreToolUse(Edit\|Write\|Bash) — the project-specific artifact gate this repo's `artifact-gates/` engine was generalized from (see the note below)
    ├── emitted-cjs-read-guard.cjs     PreToolUse(Read\|Edit\|Write\|NotebookEdit) — denies reading/editing tsc-emitted `.cjs` output instead of its authored `.cts` source
    ├── worktree-fresh-base-guard.sh   PreToolUse(Bash\|EnterWorktree) — denies creating/entering a worktree branched off a stale base
    └── lib/prune-gsd-passes.cjs       library used by the pass-marker gate to garbage-collect stale per-sha markers (bounded growth — 906 markers observed after ~37 days unpruned)
```

## Install

Read every script first, because registered hooks run with your permissions on every matching tool call. Back up `settings.json`, and register only the hooks you want. An agent must show both changes and wait for your approval.

```bash
mkdir -p ~/.claude/hooks
cp gsd-core-hooks/hooks/*.sh gsd-core-hooks/hooks/*.cjs ~/.claude/hooks/
mkdir -p ~/.claude/hooks/lib
cp gsd-core-hooks/hooks/lib/*.cjs ~/.claude/hooks/lib/
chmod +x ~/.claude/hooks/*.sh ~/.claude/hooks/*.cjs
```

Register the hooks you select in `settings.json` (`~/.claude/settings.json` for all projects, or `<repo>/.claude/settings.json` for one project). This configuration shows the full wiring from the source project; trim it to match your needs:

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          { "type": "command", "command": "~/.claude/hooks/pre-pr-gate.sh", "timeout": 10 },
          { "type": "command", "command": "~/.claude/hooks/require-memtrace-evidence.sh", "timeout": 10 },
          { "type": "command", "command": "~/.claude/hooks/gsd-test-clean-tree-guard.sh", "timeout": 10 },
          { "type": "command", "command": "~/.claude/hooks/gsd-test-single-flight-guard.sh" },
          { "type": "command", "command": "~/.claude/hooks/gsd-async-poll-guard.sh", "timeout": 10 },
          { "type": "command", "command": "~/.claude/hooks/gsd-bench-pin-guard.sh", "timeout": 10 },
          { "type": "command", "command": "~/.claude/hooks/gsd-pgrep-waiter-guard.sh", "timeout": 10 },
          { "type": "command", "command": "~/.claude/hooks/gsd-foreground-poll-guard.sh", "timeout": 10 },
          { "type": "command", "command": "~/.claude/hooks/block-local-node-test.sh", "timeout": 10 },
          { "type": "command", "command": "node ~/.claude/hooks/gsd-phase-gate.cjs" }
        ]
      },
      {
        "matcher": "Monitor",
        "hooks": [{ "type": "command", "command": "~/.claude/hooks/gsd-pgrep-waiter-guard.sh", "timeout": 10 }]
      },
      {
        "matcher": "Edit|Write|NotebookEdit",
        "hooks": [{ "type": "command", "command": "node ~/.claude/hooks/gsd-phase-gate.cjs" }]
      },
      {
        "matcher": "Read|Edit|Write|NotebookEdit",
        "hooks": [{ "type": "command", "command": "node ~/.claude/hooks/emitted-cjs-read-guard.cjs" }]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Bash",
        "hooks": [{ "type": "command", "command": "~/.claude/hooks/record-gsd-verdict.sh", "timeout": 10 }]
      }
    ],
    "SessionStart": [
      { "hooks": [{ "type": "command", "command": "node ~/.claude/hooks/gsd-test-merged-cleanup.cjs", "timeout": 10 }] }
    ],
    "Stop": [
      { "hooks": [{ "type": "command", "command": "node ~/.claude/hooks/gsd-test-merged-cleanup.cjs", "timeout": 10 }] }
    ]
  }
}
```

> Some Claude Code versions do not expand `~` in hook commands. Use an absolute path if a hook appears inactive. Confirm activation by triggering a guard (for example, run `node --test` locally after installing `block-local-node-test.sh`) instead of trusting silence.

Restart Claude Code.

## Cleaning up after a merge

`gsd-test-merged-cleanup.cjs` deletes files, so inspect it before registering it. Run this command inside your gsd-core checkout to list candidate deletions without removing anything:

```zsh
node ~/.claude/hooks/gsd-test-merged-cleanup.cjs sweep --force --dry-run
```

As a hook, it returns immediately and sweeps in the background at most every 10 minutes. It logs each removal and each retained worktree with its reason to `~/.local/state/gsd-test/merged-cleanup.log`.

| Removes | Only when |
| --- | --- |
| Test run, index record, and failure dump | GitHub shows a merged PR for that repo and branch, and the run predates the last merge |
| Worktree in `.claude/worktrees/` and its local branch | Its PR is merged, it has no commits past the merged head, no uncommitted changes, no active process, is unlocked, and predates the merge |
| `~/.cache/gh/run-log-*.zip` | Older than 7 days |
| Other failure dumps | Older than 7 days and not referenced by an index record |

It also runs `git gc --auto` when loose objects exceed 6,700. A `gh` error, a malformed record, or a missing `lsof` binary causes the script to retain the worktree. Any ignored files inside a removed worktree, such as a local `.env`, are deleted with the worktree.

**Which checkout.** The script operates on the current gsd-core checkout or the checkout where it resides (`<gsd-core>/.claude/hooks/`). Elsewhere, it takes no action. Set `GSD_CLEANUP_REPO_ROOT` to specify a checkout explicitly, and set `GSD_CLEANUP_GH_REPO` to specify the GitHub repository whose PRs count (default `open-gsd/gsd-core`).

**Together with [`worktree-reap.sh`](../claude-guards/).** You can run both hooks together; the second hook finds the worktree already deleted. They differ in two ways. `worktree-reap` deletes only work that reached `main` or `master` (leaving PRs merged into `next`) and waits 24 hours after the last activity. This script accepts any merged PR and does not wait, so installing both deletes a merged worktree on the next sweep.

**Limit.** The script matches run data by branch name. If a merged PR from a fork used the same branch name, your earlier runs on that branch name are deleted too. Worktrees and local branches avoid this issue because the script verifies their commit SHA.

Tests: run `bash gsd-core-hooks/hooks/gsd-test-merged-cleanup.test.sh`. The tests run in a temporary home directory with a stub `gh` binary.

## What to adapt

Every hook assumes parts of the gsd-core toolchain. Adapt at least these components:

- **The test runner.** These hooks target the remote Docker runner `gsd-test`: `pre-pr-gate.sh`, `record-gsd-verdict.sh`, `gsd-verify-and-record.cjs`, `gsd-test-clean-tree-guard.sh`, `gsd-test-single-flight-guard.sh`, `gsd-async-poll-guard.sh`, and `gsd-bench-pin-guard.sh`. They expect its `{"type":"verdict","outcome":"passed"}` line and a per-SHA pass-marker file. Substitute your own runner and bind its pass record to the exact commit SHA.
- **Graph evidence.** `require-memtrace-evidence.sh` (name preserved for existing installations) requires an approve or request-changes body to include a `### Graph Evidence` section. Older `### Memtrace Evidence` and `### CodeGraph Evidence` headings also pass. The section must name a blast-radius call: Memtrace `get_impact`, or `codegraph impact` when Memtrace is unavailable. Rationale: earlier versions required four Memtrace tools and checked a quota marker, which caused quota exhaustion to block PR reviews. Without CodeGraph or Memtrace, point this hook at your graph tool or remove it. We removed the separate Memtrace-first code-discovery guard from this suite because [`../claude-guards/`](../claude-guards/) already ships `memtrace-first-guard.cjs` as global policy.
- **The build pipeline.** `emitted-cjs-read-guard.cjs` targets one repository's `.cts` to `.cjs` TypeScript output convention (ADR-457 in the source project). Remove it unless you have a similar generated-file risk.
- **`gsd-phase-gate.cjs` vs. `artifact-gates/`.** This script implements an 8-step contract: `/rubber-duck`, `/grilling`, `/skills-from-the-artificer`, `/qa-test-architect`, `/tdd`, `/code-review`, `/writing-documentation-with-diataxis`, `/ci-preflight`. [`../artifact-gates/`](../artifact-gates/) generalized it into a config-driven engine. Installing both attaches two independent gates to the same `Edit|Write|Bash` matchers. Use `artifact-gates/` for new projects. Keep `gsd-phase-gate.cjs` only as a reference for gsd-core's exact contract, not alongside the generalized engine.
- **The harness-ceiling guards reflect host behavior, not project rules.** `gsd-async-poll-guard.sh`, `gsd-foreground-poll-guard.sh`, and `gsd-pgrep-waiter-guard.sh` target the Claude Code tool harness timeout ceiling (~600000ms in source incidents). That ceiling can differ or not exist outside Claude Code. Verify your harness ceiling before relying on the numbers in the header comments.
- **`gsd-verify-and-record.cjs` is local-only tooling.** Its header states that it partners with the local push/PR gate and stays outside the shipped repository. Because `.gsd/last-pass.json` and the per-SHA marker directory are local infrastructure, rewrite this script for your own runner instead of running it unmodified.

## Uninstall

```bash
rm -rf ~/.claude/hooks   # or remove individual files
# then remove the corresponding entries from settings.json
```

## License

MIT, same as the rest of the repository.
