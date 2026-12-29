<!-- Part of /review-open-prs (commands/review-open-prs.md). Read this file in full when the run reaches this section. -->

### 9B. Merge what was approved
**[BLOCKING]** *Reached when the verdict for this head commit is `approved`, regardless of `AUTONOMOUS`. Because `next` uses a merge queue, merging enqueues the PR so the queue tests it atop `next` and preceding entries.*

1. **Check live PR and queue state** in one call:
   ```bash
   gh api graphql -f query='query($o:String!,$n:String!,$p:Int!){repository(owner:$o,name:$n){pullRequest(number:$p){state headRefOid mergeable isInMergeQueue mergeQueueEntry{state position} autoMergeRequest{enabledAt} timelineItems(last:10,itemTypes:[ADDED_TO_MERGE_QUEUE_EVENT,REMOVED_FROM_MERGE_QUEUE_EVENT]){nodes{__typename ... on AddedToMergeQueueEvent{createdAt} ... on RemovedFromMergeQueueEvent{reason createdAt actor{login} beforeCommit{oid}}}}}}}' -F o=open-gsd -F n=gsd-core -F p=<PR>
   ```
   - If `MERGED`, record `merged` and stop.
   - If in the queue or `autoMergeRequest` is set, record `queued` and stop. Never wait or enqueue twice.
   - If the ledger says `queued` for this head but neither is true, the queue dropped it. Go to item 5.
   - Otherwise, go to item 2.
2. **Re-verify all merge conditions live** before merging:
   - Confirm `headRefOid` matches the reviewed commit. If changed, do not merge. Return to core step 2 for a delta review.
   - Confirm no follow-up newer than `seenAt` or `reviewedAt` requests changes, disputes the review, or asks to wait. If one does, answer per core step 5 and hold the merge if it needs the maintainer.
   - Confirm CI for this commit is complete and green per §1.6a (deduplicated) and §1.6b (`pending = 0`).

     **Exclude from `pending` (owner ruling):** held `pull_request_review` runs named `Reviewed or Maintainer` or `Dismiss Unauthorized PR Approvals`. GitHub's approve endpoint rejects them, and neither is a required check. All other held runs still count. If CI is red or unfinished, update `ci` in the ledger and record `held: CI <state>`.
   - Confirm `mergeable` is `MERGEABLE`. If `UNKNOWN`, read once more. If `CONFLICTING`, post `--request-changes` naming the conflict (§1.5), set verdict to `changes-requested`, and end this PR. Being behind `next` without conflicts is handled by the queue.
   - Confirm `next` is not red by running `node <ARTIFICER_DIR>/commands/review-open-prs.d/run-queue.cjs base`. If it prints `red`, record `held: next is red (<checks>)` and end this PR. The approval stands for later runs.
3. **Enqueue the PR** from its worktree with literal PR number and 40-character commit SHA (the merge guard rejects variables):
   ```bash
   gh pr merge 1234 --repo open-gsd/gsd-core --squash --match-head-commit 0123456789abcdef0123456789abcdef01234567
   ```
   `--match-head-commit` aborts if a new commit arrived. *"Merge strategy set by the merge queue"* is expected output. Never pass `--delete-branch`, `--auto`, or `--admin`.
   - If `gsd-merge-authority-guard.cjs` denies or GitHub refuses, record `refused: <reason>` as final for this commit. Never retry with a second form of the command, `--admin`, a raw API merge, or `GSD_MERGE_GATE_OVERRIDE`. If a repo lacks a merge queue and refuses a behind PR, report that without updating the branch (§10 covers only generated-file conflicts).
4. **Verify the result** using item 1's query and record `merge: {state, sha, reason}` as `merged` or `queued`. Never infer `merged` from command exit code. End this PR without watching the queue or waiting for `next` CI.
5. **Investigate queue ejections.** Read `reason` and `beforeCommit.oid` from the newest `RemovedFromMergeQueueEvent`. Run `gh run list --repo open-gsd/gsd-core --event merge_group --limit 100 --json databaseId,headSha,headBranch,conclusion` and match `headSha` to that OID. Read the failing job (`gh run view <id> --json jobs` and its log), and attribute per §9.4:
   - **If this PR's own change broke it** (e.g., Windows/macOS failures not run on PR Linux CI), add a Blocker and post `--request-changes`. Include the job, mechanism, and evidence, and say that the approval was wrong. Set verdict to `changes-requested`.
   - **If another PR in the group broke it**, check that this PR has no failing job and its head is unchanged. Then enqueue once more (items 2–3) and set `requeued` to 1. If `requeued` is already 1, record `ejected: dropped twice, not by its own change`.
   - **If `next` was red, the group timed out, or the job never reported:** record `ejected: <reason>`. Never re-enqueue the same commit.
   - **If removed manually:** record `ejected: removed by <login>`.
   - **If a merge conflict occurred:** apply item 2's `CONFLICTING` handling.

   List every `ejected` PR under `QUESTIONS FOR @trek-e` with the failing job link. Later runs do not retry the same commit.

**Why a red `next` holds merges but not reviews:** Merging onto a red base hides the root cause and fails every queue group. Reviews remain valid. Merging resumes automatically once `next` turns green. Never revert a merge or push a fix to `next` from this command. Report the failing check and last merge before it.
