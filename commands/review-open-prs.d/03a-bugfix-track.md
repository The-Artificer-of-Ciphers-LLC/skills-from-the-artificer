<!-- Part of /review-open-prs (commands/review-open-prs.md). Read this file in full when the run reaches this section. -->

### 3A. Bug-Fix Track
**[BLOCKING]**
**Execute every numbered step below in order on every bug-fix PR, regardless of diff size. Steps 5 through 9 require real `Skill` or subagent calls cited in §8's Review-passes ledger. Run both `/code-review` and the Deterministic Review Pass (§3D). Neither replaces the other or any other step. Per hard rule 9, never skip, shorten, or replace any step with manual reading. An unrun step blocks the verdict.**

1. `/diagnose` — Reproduce the defect by running the CLI or hook against a scratchpad fixture (hard rule 10). If it cannot be triggered directly, trace it in code. State which method you used.
2. `/root-cause-analysis` — Identify the true root cause, compare it against the PR, and use the blast radius from §1.11.
   - **Prove the fix site is on the failing path.** Run `find_dependency_path` from the entry point to the modified symbol. (Fallback: walk `codegraph callers` up from that symbol.) **No path is a Blocker**, because the diff cannot reach the reported symptom. If the symptom names a flow, trace it with `get_process_flow`. (Fallback: `codegraph callees` from the entry point.) Identify which step contains the diff.
3. **Anti-paper-over gate:** Reject the PR if the diff special-cases input, swallows errors, or modifies only presentation layers. The fix must correct the root cause.
   - **Check for repeat fixes.** Run `get_timeline` on the fixed symbol with its `file_path` (fallback: `git log -L :<function>:<file>`, or `git log -p --follow -- <file>` when `-L` cannot find the function, on `origin/next`). Repeated patches or patch-revert-patch cycles in the same region indicate earlier symptom-only fixes. Ignore whitespace-only changes. Measure churn with `git log --since=90.days --format= --name-only -- <file> | wc -l`. A fix in a high-churn file must hold in unstable code, where passing CI is a weaker signal.
4. *(Retired 2026-10-31: running the new test against the base. Judge by reading whether the test would fail without the fix.)*
5. `/qa-test-architect` — Evaluate boundary and architectural quality.
6. `/skills-from-the-artificer` — Invoke this `Skill` with `args` containing the one-sentence root cause, changed files/symbols, and `preset: bugfix-review`. Cite the returned `## Laws that apply` block in the review body. Take law names from the collection of 27 laws, not from memory.
7. `/code-review` — Run `/code-review`, then run **the Deterministic Review Pass** (§3D). Section 3D is mandatory and provides the graph-backed checks that a diff-only reviewer cannot produce.
8. `/security-review`
9. **Isolated adversarial pass:** Spawn a fresh reviewer subagent that authored no changes and has no prior context to review independently. (This satisfies the requirement for at least one isolated reviewer pass.)
