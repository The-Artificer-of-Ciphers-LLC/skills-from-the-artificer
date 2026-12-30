# Build and ship a part

The workflow matches a bug fix, so read the shared files of `/bug-fixer` with the substitutions in the main file. This page documents only the differences.

**A docs-only part, such as an ADR**, takes a shorter path. Write `40-design.md` (*Promises*, *Blast radius*, *Rejected*) and edit the text. Then run `npm run lint:ci`, run one fresh reviewer, and write `60-review.json` and `70-docs.json`. Skip the test matrix and test run. `CLAUDE.md` lists which paths count as docs. Workflow, agent, and command files do not.

## 1. Tests and code: `03-test-and-fix.md`
- **Derive the test matrix from the behavior table** and *Must not trigger*, adding one row per input class and commonly forgotten edge cases. Use the `qa-test-architect` skill because a feature's input space is rarely obvious.
- **Test the main promise in Row 1** through the production path, using the real command and caller arguments. Rationale: an earlier test verified a property only for an argument that no production caller passes.
- RED means the promises fail because the feature is missing, not because a file fails to load.
- For a large part, run multiple agents sequentially in the worktree (each owning specific rows), or in parallel only on disjoint files.
- CI runs Stryker and requires an 80 % mutant kill rate. Assert concrete results, not mere existence.

## 2. Docs: before the review, with the code
Docs are part of the reviewed diff. Use the `writing-docs-with-diataxis` skill in American English, and document the implemented code rather than the design.

| Page | When |
|---|---|
| Reference: `docs/COMMANDS.md`, `docs/CONFIGURATION.md` … | always: every new command, flag, and key, with default and exact meaning |
| Explanation: `docs/features/<slug>.md`, the ADR | always: what it does and why. Never edit `docs/FEATURES.md`, which is generated from the first (`CONTRIBUTING.md`, *Adding a feature*). |
| How-to: `docs/how-to/<verb>-<noun>.md`, listed in `docs/README.md` | when a user needs multiple steps from "off" to a result, or configuration of another feature. Include what happens when nothing triggers. |
| Tutorial | only when a newcomer starts here (rare). |

The docs lint checks only that a doc file changed. Rationale: an earlier feature passed every gate without a user-facing usage page.

For an internal part (a refactor or lint rule), state that reason in the two skip fields below.

**Write `70-docs.json`** in the artifact folder. The gate validates it when opening the PR. Incorrect shapes caused 48 gate denials:

```json
{ "quadrants": { "reference": ["docs/COMMANDS.md"], "explanation": ["docs/FEATURES.md"], "howTo": "docs/how-to/verb-noun.md", "tutorial": null },
  "enablementSequence": ["gsd config-set x.enabled true", "gsd-tools x run"],
  "howToSkipReason": null, "tutorialSkipReason": "adds a command to an existing loop, not a new entry point",
  "blocking_issues": [] }
```

- `enablementSequence`: commands from "off" to a result. Always provide a list (`[]` if nothing needs enabling). If it has more than one command, `howTo` must name an existing page listed in `docs/README.md`.
- If `howTo` is null, set `howToSkipReason`. If `tutorial` is null, set `tutorialSkipReason`.
- `blocking_issues`: numbers of open issues that a promise still depends on. The Stop hook keeps the run open until they close. Mentioning a dependency only in prose postpones the promise.

**Create a changeset** for user-visible changes using the `changeset-author` skill with `pr: 0` for now. Never edit `CHANGELOG.md`. If `src/` changed with nothing user-visible, add the `no-changelog` label to the PR.

## 3. Review: `04-review.md`
Provide `40-design.md` to both reviewers. Reviewer A must also verify that every promise of this part is delivered, by code that something really calls. Reviewer A must also verify that no unapproved scope was added.

`security-review` inspects the session folder rather than a passed path. Its reviewer must first verify that `git branch --show-current` and `git diff --name-only origin/next...` show this part. If not, the reviewer must inspect `git -C <worktree> diff origin/next...<commit>` directly and state so. Reviewing the wrong tree falsely reports "clean".

Respect the stop rule: **a second finding of the same kind means the design is wrong**. Rationale: earlier single features required 13 review agents when flaws were patched instead of redesigned. Return to `40-design.md`, fix the shape there, and then update the code.

## 4. Ship: `05-ship.md`
- The feature PR template requires more detail than a bug fix: list each promise with its verifying test or evidence.
- Use `Closes #<part>`, never the epic. Only the final part may close the epic, as decided in `05-finish.md`.
- Include *Limits* from the design as facts, never as open questions. The gate rejects open questions. Resolve them with the owner first.
- The gate matches specific words. If a feature name contains a blocked word (such as "unresolved"), rephrase it truthfully without changing the meaning.
- **If only one part remains**, update the ADR status in its PR to the final completed status.
- Write `80-ship.json` as specified. Nothing blocks on it here, but cleanup reads it.

**Return to the loop immediately.** The next ready part does not wait for this merge unless its `after` field requires it.

## 5. After the merge: `06-queue.md`
In addition to the standard post-merge steps:
1. Check off the part's box in the epic. Inspect `status` to see which parts became `READY`, and pick one.
2. If an active later part touches the same files, run `git merge-tree` against `next` immediately.
3. If the merge changed an assumption that another part's design relies on, update that design first.
