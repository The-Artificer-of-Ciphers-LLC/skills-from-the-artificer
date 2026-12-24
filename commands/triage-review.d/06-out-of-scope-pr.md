# Step 6: record denied requests in `.out-of-scope/`

Every denial from this run goes into `.out-of-scope/` on `next`, in one PR that this session merges. A denial that lives only in a closed issue is not found next time, and
the same request is argued again.

- Nothing denied: write `{"entries":[]}` to `40-oos-queue.json`. That completes the step.
- `--dry-run`: list the entries in the summary, then write `{"entries":[]}`.

1. **Worktree and branch.** `git fetch origin next`, then in a separate call
   `git worktree add -b docs/<lowest issue>-out-of-scope-<slug> <main checkout>/.claude/worktrees/triage-kb-<lowest issue> origin/next`.
   Write the `worktree` (absolute path) and `branch` to `40-oos-queue.json` at once: cleanup removes only what is recorded there.
2. **Write the entries.** Read a neighbouring file first and match it. Check every symbol, path and ruling the entry names against `30-decisions.json` and the source.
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
   *What this does NOT cover* names nearby requests that are still welcome. Without it, a later keyword match denies something nobody ruled on.
   *Re-open criteria* are conditions someone can check.
3. **Commit** as `docs(#<issue>): record <thing> as out-of-scope`. `git diff --name-only origin/next...HEAD` may show `.out-of-scope/*.md` and nothing else.
4. **Check** in that worktree, after `npm ci` and `npm run build`:
   - `npm run lint:ci` exits 0
   - `GITHUB_BASE_REF=next node scripts/changeset/lint.cjs` says `ok_no_user_facing_changes`
   - `GITHUB_BASE_REF=next node scripts/lint-docs-required.cjs` says `ok_no_triggering_fragments`

   Without `GITHUB_BASE_REF` the last two pass without looking. No test run and no review pass: the push and PR gates exempt a diff of only `.out-of-scope/*.md`. Never add an override
   token. A gate that denies such a diff is a defect in the gate: ask the maintainer, with the denial quoted.
5. **Open the PR** against `next` with `--body-file`. Title as the commit. The body starts with
   ``<!-- pr-template-exempt: doc-only — adds `.out-of-scope/` knowledge-base document(s). No code, no runtime-loaded text, no behavior change. -->``, says what was denied, and gives the check results.
   - Issue closed in this run: `Closes #N`.
   - Issue that must **stay open** (part approved): `Refs #N`. GitHub ignores negation, so no form of close, fix or resolve may stand before `#N` anywhere in the text. Check that
     `gh pr view <PR> --json closingIssuesReferences` does not list it.

   Write the PR number into each entry's `pr`.
6. **Merge it.** This is part of the command; do not ask. Watch the checks in the background (`gh pr checks <PR> --repo … --watch --interval 30`), then:
   - All passed or skipped → `gh pr merge <PR> --repo …`. `next` has a merge queue, so no `--admin` and no `--delete-branch`.
   - A check fails → read its log, fix the entry, push. A failure outside this diff is put to the maintainer with the log line.
   - Say "queued" while it is queued, and "merged" only when `gh pr view <PR> --json state` says `MERGED`.
7. **Afterwards.** Issues that had to stay open are still open; reopen one that was closed by mistake, with one line of explanation. Bring the local `next` up to date: in the checkout that has
   `next`, `git merge --ff-only origin/next`; if no checkout has it, `git fetch origin next:next`. Leave the worktree and branch to step 8.

While the PR is in the queue, go on with step 7 of the command. Step 8 comes after the merge.
