# Steps 1 and 1b: waiting issues and possible duplicates

Both steps run under `--defects-only`. The `--skip-needs-info` flag skips step 1.

## 1. Issues waiting on the reporter (`needs-reproduction`)

Find the comment that requested information, then look for a later reply.

| Found | Do |
|---|---|
| The reporter answered | Treat the issue as new and classify it in step 2 with the new information. |
| Another user answered | Check the author and `author_association`. Treat the information like a reply from the reporter. Only the owner decides. |
| No answer, last activity 10 days ago or less | Leave the issue open and list it as still waiting. Do not ask the maintainer about it, and do not offer to wait. |
| No answer, last activity more than 10 days ago | Close the issue using the procedure below. |
| No one asked the reporter for information | The issue is not waiting. Classify and process it now. |

Closing for silence:
1. Add this entry to `30-decisions.json`: `{"issue": N, "lane": "needs-reproduction", "verdict": "stale-close", "source": "policy:10d-no-reply", "rationale": "last activity <date>"}`.
2. Post a comment stating what was requested and when. Note that the issue can be reopened with that information.
3. Run `gh issue close N --repo … --reason "not planned"`. Keep the `needs-reproduction` label and do not add `wontfix`.

## 1b. `possible-duplicate`

A bot adds this label by comparing words and closes the issue after 24 hours. The bot cannot determine root cause. Give every issue a verified verdict.

1. Read the bot comment that contains `gsd-dedupe-challenge` to find the candidate issue number and comment ID.
2. Read both issues in full.
3. Determine whether fixing the candidate issue also closes this issue. If yes, mark it as a duplicate. If the issues share only an area or symptom, mark it as not a duplicate. Ignore the similarity score.

| Verdict | In this order |
|---|---|
| Duplicate | Record `{"issue": N, "lane": "dedupe", "verdict": "duplicate-confirmed", "candidate": M, "rationale": "<shared cause>"}`. Remove `possible-duplicate` and `needs-triage`, and add `duplicate`. Post a comment with the shared cause and a link. Close the issue as `not planned`. |
| Not a duplicate | Record `{"issue": N, "lane": "dedupe", "verdict": "false-positive-vetoed"}`. Remove `possible-duplicate` first. Add a thumbs-down reaction (`-1`) using `gh api -X POST repos/$REPO/issues/comments/<id>/reactions -f content=-1`. Post a comment explaining the difference, then continue to step 2. |

The order of operations is required. If you comment while `possible-duplicate` remains on the issue, a workflow replaces it with `needs-maintainer-review`. If `needs-maintainer-review` appears, remove it because the maintainer decides in this run.
