# The plan, and the owner's yes

## 1. One part or several?
Several, when the issue is called an epic, has sub-issues or lists phases, or when the count from `01-research.md` does not fit one PR that a person can review. Otherwise one part, and most of this file falls away: go to section 4.

## 2. Cut the parts
- **Each part is one issue and one PR, and is useful or harmless on its own.** After each merge, `next` works.
- Cut where the code is cut: a part whose blast radius reaches into the next part's symbols is cut in the wrong place.
- What introduces something comes before what uses it. A lint rule or an empty allowlist that forbids the old way comes **last**, after a part that moves every site.
- Follow the issue's own phases when they still fit. When the site count says that a phase is too big, split it now, in the plan. Late splits were the most frequent plan question in past runs.
- **`after`** names the parts that must be merged first. Leave it empty wherever that is true: independent parts are built side by side.
- Large mechanical sweeps: a few big batches with one rule, not many small PRs (owner, 2026-11-22: "lets do all the 60 lines or fewer in one batch").

**An ADR**, when the feature makes an architectural decision: its own first part, docs only. The rules in `CONTRIBUTING.md` hold: an approved issue before the file, named `docs/adr/<issue>-<slug>.md`, one decision per PR. It closes its own
sub-issue, never the epic. Amending an accepted ADR has its own lighter way (`docs/contributor-standards.md`). Parts that depend on the decision come `after` it.

## 3. Coverage
Call the `adr-phase-coverage` skill with the numbered list of promises and the parts. **Every promise belongs to exactly one part.** Nobody's promise is the one that ships as a lie; two owners build it twice. Fix the plan until that holds.

Then attack the plan once with the `grilling` skill, against yourself: which part will turn out twice as big, what breaks for an existing user in between, what is assumed and not checked?

## 4. Write it down
Put the parts into the run file: title, `after`, state `queued`. A part that has no issue yet goes into `planned` (`{"title": "…", "after": ["<title or number>"]}`) until section 6 gives it a number:
`issues` takes only real issue numbers, and the scripts refuse the whole file otherwise.

Show the owner the plan as a table in the chat, in plain words:

| Part | What a user or maintainer gets | Issue | After | Size (files, sites) | Risk |
|---|---|---|---|---|---|

Below it, briefly: promises that no part covers and why (normally none), sub-issues to create and labels to set, what was found to be different from what the issue says.

## 5. Ask once
With `--autonomous`, the plan is approved, including the sub-issues that the epic itself describes. One thing is still asked, now and not at 2 in the morning: a missing `approved-*` label, for the issue or for sub-issues.
With `--plan-only`, show the plan, set every part to `skipped` ("plan only"), empty `planned`, and go to the cleanup and report in `05-finish.md`.

1. **The open behaviors** from `01-research.md`, one `AskUserQuestion` each, recommendation first.
2. **The plan**, last. The question itself names: number of PRs, sub-issues to create, labels to set, and that after this yes the agent pushes, opens and enqueues all of them without asking again, setting `GSD_PR_GATES_OK=1` once tests, reviews and lint are clean.
   Options: build it all (recommended) · only part 1 for now · change the plan.

Record the answer in `plan_approved` with the time. A "yes" is a yes for the whole plan, over night and across compactions. Do not ask again at part 2.

"Only part 1" → the others become `skipped`, "later, owner". Label refused → the part is `skipped`. No label yet → `needs-decision`.

## 6. Create the issues
Right after the yes, all of them, with `GSD_ISSUE_TRIAGE_OK=1`:

- Look for an existing one first (`gh issue list --search`). Duplicates have happened.
- Fill the matching template in `.github/ISSUE_TEMPLATE/`, every field. Give it its promises, word for word, and its limits.
- Link it to the epic as a sub-issue, set the labels of the plan, and move it from `planned` to `issues` with its number; correct `after` and `promises`.

Then the loop: `03-design.md` for the first ready part.

## When the plan changes later
Work shows that a part is wrong, too big or not needed? Stop that part, keep the others going, and ask once with the new cut. Fixing how a part is built is not a change of the plan. Dropping a promise always is.
