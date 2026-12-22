# Dispatch Prompt Templates

One brief per tier, plus one for diagnosis. Fill in the bracketed sections and dispatch via the `Agent` tool.

Set `model:` on every dispatch unless the chosen `subagent_type` pins a model in its frontmatter. `general-purpose`, `Explore` and `Plan` otherwise inherit the main conversation's model, so a lookup from an Opus session runs on Opus.

`effort` can be passed on the call too (Claude Code 2.1.292 or later). Leave it at `medium` for a first attempt; use `high` to retry a skipped step.

The `haiku-scout`, `haiku-importer` and `sonnet-coder` agents ship with `cost-tier-routing`. Without them, use the `general-purpose` form shown under each brief.

---

## Contents

- [Scout brief (haiku-scout)](#scout-brief-haiku-scout)
- [Coder brief (sonnet-coder)](#coder-brief-sonnet-coder)
- [Architect brief](#architect-brief)
- [Diagnosis brief (failure with an unknown cause)](#diagnosis-brief-failure-with-an-unknown-cause)
- [Anti-templates (what NOT to write)](#anti-templates-what-not-to-write)

## Scout brief (haiku-scout)

```
TASK: <one sentence — what fact / location / count to return>

CONTEXT (only if it changes what to report): <what the user is trying to accomplish>

WHERE TO LOOK: <directory or file glob — split jobs that need more than about 100K tokens of reading>

PROJECT RULES: <anything from CLAUDE.md the scout needs; the Haiku agents do not load it>

RUN (only if a command is needed): <exact test, build or log command>

WHAT TO RETURN:
- <field 1, e.g. file paths>
- <field 2, e.g. line numbers>
- <field 3, e.g. surrounding 3 lines>

FORMAT: <bullet list | JSON | one-line answer>

COVERAGE: list the patterns you ran and the directories you covered.

DO NOT: do not edit, do not synthesize, do not propose changes — just report.
```

Dispatch:

```
Agent(
  description: "<5-word summary>",
  subagent_type: "haiku-scout",                 // OR
  subagent_type: "general-purpose", model: "haiku",
  prompt: "<filled brief above>"
)
```

For a repo-wide edit with an exact rule, use `haiku-importer` (or `general-purpose` with `model: "haiku"`), replace the DO NOT line with the rule, and add the command that proves the result.

---

## Coder brief (sonnet-coder)

```
TASK: <verb + object — "Add a test for", "Refactor", "Extract">

TARGET:
- file: <absolute path>
- symbol: <function / class / module name>

CHANGE:
- <bullet 1>
- <bullet 2>

CONSTRAINTS:
- preserve: <existing patterns, public APIs, file structure>
- do not introduce: <new deps, abstractions the change does not ask for, surrounding cleanup>

CAUSE (bug fixes only): <the known root cause, one sentence — if you cannot write this, diagnose first>

VERIFICATION:
- run: <command — usually a test or typecheck>
- expect: <pass / specific output>

DO NOT:
- do not refactor surrounding code
- do not add error handling for impossible cases
- do not change public APIs
- if the check fails for a reason this brief does not explain, stop and report it
- do not rewrite source from a script (python, node, sed, perl, a redirect): read the span, then use Edit
- if a hook denies a call, do what it says or stop and report it; do not re-run a trimmed version

REPORT: every change made, the check's result, what you assumed, what you did not test
```

Dispatch:

```
Agent(
  description: "<5-word summary>",
  subagent_type: "sonnet-coder",                // OR
  subagent_type: "general-purpose", model: "sonnet",
  prompt: "<filled brief above>"
)
```

---

## Architect brief

When the main conversation runs on Opus or Fable, architect work **stays there**: dispatching moves the work sideways and adds latency. Dispatch when the main conversation runs on Sonnet or Haiku, or when you want an isolated second opinion (review, ADR draft from a clean read of the code).

```
QUESTION: <the actual design question, phrased as a question>

WHAT IS DECIDED (not up for debate):
- <constraint 1>
- <constraint 2>

WHAT IS OPEN (axes the dispatch may vary):
- <option dimension 1>
- <option dimension 2>

EVIDENCE NEEDED:
- file paths: <where to read>
- prior decisions: <ADRs, commits, mempalace rooms>
- benchmarks: <if any>

DELIVERABLE: <ADR draft | tradeoff table | recommendation with rationale>

OPUS-JUSTIFIED: <why Sonnet is not enough>
```

The last line is there because the `agent-dispatch-guard` hook in `claude-guards` denies an Opus dispatch without it. It is a useful check even where the guard is not installed.

Dispatch:

```
Agent(
  description: "<5-word summary>",
  subagent_type: "general-purpose", model: "opus", effort: "medium",
  prompt: "<filled brief above>"
)
```

---

## Diagnosis brief (failure with an unknown cause)

Diagnosis is architect work. In an Opus or Fable main conversation, use this as your own checklist and follow the trail yourself; only bulky side jobs go to a scout. On a Sonnet or Haiku session, dispatch it the same way as the architect brief.

```
SYMPTOM: <what happens, what should happen, exact error text>

REPRODUCES: <command or steps, and how often>

ALREADY RULED OUT: <what was tried and what it showed>

FIND: the root cause, and the evidence that separates it from the next most likely cause

DO NOT: do not change code. Return the cause, the evidence, and a coder brief for the fix.
(If two attempts at this same cause already failed, replace that line with: make the fix and run <command>.)

OPUS-JUSTIFIED: root cause unknown
```

---

## Anti-templates (what NOT to write)

- ❌ "Look around the codebase and figure out what to do." → No target, no return shape. Scout will burn tokens exploring.
- ❌ "Fix the bug in auth." → No file, no cause, no verification. Coder will fix a symptom. Diagnose first.
- ❌ "Read these 12 files and summarize them." → If you already know the 12 files, give scouts focused questions about them. Pulling all 12 into the main conversation means paying to re-read them on every later turn.
- ❌ Dispatching `general-purpose`, `Explore` or `Plan` with no `model:` parameter. They inherit the main conversation's model.
- ❌ Sending the same failed brief to the same model a third time. Move up a tier and say what failed.
