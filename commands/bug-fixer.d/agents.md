# Agents

You diagnose, decide, read diffs, and ship. Agents write code, review, and look up details. Because agents start without your context, the brief supplies everything they know.

| Work | `subagent_type` | `model` |
|---|---|---|
| Tests, fix, regeneration, rebase | `general-purpose` | `sonnet` |
| Review | `maintainer-reviewer` | `opus` |
| Lookups, long logs | `general-purpose` | `haiku` |

Always set `model`, because a call without it is denied. Do not start an agent for work you can finish in a few calls.

**Write the brief** into `SCRATCH/<N>/brief-<what>.md` and pass a one-line prompt naming it. Include:

1. `$ARTIFICER_DIR/claude-guards/agent-contract.md` copied verbatim, with `REGISTER-WITH-MEMTRACE: source_id=<what>-<N> repo_id=<id>` filled in. If Memtrace is unavailable, omit that line. Otherwise, also assign a unique fleet ID, `agent-<N>-<what>`, as required by the contract.
2. The absolute worktree path, the commit, and the rule that all work stays there. For file changes, include: "Change source only with the Edit tool. If a hook denies a call, do what it says, or stop and report it. Do not reword the command."
3. **TASKS** (numbered). For a fix, specify the file, function, postconditions, tests, and end commands with expected results. For a review, specify what to evaluate, not what you expect to find.
4. Prohibited actions: `npm test`, `node --test`, pushes, anything on GitHub, and other files.
5. **RETURN** (at most 30 lines). For a fix: commit, exit codes, `git status`, and anything not run. For a review: commit, findings with severity, `file:line`, concrete failure mode, and anything not checked.

Follow these rules:

- **One writer per worktree.** A reader may run beside it when reading a commit.
- Start independent agents in one message.
- Send follow-ups on the same work to the same agent via `SendMessage`. Start a new agent for new work.
- Do not wait for an agent, poll it, or ask it for status. It wakes you when finished.
- **Treat an agent report as a claim.** Before acting, read the diff or run the proving command. With Memtrace, `fleet_get_episode` with the ID in its first line must return `found: true`. With no diff, no ID, and no output, the work was not done.
