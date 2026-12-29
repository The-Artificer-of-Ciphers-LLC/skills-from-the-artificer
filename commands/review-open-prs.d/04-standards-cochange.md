<!-- Part of /review-open-prs (commands/review-open-prs.md). Read this file in full when the run reaches this section. -->

### 4A. Test-quality compliance (both tracks)
**[BLOCKING]**
Violations are findings:
- `RULESET.TESTS.no-source-grep=ESLint rule local/no-source-grep (eslint-rules/no-source-grep.cjs, wired in eslint.config.mjs, run by npm run lint and the CI "Lint — ESLint" step) rejects readFileSync of a source .cjs/.js/.ts path followed by .includes()/.match()/.startsWith()/.endsWith()/.indexOf()/.search(); CI hard-fail. Exemption: // allow-test-rule: <reason> with the #NNN on the SAME line`
  Never cite `scripts/lint-no-source-grep.cjs`. ADR-452 retired it and that path fails with `MODULE_NOT_FOUND`.
- `RULESET.TESTS.boundary-coverage=tests MUST exercise inputs at and near the threshold/limit, not only trivial-fit and trivial-overflow; pick inputs where N ∈ {limit-1, limit, limit+1}`
- `RULESET.TESTS.no-timing-assertion=do not assert on wall-clock elapsed time; use clock-seam pattern with node:test mock.timers`
- `RULESET.TESTS.property-based-testing=modules implementing parsing / transformation / budget-limit / bijective contracts must include at least one fast-check (fc) property test`
- `RULESET.TESTS.delete-bad-tests=pass-always / vacuous-truth / source-grep / elapsed-time / real-race tests are DELETED and replaced with compliant tests in the same PR`
- `RULESET.TESTS.mutation-score=Stryker runs incremental (--since origin/next); default threshold 80% killed/total; surviving mutants block merge` — Read the score from the PR's CI. Never run Stryker or a mutant here (hard rule 10).

**Quality pass:** If the PR adds symbols, run one `find_dead_code` call (fallback: `codegraph callers` on each added symbol). An added symbol with zero callers (excluding exports, entry points, and tests) is a dead-code finding. Report it as graph reachability, not a grep. Flag changed functions whose complexity exceeds the repository's lint config, and cite the lint rule rather than a manually computed band.

### 4B. CONTEXT.md standards conformance (both tracks)
**[BLOCKING]**
Grep `CONTEXT.md` for every predicate class the diff touches, and cite verbatim. Cross-check against `docs/adr/` and the §2 `recall_decision` result. A convention violation missed by grep is still a finding. Per §2, an empty or unavailable result means the check found nothing or never ran, not that nothing governs the code. A PR must not rename variables unless the linked issue explicitly requires it.

**Unwritten house style:** A file differing from its neighbors' idioms (arrow vs. function, `await` vs. `.then`, early return vs. nested) is at most a **Nit**. Cite the neighboring code. Never treat style differences alone as a Blocker.

### 4C. Completeness / co-change gate (both tracks)
**[BLOCKING]** *Detects missing companion updates.*
Run `get_cochange_context` on the changed source files that are central to the PR, three at most. Fallback for each changed file: `git log origin/next --since=1.year --format=%H -- <file> | xargs -n1 git show --format= --name-only | sort | uniq -c | sort -rn | head`. Historical same-commit coupling reveals behavioral dependencies without call edges. Flag any historically co-changed file absent from the diff as a candidate missing update. Priority suspects for this repository: `docs/INVENTORY.md` and manifest regeneration when `src/`, `references/`, or `workflows/` change. Other suspects include `CONTEXT.md` glossary on module changes, `.changeset/*` on user-facing diffs, and parallel surfaces for shared constants or parsers.
