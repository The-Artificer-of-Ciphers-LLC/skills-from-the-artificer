# Commands reference

This reference documents the arguments, files, states, scripts, and gates of the commands in [`commands/`](../README.md). `ARTIFICER_DIR` is the checkout of this repository.

- [Overview](#overview)
- [/feature-builder](#feature-builder) · [/bug-fixer](#bug-fixer) · [/triage-review](#triage-review) · [/review-open-prs](#review-open-prs)
- [Run files](#run-files) · [Entry states](#entry-states) · [Artifacts and gates](#artifacts-and-gates) · [Stop hook](#stop-hook)
- [Scripts](#scripts) · [Requirements](#requirements) · [Source files](#source-files)

## Overview

| Command | Input | Ends when | Merges | Runs the test suite |
|---|---|---|---|---|
| `/feature-builder` | one approved feature, enhancement, or epic | every part is merged and every promise is verified | yes, through the merge queue | yes |
| `/bug-fixer` | all open `confirmed-bug` issues | every issue is merged or has a recorded state | yes, through the merge queue | yes |
| `/triage-review` | all open `needs-triage` and `needs-reproduction` issues | every issue has a recorded outcome | only its own PR that records denied requests | no |
| `/review-open-prs` | all open PRs not written by the owner | every PR has an outcome | PRs it approved, once CI is green | only before it pushes regenerated files |

All four commands remove their own local files at the end.

## /feature-builder

```text
/feature-builder --issue N [--repo owner/repo] [--base next] [--autonomous] [--phase N] [--plan-only] [--epic on|off] [--max-parallel-prs N]
```

| Argument | Default | Effect |
|---|---|---|
| `--issue N` | required | The feature or epic. A bare number or an issue link also works. |
| `--repo owner/repo` | current repository | Target repository |
| `--base <branch>` | `next` | Base of every PR |
| `--autonomous` | off | The plan counts as approved. Missing approval labels are still asked for. |
| `--phase N` | all | Runs only this part of the epic. Other parts are recorded as `skipped`. |
| `--plan-only` | off | Stops after the plan, cleans up, and reports |
| `--epic on\|off` | decided from the issue | Forces or forbids splitting into parts |
| `--max-parallel-prs N` | 3 | Maximum parts in progress at the same time |

**Asks the owner about:** the plan (once), open behavior, and contradicting a recorded decision. Also asks about new runtime dependencies, permissive security guards, out-of-plan issue changes, unmet promises, and taking over contributor PRs.

**Does not ask about:** pushes, PRs, enqueueing, and re-queueing for parts of the approved plan.

**Requires on the issue:** `approved-feature`, `approved-enhancement`, or a confirmed chore.

## /bug-fixer

```text
/bug-fixer [--repo owner/repo] [--issue N] [--base next] [--defects-only]
```

| Argument | Default | Effect |
|---|---|---|
| `--repo owner/repo` | current repository | Target repository |
| `--base <branch>` | `next` | Base of every PR |
| `--issue N` | all | Runs only that issue |
| `--defects-only` | | Accepted for older callers; changes nothing |

Any other text in the arguments, such as a PR to take over, becomes the complete scope of the run. Up to four issues run in progress at the same time.

**Asks the owner about:** open behavior choices, contradicting a recorded decision, and permissive security guards. Also asks about issue comments, unmet must-haves, and taking over a contributor's open PR.

**Does not ask about:** pushes, PRs, enqueueing, and re-queueing.

## /triage-review

```text
/triage-review [--repo owner/repo] [--issue N] [--defects-only] [--skip-needs-info] [--dry-run]
```

| Argument | Default | Effect |
|---|---|---|
| `--repo owner/repo` | current repository | Target repository |
| `--issue N` | all | Runs only that issue |
| `--defects-only` | off | Leaves enhancements and features untouched |
| `--skip-needs-info` | off | Skips issues waiting for their reporter |
| `--dry-run` | off | Writes nothing to the tracker and opens no PR. Still builds the project, asks questions, and cleans up local files. |

| Kind | Outcome |
|---|---|
| Defect | Diagnosis and agent brief posted; `bug` and `confirmed-bug` set |
| Enhancement | Maintainer approves or denies |
| Feature request | Feature Review Report, then maintainer decides Go or No-go |
| Denied request | Closed as `not planned`, and recorded in `.out-of-scope/` through one PR |

| Label | Set when |
|---|---|
| `confirmed-bug`, `bug` | the session verified the root cause itself |
| `needs-reproduction` | the issue cannot be reproduced, or information is missing |
| `approved-enhancement`, `approved-feature` | the maintainer approved the request |
| `wontfix` with `enhancement` or `feature-request` | denied, already built, or by design |
| `duplicate` | same root cause as an issue that was read |
| `ready-for-human` | the maintainer handles it manually |

**Asks the owner about:** every enhancement and feature request.

**Does without asking:** closes confirmed duplicates, fixed or by-design defects, and multi-defect reports. Also closes issues with no reporter reply for over 10 days, and merges its `.out-of-scope/` PR.

It changes no product code.

## /review-open-prs

```text
/review-open-prs [<PR number> ... | next] [--dry-run]
```

| Arguments | Effect |
|---|---|
| none | Every open PR that is not a draft and not the owner's |
| two or more PR numbers | Limits the queue to those PRs |
| one PR number | Reviews that PR only, in this session |
| `next` | Reviews the first PR that has something new, in this session |
| `--dry-run` | Posts, labels, releases, and merges nothing. Local checks on the PR code still run. |

**Parameters** are configured in [`review-open-prs.md`](../review-open-prs.md), under *Runtime parameters*. The queue runner reads them from that file.

| Parameter | Value | Effect |
|---|---|---|
| `REPO`, `BASE` | `open-gsd/gsd-core`, `next` | Repository and base branch |
| `OWNER_LOGINS`, `OWNER_NAMES` | | PRs by these authors are never reviewed |
| `SKIP_DRAFTS` | `true` | Excludes draft PRs |
| `ARTIFICER_DIR` | | Checkout of this repository |
| `MEMTRACE` | `on` | `off` uses the fallback tools throughout |
| `NUDGE_HOURS`, `CLOSE_DAYS` | `48`, `72`; `5` | Reminders to a silent author, and days from the first reminder to closing |
| `AUTONOMOUS` | `false` | `false` only recommends closing a stale PR or the losing one of two competing PRs. Affects nothing else. |
| `SESSION_MINUTES` | `90` | Maximum duration for one PR session |
| `PERMISSION_MODE` | `settings` | `auto` starts per-PR sessions in auto mode |

| Outcome | Meaning |
|---|---|
| `approved` | Approved. Also merged or enqueued unless GitHub or a guard refuses, `next` is red, or CI is not green. |
| `changes-requested` | Any finding, however small |
| `waiting-on-ci` | No verdict yet; checked once more at the end of the run |
| `blocked` | A step could not run; the report states the reason |
| `nothing-new` | No new commit and no new comment since the last review |
| `closed`, `skipped` | Closed, or not eligible |

The queue also records a session that crashed, timed out, or returned no result as *failed*, and continues.

**Does without asking:** posts reviews, merges approved PRs, starts held CI runs for PRs without findings, and closes PRs whose linked issue is already closed. After the last PR, it also merges `next` into PR branches that conflict only in generated files. It tests the result and pushes to the author's branch.

Each reviewed PR carries one *ledger* comment tied to its head commit. The queue stores progress in `~/.claude/state/review-open-prs/`. You can continue an unfinished run for 24 hours.

## Run files

`<main>` is the main checkout of the target repository, and `<worktree>` is the linked worktree of one issue or part.

| Command | Run file | Artifacts per issue or part | Other files |
|---|---|---|---|
| `/feature-builder` | `<main>/.gsd/phase/run-<N>.json` | `<worktree>/.gsd/phase/<branch-slug>/` | `<scratchpad>/feature-<N>/` |
| `/bug-fixer` | `<main>/.gsd/bug/queue.json` | `<worktree>/.gsd/bug/<branch-slug>/` | `<scratchpad>/bug/` |
| `/triage-review` | `.gsd/triage/00-run.json` | `.gsd/triage/` | `<scratchpad>/triage/` |
| `/review-open-prs` | `~/.claude/state/review-open-prs/` | none | each PR session's scratchpad |

`<branch-slug>` is the branch name with `/` replaced by `-`. In `run-<N>.json`, `N` is the issue number that started the run. Several feature runs can exist at the same time; a repository has one bug queue.

## Entry states

Each entry in `queue.json` and `run-<N>.json` has one state.

| State | `/bug-fixer` | `/feature-builder` |
|---|---|---|
| `queued` | not started | same |
| `in_progress` | being worked, or returned from the merge queue | same |
| `parked` | PR is open and enqueued | same |
| `merged` | GitHub reports merged | same |
| `needs-decision` | waiting for the owner's answer | same |
| `skipped` | blocked by an open PR or issue | excluded from this run by the owner's choice or argument |
| `closed` | closed without this run's PR | same |

A feature entry can also have `after`, which lists the parts that must merge before it starts.

## Artifacts and gates

[`gsd-phase-gate.cjs`](../../gsd-core-hooks/hooks/gsd-phase-gate.cjs) denies an action until its required file exists. It acts only in a repository with a remote named `gsd-core`, and only on a branch (or, for triage, a checkout) that has a `00-run.json`.

| Command | File | Required for |
|---|---|---|
| `/feature-builder` | `40-design.md` | edits in `src/` |
| | `50-test-matrix.md` | edits in `tests/` |
| | `60-review.json` | `git push` |
| | `70-docs.json` | `gh pr create`; its content is verified |
| | `80-ship.json` | nothing; cleanup reads it |
| `/bug-fixer` | `10-diagnosis.md` | edits in `src/`; its laws section is verified |
| | `50-test-matrix.md` | edits in `tests/` |
| | `60-review.json` | `git push` |
| | `80-ship.json` | `gh pr merge`; its content is verified |
| | state in `queue.json` | `git checkout -b` for the next issue; the command uses `git worktree add`, which is not gated |
| `/triage-review` | `10-worklist.md` | comments, edits, and closing of issues |
| | `20-diagnosis/<N>.md`, verified | `confirmed-bug` on issue N |
| | `30-decisions.json` | closing an issue without a diagnosis |
| | `40-oos-queue.json` | `gh pr create` |
| | `90-summary.md` | nothing; writing it disables the gate |

- In feature and bug runs, the gate also checks the PR text for open questions and unchecked acceptance boxes.
- The two edit gates check the folder of the session. They do not act in a session that runs in the main checkout; the gates on push, PR, and merge do.
- `/review-open-prs` has no artifact gate.
- [`artifact-gates/`](../../artifact-gates/) is the configurable version for other projects. Its [`full-example.json`](../../artifact-gates/contracts/full-example.json) covers the same three workflows, without `70-docs.json` and without the form that records checks as pending.

## Stop hook

[`run-incomplete-guard.cjs`](../../claude-guards/hooks/run-incomplete-guard.cjs) objects when a session attempts to stop while its run is unfinished.

| Run | Unfinished while |
|---|---|
| Feature | an entry is `queued`, `in_progress`, or `parked`, and no `bug-watch.cjs wait --feature <N>` is running |
| Bug | the current branch has started and has no `80-ship.json`, or an entry is `queued` or `in_progress` |
| Triage | `90-summary.md` is missing |

It objects at most twice in a row for the same state. It allows the stop when the session just asked a question. It also allows the stop when `HALT.md` exists or files are unreadable.

## Scripts

The commands call these scripts by path. You can also run them from a terminal.

| Script | Usage |
|---|---|
| [`bug-watch.cjs`](../../claude-guards/bin/bug-watch.cjs) | `status`, `wait [<log> ...]`, `why <pr>` |
| [`bug-cleanup.zsh`](../../claude-guards/bin/bug-cleanup.zsh) | `[--feature N] [--apply] [--abandon] [--issue M] [--repo PATH]` |
| [`triage-cleanup.zsh`](../../claude-guards/bin/triage-cleanup.zsh) | `[--apply] [--abandon] [--repo PATH] [--size-limit-mb N]` |
| [`run-queue.cjs`](../review-open-prs.d/run-queue.cjs) | `run [<PR> ...] [--dry-run] [--minutes <n>] [--fresh]`, `next`, `record <PR> <report>`, `base`, `summary`, `status`, `cleanup [--list]` |

**`bug-watch.cjs`** only reads. `status` prints one line for each `parked` PR of the run and one for the base branch; `[!]` marks items that need work. `wait` exits when an item needs work or a test log produces a result. `why` explains why a PR left the merge queue. Options: `--feature <N>`, `--repo`, `--base`, `--interval <seconds>`, `--quiet-minutes <n>`. With `--feature`, `status` also prints which parts are `READY` and which are waiting.

**The two `.zsh` cleanup scripts** remove nothing without `--apply`. **`run-queue.cjs cleanup`** removes immediately; `--list` only displays targets.

| Last line | Meaning |
|---|---|
| `CLEANUP: done` | Nothing failed. Items kept intentionally appear as `kept:`. |
| `CLEANUP: partial` | A removal failed; see the `FAILED` lines. For triage, the run's own files remain. |
| `CLEANUP: dry run` | Nothing was removed |

`triage-cleanup.zsh` also removes the scratch folders of every ended session on the machine, not only those of the triage run.

Cleanup preserves uncommitted or unpushed work, locked or active worktrees, and live session runs. It also keeps files for open PRs or open questions.

## Requirements

| Needed | By |
|---|---|
| macOS with zsh, Node, `git`, `gh` (signed in), `jq` | all |
| `gsd-test` and its test machines | `/feature-builder`, `/bug-fixer`; `/review-open-prs` for regenerated files |
| A GitHub merge queue on the base branch | `/feature-builder`, `/bug-fixer`; `/review-open-prs` works without it, but then cannot merge a PR that is behind |
| Memtrace (MCP server), or CodeGraph | all |

**Scripts in the target project.** `/feature-builder` and `/bug-fixer` call `gsd-verify-and-record.cjs` and `gsd-journal.sh` in `<main>/.claude/hooks/`. The first script is in [`gsd-core-hooks/hooks/`](../../gsd-core-hooks/hooks/); the second is not in this repository.

**Agents.** `maintainer-reviewer` performs the reviews in `/feature-builder` and `/bug-fixer`. It belongs to the target project and is not in this repository.

**Skills**

| Skill | `/feature-builder` | `/bug-fixer` | `/triage-review` | `/review-open-prs` | From |
|---|---|---|---|---|---|
| `skills-from-the-artificer` | ✓ | ✓ | ✓ | ✓ | this repository |
| `rubber-duck` | ✓ | ✓ | | ✓ | this repository |
| `qa-test-architect` | ✓ | ✓ | | ✓ | this repository |
| `writing-docs-with-diataxis` | ✓ | ✓ | | ✓ | this repository |
| `ci-preflight`, `fix-regression-guard` | ✓ | ✓ | | | this repository |
| `adr-phase-coverage`, `choose-boring-technology` | ✓ | | | | this repository |
| `grilling`, `prototype` | ✓ | | | | elsewhere |
| `codebase-design` | ✓ | | | ✓ | elsewhere |
| `diagnosing-bugs` | | ✓ | ✓ | ✓ | elsewhere |
| `code-review` | ✓ | ✓ | | ✓ | elsewhere |
| `security-review` | ✓ | ✓ | | ✓ | Claude Code |
| `gsd-test-verify` | ✓ | ✓ | | ✓ | target project |
| `changeset-author`, `bench-orphan-sweep` | ✓ | ✓ | | | target project |

## Source files

Each command consists of a main file and a folder of section files. The session reads each section file as it reaches that step.

| Command | Main file | Sections |
|---|---|---|
| `/feature-builder` | [`feature-builder.md`](../feature-builder.md) | [`feature-builder.d/`](../feature-builder.d/), and from [`bug-fixer.d/`](../bug-fixer.d/): `03-test-and-fix`, `04-review`, `05-ship`, `06-queue`, `agents`, `memtrace` |
| `/bug-fixer` | [`bug-fixer.md`](../bug-fixer.md) | [`bug-fixer.d/`](../bug-fixer.d/); its `memtrace.md` builds on the one of `/triage-review` |
| `/triage-review` | [`triage-review.md`](../triage-review.md) | [`triage-review.d/`](../triage-review.d/) |
| `/review-open-prs` | [`review-open-prs.md`](../review-open-prs.md) | [`review-open-prs.d/`](../review-open-prs.d/) |

All agent briefs start from [`claude-guards/agent-contract.md`](../../claude-guards/agent-contract.md).
