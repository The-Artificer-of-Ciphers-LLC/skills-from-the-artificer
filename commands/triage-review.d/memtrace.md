# Memtrace in a triage run

Read once, when Memtrace is first needed. Agents read it too. Reach it only through its MCP tools: never the `memtrace` command, its local ports or its processes, and never restart,
stop or reset it. Questions about a tool: `ask_docs` or `search_docs`, not a guess.

## Set-up, once per run
1. `list_indexed_repositories`. Several entries can share this repo's path, one per worktree. Take the one on `next` and **pass its `repo_id` on every call**, also in
   every agent brief. Without it a call can land on another worktree's code.
2. `_meta.anchor_source: git_root` with a `workspace_root` you did not expect means the session is bound to the wrong store. "Nothing found" from it means nothing. Do not index into it.
   Treat Memtrace as unavailable and say so in the summary.
3. Compare `graph_head_sha` with `git rev-parse origin/next`. Behind, or no entry for the source worktree in `list_worktrees`: run
   `index_directory({path: "<source worktree>", repo_id, incremental: true, skip_embed: true})` once. Do not wait for its job; check `list_worktrees` later. Reindexing needs no permission.
4. Is the decision store filled? `recall_decision({query: "planning semantic model single owner milestone identity"})` should return ADR-3180. If not, its silence proves nothing: read
   `docs/adr/`, `CONTEXT.md` and `.out-of-scope/`.
5. Note the outcome in `00-run.json` as `memtrace_note`.

## Calls
| Call | Mind |
|---|---|
| `find_code({repo_id, query, worktree})` | The only lookup that takes `worktree`. |
| `find_symbol` | Exact names. Can miss code newer than the index. |
| `get_source_window` | Absolute path. |
| `get_symbol_context`, `get_impact`, `get_cochange_context`, `get_evolution`, `get_timeline` | **Heavy: one per turn, never two in a batch.** Pass `branch`: the one that holds the data, named in `get_repository_stats` → `scope_hint`. `get_cochange_context` needs `target`. |
| `recall_decision({query})` | The parameter is `query`. It is the only source of a `decision_id`. |
| `verify_intent({decision_id})`, `get_arc({decision_id})` | For a decision that covers the symptom, before calling it a defect. |
| `governing_rules({repo_id, file_path})` | A lookup by file. |
| `review_github_pr` | Only with `post: false`. |

Not in a triage run: `replay_history` (it blocks for up to 30 minutes; use git for history), `delete_repository`, and the `cleanup_*` tools.

## When a call does not answer
| Answer | Do |
|---|---|
| `graph lane busy`, `wait_budget_spent`, "exceeded its deadline" | Wait 30 seconds, retry the same call, at most 3 attempts. Then the fallback. |
| Not found, empty, risk `UNKNOWN`, zero callers | The graph may not have the symbol. Check with CodeGraph. Never write "no callers" from this. |
| `indexing_incomplete`, `branch_scope_mismatch` | Pass the `branch` it names. The data is there; do not reindex for this. |
| `unavailable` from a decision tool | That check did not run. It is not "no decision recorded". |
| Quota message, or failure to connect twice | Memtrace is unavailable for the rest of the run. Tell running agents. |

Write what the tool returned, word for word. "Stuck", "hung", "stale" and "out of quota" are conclusions: use them only with the field or message that says so.
