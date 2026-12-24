# Memtrace in a bug run

Set-up, the calls and what to do when one does not answer are the same as in a triage run: read `$ARTIFICER_DIR/commands/triage-review.d/memtrace.md`. Read "MAIN" for "source worktree", and write the note into `queue.json` as
`memtrace_note`. Two of its rules do not hold here: `cleanup_worktrees` runs once at the end (`07-finish.md`), and `replay_history` stays out.

**Quota.** When a quota file or message names an end time, compare it with `date +%s`. Past → Memtrace is back. Try it.

When Memtrace is unavailable, the fallback column in the main file is the whole answer. Leave out the fleet and the re-index, and write in the diagnosis which tool you used.

## Fleet: other agents on the same branch
Two runs once rebuilt the same fixes because neither had said what it was doing.

| When | Call |
|---|---|
| start of the run | `fleet_status`, then `fleet_branch_context({repo_id, agent_id, branch: "next"})`. An issue that a peer is working on → `skipped`. |
| an issue is claimed, and again when the diagnosis names the files | `fleet_publish_intent({repo_id, agent_id: "agent-<N>", branch: "next", intent: {"bug_fix": {"surface": "function"}}, assignment: "#<N>: <title>", touched: [<symbols and files>]})` |
| before taking the next number in a shared list (ADR, a section in `docs/FEATURES.md`) | `fleet_acquire_lease({repo_id, agent_id, scope: ["<file>::number"], ttl_seconds: 1800})`, then `fleet_release_lease` |
| the fix is green | `fleet_record_episode` for the changed symbols |

- `branch` is always the base, never the issue's branch: another branch is another room with nobody in it.
- `agent_id` comes from the issue number. The id from `fleet_status` is shared by all your agents, so they could not see each other.
- An intent ends after 120 seconds. "0 active agents" does not mean that you are alone.
- `active_conflicts` not empty → read what the peer does. Same defect → `skipped`. Same file → go on, and expect a rebase.
- Class C from `fleet_record_episode` (the same code changed in opposite ways) → do not push. Follow `fleet_get_escalation`; when it leaves the choice open, ask.
- An intent that is refused names the next wrong field in its error. Correct it.

## After merges
```
index_directory({path: "<MAIN>", repo_id, incremental: true, branch: "next"})
```
Once for all merges of a round, after MAIN's `next` moved forward. Go on working; look at `check_job_status` before the next diagnosis that needs the graph. An index is `completed`, `failed` or running: say which, and which field told
you.
