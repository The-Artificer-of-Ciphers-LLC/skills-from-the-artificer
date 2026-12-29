# CLAUDE.md snippet — cost-tier-routing

Add this block to `CLAUDE.md` in any project where you want `cost-tier-routing` applied automatically. A skill runs when Claude judges it relevant. A standing rule covers cases where Claude would start searching directly.

---

````markdown
## Cost discipline

These rules are for the main conversation. If you are a subagent, ignore this section and do your task.

Use the cost-tier-routing skill to decide who does the work:

- **haiku-scout** — searches that take several tries or return a lot, reading more than about 200 lines to pull out facts, running a test suite, build, or log command with long output.
- **haiku-importer** — data conversion, and repo-wide edits with an exact rule and a command that proves the result.
- **sonnet-coder** — a settled change that spans files or needs an edit-and-test loop, including tests and bugs with a known cause.
- **Opus** — a failure with an unknown cause, design and tradeoffs, UI from a picture, code review. Handle this directly if you run on Opus or Fable; otherwise dispatch it.

Do these directly, regardless of the list above: one search, read, or command that returns less than about 200 lines; a small edit (up to about 25 lines, five edits at most) in open files; and an investigation where each step decides the next.

When you dispatch:

- Name one of the agents above, or pass `model:`. Otherwise, `general-purpose`, `Explore`, and `Plan` inherit your model.
- State the exact files, the exact change or question, the output you want, and the verification command.
- If the result fails because a step was skipped, retry once at `effort: high`. If the approach was wrong, or the retry failed, move up one model.
````

---

## Verification

In a session with the entry in place, run this prompt:

```
find all files in the project that import FinanceKit and list what each one uses it for
```

Verify that Claude dispatches an `Agent` call to `haiku-scout`. If Claude searches directly several times instead, verify that a `CLAUDE.md` file applies to the project.

## If you have the older block

Earlier versions of this file had a longer block headed `"COST DISCIPLINE (NON-NEGOTIABLE — BLOCKS ALL DIRECT IO)"`. Replace that block, because three flaws in it work against current models:

- **It contradicted the skill.** It banned every direct read with no exception, while the skill allows short reads. Current models follow instructions literally, so the ban wins and trivial lookups get dispatched.
- **Its self-check stopped everything.** Question 1 asked whether the model was Opus and stopped on any YES, so every call on Opus failed the check.
- **It reached the subagents.** `CLAUDE.md` loaded into custom subagents, so scouts were told not to read and to dispatch another scout. The new block excludes subagents, and the two Haiku agents no longer load `CLAUDE.md`.

The shorter block is also cheaper because it sits in the context of every session.
