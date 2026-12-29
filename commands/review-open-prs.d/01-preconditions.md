<!-- Part of /review-open-prs (commands/review-open-prs.md). Read this file in full when the run reaches this section. -->

### 1. Preconditions
**[BLOCKING]**
1. **Check base state without rebasing or pushing.** Fetch `origin/next`. If the PR branch is behind, record the commit count and check for conflicts with `git merge-tree`. Because `next` uses a merge queue, being behind is never a finding, a blocker, or a reason to rebase. Report only a true content conflict (§1.5). A review session never pushes to a contributor's branch. The queue session pushes only per §10.

2. **Read `CONTEXT.md` via grep, never linearly.**

   It is a ~300 KB predicate fact-store (`CLASS.subkey=value`, one per line) using ~200 K tokens. Per `CLAUDE.md`, read its heading structure first. Then grep predicates for touched surfaces (`RULESET.TESTS.*`, `RULESET.CONTRIB.*`, `RULESET.PR-SCOPE.*`, and `DEFECT.*`). Do not delegate this step, because `META.RULE.brief-must-cite-doc` requires verbatim IDs you read yourself. Read `CONTRIBUTING.md` sections "Pull Request Guidelines" and "CHANGELOG Entries" fresh. Follow `META.RULE.canonical-source-precedence=CONTRIBUTING.md > docs/adr/* > CONTEXT.md > agent memory`.
