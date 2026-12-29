# How to adapt the commands to your repository

These commands encode the tools and rules of [open-gsd/gsd-core](https://github.com/open-gsd/gsd-core). Unedited, they assume tools and conventions your repository may lack. Work in a fork and complete these steps.

## 1. Set the fixed values

```zsh
grep -rnE 'open-gsd|trek-e|plex2|holodeck|projects/skills-from-the-artificer' commands --include='*.md' --exclude-dir=docs --exclude=README.md
```

Update every match, not only the parameters:

| Value | Replace with |
|---|---|
| `open-gsd/gsd-core` | Your repository (parameterized in `review-open-prs.md`, literal in several section examples) |
| `trek-e`, `OWNER_NAMES` | Your maintainer login and names |
| `…/projects/skills-from-the-artificer` | Your checkout path |
| `plex2`, `holodeck` | Your test machines, or remove them with the runner |

The base branch `next` is a parameter in `/feature-builder`, `/bug-fixer`, and `/review-open-prs`. However, many commands spell it out, and `/triage-review` has no option for it. Search for `next` as well:

```zsh
grep -rnE 'origin/next|`next`|--branch next' commands --include='*.md' --exclude-dir=docs
```

## 2. Replace the test runner

`/feature-builder` and `/bug-fixer` use `gsd-test`, a remote runner that tests a commit and prints `{"type":"verdict","outcome":"passed"}`. The main description lives in [`bug-fixer.d/03-test-and-fix.md`](../bug-fixer.d/03-test-and-fix.md). Find all references:

```zsh
grep -rln 'gsd-test\|gsd-verify-and-record' commands --include='*.md' --exclude-dir=docs
```

Preserve one invariant: **a pass must belong to one exact commit**. Your replacement runner must identify which commit passed.

`/review-open-prs` uses the runner only in [`10-regenerate.md`](../review-open-prs.d/10-regenerate.md). If your repository has no conflicting generated files, remove that step.

## 3. Point to your own rules

The commands read `CLAUDE.md`, `CONTRIBUTING.md`, `docs/adr/`, `CONTEXT.md`, and `.out-of-scope/`. Update any differing paths. If your project has no recorded decisions, remove those checks instead of letting them return empty.

## 4. Match labels, branches, and templates

| Identifier | Purpose |
|---|---|
| `needs-triage`, `needs-reproduction` | Input for `/triage-review` |
| `confirmed-bug` | Input for `/bug-fixer` |
| `approved-feature`, `approved-enhancement` | Start for `/feature-builder` |
| `bug`, `wontfix`, `duplicate`, `possible-duplicate`, `enhancement`, `feature-request`, `ready-for-human` | Outcomes of `/triage-review` |
| `<prefix>/<issue>-<slug>` | Branch naming recognized by cleanup scripts |
| `.github/PULL_REQUEST_TEMPLATE/{fix,feature,enhancement}.md` | PR body templates |

Create these labels or update the names in the commands. `/review-open-prs` uses additional review-status labels; search its section files for `label`.

## 5. Decide about the merge queue

`/feature-builder` and `/bug-fixer` enqueue PRs while checks run, relying on the queue to merge green PRs.

**If your base branch lacks a merge queue**, update [`05-ship.md`](../bug-fixer.d/05-ship.md) and [`06-queue.md`](../bug-fixer.d/06-queue.md) to wait for green checks. Update the queueing rules in both main files, [`09b-merge.md`](../review-open-prs.d/09b-merge.md), and [`06-out-of-scope-pr.md`](../triage-review.d/06-out-of-scope-pr.md) as well.

## 6. Provide project dependencies

- Add a review agent named `maintainer-reviewer` in `.claude/agents/`.
- Provide the npm scripts called by the commands (such as `build:lib` and `lint:ci`) or your equivalents.
- Replace changeset fragments with your release-notes mechanism.
- Supply the scripts and skills marked *target project* under [Requirements](reference.md#requirements).

## 7. Replace the lists of known mistakes

Keep the structure and replace the entries, which reflect one project's history:

- The extra-requirements table in [`feature-builder.d/03-design.md`](../feature-builder.d/03-design.md).
- *Before the test run* in [`bug-fixer.d/03-test-and-fix.md`](../bug-fixer.d/03-test-and-fix.md).
- *Guards you will meet* in each main file.

## 8. Choose the code graph

The commands query Memtrace first and fall back to CodeGraph and git, even mid-run. For CodeGraph alone, set `MEMTRACE` to `off` in `review-open-prs.md`; the other commands detect it automatically. If you use neither, rewrite the *Tools* tables.

## 9. Configure the gates

`gsd-phase-gate.cjs` is silent outside gsd-core. Use [`artifact-gates/`](../../artifact-gates/) starting from [`full-example.json`](../../artifact-gates/contracts/full-example.json). Compare it with the [table of artifacts](reference.md#artifacts-and-gates). It lacks a `70-docs.json` gate and requires green checks before merge. Relax that requirement when using a merge queue.

## 10. Test on a small issue

Run `/triage-review --dry-run --issue <N>` first, then `/feature-builder --issue <N> --plan-only`, and then `/bug-fixer` on one simple issue.
