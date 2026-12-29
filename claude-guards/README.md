# claude-guards

Personal Claude Code guard hooks, version-controlled in this directory and symlinked into `~/.claude/hooks/`. Canonical copies live in this repository; `~/.claude/hooks/<name>` symlinks back to `claude-guards/hooks/<name>`.

Distinct from [`../gsd-core-hooks/`](../gsd-core-hooks/), which is a packaged skill documenting one project's suite. This folder holds personal tooling: not a skill, not packaged, and no `SKILL.md`.

## Scope is settings.json, not the file

Claude Code has no per-repo hook matcher. A hook fires in every project where the `settings.json` that registers it applies:

| Registered in | Fires in |
|---|---|
| `~/.claude/settings.json` | every project |
| `<repo>/.claude/settings.json` | that repo only |

All guards live together in `hooks/`, and the settings file controls their scope. To move a guard between scopes, edit `settings.json`; never move the file.

### Current split

These hooks enforce **global policy** rather than one project's workflow. Register them at **user** scope (`~/.claude/settings.json`) without a `gsd-` prefix:

```text
memtrace-first-guard.cjs              Read|Grep|Glob|Bash|Edit|Write|MultiEdit
no-defer-guard.js                     Bash|mcp__ccd_session__spawn_task
tier-guard.cjs                        Write|Edit|MultiEdit
block-timeout-increase-guard.cjs      Write|Edit|MultiEdit
measure-dont-infer-guard.cjs          Bash
block-ci-rerun-guard.cjs              Bash
worktree-reap.sh                      PostToolUse:Bash + SessionStart
worktree-guard.cjs                    Write|Edit|MultiEdit
agent-dispatch-guard.cjs              Agent
run-incomplete-guard.cjs              Stop
subagent-output-cap.cjs               SubagentStop
zsh-guard.cjs                         Bash
session-model.cjs                     SessionStart
```

One hook keeps the prefix because it applies only to gsd-core: it hardcodes that repository's `CLAUDE.md` path and performs no operation elsewhere:

```text
gsd-claudemd-symlink.sh               SessionStart
```

`run-incomplete-guard.cjs` reads `.gsd/` lane artifacts, but the guarded lanes (`bug-fixer`, `feature-builder`, `triage`) are global skills usable in any repository. It fails open when those artifacts do not exist, so it belongs at user scope.
For a bug run, it also finds the queue in the main checkout when the session runs in a linked worktree.
A bug queue or triage run holds only the session named in its `session` field, wherever that session runs.

### `bin/`: scripts the commands call

These scripts are not hooks. Nothing registers them; commands run them by path.

| Script | Called by | Does |
|---|---|---|
| `bug-watch.cjs` | `/bug-fixer`, `/feature-builder` (`--feature <N>`) | Reports which pull requests of the run need work, waits until one does, and explains a removal from the merge queue. Reads only. |
| `bug-cleanup.zsh` | `/bug-fixer`, `/feature-builder` (`--feature <N>`) | Removes a run's worktrees, branches, artifact folders, and scratch. Dry run without `--apply`. |
| `triage-cleanup.zsh` | `/triage-review` | Removes worktrees, branches, artifact folders, and scratch for a triage run and ended sessions. |
| `cleanup-lib.zsh` | both cleanup scripts | Runs shared checks: live sessions, files in use, and worktree state. |

The `gsd-` prefix is the GSD product's namespace in `~/.claude/hooks/` (`gsd-statusline.js`, `gsd-workflow-guard.js`, and others installed by GSD). Personal guards using that prefix risked being overwritten by a GSD update.

### Names that stayed

We kept escape-hatch environment variables (`GSD_WORKTREE_GUARD_OFF`, `GSD_MEASURE_GUARD_OFF`, `GSD_MEMTRACE_GUARD_OFF`, and the `GSD_TIER_GUARD*` family) and on-disk state paths (`~/.claude/state/gsd-tier/`, `.gsd/main-checkout-ok`). Those names are live contracts; renaming them would silently break exported shell bypasses or committed markers in other repositories.

## This repo is exempt from worktree-guard

