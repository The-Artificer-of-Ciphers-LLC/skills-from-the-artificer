# How to adapt the commands to your repository

The commands encode the tools and rules of one project, [open-gsd/gsd-core](https://github.com/open-gsd/gsd-core). Unedited, they will refer with confidence to things your repository does not have. Work in a fork, and go through these points.

## 1. Set the fixed values

```zsh
grep -rnE 'open-gsd|trek-e|plex2|holodeck|projects/skills-from-the-artificer' commands --include='*.md' --exclude-dir=docs --exclude=README.md
```

Change every match, not only the parameters:

| Value | Replace with |
|---|---|
| `open-gsd/gsd-core` | your repository. It is a parameter in `review-open-prs.md`, and written out in the examples of several section files. |
| `trek-e`, `OWNER_NAMES` | the maintainer's login and names |
| `…/projects/skills-from-the-artificer` | the path of your checkout |
| `plex2`, `holodeck` | your test machines, or remove them with the runner (next point) |

The base branch `next` is a parameter of `/feature-builder`, `/bug-fixer` and `/review-open-prs`, but many commands in the texts spell it out, and `/triage-review` has no option for it. Look for `next` too:

```zsh
grep -rnE 'origin/next|`next`|--branch next' commands --include='*.md' --exclude-dir=docs
```

## 2. Replace the test runner

`/feature-builder` and `/bug-fixer` rely on `gsd-test`, a remote runner that tests a commit and prints `{"type":"verdict","outcome":"passed"}`. The main description is in [`bug-fixer.d/03-test-and-fix.md`](../bug-fixer.d/03-test-and-fix.md), which both commands use. The name appears in many other files:

```zsh
grep -rln 'gsd-test\|gsd-verify-and-record' commands --include='*.md' --exclude-dir=docs
```

Keep one property: **a pass belongs to one exact commit**. Your replacement must be able to show which commit passed.

`/review-open-prs` uses the runner only in [`10-regenerate.md`](../review-open-prs.d/10-regenerate.md). If you have no generated files that conflict, remove that step. `/test` is only a wrapper around `gsd-test-both`; replace or delete it.

## 3. Point to your own rules

The commands read `CLAUDE.md`, `CONTRIBUTING.md`, `docs/adr/`, `CONTEXT.md` and `.out-of-scope/`. Change the names if yours differ. If your project has no recorded decisions, remove those checks rather than let them come back empty.

## 4. Match labels, branches and templates

| Used | For |
|---|---|
| `needs-triage`, `needs-reproduction` | input of `/triage-review` |
| `confirmed-bug` | input of `/bug-fixer` |
| `approved-feature`, `approved-enhancement` | start of `/feature-builder` |
| `bug`, `wontfix`, `duplicate`, `possible-duplicate`, `enhancement`, `feature-request`, `ready-for-human` | outcomes of `/triage-review` |
| `<prefix>/<issue>-<slug>` | branches; the cleanup scripts recognize them by it |
| `.github/PULL_REQUEST_TEMPLATE/{fix,feature,enhancement}.md` | PR texts |

Create the labels, or change the names in the commands. `/review-open-prs` sets a few more of its own, for example for the review status; search its section files for `label`.

## 5. Decide about the merge queue

`/feature-builder` and `/bug-fixer` enqueue a PR while its checks still run, and rely on the queue to merge only what is green. **If your base branch has no merge queue**, change [`05-ship.md`](../bug-fixer.d/05-ship.md) and
[`06-queue.md`](../bug-fixer.d/06-queue.md) so that the merge waits for green checks. Do the same with the rules about enqueueing in both main files, [`09b-merge.md`](../review-open-prs.d/09b-merge.md) and [`06-out-of-scope-pr.md`](../triage-review.d/06-out-of-scope-pr.md).

## 6. Provide what the project supplied

- a review agent named `maintainer-reviewer`, in your `.claude/agents/`;
- the npm scripts the commands call, such as `build:lib` and `lint:ci`, or your equivalents;
- your own way to record release notes, in place of changeset fragments;
- the scripts and skills marked *target project* under [Requirements](reference.md#requirements).

## 7. Replace the lists of known mistakes

Keep the mechanism and replace the entries. They are one project's history:

- the table of what a feature also needs, in [`feature-builder.d/03-design.md`](../feature-builder.d/03-design.md);
- *Before the test run*, in [`bug-fixer.d/03-test-and-fix.md`](../bug-fixer.d/03-test-and-fix.md);
- *Guards you will meet*, in each main file.

## 8. Choose the code graph

The commands ask Memtrace first and fall back to CodeGraph and git, also in the middle of a run. With CodeGraph alone, set `MEMTRACE` to `off` in `review-open-prs.md`; the others notice by themselves. With neither, rewrite the *Tools* tables.

## 9. Set up the gates

`gsd-phase-gate.cjs` is silent outside gsd-core. Use [`artifact-gates/`](../../artifact-gates/) and start from its [`full-example.json`](../../artifact-gates/contracts/full-example.json). Compare it with the [table of artifacts](reference.md#artifacts-and-gates): it has no gate for
`70-docs.json`, and it accepts a merge only when the checks are recorded as green. With a merge queue, relax that.

## 10. Try it on something small

Run `/triage-review --dry-run --limit 3` first, then `/feature-builder --issue <N> --plan-only`, then `/bug-fixer` on one simple issue.
