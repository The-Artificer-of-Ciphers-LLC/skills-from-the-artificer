# About the design of the commands

The commands are long procedures for an agent that works for hours, mostly with nobody watching. Their shape comes from watching such runs go wrong.

## One chain, four commands

Work moves through labels on the tracker, not through one big command. `/triage-review` ends at a label: `confirmed-bug` for a checked defect, `approved-…` for a request the maintainer accepted. `/bug-fixer` and `/feature-builder` start from these
labels. `/review-open-prs` handles what other people contribute.

The label is therefore the point where a mistake gets expensive. `confirmed-bug` starts work that can run to a merge with nobody watching. `/bug-fixer` does reproduce the bug again, but a wrong label still costs a whole run. That is why triage must verify the cause
itself before it sets the label, and why it never fixes anything.

## Why the main files are short

A long instruction is read once, at the start. Hours later, after the context has been compacted, it is gone. `/feature-builder` was once a single file of 128 KB. In 36 sessions that were compacted, one opened it again.

So the main file now holds what must be true all the time: the goals, the loop, the hard rules, the states. Each step has its own file, read when the step begins. After a compaction, the session reads the main file, the run file and
the step it is in.

Testing, review, shipping and the merge queue are the same for a feature and for a bug fix. `/feature-builder` therefore uses the files of `/bug-fixer`, with a table that translates the words. A rule learned in one command holds in both.
The price is that a change in `bug-fixer.d/` has to be read with both commands in mind.

## Why every step leaves a file

"I reviewed it" costs nothing to say. A step that leaves nothing behind cannot be told apart from a skipped one, and thinking steps were the ones that got skipped. So each blocking step writes a file, and a hook denies the next action until the file
exists: no design, no edit in `src/`; no review, no push.

Without the hook, the files are only a request. The gates on edits also have a gap: they do not act when the session runs in the main checkout, where feature and bug runs should start. There, the gates on push, PR and merge carry the weight. The general idea, and how to choose good artifacts, is described in [`artifact-gates`](../../artifact-gates/SKILL.md).

## Why a run must not stop

The most frequent failure was not wrong code. It was a run that sat still: a PR had merged, and nothing told the session. In 54 feature sessions, the owner had to restart a stopped run 129 times.

Three things work against that now. The state of the run is in a file, not in the conversation. A watcher runs in the background and wakes the session when a PR merges, fails or gets a comment. And a Stop hook objects when work is open and
nobody is waiting for it.

`/review-open-prs` solves it differently. There the loop is a script, and each PR gets a fresh session. A review does not need to remember the one before, and quality used to drop after the sixth to eighth PR in one session.

## Why it asks so little, and what it does ask

Questions stop a run until somebody answers. Feature runs used to ask before every push and merge. Of 58 such questions, 56 were answered with yes, after 47 hours of waiting in total. A question that is always answered the same way is
not a safeguard.

The questions that remain are the ones only an owner can answer: which behavior users should get, whether a recorded decision still holds, whether a request is wanted at all. For a feature, they are asked early, together with the plan, while
somebody is there.

What replaces the approval before a merge is evidence: a test run bound to the exact commit, two reviewers who did not write the change, and a merge queue that takes only what is green.

## Why cleanup is a script

A run leaves worktrees, branches, artifacts and scratch files behind. An agent that tidies up from memory with `rm` can delete another session's work. The scripts remove only what the run recorded or what they can prove is finished, and say
what they kept and why. If in doubt, they keep it.

## Why the tone is so strict

The files are blunt, and they quote real incidents with dates. A bare rule invites an exception; a rule with its reason is harder to argue away. When you adapt the commands, keep the reasons that apply to you. They carry over to another project
better than the exact commands do.

## Limits

The commands fit a project with one maintainer, a protected base branch and a strict test runner. They cost many tokens, because reviews are done twice and by fresh agents. And hooks catch only what they can see: a review file can still be
filled with a poor review.
