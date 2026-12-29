<!-- Part of /review-open-prs (commands/review-open-prs.md). Read this file in full when the run reaches this section. -->

### 9. Release queued fork CI
**[BLOCKING]** *Use the run IDs recorded in §1.6c. Skip this section if `pending == 0`. Run it only when the verdict has no findings or only Nits. After releasing, record `waiting-on-ci` and end this PR so the next look reads the finished CI.*

GitHub holds `pull_request` workflows from forks and first-time contributors at `action_required` until a maintainer releases them. Releasing is routine maintainer work, not a decision to escalate. Because releasing spends CI minutes on a contributor branch, gate it on the review outcome.

1. **Check the release gate.** Release CI only if §8's verdict contains **no findings above Nit** (no Blocker, Major, or Minor). Nit-only findings do not block release.

   **Withhold CI if any Blocker, Major, or Minor finding exists**, because the fix push re-triggers the full CI matrix. In that case, note in the review (*"CI runs left queued — release once the Blocker/Major/Minor findings are addressed"*). Stop here.
2. **Release each recorded run:**
   ```bash
   gh api --method POST repos/open-gsd/gsd-core/actions/runs/<run_id>/approve
   ```
   Re-run the §1.6b query to confirm `pending=0`.
3. **Do not poll.** Record `waiting-on-ci` and the released run IDs in the ledger, then end this PR. The next look re-runs §1.6a with latest-per-name deduplication on the completed CI.
4. **Attribute any red CI result** by reading the failing run logs once. A failure surfaced after release often originates on the base branch:
   - Compare the failing test's file against the PR's changed files. Zero overlap suggests base drift.
   - Run `git log --stat $(git merge-base origin/next HEAD)..origin/next` to inspect base commits since the PR forked. For a suspect commit, run `git show --stat <sha>` and `git show <sha> -- <path>` to spot deleted fixtures or removed symbols.
   - Read the assertion text before assigning blame. If it names a symbol, run `git log -w -L :<function>:<file> $(git merge-base origin/next HEAD)..origin/next`. This checks for base changes without whitespace noise.

   **A base-branch CI failure is independent of whether the PR's diff is sound. Never let one verdict substitute for the other.**

   Read §8's verdict before writing about the CI result, then follow the matching rule:

   - **If §8 found no findings:** Post no review because no verdict exists yet (hard rule 11). Record `waiting-on-ci` with `ci` = `red: base, <check>`, apply `needs-review: ci/failing` instead of `review: changes requested`, and report the failure, its cause, and what would clear it under `QUESTIONS FOR @trek-e`.
   - **If §8 found any finding (Blocker, Major, Minor, or Nit):** Keep the review verdict and `review: changes requested` unchanged. State the narrow fact (*"the red CI is base drift and not caused by your diff"*).

     **Restate the open findings immediately.** Add `needs-review: ci/failing` alongside, never instead of, the review label.

   **Whenever §8 carries any finding, never write or tell the maintainer:** "the diff is clean" or "no change is needed". Also never say "the remedy is a rebase", or imply that a rebase, a CI re-run, or a release fixes the PR. Scope any rebase note strictly to CI (*"a rebase clears the red shard; the N findings below are separate and still stand"*). Never report CI attribution without the finding count. Reporting that a PR with Blockers "just needs a rebase" is a critical failure.

   Verify that a base defect is still open before escalating it. If `next` already fixed the failure, the PR is simply behind `next`. (Rationale: on PR #2436, a clean test PR failed CI because `next` had deleted its golden fixtures.)
5. **Record the outcome.** Log the released run IDs, final per-name CI state, and PR-vs-base attribution in the ledger and report.
