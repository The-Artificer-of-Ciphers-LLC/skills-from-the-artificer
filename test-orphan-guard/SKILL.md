---
name: test-orphan-guard
description: >-
  Detects and stops leftover or runaway `node --test` processes after a test run.
  Use when the user mentions leftover, zombie, orphan, or stray node processes,
  a test runner that does not clean up after itself, or a slow or hot machine
  from node. Also use when the user asks to kill, reap, or clean up stray test
  processes, and wrap any `node --test`, `npm test`, or `gsd-test` run you launch
  so child processes cannot leak. Especially relevant to `node --test --test-isolation=process`
  runs whose child processes reparent to PID 1, and to fixtures that run with
  `--test-timeout=0`.
---

# test-orphan-guard

Node's test runner leaks processes. This skill stops the leak at the source and cleans up processes that already leaked.

## Why this happens

`node --test --test-isolation=process` runs each test file in its own child `node` process. Those child processes must exit when the run ends. Two failures break that behavior:

1. **The runner exits early:** if a signal stops `node --test`, child processes reparent to PID 1 (launchd on macOS). Those processes become orphans because no parent calls `wait()` on them or stops them.
2. **A test has no timeout.** Fixtures that run with `--test-timeout=0` never stop on their own. An orphan test file without a timeout uses a full CPU core continuously. Multiple orphans stack together. Fifteen orphans at 35% CPU each use 5 to 6 CPU cores.

Leaked processes usually loop at high CPU. Two signatures mark a process as safe to stop:

- **Orphan:** its `PPID` is `1`. The runner is gone, so the process is a leftover. This is the strongest and most common signal.
- **Runaway:** its command line is a `node --test` process at high CPU for several minutes. A healthy test file finishes in seconds, so a process active for 3 or more minutes is hung.

Never touch other node processes. Examples include MCP servers (memtrace, github, context7, xcodebuild), editor or Codex helpers, `node_repl`, and LM Studio. None of those processes include `--test` on their command line, which provides the primary safety boundary.

## The two tools

This skill provides a prevention tool and a cure tool. The prevention tool stops same-process-group child processes from leaking. The cure tool stops processes that still escape or already leaked before this skill was active.

| Tool | Role | Use when |
|---|---|---|
| `scripts/guarded-test.sh` | **Prevention** | You are about to run tests |
| `scripts/reap-test-orphans.sh` | **Cure** | Leftovers already exist or the machine is slow |

### Prevention: run tests through the guard

Whenever you run a node test suite for the user, launch it through the guard instead of a bare command:

```bash
scripts/guarded-test.sh node --test          # instead of: node --test
scripts/guarded-test.sh npm test             # wraps whatever npm spawns
scripts/guarded-test.sh gsd-test-summary     # wraps project test runners too
```

The guard runs the command in its own process group. When the command exits for any reason (pass, fail, or Ctrl-C), the guard sends `SIGTERM` and then `SIGKILL` to the whole process group. A process keeps its process group when it becomes an orphan because only its parent changes. Therefore, a group signal still reaches it. The guard also registers its live run so the reaper does not touch it while it runs.

The guard cannot reach child processes that node explicitly detaches with `detached` or `setsid` into a new group. The reaper catches those processes as PID-1 orphans.

### Cure: reap processes that already leaked

If the user reports that the machine is slow, or if you find stray test processes, run the reaper:

```bash
scripts/reap-test-orphans.sh --dry-run   # show what WOULD be killed, kill nothing
scripts/reap-test-orphans.sh             # actually kill (SIGTERM, then SIGKILL stragglers)
```

Always run with `--dry-run` first when you are unsure. The dry run prints the PIDs, ages, CPU usage, kill reason, and test file. You and the user can verify targets before stopping any process.

The reaper finds targets by following these steps:
- Enumerate node processes with `pgrep` (see the operational gotchas below).
- Keep only processes whose command matches `--test` or `*.test.[cm]?js` and is not `node_repl`.
- Classify each process as an orphan (`PPID==1`) or a runaway (CPU ≥ threshold AND age ≥ threshold, confirmed by a second CPU sample to ignore brief spikes).
- Exclude its own PID and PPID, and exclude any process group that belongs to a live `guarded-test.sh` run.

