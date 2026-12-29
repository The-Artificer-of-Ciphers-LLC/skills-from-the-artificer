# Memtrace in a bug run

Setup, calls, and fallback handling match a triage run: read `$ARTIFICER_DIR/commands/triage-review.d/memtrace.md`. Substitute "MAIN" for "source worktree", and record the note in `queue.json` as `memtrace_note`. Two triage rules do not apply here: `cleanup_worktrees` runs once at the end (`07-finish.md`), and `replay_history` is omitted.

**Quota:** If a quota file or message names an end time, compare it with `date +%s`. If that time has passed, Memtrace is available again; retry it.

If Memtrace is unavailable, use the fallback column in the main file. Omit fleet calls and re-indexing, and record which tool you used in the diagnosis.

## Fleet: other agents on the same branch
Rationale: two earlier runs rebuilt the same fixes because neither published its work.

| When | Call |
|---|---|
| Start of the run | `fleet_status`, then `fleet_branch_context({repo_id, agent_id, branch: "next"})`; mark any issue worked by a peer as `skipped` |
| Issue claimed, and when diagnosis names files | `fleet_publish_intent({repo_id, agent_id: "agent-<N>", branch: "next", intent: {"bug_fix": {"surface": "function"}}, assignment: "#<N>: <title>", touched: [<symbols and files>]})` |
| Fix is green | `fleet_record_episode` for the changed symbols |

- Always set `branch` to the base branch, never the issue branch, so agents on the same base see each other.
- Derive `agent_id` from the issue number; using the shared ID from `fleet_status` hides your agents from each other.
- An intent expires after 120 seconds, so "0 active agents" does not guarantee you are alone.
- If `active_conflicts` is non-empty, read what the peer is doing. For the same defect, mark `skipped`; for the same file, continue and expect a rebase.
- If `fleet_record_episode` returns Class C (conflicting changes to the same code), do not push. Follow `fleet_get_escalation`, and ask if the choice remains open.
- If an intent is refused, fix the next invalid field named in the error.

## After merges
```
index_directory({path: "<MAIN>", repo_id, incremental: true, branch: "next"})
```
Run this once for all merges in a round after `MAIN` `next` advances. Continue working, and call `check_job_status` before the next diagnosis needing the graph. Report whether the index is `completed`, `failed`, or running, and name the field that showed it.
