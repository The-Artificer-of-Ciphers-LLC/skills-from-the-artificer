<!-- Part of /review-open-prs (commands/review-open-prs.md). Read this file in full when the run reaches this section. -->

### 0. Context anchoring
**[BLOCKING]**
0. **Save the PR's diff and head SHA** once with `gh pr diff $PR > <scratchpad>/pr-<PR>.diff`, and retain `headRefOid` from §1.4. If the head SHA changes during review, post nothing for the old head and restart from core step 2. If the head SHA changes a second time, record `blocked: head keeps moving` and end this PR. No review-fidelity guard requires arming. Decide once whether diff tools use this saved file or the fallback (*Whole diff or fallback* in the core file).
1. **Verify that a graph index covers this PR.** Complete the once-per-PR setup in *Memtrace first* (core file). If Memtrace is unavailable, verify that CodeGraph is indexed (`.codegraph/` at git toplevel, or `codegraph status`). If `$PR`'s changed paths are absent from both indexes, note that graph checks degrade to diff-only for those files. State this degradation in the review.
2. **Treat an empty graph result as an unexecuted check.**

   If an impact or caller query returns zero on a symbol that the diff plainly calls, the check did not run. The same rule applies to an index with no edges, and to a `find_cross_module_issues` result with zero issues and a `_graph_state` note. Never approve on an empty result. Query the other graph. Only if neither graph can answer, state in the review that it could not be measured.
3. **Detect Memtrace's silent-zero mode.** Inspect every Memtrace response payload, not only the call status. On quota exhaustion, a metered call returns success with a quota-error object, not a clean `get_impact`. Switch immediately to the fallback column of *Memtrace first* and continue reviewing this PR.
4. **Pass `repo_id` explicitly.** A shared `.memdb` can index multiple worktrees under different `repo_id` values. Pass the `repo_id` whose `branch` matches the PR checkout on every Memtrace call. Do not reuse a prior PR's `repo_id` or rely on inference.
