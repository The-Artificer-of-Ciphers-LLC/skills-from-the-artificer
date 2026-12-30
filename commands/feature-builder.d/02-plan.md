# The plan, and the owner's yes

## 1. One part or several?
Split the work into parts if the issue is an epic, has sub-issues, lists phases, or exceeds one PR that a person can review. Otherwise, use one part and skip directly to section 4.

## 2. Cut the parts
- **Make each part one issue and one PR that is useful or harmless alone.** Keep `next` working after each merge.
- Cut along code boundaries: a part whose blast radius reaches into the next part's symbols is cut in the wrong place.
- Order dependencies correctly: what introduces a capability comes before what uses it. Place any lint rule or empty allowlist that forbids the old way **last**, after moving every site.
- Follow the issue's own phases when they still fit. If the site count shows that a phase is too large, split it now in the plan. Rationale: late splits were the most frequent plan question in earlier runs.
- **`after`** lists the parts that must merge first. Leave `after` empty wherever possible so independent parts build in parallel.
- Group large mechanical sweeps into a few big batches with one rule instead of many small PRs. Rationale: large mechanical sweeps under one rule belong in a few large batches rather than many small PRs.

**An ADR**, when the feature makes an architectural decision, forms its own first docs-only part. Follow `CONTRIBUTING.md`: obtain an approved issue first, name the file `docs/adr/<issue>-<slug>.md`, and keep one decision per PR. The ADR PR closes its own sub-issue, never the epic. Amending an accepted ADR follows a lighter process (`docs/contributor-standards.md`). Parts that depend on the decision go `after` it.

## 3. Coverage
Run `adr-phase-coverage` with the numbered promises and parts. Assign each promise to one part so none is missed or duplicated. Revise the plan until coverage is exact.

Then challenge the plan with the `grilling` skill. Identify which part might double in size, what breaks for an existing user in between, and what remains unverified.

## 4. Write it down
Record the parts in the run file with title, `after`, and state `queued`. Put any part without an issue into `planned` (`{"title": "…", "after": ["<title or number>"]}`) until section 6 assigns its number. `issues` accepts only real issue numbers, and scripts reject the file otherwise.

Present the plan to the owner as a plain-language table in chat:

| Part | What a user or maintainer gets | Issue | After | Size (files, sites) | Risk |
|---|---|---|---|---|---|

Below the table, briefly list any uncovered promises and why (normally none), sub-issues to create, labels to set, and differences from the issue text.

## 5. Ask once
With `--autonomous`, the plan counts as approved, including sub-issues that the epic describes. Ask now—not at 2 AM—for any missing `approved-*` label on the issue or sub-issues.
With `--plan-only`, display the plan, set every part to `skipped` ("plan only"), empty `planned`, and proceed to cleanup and reporting in `05-finish.md`.

1. Ask each **open behavior** from `01-research.md` with one `AskUserQuestion`, placing your recommendation first.
2. Ask for **plan approval** last. State the PR count, sub-issues to create, and labels to set. State that approval authorizes pushing, opening, and enqueueing all parts without asking again. Note that `GSD_PR_GATES_OK=1` is set once tests, reviews, and lint are clean.
   Options: build it all (recommended) · only part 1 for now · change the plan.

Record the answer and timestamp in `plan_approved`. An approval covers the entire plan overnight and across compactions; do not ask again at part 2.

If the owner picks "only part 1", mark the others `skipped` ("later, owner"). If a label is refused, mark the part `skipped`. If no label exists yet, mark it `needs-decision`.

## 6. Create the issues
Immediately after approval, create all planned issues with `GSD_ISSUE_TRIAGE_OK=1`:

- Search for an existing issue first (`gh issue list --search`) to avoid duplicates.
- Fill every field of the matching template in `.github/ISSUE_TEMPLATE/`. Copy its promises word for word, and include its limits.
- Link each issue to the epic as a sub-issue and apply the planned labels. Move it from `planned` to `issues` with its number. Update `after` and `promises` accordingly.

Start the loop with `03-design.md` for the first ready part.

## When the plan changes later
If a part is wrong, too big, or unnecessary, pause it and keep others running. Ask once with the new cut. Changing how a part is built is not a plan change; dropping a promise always is.
