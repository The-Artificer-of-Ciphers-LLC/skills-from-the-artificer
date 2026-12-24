# Agents

You diagnose, decide, read the diffs and ship. Agents write code, review and look things up. They start without your context, so the brief is all they know.

| Work | `subagent_type` | `model` |
|---|---|---|
| tests, fix, regeneration, rebase | `general-purpose` | `sonnet` |
| review | `maintainer-reviewer` | `opus` |
| lookups, long logs | `general-purpose` | `haiku` |

Always set `model`; a call without it is denied. No agent for something you can do in a few calls.

**The brief** goes into `SCRATCH/<N>/brief-<what>.md`; the prompt is one line that names it. It holds:

1. `$ARTIFICER_DIR/claude-guards/agent-contract.md`, copied word for word, with its `REGISTER-WITH-MEMTRACE: source_id=<what>-<N> repo_id=<id>` line filled in. Memtrace unavailable → leave that line out.
   Otherwise also give it its own fleet id, `agent-<N>-<what>`: the contract asks for it.
2. The worktree (absolute path), the commit, and that all work stays there. If it changes files: "Change source only with the Edit tool. If a hook denies a call, do what it says, or stop and report it. Do not reword the command."
3. **TASKS**, numbered. For a fix: which file and function, what must be true afterwards, which tests, and the commands to run at the end with the result they must have. For a review: what to judge, not what you expect it to find.
4. What it must not do: tests with `npm test` or `node --test`, pushes, anything on GitHub, other files.
5. **RETURN**: at most 30 lines. For a fix: commit, exit codes, `git status`, what was not run. For a review: commit, findings with severity, `file:line` and a concrete way it goes wrong, what was not checked.

Then:

- **One writer per worktree.** A reader beside it is fine when it reads a commit.
- Independent agents start in one message.
- A follow-up on the same piece goes to the same agent (`SendMessage`); it still has the context. Something new gets a new agent.
- Do not wait for one, and do not ask it how it is going. It wakes you.
- **Its report is a claim.** Before you act: read the diff, or run the one command that proves the point. With Memtrace, `fleet_get_episode` with the id in its first line must answer `found: true`. No diff, no id, no
  output → the work was not done.
