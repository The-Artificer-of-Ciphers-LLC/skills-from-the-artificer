# How to run the workflow commands

For someone who has [installed](install-the-commands.md) the commands and wants work done with them. All arguments are in the [reference](reference.md).

## Start in the right place

Start `/feature-builder`, `/bug-fixer` and `/review-open-prs` in the **main checkout** of the target repository, with the worktree option off:

```zsh
cd <your repository>
claude
```

The commands make their own worktree for each issue or PR and remove it again. A feature or bug run that starts inside a linked worktree still works, but has to switch folders for every issue.

`/triage-review` can run in the main checkout or in a worktree. It builds from the newest `next`, and makes a worktree of its own when yours has changes.

## Try it without changing GitHub

| Command | First run |
|---|---|
| `/triage-review` | `/triage-review --dry-run` |
| `/review-open-prs` | `/review-open-prs <PR number> --dry-run` |
| `/feature-builder` | `/feature-builder --issue <N> --plan-only` |
| `/bug-fixer` | has none; start with one issue: `/bug-fixer --issue <N>` |

`/bug-fixer --issue <N>` is a real run: it can push and merge. The other three write nothing to GitHub, but they do work on your machine: triage builds the project and cleans up afterwards, and a review runs checks on the PR's code.

## Turn new issues into work

```text
/triage-review
```

Stay within reach: it asks you to approve or deny each enhancement and feature request. Some issues it closes without asking, such as duplicates; see the [list](reference.md#triage-review). Confirmed bugs get the `confirmed-bug` label, which `/bug-fixer` picks up.

To handle only bugs, without questions about enhancements and features, add `--defects-only`.

## Fix the confirmed bugs

```text
/bug-fixer
```

It works through every `confirmed-bug` issue and takes each fix to merged, for example overnight. It stops for you only when nothing else can go on without your answer.

## Build a feature or an epic

```text
/feature-builder --issue <N>
```

1. Make sure the issue has `approved-feature` or `approved-enhancement`. Without it, the command asks you.
2. Answer the questions about open behavior.
3. Approve the plan. That yes covers all pushes, PRs and merges of the plan; you are not asked again for them.

If you want only a part of an epic, add `--phase <N>`. If you want to change the plan, say so at the plan question.

## Review the open PRs

```text
/review-open-prs
```

It posts reviews in your name, merges what it approves, and can close or update PRs; see the [list](reference.md#review-open-prs). Your questions come at the end, one at a time.

For one PR, give its number. To run the queue from a terminal without an open session, run this in the target repository:

```zsh
node <ARTIFICER_DIR>/commands/review-open-prs.d/run-queue.cjs run
```

Run that way, it ends with the summary. It does not ask the open questions, which are listed in the summary, and does not clean up: run `run-queue.cjs cleanup` afterwards.

## See how a run is going

Ask the session, or run one of these in the target repository. They change nothing:

```zsh
node <ARTIFICER_DIR>/claude-guards/bin/bug-watch.cjs status
node <ARTIFICER_DIR>/claude-guards/bin/bug-watch.cjs status --feature <N>
node <ARTIFICER_DIR>/commands/review-open-prs.d/run-queue.cjs status
```

You do not have to tell a feature or bug run that a PR has merged. Its watcher notices.

## Continue after an interruption

Start the same command again.

- **`/feature-builder --issue <N>`** and **`/bug-fixer`** find the old run file, check it against GitHub and go on. An approved plan stays approved.
- **`/review-open-prs`** goes on where it stopped, for up to 24 hours, if you name the same PRs or again none. After that, or with `run-queue.cjs run --fresh`, it starts over; PRs with nothing new are still passed over.
- **`/triage-review`** starts a new sweep. Issues without an outcome still have `needs-triage`, so it finds them again.

If the old session is still open, the new one says so and stops. Close the old one first.

## Clean up after a run

A finished run cleans up by itself and reports a line that starts with `CLEANUP:`. For a run that you ended yourself, look first and then apply:

```zsh
zsh <ARTIFICER_DIR>/claude-guards/bin/bug-cleanup.zsh --feature <N>
zsh <ARTIFICER_DIR>/claude-guards/bin/bug-cleanup.zsh --feature <N> --apply
```

- For a bug run, leave out `--feature <N>`. For a triage run, use `triage-cleanup.zsh`.
- If it says `run is not finished` and you do not want to go on, add `--abandon`. Unsaved work, open PRs and open questions are still kept. For triage, it also removes the worklist and the notes of the run.
- `triage-cleanup.zsh` also removes the scratch folders of all ended sessions on your machine. The run without `--apply` shows how much that is.
- For a review run: `run-queue.cjs cleanup --list`, then `run-queue.cjs cleanup`. Add `--dry-run` if the run was one. An unfinished queue has to be finished first.

Every `kept:` line names its reason. Look at that folder before you delete it by hand.