You can tune the reaper with environment variables (defaults are conservative):

| Var | Default | Meaning |
|---|---|---|
| `CPU_THRESHOLD` | `20` | % CPU to count as "hot" |
| `RUNAWAY_AGE_SECONDS` | `180` | Minimum age in seconds before a hot `--test` proc is a runaway |
| `CONFIRM_DELAY` | `2` | Seconds between the two CPU samples |
| `TEST_MATCH` | `(--test\|\.test\.[cm]?js)` | Pattern that marks a node test process |
| `GUARD_STATE_DIR` | `~/.cache/test-orphan-guard` | Live-run registry location |

Supported flags are `--dry-run`, `--quiet` (prints output only when it stops a process, used by the stop hook), and `--help`.

## Always-on setup

A skill governs only the runs that you launch. To cover `node --test` runs that the user launches in a terminal, install the shell integration and the stop hook.

### Shell integration

Add these lines to `~/.zshrc` or `~/.bashrc`:

```bash
# use the folder the skill is installed in: ~/.claude/skills (Claude Code), ~/.agents/skills (Codex,
# Antigravity CLI) or ~/.gemini/config/skills (Antigravity)
export TEST_ORPHAN_GUARD_DIR="$HOME/.claude/skills/test-orphan-guard"
source "$TEST_ORPHAN_GUARD_DIR/assets/shell-integration.sh"
```

This script defines a transparent `node` wrapper that routes `node --test ...` through the guard and passes other commands (`REPL`, `node script.js`) through unchanged. It also adds the aliases `gtest` (guard) and `reap-tests` (reaper).

To enable background cleanup that runs at most once per minute, set this variable before the `source` line:

```bash
export TEST_ORPHAN_GUARD_AUTOREAP=1   # set before the source line
```

Note for nvm and version managers: the wrapper resolves the real `node` binary once at shell start. If you run `nvm use` mid-session, re-source the file or open a new shell. The wrapper then points to the new binary. The reaper does not depend on this wrapper.

### Stop hook

Review `assets/claude-stop-hook.json` for a snippet that runs `reap-test-orphans.sh --quiet` when the agent finishes responding. The hook cleans any leaked processes even if you forget to wrap a run. It uses the conservative orphan and confirmed-runaway criteria, so it cannot stop an active run.

Install the snippet into `~/.claude/settings.json` for Claude Code. For Codex, add the same `Stop` entry in `~/.codex/hooks.json` and approve it in `/hooks`. For Antigravity, use this format in `~/.gemini/config/hooks.json`:

```json
{ "reap-test-orphans": { "Stop": [ { "command": "\"$HOME/.gemini/config/skills/test-orphan-guard/scripts/reap-test-orphans.sh\" --quiet >/dev/null; echo '{\"decision\":\"\"}'", "timeout": 15 } ] } }
```

## Operational gotchas

- **Enumerate with `pgrep`, not `ps -ax`.** In some sandboxed shells, `ps -ax` returns only a small subset of processes, while `pgrep -f` and `ps -p <pid>` still show all processes. Do not change `pgrep` to `ps -ax | grep`.
- **zsh does not word-split unquoted variables.** If you stop PIDs inline in zsh, `kill -TERM $pids` passes the whole list as one argument and fails with `"illegal pid"`. Use `kill -TERM ${=pids}` in zsh or use an array. The skill scripts use bash arrays.
- **Zombies (`STAT=Z`) cannot be stopped.** A zombie process is already dead and waits for its parent to reap it, so signals have no effect. To clear a zombie, stop or replace its parent. Leaked test processes are live running (`STAT=R`) orphans, not zombies.
- **Process-group signals reach orphans.** Orphaning changes `PPID`, not the process group, so the group signal from `guarded-test.sh` still reaches child processes that outlived the runner.

## Quick reference

```bash
# prevention: always wrap test runs
scripts/guarded-test.sh node --test
scripts/guarded-test.sh npm test

# cure: inspect, then clean
scripts/reap-test-orphans.sh --dry-run
scripts/reap-test-orphans.sh

# tune sensitivity (e.g. catch hangs sooner)
RUNAWAY_AGE_SECONDS=120 CPU_THRESHOLD=15 scripts/reap-test-orphans.sh
```