3. **Review related open issues** to confirm alignment and address overlaps.
4. **Verify PR metadata and author.** Run `gh pr view $PR --json author,title,body,labels,headRefName,headRefOid,baseRefName,mergeable`. If the author is in `OWNER_LOGINS` or `OWNER_NAMES`, HALT. Retain `headRefName` and `headRefOid` for §1.6b.
5. **Merge Conflict Gate:** Apply the §1.8 stale clock first. If the clock nudges or closes the PR, handle it there. Post no new review so the clock does not reset. Otherwise, verify mergeable state before and after rebase. If `CONFLICTING`, post a formal `--request-changes` review (including `### Graph Evidence` per §8.1, never `--comment`). List the exact conflicts, then HALT. **Repeat conflict (owner ruling):** if the previous review was also conflict-only, do not HALT. Run all remaining steps on the conflicted head. Post one full review (§8, with `### Review passes`) listing the conflict as a Blocker. Review everything since the last review that read the code, not only since `lastReviewedSha`. Always request changes on a conflicting PR. If only generated files conflict, say in the review that the maintainer may merge `next` and regenerate them (§10). Also say that the author is free to do it first. `BEHIND` without conflicts does not trigger this gate (§1.1).
6. **CI Status Gate — run both checks.**
   **Warning:** `statusCheckRollup` and `gh pr checks` omit unapproved `action_required` runs on fork and first-time-contributor PRs. Because missing runs do not fail, an unapproved PR can report all-green with exit 0. (Rationale: PR #2412 reported 8 passing checks while `Tests`, `Security Scan`, `Docs Required`, `Changeset Required`, and `Validate Branch Name` sat at `action_required`.)
   - **6a. Rollup check:** Run `gh pr view $PR --json statusCheckRollup,mergeable,mergeStateStatus`. On `FAILURE` or `ERROR`, post failure logs, request changes, and HALT. Two exceptions apply:
     (1) A red `Self-test report` citing only a stale `head_sha` when the head is a §10 merge commit. The report must name that commit's first parent. The maintainer push caused it, so it is not a finding and does not make CI red.
     (2) **Honest skip (owner ruling):** a red `Self-test report` with reason `fail_suite_not_passed` when its only problem is the suite result and it names the current head. `full_suite.result` must be `skipped` (not `failed`), and the author must say why the suite could not run. All other checks must be green, and this repo's own full `Tests` run must have passed on this head. Then it is not a finding and does not block an approval or a merge. Missing, malformed, stale, or false reports still block. `Reviewed or maintainer` waits for approval and is not a CI failure.

     **Deduplicate by check name before trusting a `FAILURE`.**
     The rollup includes superseded runs, so a check that failed and later passed appears twice. Rationale: PR #2436 had older `failure` runs beside a newer `success` run. Collapse by name so the newest `started_at` wins:
     ```bash
     gh api "repos/open-gsd/gsd-core/commits/$SHA/check-runs?per_page=100" --paginate \
       --jq '.check_runs[]|[.name,(.conclusion//.status),.started_at]|@tsv' \
     | sort -t$'\t' -k1,1 -k3,3r \
     | awk -F'\t' '!seen[$1]++ && $2!="success" && $2!="skipped" {print $2"  "$1}'
     ```
     Empty output confirms green CI. Only a check whose newest run did not succeed is a real failure.
   - **6b. Pending-approval queue check:** Run this check always, even when 6a is green:
     ```bash
     gh pr view $PR --json headRefName,headRefOid -q '.headRefName + " " + .headRefOid'
     # then, with BR=<headRefName> SHA=<headRefOid>:
     gh api "repos/open-gsd/gsd-core/actions/runs?status=action_required&branch=$BR&per_page=100" \
       | jq -r --arg sha "$SHA" '[.workflow_runs[] | select(.head_sha==$sha)] as $p
           | "pending=\($p|length)", ($p[] | "  \(.id)\t\(.name)")'
     ```
     Scope by `head_sha` so historical pushes are excluded, and pipe to `jq` because `gh api --jq` rejects `--arg`.
   - **6c. Record pending run IDs without releasing them.** Releasing spends CI minutes before substance review (§§3–7) produces a verdict. Record `pending`, the run IDs, and their names in the run notes for the ledger, then continue. Section 9 decides the release after findings are known.
   - **6d.** Under §8's zero-tolerance policy, never approve or merge (§9B) a PR whose tests never executed. A green rollup does not prove tests ran. However, `pending > 0` is a maintainer gate and does not by itself justify requesting changes. Judge the diff first, then let §9 decide the release.
7. **Activity State:** Read the conversation per *Follow-ups* in the core file. If the ledger's head matches and no external activity is newer than `reviewedAt`, apply §1.8 and end this PR. Measure from your last real review or comment, not from a broadcast notice. Place maintainer-decision follow-ups under `QUESTIONS FOR @trek-e` in the report, and review everything else.
8. **Stale clock (Warden ADR 0002):**

   Apply this clock only to a PR awaiting its author after a maintainer response or review. Never mark an unanswered PR as stale. Measure from that response or review to the author's latest commit, comment, or reply.
   - If past a `NUDGE_HOURS` mark with no author activity and no prior nudge for that mark (ledger `nudges`), post one `--comment`. Open with `AI-assisted review by @trek-e.` and summarize open findings in one line each. State that the PR closes after `CLOSE_DAYS` days of inactivity. Record the time in `nudges`. Send the second nudge at least 24 hours after the first, even if the first was late.
   - Close `CLOSE_DAYS` days after the **first nudge since that review** if no author activity occurred. Never close without a prior nudge. If unnudged, post the nudge now regardless of age. (Rationale: owner ruling after three PRs were closed without warning.) If `AUTONOMOUS` is `true`, close with the following comment:
     > "AI-assisted review by @trek-e. Closing this PR as stale: there has been no activity for 5 days since the reminder. If the linked issue is still open, it goes back to the queue, and anyone can pick up from this branch with a Co-authored-by credit. Feel free to reopen when you can continue."
     If `AUTONOMOUS` is `false`, recommend closing in the report without posting. Then HALT.
9. **Extract the linked issue.** Per `CI.GATE.issue-link-required`, if the linked issue is missing, post a request-changes review and HALT.
10. **Inspect the linked issue** with `gh issue view <N> --json labels,title,body,state,stateReason,closedByPullRequestsReferences` for classification.
    - **10b. Closed-Issue Gate.** Reject and close a PR targeting an already `CLOSED` issue. The work is resolved and closing keywords cannot auto-close it:
      ```bash
      STATE=$(gh issue view <N> --json state -q '.state')
      # if STATE == CLOSED:
      gh pr close $PR --comment "Closing: linked issue #<N> is already CLOSED (<stateReason>) — the work this PR targets has been resolved. A PR against a closed issue cannot be reviewed for fit or merged. If this is genuinely new coverage or a follow-up, please open a fresh issue describing the gap first, then re-open or file a new PR referencing it."
      ```
      Record `OUTCOME: closed` with "linked issue already closed" in the report and HALT. **Two exceptions** allow review to proceed:
      1. **Test/docs-only PR** (`test(...)` or `docs(...)` type) adding coverage or docs for the shipped fix, without a closing keyword (`Fixes`/`Closes`/`Resolves #N`). If it includes a closing keyword, flag a Minor finding to remove it and continue the full review.
      2. **Explicit superseding PR** whose body names the prior fix PR and gives evidence that it failed or was incomplete. Verify the claim. If unfounded, close the PR as above.
      The close comment needs no `### Graph Evidence` section.
11. **Analyze the PR in the step 3 worktree** (the PR head with latest `next` fetched beside it). Index it once per *Memtrace first*. Do not run `gh pr checkout`, which holds a local branch if interrupted. Run these checks for the PR:
	- Run `detect_changes` with the saved diff to list changed symbols and their reach.
	- Run `get_impact` on each changed exported or cross-file symbol, starting with the riskiest. Capture blast radius and risk rating for §8.1.
	- Run `get_symbol_context` for callers, callees, and role where `get_impact` omitted them. If the diff changes an interface, base class, export surface, or type, run `analyze_relationships` to check that every implementer and consumer moved with it. Also grep tests and docs for the name.
	- If Memtrace is unavailable, run `codegraph impact`, `codegraph callers`, and `codegraph callees` on the same symbols.
11b. **Assign a risk tier** from the PR's diff and §1.11 results (no sweep baseline is used):
	- **Full tier** if blast radius leaves the changed files' directory or `get_impact` rates risk high or critical. It is also Full tier if non-test source changes exceed 300 lines. It is also Full tier if the diff modifies an exported symbol, a shared constant or parser, or a shipped `gsd-core/workflows/*` or `commands/*` file. Finally, it is Full tier if the diff modifies CI config or a security-sensitive path. Security-sensitive paths include auth, tokens, shell exec, and file writes outside the repo.
	- **Light tier** otherwise.
	- The tier adjusts reading depth only and never skips steps (hard rule 9). Record the tier and reason in the review body.
12. *(Retired for the Warden MVP: no fleet intent. The Warden's ledger and per-item lock claim the PR.)*
