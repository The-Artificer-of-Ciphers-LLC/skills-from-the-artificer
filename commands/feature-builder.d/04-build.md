# Build and ship a part

The way is the same as for a bug fix, so the shared files of `/bug-fixer` describe it. Read each with the replacements in the main file. This page holds what is different.

**A part that only changes docs, such as an ADR**, takes a short way: `40-design.md` with *Promises*, *Blast radius* and *Rejected*, the text, `npm run lint:ci`, one fresh reviewer, `60-review.json`, `70-docs.json`. No matrix, no test run:
`CLAUDE.md` lists the paths that count as docs. Workflow, agent and command files do not.

## 1. Tests and code: `03-test-and-fix.md`
- **The matrix comes from the behavior table** and *Must not trigger*, one row for each input class, then the rows that people forget. Use the `qa-test-architect` skill: a feature's input space is seldom obvious.
- **Row 1 is the main promise**, through the path that production uses: the real command, the arguments the shipping callers pass. A test once proved a property only for an argument that no real caller gives.
- RED means: the promises fail because the feature is missing, not because a file does not load.
- Large part → several agents one after another in the worktree, each with its rows; or side by side only for files that do not meet.
- Stryker runs in CI and wants 80 % of the mutants killed. Assert results, not that something exists.

## 2. Docs: before the review, with the code
Docs are part of what gets reviewed. Use the `writing-docs-with-diataxis` skill, in American English, and describe the code as it is now, not the design.

| Page | When |
|---|---|
| Reference: `docs/COMMANDS.md`, `docs/CONFIGURATION.md` … | always: every new command, flag and key, with default and exact meaning |
| Explanation: `docs/features/<slug>.md`, the ADR | always: what it does and why it is like this. `docs/FEATURES.md` is generated from the first; never edit it (`CONTRIBUTING.md`, *Adding a feature*). |
| How-to: `docs/how-to/<verb>-<noun>.md`, listed in `docs/README.md` | when a user needs more than one step from "off" to a result, or a setting of another feature. Include what it looks like when nothing happens. |
| Tutorial | only when a newcomer would start here. Rare. |

The docs lint only checks that some file moved. A feature once passed every gate with no page that said how to use it.

A part that a user does not see (a refactor, a lint rule) says so in the two reasons below.

**`70-docs.json`**, in the artifact folder. The gate reads it when the PR is opened; its shape was the reason for 48 denials:

```json
{ "quadrants": { "reference": ["docs/COMMANDS.md"], "explanation": ["docs/FEATURES.md"], "howTo": "docs/how-to/verb-noun.md", "tutorial": null },
  "enablementSequence": ["gsd config-set x.enabled true", "gsd-tools x run"],
  "howToSkipReason": null, "tutorialSkipReason": "adds a command to an existing loop, not a new entry point",
  "blocking_issues": [] }
```

- `enablementSequence`: the commands from "off" to a result. Always a list, `[]` when there is nothing to switch on. More than one → `howTo` must be a page that exists and is listed in `docs/README.md`.
- No how-to → `howToSkipReason`. No tutorial → `tutorialSkipReason`.
- `blocking_issues`: numbers of open issues that a promise still depends on. The Stop hook keeps the run open until they are closed. A dependency that is only mentioned in prose is a postponed promise.

**Changeset** for what a user notices: `changeset-author` skill, `pr: 0` for now. Never edit `CHANGELOG.md`. Nothing to notice, but `src/` changed → the PR gets
the `no-changelog` label.

## 3. Review: `04-review.md`
Both reviewers get `40-design.md`. Reviewer A also answers: is every promise of this part delivered, by code that something really calls? Is there more than was approved?

`security-review` looks at the folder of the session, not at a path it is told. Its reviewer first checks that `git branch --show-current` and `git diff --name-only origin/next...` show this part. If they do not, it reads
`git -C <worktree> diff origin/next...<commit>` itself and says so. A review of the wrong tree reports "clean".

The rule about stopping counts here most of all: single features went through 13 review agents. **A second finding of the same kind means that the design is wrong.** Go back to `40-design.md`, change the shape there, then the code.

## 4. Ship: `05-ship.md`
- The PR template asks for more than the one for a fix. Each promise is listed with the test or evidence that shows it.
- `Closes #<part>`, never the epic. Only the last part may close the epic, and `05-finish.md` decides that.
- *Limits* from the design go in as facts. A question does not: the gate refuses it, and it belongs to the owner before the PR.
- The gate matches words. When the feature's own name contains one of them ("unresolved"), describe it in other words; the text must stay true.
- **Only one part left?** Its PR also sets the ADR to the status it gets when the work is done.
- Write `80-ship.json` as described there. Nothing blocks on it here, but cleanup reads it.

**Then go back to the loop at once.** The next ready part does not wait for this merge unless its `after` says so.

## 5. After the merge: `06-queue.md`
In addition to the steps there:
1. Tick the part's box in the epic. `status` now shows which parts became `READY`; take one.
2. A later part that is already in work and touches the same files: `git merge-tree` against the new `next` now, not on the day it ships.
3. The merge changed something that another part's design relies on → correct that design first.
