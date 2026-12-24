# Steps 1 and 1b: waiting issues and possible duplicates

Both steps run under `--defects-only` too. `--skip-needs-info` skips step 1.

## 1. Issues waiting on the reporter (`needs-reproduction`)

Find the comment that asked for something, then look for a later reply.

| Found | Do |
|---|---|
| The reporter answered | Treat it as a new issue: classify it (step 2) with the new information. |
| Someone else answered | Check author and `author_association`. Information counts like the reporter's. Only the owner decides. |
| No answer, last activity 10 days ago or less | Leave it alone and list it as still waiting. **Do not ask the maintainer about it**, and do not offer "keep waiting". |
| No answer, last activity more than 10 days ago | Close it as below. |
| Nobody ever asked the reporter for anything | It is not waiting. Classify it and handle it now. |

Closing for silence:
1. Add to `30-decisions.json`: `{"issue": N, "lane": "needs-reproduction", "verdict": "stale-close", "source": "policy:10d-no-reply", "rationale": "last activity <date>"}`.
2. Comment: what was asked, when, and that the issue can be reopened with that information.
3. `gh issue close N --repo … --reason "not planned"`. Keep `needs-reproduction`; do not add `wontfix`.

## 1b. `possible-duplicate`

A bot sets this label by comparing words, and closes the issue after 24 hours. It cannot judge cause. Give every one a real verdict.

1. Read the bot's comment (it contains `gsd-dedupe-challenge`) for the candidate number and its comment id.
2. Read both issues in full.
3. **Would fixing the candidate also close this one?** Yes → duplicate. Same area or same kind of symptom with another cause → not a duplicate, whatever the score.

| Verdict | In this order |
|---|---|
| Duplicate | Record it (`"lane": "dedupe"`, `"verdict": "duplicate-confirmed"`, `"candidate": M`, `"rationale": "<shared cause>"`). Remove `possible-duplicate` and `needs-triage`, add `duplicate`. Comment with the shared cause and a link. Close as `not planned`. |
| Not a duplicate | Record it (`"verdict": "false-positive-vetoed"`). **Remove `possible-duplicate` first**, then react 👎 to the bot's comment (`gh api -X POST repos/$REPO/issues/comments/<id>/reactions -f content=-1`), then comment with the fact that tells them apart. Go on to step 2. |

The order matters: a comment on an issue that still has the label makes a workflow swap it for `needs-maintainer-review`. If that label
appears anyway, remove it; the maintainer is ruling in this run.
