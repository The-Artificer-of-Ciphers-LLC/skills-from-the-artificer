# About the design of the commands

These commands define long procedures for an agent running for hours, mostly unattended. Their structure reflects lessons from watching earlier runs fail.

## One chain, four commands

Work moves through tracker labels rather than one monolithic command. `/triage-review` applies a label: `confirmed-bug` for a verified defect, or `approved-…` for an accepted request. `/bug-fixer` and `/feature-builder` start from those labels, while `/review-open-prs` handles contributor PRs.

Mistakes at the label step are expensive. `confirmed-bug` triggers autonomous work through merge. Although `/bug-fixer` reproduces the bug again, a wrong label still wastes an entire run. Therefore, triage must verify the root cause before setting the label and never applies fixes itself.

## Why the main files are short

Long instructions read at the start are lost hours later after context compaction. (Rationale: `/feature-builder` was once 128 KB, and only 1 of 36 compacted sessions re-read it.)

Therefore, the main file keeps only invariant rules: goals, loop, hard rules, and states. Each step lives in its own file, read when entered. After compaction, the session re-reads the main file, the run file, and the active step.

Testing, review, shipping, and the merge queue share the same workflow for features and bug fixes. `/feature-builder` reuses the files in `bug-fixer.d/` with a terminology mapping table. A rule learned in one command applies to both, so edits in `bug-fixer.d/` must account for both commands.

## Why every step leaves a file

Claiming "I reviewed it" costs nothing. A step without an artifact is indistinguishable from a skipped step, and thinking steps were skipped most often. Each blocking step writes a file, and a hook blocks the next action until it exists.

Without hooks, artifact files are only requests. Edit gates do not fire when a session runs in the main checkout, where feature and bug runs start. There, the push, PR, and merge gates enforce the rules. See [`artifact-gates`](../../artifact-gates/SKILL.md) for the general pattern and artifact selection.

## Why a run must not stop

The most common failure was not wrong code, but a stalled run after a PR merged. (Rationale: in 54 feature sessions, the owner had to restart stopped runs 129 times.)

Three mechanisms prevent stalls now. Run state lives in a file rather than in conversation memory. A background watcher wakes the session when a PR merges, fails, or receives a comment. A Stop hook objects when work remains open without an active waiter.

`/review-open-prs` solves this with a script loop that gives each PR a fresh session. Reviews do not need cross-PR memory, and quality previously degraded after six to eight PRs in one session.

## Why it asks so little, and what it does ask

Questions pause the entire run until answered. (Rationale: feature runs once asked before every push and merge. 56 of 58 answers were yes, costing 47 hours.) A question with a constant answer is not a safeguard.

The remaining questions are decisions only an owner can make: user-facing behavior choices, overriding recorded decisions, and accepting feature requests. For features, the command asks these early with the plan while someone is present.

Evidence replaces pre-merge approval: a test run bound to the exact commit, two independent reviewers, and a merge queue that merges only green PRs.

## Why cleanup is a script

Runs create worktrees, branches, artifacts, and scratch files. Cleaning up from memory with `rm` risks deleting another session's work. Cleanup scripts remove only recorded items or provably finished items, and report what they kept and why.

## Why the tone is so strict

The instructions are blunt and preserve incident rationales. A bare rule invites exceptions, whereas a rule paired with its failure history resists rationalization. When adapting these commands, keep the rationales that apply to your repository.

## Limits

These commands fit a project with one maintainer, a protected base branch, and a strict test runner. They consume many tokens because two fresh agents review every change. Hooks also verify only file presence, so a review file can still contain a weak review.
