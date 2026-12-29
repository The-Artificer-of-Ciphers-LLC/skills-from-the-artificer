<!-- Part of /review-open-prs (commands/review-open-prs.md). Read this file in full when the run reaches this section. -->

### 3B. Feature / Enhancement Track
**[BLOCKING]**
**Execute every numbered step below in order on every feature or enhancement PR, regardless of diff size. Steps 4 through 8 require real `Skill` or subagent calls cited in §8's Review-passes ledger. Run both `/code-review` and the Deterministic Review Pass (§3D). Neither replaces the other or any other step. Per hard rule 9, never skip, shorten, or replace any step with manual reading. An unrun step blocks the verdict.**

1. **ADR Gate:** Features require an ADR under `docs/adr/`. Enhancements require grep validation of existing ADRs. Verify that the ADR governs the changed module or surface and is not superseded in `docs/adr/`. Cross-check against the §2 `recall_decision` result.
2. **Documentation Gate:** Evaluate documentation against Diátaxis style (`/writing-documentation-with-diataxis`). Missing documentation is a hard blocker.
3. **Functional validation:** Extract every promised feature into a checklist. Exercise each item in the worktree using the built CLI or hook against a scratchpad fixture. Hard rule 10: never run tests.
   If an item is a flow, trace it with `list_processes` and `get_process_flow` in call-chain order. Fallback: `codegraph callees` from its entry point. A feature whose new code sits on no traced process, or leaves the old path wired as the reachable one, is incomplete.
4. `/qa-test-architect` — Analyze coverage strategy and assert property-based or boundary coverage.
5. `/security-review`
6. **Isolated adversarial pass** (fresh subagent, as in §3A.9).
7. `/code-review` — Run `/code-review`, then run **the Deterministic Review Pass** (§3D), identical to §3A.7.
8. `/rubber-duck` and `/skills-from-the-artificer` — Trace the implementation. Invoke `/codebase-design` and the Artificer Laws via a real `/skills-from-the-artificer` `Skill` call (`args` = the PR's one-sentence design + changed files/symbols + `preset: design-review`). Cite its `## Laws that apply` block in the review body.
