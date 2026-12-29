# How to run the workflow commands

This guide explains how to run the commands after you [install](install-the-commands.md) them. See the [reference](reference.md) for all arguments.

## Start in the right place

Start `/feature-builder`, `/bug-fixer`, and `/review-open-prs` in the **main checkout** of the target repository with the worktree option off:

```zsh
cd <your repository>
claude
```

The commands create a dedicated worktree for each issue or PR and remove it afterward. A feature or bug run started inside a linked worktree still works, but it must switch folders for each issue.

`/triage-review` can run in the main checkout or in a worktree. It builds from the latest `next`, and creates its own worktree if yours has uncommitted changes.

## Try it without changing GitHub

| Command | First run |
|---|---|
| `/triage-review` | `/triage-review --dry-run` |
| `/review-open-prs` | `/review-open-prs <PR number> --dry-run` |
| `/feature-builder` | `/feature-builder --issue <N> --plan-only` |
| `/bug-fixer` | has none; start with one issue: `/bug-fixer --issue <N>` |

`/bug-fixer --issue <N>` is a real run that can push and merge. The other three write nothing to GitHub, but they do work locally. Triage builds the project and cleans up; review checks the PR code.

## Turn new issues into work

```text
/triage-review
```

Stay available because the command asks you to approve or deny each enhancement and feature request. It closes some issues without asking, such as duplicates; see the [list](reference.md#triage-review). Confirmed bugs receive the `confirmed-bug` label, which `/bug-fixer` picks up.

To process only bugs without questions about enhancements and features, add `--defects-only`.

## Fix the confirmed bugs

```text
/bug-fixer
```

The command processes every `confirmed-bug` issue and takes each fix to merged, for example overnight. It stops for you only when no other work can continue without your answer.

## Build a feature or an epic

```text
/feature-builder --issue <N>
```

1. Verify that the issue has `approved-feature` or `approved-enhancement`. Without that label, the command asks you.
2. Answer the questions about open behavior.
3. Approve the plan. That approval covers all pushes, PRs, and merges of the plan; the command does not ask again for them.

If you want only one part of an epic, add `--phase <N>`. If you want to change the plan, state the changes at the plan question.

## Review the open PRs

```text
/review-open-prs
```

It posts reviews in your name, merges approved PRs, and can close or update PRs; see the [list](reference.md#review-open-prs). Open questions appear at the end, one at a time.

For one PR, pass its number. To run the queue from a terminal without an open session, run this command in the target repository:

```zsh
node <ARTIFICER_DIR>/commands/review-open-prs.d/run-queue.cjs run
```

When run this way, the command prints the summary at the end. It does not ask the open questions (which are listed in the summary) and does not clean up; run `run-queue.cjs cleanup` afterward.

## See how a run is going

Ask the session, or run one of these commands in the target repository. They change nothing:

```zsh
node <ARTIFICER_DIR>/claude-guards/bin/bug-watch.cjs status
node <ARTIFICER_DIR>/claude-guards/bin/bug-watch.cjs status --feature <N>
node <ARTIFICER_DIR>/commands/review-open-prs.d/run-queue.cjs status
```

You do not need to tell a feature or bug run that a PR has merged. Its watcher detects the merge automatically.

## Continue after an interruption

Start the same command again.

- **`/feature-builder --issue <N>`** and **`/bug-fixer`** read the old run file, compare it against GitHub, and continue. An approved plan remains approved.
- **`/review-open-prs`** resumes where it stopped for up to 24 hours if you pass the same PRs or none. After 24 hours, or with `run-queue.cjs run --fresh`, it starts over; PRs with nothing new are still skipped.
- **`/triage-review`** starts a new sweep. Issues without an outcome still have `needs-triage`, so it finds them again.

If the old session is still open, the new session reports it and stops. Close the old session first.

## Clean up after a run

A finished run cleans up automatically and reports a line that starts with `CLEANUP:`. For a run that you ended manually, preview first and then apply:

```zsh
zsh <ARTIFICER_DIR>/claude-guards/bin/bug-cleanup.zsh --feature <N>
zsh <ARTIFICER_DIR>/claude-guards/bin/bug-cleanup.zsh --feature <N> --apply
```

- For a bug run, omit `--feature <N>`. For a triage run, use `triage-cleanup.zsh`.
- If it reports `run is not finished` and you do not want to continue, add `--abandon`. Unsaved work, open PRs, and open questions remain intact. For triage, `--abandon` also removes the worklist and the run notes.
- `triage-cleanup.zsh` also removes the scratch folders of all ended sessions on your machine. Running without `--apply` shows the size to remove.
- For a review run, run `run-queue.cjs cleanup --list`, then `run-queue.cjs cleanup`. Add `--dry-run` if the run was a dry run. Finish an incomplete queue first.

Every `kept:` line names its reason. Inspect that folder before you delete it manually.
