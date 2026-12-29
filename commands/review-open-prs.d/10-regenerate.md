<!-- Part of /review-open-prs (commands/review-open-prs.md). Read this file in full when the run reaches this section. -->

### 10. Regenerate conflicted generated files
**[BLOCKING]** *Owner ruling: run once by the queue-starting session after `RUN: done`, never by a per-PR session (`review-no-author-guard.cjs` denies commit, push, and `gsd-test` there). Skip with `--dry-run`.*

When **only generated files** conflict with `next`, this step merges `next` into the PR branch, regenerates those files, tests with `gsd-test`, and pushes. Never modify any human-authored file.

1. **Select eligible PRs.** From the PRs of this run, keep each open PR that satisfies all live checks below:
   - `gh pr view <PR> --json mergeable,maintainerCanModify,headRefName,headRefOid,headRepository,headRepositoryOwner` returns `CONFLICTING` and `maintainerCanModify: true`.
   - `git merge-tree --write-tree --name-only origin/next <head sha>` (after fetching both) lists only generated files. A file is generated if a script on `next` rewrites it with `--write` and verifies it with `--check` (for example, `npm run lint:generated-sync` or `scripts/benchmark-compact-content.cjs` for `tests/fixtures/compact-content-benchmark-baseline.json`). Partially generated files qualify only if the conflict lies inside the generated section. When in doubt, treat the file as not generated.
   - `git diff --name-only origin/next...<head sha>` touches no `scripts/`, `package.json`, lockfile, `.npmrc`, or `tsconfig*.json`.
   - You read the PR's full code diff. You confirmed nothing executed during generation can spawn processes, use the network, read credentials, or write outside the worktree.

   Leave all other conflicting PRs to their authors, and list each in the report with the failed condition.
2. **Merge and regenerate** one PR at a time in a worktree inside the `gsd-core` checkout:
   ```bash
   git -C <gsd-core checkout> fetch origin next "+refs/pull/<PR>/head:refs/review/<PR>"
   git -C <gsd-core checkout> worktree add --force --detach <gsd-core checkout>/.claude/worktrees/regen-<PR> refs/review/<PR>
   git -C <worktree> merge --no-ff --no-commit origin/next
   ```
   - Verify the conflicted files match item 1. If any other file conflicts, run `git merge --abort` and leave the PR to its author.
   - Take `next`'s version of each conflicted file (`git checkout --theirs -- <file>`), and symlink the checkout's `node_modules` into the worktree. Never install PR dependencies. Run `npm run build:lib`, and run each file's generator with `--write`.
   - Run `npm run lint:generated-sync` and `npm run benchmark:compact-content`. Regenerate any additional generated file they flag. Abort and report on any other failure.
   - Remove the `node_modules` symlink, and stage by explicit path (never `git add -A`). Commit as `chore: merge next and regenerate <files>`. Compare the commit with `git merge-tree --write-tree HEAD^1 HEAD^2` to verify that only generated files differ beyond the auto-merge. Never rebase, squash, or amend author commits.
3. **Test the merge commit.** Follow `gsd-test-verify` from this worktree using an idle `--bench` without `--base`.
   This step runs tests because the maintainer pushes this commit. Hard rule 3 does not apply to this run. Start detached (`nohup … > <log> 2>&1 &`), because `run_in_background` is denied for the test run. Wait for the verdict line with a background `until` loop. PRs may test in parallel on separate idle benches. Check the last-line verdict:
   - `passed`: proceed to item 4.
   - `failed`: do not push. Report the failing tests and whether the PR or the merge caused them. Never fix PR code.
   - `infra_error` or `reaped`: do not push. Report the verdict verbatim and stop this section for all remaining PRs.
4. **Push from the worktree** with literal values:
   ```bash
   cd <worktree> && GIT_TERMINAL_PROMPT=0 git push https://github.com/<head owner>/<head repo>.git HEAD:refs/heads/<head branch>
   ```
   Never use `--force`. If rejected because the author pushed, drop the work and report it. A guard denial is final. Use no override token or alternate command. If `next` moved and the PR conflicts again, report it without retrying.
5. **Notify the author** in one comment opening with `AI-assisted review by @trek-e.`:

   State that `next` was merged, and list regenerated files and the commit SHA. Confirm `gsd-test` passed, and ask them to pull before their next commit. Note if their code is unreviewed yet. If the PR body has `## Self-test report`, explain that `head_sha` now points to their prior commit. The red advisory check requires no action until their next push.
6. **Clean up** the worktree and `refs/review/<PR>` regardless of outcome (§11 catches any missed items).
7. **Review pushed PRs.** After the last PR, run `run-queue.cjs run <the pushed PRs>` once so each updated head receives its full review. Leave the ledger to that review. Do not run §10 again afterward.

This maintainer merge commit does not count as author activity for the §1.8 stale clock. It also does not waive findings, §9 CI release, or §9B merge gates.

Report each PR as `regenerated and pushed <sha>`, `left to the author: <condition>`, `tests failed: <tests>`, or `not pushed: <reason>`.
