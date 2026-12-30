# Step 6: record denied requests in `.out-of-scope/`

Record every denial from this run in `.out-of-scope/` on `next` in one PR that this session merges. If a denial stays in a closed issue, future runs miss it. The request is then re-argued.

- If nothing was denied, write `{"entries":[]}` to `40-oos-queue.json` and finish this step.
- Under `--dry-run`, list the entries in the summary and write `{"entries":[]}`.

1. **Worktree and branch.** Run `git fetch origin next`. In a separate call, run `git worktree add -b docs/<lowest issue>-out-of-scope-<slug> <main checkout>/.claude/worktrees/triage-kb-<lowest issue> origin/next`. Write the absolute `worktree` path and `branch` to `40-oos-queue.json` immediately so cleanup can remove them.
2. **Write the entries.** Read a neighboring file first and match its format. Verify every symbol, path, and ruling against `30-decisions.json` and the source.
   ```markdown
   # <Title of the rejected capability>

   **Source:** [#<issue>](https://github.com/<owner>/<repo>/issues/<issue>)
   **Decision:** wontfix: <one clause>
   **Date:** <YYYY-MM-DD>

   ## Proposal summary
   ## Why GSD does not own this
   ## What this does NOT cover
   ## Re-open criteria
   ## Related
   ```
   In *What this does NOT cover*, name nearby requests that remain welcome so future keyword matches do not deny unreviewed requests. In *Re-open criteria*, state verifiable conditions.
3. **Commit** the files with the message `docs(#<issue>): record <thing> as out-of-scope`. Ensure `git diff --name-only origin/next...HEAD` lists only `.out-of-scope/*.md`.
4. **Run checks** in that worktree after `npm ci` and `npm run build`:
   - `npm run lint:ci` exits 0
   - `GITHUB_BASE_REF=next node scripts/changeset/lint.cjs` prints `ok_no_user_facing_changes`
   - `GITHUB_BASE_REF=next node scripts/lint-docs-required.cjs` prints `ok_no_triggering_fragments`

   Without `GITHUB_BASE_REF`, the last two scripts pass without inspecting the diff. Do not run tests or review passes because push and PR gates exempt `.out-of-scope/*.md`-only diffs. Never add an override token; if a gate denies this diff, ask the maintainer and quote the denial.
5. **Open the PR** against `next` using `--body-file` with the commit message as the title. Start the body with ``<!-- pr-template-exempt: doc-only — adds `.out-of-scope/` knowledge-base document(s). No code, no runtime-loaded text, no behavior change. -->``, state what was denied, and include the check results.
   - For an issue closed in this run, write `Closes #N`.
   - For an issue that must stay open (partially approved), write `Refs #N`. GitHub ignores negation, so never place any form of close, fix, or resolve before `#N`. Verify that `gh pr view <PR> --json closingIssuesReferences` does not list it.

   Write the PR number into each entry's `pr` field.
6. **Merge the PR.** Do not ask before merging. Watch checks in the background with `gh pr checks <PR> --repo … --watch --interval 30`:
   - If all checks pass or skip, run `gh pr merge <PR> --repo …`. Because `next` uses a merge queue, omit `--admin` and `--delete-branch`.
   - If a check fails, read its log, fix the entry, and push. If the failure is outside this diff, ask the maintainer and quote the log line.
   - Report the PR as "queued" while in the queue, and "merged" only after `gh pr view <PR> --json state` returns `MERGED`.
7. **After merging.** Verify that issues meant to stay open remain open. Reopen any closed by mistake with a one-line explanation. Update local `next`: in a checkout on `next`, run `git merge --ff-only origin/next`; otherwise run `git fetch origin next:next`. Leave the worktree and branch for step 8.

While the PR is in the merge queue, continue with step 7 of the command. Run step 8 after the PR merges.