`worktree-guard.cjs` denies code writes in a main checkout, and it fires here because it is registered at user scope. This repository commits `.gsd/main-checkout-ok` to opt out.

The guard assumes agentic coding belongs in a linked worktree because `/security-review`, the push gate, and Memtrace's overlay resolve against the session cwd. That assumption holds when repository code is the product. It fails here because the tracked files *are* the hooks; a worktree copy would test a symlink target that nothing points to.

Prefer the committed marker over the `GSD_WORKTREE_GUARD_OFF` environment bypass. A marker is version-controlled, scoped to one repository, and visible in review. An exported environment variable silently affects every sibling repository in that shell.

## Tests

Most guards include a regression suite (`<hook>.test.sh`). Run the suites after any edit; a hook that silently stops denying is worse than no hook:

```bash
cd ~/.claude/hooks
for t in ./*.test.sh; do bash "$t" || print -u2 "FAILED: $t"; done
```

## When Memtrace is unavailable, CodeGraph takes over

`memtrace-quota-state.cjs` (shared code, not a hook) answers one question for every guard: can this session use Memtrace right now? The first matching rule in this table decides:

| Evidence | Says unavailable when |
|---|---|
| `GSD_MEMTRACE_AVAILABLE` | `0` (or `1` for available) |
| The marker file, written by the watch below | a cooldown is live |
| This session's transcript | the latest Memtrace call returned missing, disconnected, failing, or out of quota |
| MCP config (`~/.claude.json`, `.mcp.json`, managed config) | no `memtrace` server is configured (consulted only when a config file exists) |
| None of the above | never: Memtrace counts as available |

```text
memtrace-quota-watch.cjs     PostToolUse + PostToolUseFailure  mcp__memtrace__.*
memtrace-quota-gate.cjs      PreToolUse                        mcp__memtrace__.*
```

Behavior while Memtrace is unavailable:

- `memtrace-first-guard.cjs` still denies grep-style reads, and its denial names CodeGraph alone (when Memtrace is available, it leads with Memtrace and lists CodeGraph as fallback). With no CodeGraph index either, it allows the read or edit and states why.
- `memtrace-capable-dispatch-guard.cjs` stops requiring agents that can call Memtrace.
- `agent-register-guard.cjs` waives registration and logs `waived`.
- The watch names the CodeGraph, git, or repo-docs equivalent of the failed call.

The watch records quota, sign-in, connection, and "no such tool" failures. A **billed** Memtrace answer clears the marker. An unbilled answer (`fleet_*`, `list_indexed_repositories`, `get_repository_stats`, `get_directory_tree`) does not clear a quota cooldown because those calls work without quota. While the cooldown is live, the gate denies billed calls except one serialized probe after `probeAfter` passes. It uses `probeDue()` then `claimProbe()`; failed probes back off 15 min, 30 min, up to 4 h. Escape hatch: `GSD_MEMTRACE_QUOTA_GATE=off`. All components fail open.

State file `~/.claude/state/memtrace-quota.json` (override `MEMTRACE_QUOTA_STATE`):
`{v, blocked, reason, ts, until, untilSource, probeAfter, probes, plan?, upgradeUrl?, monthlyUsed?, monthlyLimit?}`

| reason | until | untilSource |
|---|---|---|
| monthly | `quota.periodEnd`, capped at 24 h | periodEnd (else now+1 h, fallback) |
| daily (`throttleMode` or "Daily ..." message) | next UTC midnight | nextUtcMidnight |
| auth ("Authentication expired") / unreachable | now+5 min | fallback |

Tests: `memtrace-quota-state.test.sh`, `memtrace-quota-watch.test.sh`, `memtrace-quota-gate.test.sh`, and `guard-denial-breaker.test.sh`. They point `MEMTRACE_CLAUDE_JSON` and `MEMTRACE_QUOTA_STATE` to temporary files so machine configuration does not affect results.

## memtrace-first-guard.cjs: edits and trimmed retries

