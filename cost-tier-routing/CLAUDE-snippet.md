# CLAUDE.md snippet — cost-tier-routing

Add this block to `CLAUDE.md` in any project where you want cost-tier-routing applied without having to ask for it. A skill runs when Claude judges it relevant; a standing rule covers the times it would otherwise just start searching.

---

````markdown
## Cost discipline

These rules are for the main conversation. If you are a subagent, ignore this section and do your task.

Use the cost-tier-routing skill to decide who does the work:

- **haiku-scout** — searches that take several tries or return a lot, reading more than about 200 lines to pull out facts, running a test suite, build or log command with long output.
- **haiku-importer** — data conversion, and repo-wide edits with an exact rule and a command that proves the result.
- **sonnet-coder** — a settled change that spans files or needs an edit-and-test loop, including tests and bugs with a known cause.
- **Opus** — a failure with an unknown cause, design and tradeoffs, UI from a picture, code review. That is you if you run on Opus or Fable; otherwise dispatch it.

Do these directly, whatever the list above says: one search, read or command that brings back less than about 200 lines, a small edit (up to about 25 lines, five edits at most) in files you already have open, and an investigation where each step decides the next.

When you dispatch:

- Name one of the agents above, or pass `model:`. `general-purpose`, `Explore` and `Plan` inherit your model otherwise.
- State the exact files, the exact change or question, the output you want, and the command that verifies it.
- If the result fails because a step was skipped, retry once at `effort: high`. If the approach was wrong, or the retry failed, move up one model.
````

---

## Verification

In a session with the entry in place, run:

```
find all files in the project that import FinanceKit and list what each one uses it for
```

You should see an `Agent` dispatch to `haiku-scout`. If Claude searches directly several times instead, check that the entry is in a `CLAUDE.md` that applies to the project.

## If you have the older block

Earlier versions of this file had a longer block headed "⛔ COST DISCIPLINE (NON-NEGOTIABLE — BLOCKS ALL DIRECT IO)". Replace it. It was written for models that needed pushing, and three things in it now work against you:

- **It contradicted the skill.** It banned every direct read with "no exception", while the skill allows short reads. Current models follow instructions more literally, so the ban wins and trivial lookups get dispatched.
- **Its self-check stopped everything.** Question 1 was "Am I on opus right now?" and the rule was "if any answer is YES, stop", so on Opus every call failed the check.
- **It reached the subagents.** `CLAUDE.md` loads into custom subagents too, so scouts were told not to read and to dispatch a scout. The new block excludes subagents, and the two Haiku agents no longer load `CLAUDE.md`.

The shorter block is also cheaper: it is in the context of every session.
