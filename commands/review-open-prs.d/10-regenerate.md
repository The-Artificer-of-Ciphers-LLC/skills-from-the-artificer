<!-- Part of /review-open-prs (commands/review-open-prs.md). Read this file in full when the run reaches this section. -->

### 10. Regenerate conflicted generated files
**[BLOCKING]** *Owner ruling 2026-12-23. Run by the session that started the queue, once, after `RUN: done`. Never by a per-PR
session: `review-no-author-guard.cjs` denies commit, push and `gsd-test` there, and that stays so. Skip it with `--dry-run`.*

`next` moves faster than authors can regenerate files, so a PR can go through review after review without its code being read.
When **only generated files** conflict, this step merges `next` into the PR's branch, regenerates those files, tests the
result with `gsd-test`, and pushes it. It never changes a file that a person wrote.

1. **Pick the PRs.** From the PRs of this run, keep each one that meets all of these, read live:
   - It is open, and `gh pr view <PR> --json mergeable,maintainerCanModify,headRefName,headRefOid,headRepository,headRepositoryOwner`
     gives `CONFLICTING` and `maintainerCanModify: true`.
   - `git merge-tree --write-tree --name-only origin/next <head sha>`, after a fresh fetch of both, names only generated files. A file is
     generated when a script on `next` rewrites it with `--write` and proves it with `--check` (`npm run lint:generated-sync` lists most of
     them; `scripts/benchmark-compact-content.cjs` owns `tests/fixtures/compact-content-benchmark-baseline.json`). A file that is only partly
     generated counts only when the conflict is inside its generated part. When in doubt, it is not generated.
   - The PR itself does not change `scripts/`, `package.json`, a lockfile, `.npmrc` or a `tsconfig*.json`
     (`git diff --name-only origin/next...<head sha>`). Regenerating would run those files on the maintainer's machine.
   - You have read the PR's whole code diff and nothing in it would, when a generator loads it, start a process, use the network, read
     credentials, or write outside the worktree. This is a safety check, not a review.

   Every other conflicting PR stays with its author. List it in the report with the condition it failed.
2. **Merge and regenerate**, one PR at a time, in a worktree inside the gsd-core checkout:
   ```bash
   git -C <gsd-core checkout> fetch origin next "+refs/pull/<PR>/head:refs/review/<PR>"
   git -C <gsd-core checkout> worktree add --force --detach <gsd-core checkout>/.claude/worktrees/regen-<PR> refs/review/<PR>
   git -C <worktree> merge --no-ff --no-commit origin/next
   ```
   - The conflicted files must be the ones from item 1. Any other → `git merge --abort` and leave the PR to its author.
   - Take `next`'s side of each (`git checkout --theirs -- <file>`), link the checkout's `node_modules` into the worktree (never install the
     PR's dependencies), run `npm run build:lib`, then run each file's own generator with `--write`.
   - Run `npm run lint:generated-sync` and `npm run benchmark:compact-content`. If either names another generated file, regenerate that one
     too. If something else fails, abort and report it.
   - Remove the `node_modules` link. Stage by path, never with `git add -A`. Beyond what git merged by itself only generated files may differ:
     compare the commit with `git merge-tree --write-tree HEAD^1 HEAD^2`. Commit as `chore: merge next and regenerate <files>`, and never rebase, squash or amend the
     author's commits.
3. **Test it.** Follow the `gsd-test-verify` skill for this exact commit, from this worktree, with `--bench` set to the idle bench and
   without `--base`. This is the one place in this command where tests run, because here the maintainer is the one pushing. Start it
   detached (`nohup … > <log> 2>&1 &`; the poll guard denies `run_in_background` for the run itself), and wait for the log's verdict line with a
   background `until` loop. Hard rule 3 does not apply to this run. PRs may be tested side by side, one per idle bench. Read the last-line verdict:
   - `passed` → item 4.
   - `failed` → do not push. Report the failing tests, and whether they fail because of the PR's own change or the merge. Never fix the PR's code.
   - `infra_error` or `reaped` → do not push. Report the verdict line verbatim and end this section for the remaining PRs too.
4. **Push it**, with every value typed out, from the worktree:
   ```bash
   cd <worktree> && GIT_TERMINAL_PROMPT=0 git push https://github.com/<head owner>/<head repo>.git HEAD:refs/heads/<head branch>
   ```
   Never with `--force`. A rejected push means the author pushed in the meantime: theirs wins, so drop the work and report it. A denial from a
   guard is final: no override token, no second form of the command. If `next` moved and the PR conflicts again, report that; do
   not start over for this PR in this run.
5. **Tell the author**, in one comment that opens with `AI-assisted review by @trek-e.`: `next` was merged into their branch, which files were
   regenerated, the commit, that `gsd-test` passed on it, and that they need to pull before their next commit. If their code has not been
   reviewed yet, say so. If the PR body has a `## Self-test report`, add that its `head_sha` now names their previous commit, so the advisory
   `Self-test report` check is red because of this push and needs nothing from them until they push again.
6. **Clean up.** Remove the worktree and `refs/review/<PR>`, whatever the outcome. §11 catches one that was missed.
7. **Review what was pushed.** After the last PR, run `run-queue.cjs run <the pushed PRs>` once. The head changed, so each gets the
   review the conflict held back. Leave the ledger to that review. Do not run this section again after it.

The merge commit is the maintainer's, so it does not count as author activity for the stale clock (§1.8). It is not an approval either:
the findings, the CI release (§9) and the merge conditions (§9B) are the same as for any other head.

Report each PR as `regenerated and pushed <sha>`, `left to the author: <condition>`, `tests failed: <tests>` or `not pushed: <reason>`.
