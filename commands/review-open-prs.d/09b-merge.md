<!-- Part of /review-open-prs (commands/review-open-prs.md). Read this file in full when the run reaches this section. -->

### 9B. Merge what was approved
**[BLOCKING]** *Reached when the verdict for this head commit is `approved`: posted a moment ago, or stored in the ledger by an
earlier look or run. Not gated by `AUTONOMOUS`. `next` uses a merge queue, so merging normally means enqueuing: the queue
tests the PR on top of `next` and the entries ahead of it, then merges it or drops it.*

1. **Where does it stand?** Read it live, in one call:
   ```bash
   gh api graphql -f query='query($o:String!,$n:String!,$p:Int!){repository(owner:$o,name:$n){pullRequest(number:$p){state headRefOid mergeable isInMergeQueue mergeQueueEntry{state position} autoMergeRequest{enabledAt} timelineItems(last:10,itemTypes:[ADDED_TO_MERGE_QUEUE_EVENT,REMOVED_FROM_MERGE_QUEUE_EVENT]){nodes{__typename ... on AddedToMergeQueueEvent{createdAt} ... on RemovedFromMergeQueueEvent{reason createdAt actor{login} beforeCommit{oid}}}}}}}' -F o=open-gsd -F n=gsd-core -F p=<PR>
   ```
   - `MERGED` → record `merged`. Done.
   - In the queue, or `autoMergeRequest` set → record `queued`. Done. Never wait for it and never enqueue twice.
   - The ledger says `queued` for this head and it is in neither → the queue dropped it. Go to item 5.
   - Otherwise → item 2.
2. **Check the conditions again, live.** Minutes or days may have passed since the approval.
   - `headRefOid` is the reviewed commit. Changed → the approval is stale: do not merge, go back to core step 2 for a delta review.
   - No follow-up newer than the ledger's `seenAt` or `reviewedAt` asks for a change, disputes the review, or asks to wait. One that
     does → answer it per core step 5 first, and hold the merge if it needs the maintainer.
   - CI for this commit is complete and green: §1.6a with the latest-per-name dedup, **and** §1.6b with `pending = 0`. **Not counted in
     `pending` here (owner ruling 2026-12-24):** a held run whose `event` is `pull_request_review` and whose `name` is exactly
     `Reviewed or Maintainer` or `Dismiss Unauthorized PR Approvals`. The approval starts them, GitHub's approve endpoint refuses them, and
     neither is a required check. Every other held run still counts, tests above all. Red or
     unfinished → not mergeable now; update the ledger's `ci`, and record `held: CI <state>`.
   - `mergeable` is `MERGEABLE`. `UNKNOWN` → read it once more. `CONFLICTING` → a real finding: post `--request-changes` naming the
     conflict (§1.5), set the verdict to `changes-requested`, and end this PR. Merely being behind `next` is the queue's job, not a finding.
   - `next` is not red: `node <ARTIFICER_DIR>/commands/review-open-prs.d/run-queue.cjs base` prints `BASE: green`, `pending` or `red`.
     `red` → do not merge into it. Record `held: next is red (<checks>)` and end this PR. The review and the approval stand.
     The queue tries again at the end of the run, and the next run after that.
3. **Merge.** One command, run through the Bash tool from the PR's worktree, with the PR number and the full commit sha typed out (the
   merge guard cannot resolve a variable, and denies what it cannot resolve):
   ```bash
   gh pr merge 1234 --repo open-gsd/gsd-core --squash --match-head-commit 0123456789abcdef0123456789abcdef01234567
   ```
   `--match-head-commit` makes GitHub refuse if someone pushed in the meantime. "Merge strategy set by the merge queue" is normal. Do
   not add `--delete-branch` (gh refuses it with a merge queue), `--auto` or `--admin`.
   - **Denied by `gsd-merge-authority-guard.cjs`, or refused by GitHub** → record `refused: <the reason given>`. That is final for this
     commit. No second form of the command, no `--admin`, no raw API merge, no `GSD_MERGE_GATE_OVERRIDE`. On a repo without a merge
     queue the guard refuses a PR that is behind; this command does not update a contributor's branch for being behind (§10 covers only conflicts in generated files), so say that in the report.
4. **Read back what happened** with item 1's query and record it in the ledger as `merge: {state, sha, reason}`: `merged`, or `queued`
   when it is in the queue or armed. Never report `merged` on the strength of the command's exit code. Then end this PR: do not
   watch the queue and do not wait for CI on `next`.
5. **Dropped from the queue.** Take `reason` and `beforeCommit.oid` from the newest `RemovedFromMergeQueueEvent`, find the group's run with
   `gh run list --repo open-gsd/gsd-core --event merge_group --limit 100 --json databaseId,headSha,headBranch,conclusion`, matching `headSha`
   to that oid, and read the failing job (`gh run view <id> --json jobs`, then only that job's log). Attribute it per §9.4.
   - **This PR's own change broke it** (PR runs are Linux only, so Windows and macOS failures show up here first) → a Blocker. Post
     `--request-changes` with the job, the mechanism and the evidence, and set the verdict to `changes-requested`. The approval was wrong; say so.
   - **Another PR in the group broke it**, this PR has no failing job of its own, and its head is unchanged → enqueue it again **once**
     (items 2 and 3) and set `requeued` to 1. If `requeued` is already 1, record `ejected: dropped twice, not by its own change`.
   - **`next` was red, the group timed out, or the job never reported** → record `ejected: <reason>`. Never enqueue the same commit again to
     see if it passes.
   - **Someone took it out by hand** → theirs to undo. Record `ejected: removed by <login>`.
   - **Merge conflict** → item 2's `CONFLICTING` case.

   Every `ejected` goes in the report under `QUESTIONS FOR @trek-e` with the failing job's link. The same commit is not tried
   again by later runs.

**Why a red `next` holds merges and not reviews.** Merging on top of a red base buries the cause and makes every queue group
fail. Reviews do not depend on it, and stopping them was one of the reasons the old sweep never finished. The check is made live
before each merge, so merging resumes by itself once `next` is green. Never revert a merge or push a fix to `next`
from this command: name the failing check and the last merge before it in the report.