Reads of indexed source require a Memtrace lookup, or a CodeGraph lookup as fallback. Since version 1.9.0 (issue #41), edits also require a lookup:

| Call on an existing indexed source file | Result |
|---|---|
| `Edit`, `Write`, `MultiEdit` with no lookup of that file in this session | Deny, naming the Memtrace call and the `codegraph node` fallback |
| Bash that writes it: `sed -i`, `perl -pi`, `tee`, `>`, or an inline or heredoc python, node, ruby, perl, or shell script | Same |
| Either of those after a lookup, a successful `Read`, or an edit this session already made to the file | Allow |
| A new file, or anything that is not indexed source | Allow |
| A Bash command that is a just-denied command with the offending part removed | Deny until any lookup happens |

The edit rules require the matcher `Read|Grep|Glob|Bash|Edit|Write|MultiEdit`; the older matcher runs only the Bash half. The guard cannot detect a script that builds its path at runtime, an executed script file, or tools that rewrite files directly (formatters, `git apply`).

| Environment variable | Default | Effect |
|---|---|---|
| `GSD_MEMTRACE_GUARD_OFF=1` | | Disable the guard. |
| `GSD_MEMTRACE_RETRY_DENY_SECONDS` | 120 | How long a trimmed retry is denied (`0` only logs it). |
| `GSD_MEMTRACE_GUARD_LOG=0` | on | Turns off the log and the trimmed-retry check. |
| `GSD_MEMTRACE_AVAILABLE` | unset | `0` or `1` overrides the availability check. |

## tier-guard.cjs

Runs on `Write`, `Edit`, and `MultiEdit` in an Opus main conversation, on code files only. Small edits stay on Opus because a Sonnet handoff costs more than it saves at half the price. Dispatch larger settled changes to `sonnet-coder`.

| Call on a code file | Result |
|---|---|
| Edit up to 25 lines **and** 2,000 characters, first five in a prompt | Allow |
| A sixth small edit in the same prompt | Deny: batch the rest into one dispatch |
| Edit over either size limit | Deny |
| `Write` | Deny: a whole file is always code generation |
| Anything inside a subagent, or on Sonnet, Haiku, or Fable | Allow |
| Model cannot be determined | Same limits as Opus |

| Environment variable | Default | Effect |
|---|---|---|
| `GSD_TIER_GUARD=off` | | Disable the guard. |
| `GSD_TIER_GUARD_MAX_LINES` | 25 | Lines allowed per edit. |
| `GSD_TIER_GUARD_MAX_CHARS` | 2000 | Characters allowed per edit. |
| `GSD_TIER_GUARD_FREE_EDITS` | 5 | Small edits allowed per prompt (per session when the runtime sends no `prompt_id`). |
| `GSD_TIER_GUARD_UNKNOWN` | enforce | `warn` or `off` when the model cannot be determined. |

Before December 2026, the limits were 3 lines, 240 characters, and five edits per session. See [`docs/research/claude-5-6-model-routing.md`](../docs/research/claude-5-6-model-routing.md#when-a-handoff-pays) for the reasoning behind the current limits.

## agent-dispatch-guard.cjs

Runs on every `Agent` call (PreToolUse) and performs three independent jobs.

| Job | Trigger | Result |
|---|---|---|
| A | `subagent_type` is `general-purpose`, `claude`, `explore`, `plan`, or empty, and `model` is omitted | Deny. These types inherit the parent's model, so omitting it silently buys the parent's tier. |
| C | Same types, `model` is `opus`, and the prompt has no `OPUS-JUSTIFIED:` line | Deny. Job A proves a model was chosen; job C checks the choice is defended. |
| B | Any call that was not denied | Allow, and append a return contract (a line budget for the reply) to the prompt. |

A justification is valid when text follows `OPUS-JUSTIFIED:` on the same line and is at least 10 characters long. Named agents such as `sonnet-coder` pin their own model and bypass jobs A and C.

Tier guidance in deny messages: `haiku` for mechanical search, IO, and counting. Use `sonnet` for coding, editing, fixing, review, and operational sequences. Use `opus` for architecture and ambiguous cross-codebase design only.

| Environment variable | Effect |
|---|---|
| `GSD_DISPATCH_GUARD=off` | Disable all three jobs. |
| `GSD_DISPATCH_OPUS_GUARD=off` | Disable job C only. |
| `GSD_DISPATCH_INHERIT_TYPES` | Comma-separated extra types treated as inheriting. |
| `GSD_DISPATCH_RETURN_LINES` | Override the return-contract line budget. |

### Why job C exists

Job A prevented accidental Opus charges, but passing `model: "opus"` still let callers dispatch coding tasks to Opus. A guard that checks only whether a model is named cannot distinguish a considered choice from a copied one. Job C places the burden on the caller. Opus remains available, but the caller must state why Sonnet is insufficient. That requirement usually prompts them to pick Sonnet.

### How to dispatch an opus subagent when you need one

1. Confirm the work is design or cross-codebase synthesis, not implementation of a settled design.
2. Set `model: "opus"` on the call.
3. Add a line to the prompt: `OPUS-JUSTIFIED: <why sonnet is not enough>`.
4. If the guard denies the call, the reason after the marker is shorter than 10 characters. Write a real reason, or switch to `sonnet`.

## Restoring

Every change to these hooks creates a timestamped backup. To undo a change, copy the relevant file back and restart Claude Code.

| To undo | Restore from |
|---|---|
| The symlinking itself | `~/.claude/hooks/.pre-symlink-backup-*/` |
| The user -> gsd-core scope demotion | `~/.claude/settings.json.bak.pre-scope-demote-*` |
| The un-prefix + re-globalize | `~/.claude/settings.json.bak.pre-unprefix-*` and `~/projects/gsd-core/.claude/settings.json.bak.pre-unprefix-*` |

The un-prefix backups form a matching pair because that change edited both settings files. Restoring only one file leaves a guard registered at both scopes or at neither.

## worktree-reap.sh — housekeeping, not a guard

This is the only entry that does not BLOCK anything. Agent worktrees under `<repo>/.claude/worktrees/` accumulate indefinitely: each worktree is a full checkout, and per-directory indexers (such as Memtrace) index each one as a separate repository. Rationale: one real case reached 22 stale worktree-scoped repository IDs holding 75% of the nodes in a 34 GB index.

### What "landed" means

The script cleans up a branch only after its work lands in the default branch through either route:

| Route | Test | Why it exists |
|---|---|---|
| `ancestor` | the branch tip is an ancestor of `main` | plain merges and fast-forwards |
| `squash` | GitHub reports a MERGED PR for the branch whose **head SHA equals the local tip** (pushed, nothing added since), whose **base is the default branch**, and whose **merge commit is already in local `main`** | squash merges, where `is-ancestor` is always false because the commits are rewritten |

The original hook used only the `ancestor` test, so it never reaped anything in a squash-merging repository, causing agent worktrees and feature branches to accumulate. The hook handles stacked PRs conservatively. A PR merged into another feature branch (not `main`) does not count. Intermediate stack branches stay until the final PR lands.

### What it removes

- **Worktrees** under `<repo>/.claude/worktrees/` when the branch has landed, the tree is clean, and it is unlocked. The worktree must also be idle (no live process cwd inside it, and HEAD/index/logs untouched for `WORKTREE_REAP_MIN_AGE_SECONDS`, default 86400). Never removes the main checkout, a detached-HEAD worktree, or the default branch. Also works when the triggering command ran inside a linked worktree, acting on the main checkout's view.
- **Local branches** that have landed, are not the default branch, and are not checked out in any worktree. An `ancestor` branch must also exceed the minimum age so a new empty branch is not mistaken for finished work.
- **Remote branches**: opt-in only (`WORKTREE_REAP_REMOTE=1`). Deleted only if the remote tip equals the local tip and no OPEN PR targets the branch. Deleting a stacked PR's base would close its child PR.

### The `-D` tradeoff

Earlier documentation forbade `-D` so git itself would refuse to discard unmerged work. That safety net fails for squash merges because git cannot see that a squashed branch's work is in `main`, so `git branch -d` always refuses. The `squash` route therefore uses `-D`, relying on the four-part PR check above. The `ancestor` route still uses `-d`, and worktrees are removed without `--force` so git refuses to drop uncommitted changes. `~/.claude/hooks/worktree-reap.log` records branch tips so you can restore a deleted branch with `git branch <name> <sha>`.

### GitHub calls

The hook queries `gh` at SessionStart, after post-merge commands (`gh pr merge`, `git pull`, `git fetch`, `git switch`, `git checkout`), or at most once per `WORKTREE_REAP_GH_INTERVAL` seconds (default 1800). Because this hook runs on every Bash call, it must not hit the network each time. Without `gh`, or with `WORKTREE_REAP_NO_GH=1`, only the `ancestor` route runs. A failing `gh` call keeps everything.

It always exits 0: a hook that blocks `git merge` is worse than the stale worktree it cleans up.

| Variable | Default | Effect |
|---|---|---|
| `WORKTREE_REAP_DRYRUN` | `0` | `1` prints what it would remove and touches nothing |
| `WORKTREE_REAP_REMOTE` | `0` | `1` also deletes the remote branch (see conditions above) |
| `WORKTREE_REAP_MIN_AGE_SECONDS` | `86400` | in-use / freshness window |
| `WORKTREE_REAP_GH_INTERVAL` | `1800` | minimum seconds between non-triggered GitHub sweeps |
| `WORKTREE_REAP_NO_GH` | `0` | `1` disables the squash route |
| `WORKTREE_REAP_LOG` | `~/.claude/hooks/worktree-reap.log` | action log (last 500 lines kept) |

Run the script with `WORKTREE_REAP_DRYRUN=1` first in any repository and compare the selection against `git worktree list` before letting it act. Tests: `bash claude-guards/hooks/worktree-reap.test.sh` (uses temporary git repositories, a bare origin, and a fake `gh`).

Registered async so it cannot stall a merge. The `if: "Bash(git merge*)"` filter sometimes fires on non-merge Bash calls. Because the script is idempotent and cheap, this is wasteful rather than harmful. Do not rely on the filter for correctness.

## block-timeout-increase-guard.cjs — approving a block

When the guard blocks a timeout increase, the human answers with one word:

| You say | Result |
|---|---|
| `approve` | the blocked change is allowed on retry |
| `deny` | the change is refused; a retry is re-blocked with a "do not retry" message |
| `confirm IDENT = VALUE` | the original typed phrase; still works, at any time |

The short reply is deliberately narrow because a bare "approve" can easily apply to something else:

- It binds only if it is **your very next message** after the block. If you send anything else first, the binding expires and you must use the typed phrase (or a fresh block plus `approve`).
- It covers only the values named in that block. If several blocks occurred since your last message, one `approve` covers all of them.
- It must be the entire message: `approve`, `Approve!`, and `APPROVE.` count; `approve it` does not.
- Decisions apply in order, and the last decision wins. A later `deny` overrides an earlier approval. An `approve` answering a fresh block reverses a denial.
- The hook reads everything from the session transcript, never from a file an agent could write. It recognizes a block only as a non-human `tool_result` with `is_error: true` starting with the hook-error prefix, so printed guard text cannot pose as a block. Replies from a subagent or sidechain never count.
- Blocks raised **inside a subagent** appear in that subagent's own transcript, so use the typed phrase there.

`~/.claude/timeout-guard-approvals.log` records each approved change with `via: "reply"` or `"typed"`.

## block-timeout-increase-guard.cjs — the unshipped-product exemption

The guard blocks edits that raise a timeout-shaped value because raising a timeout in a SHIPPED product usually hides a real performance or reliability problem. An unshipped product has no users, so edits under a path listed in `~/.claude/timeout-guard-unshipped.txt` are exempt:

```text
# one absolute repo path per line; '#' comments allowed
/Users/you/projects/some-unshipped-product
```

- Linked worktrees live under the repository path, so the exemption covers them.
- The list is **user-level on purpose**. An agent could add a repo-committed marker to disable the guard.
- It **fails closed**. A missing, unreadable, empty, or comment-only list leaves the guard active. A relative `file_path`, a prefix lookalike (`app-evil` vs `app`), or a `..` traversal also leaves it active.
- Remove a line when its product ships.

Tests: `bash claude-guards/hooks/block-timeout-increase-guard.test.sh` (38 checks, isolated `HOME`).
