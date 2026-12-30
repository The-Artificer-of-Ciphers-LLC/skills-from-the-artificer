# Memtrace in a triage run

Read this file once when Memtrace is first needed; subagents read it too. Access Memtrace only through its MCP tools. Never use the `memtrace` CLI, local ports, or processes, and never restart, stop, or reset it. Use `ask_docs` or `search_docs` for tool questions instead of guessing.

## Setup, once per run
1. Call `list_indexed_repositories`. Multiple entries can share this repo path for different worktrees. Select the `next` entry and pass its `repo_id` on every call and brief.
2. If `_meta.anchor_source: git_root` shows an unexpected `workspace_root`, the session is bound to the wrong store. Do not index into it or trust "nothing found" results; treat Memtrace as unavailable and note this in the summary.
3. Compare `graph_head_sha` with `git rev-parse origin/next`. If it is behind or `list_worktrees` lacks the source worktree, run `index_directory({path: "<source worktree>", repo_id, incremental: true, skip_embed: true})` once. Do not wait for the job; check `list_worktrees` later. Reindexing requires no permission.
4. Verify the decision store by calling `recall_decision({query: "planning semantic model single owner milestone identity"})`, which should return ADR-3180. If it does not, read `docs/adr/`, `CONTEXT.md`, and `.out-of-scope/` directly.
5. Record the setup outcome in `00-run.json` under `memtrace_note`.

## Calls
| Call | Mind |
|---|---|
| `find_code({repo_id, query, worktree})` | The only lookup that accepts `worktree`. |
| `find_symbol` | Exact names; can miss code newer than the index. |
| `get_source_window` | Requires an absolute path. |
| `get_symbol_context`, `get_impact`, `get_cochange_context`, `get_evolution`, `get_timeline` | Heavy calls: run one per turn, never two in one batch. Pass `branch` from `get_repository_stats` → `scope_hint`. `get_cochange_context` requires `target`. |
| `recall_decision({query})` | Takes `query`; it is the only source of a `decision_id`. |
| `verify_intent({decision_id})`, `get_arc({decision_id})` | Check any decision covering the symptom before classifying it as a defect. |
| `governing_rules({repo_id, file_path})` | Lookup by file path. |
| `review_github_pr` | Pass `post: false` only. |

Do not use `replay_history`, `delete_repository`, or `cleanup_*` in a triage run. Use git for history instead of `replay_history`, which blocks up to 30 minutes.

## When a call does not answer
| Answer | Do |
|---|---|
| `graph lane busy`, `wait_budget_spent`, or "exceeded its deadline" | Wait 30 seconds and retry the same call, at most 3 attempts in total. Then use the fallback. |
| Not found, empty, risk `UNKNOWN`, or zero callers | The graph may lack the symbol; verify with CodeGraph and never claim "no callers" from this alone. |
| `indexing_incomplete` or `branch_scope_mismatch` | Pass the `branch` named in the error; do not reindex. |
| `unavailable` from a decision tool | That check did not run; do not treat it as "no decision recorded". |
| Quota message, or two connection failures | Treat Memtrace as unavailable for the rest of the run and notify running agents. |

Quote what the tool returned verbatim. Use "stuck", "hung", "stale", or "out of quota" only when citing the exact field or message that states it.
