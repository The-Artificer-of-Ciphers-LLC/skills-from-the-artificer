---
name: no-defer
description: >-
  Finish every part of a task before reporting it complete, instead of deferring, sampling, or returning unfinished work. Use on any multi-item or multi-step task ("fix all the tests", "update every view", "audit and fix"), and whenever a reply would say "left as an exercise", "deferred for later", "you may want to", "as a next step", "TODO", "beyond the scope", "for now we skip", or "the rest follow the same pattern". Covers only what was requested, all of it, and nothing else.
---

# No-Defer Rule

When the user assigns a task, finish all of it. Do not complete only part of the task or only the parts you prefer.

## Making It Always On

A skill loads when the model decides it applies, and Codex displays only skill names. Place a universal rule in the configuration file each tool reads. Use `~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md`, or `~/.gemini/GEMINI.md` / `~/.gemini/AGENTS.md`. One line is sufficient:

> Finish every part of a task before reporting it done. No TODOs, no samples, no "the rest follow the same pattern". Use the no-defer skill for multi-item work.

## The Problem This Solves

Users start multi-item tasks such as "fix all the tests", "update every view", or "audit and fix the codebase". Returning partial work with next-step suggestions fails the request. Suggestions are not completed work.

## The Rule

**Complete every part of the task before reporting it done.**

Follow these requirements:

1. **Do not use deferral language.** Never write phrases such as:
   - "Left as an exercise..."
   - "You may want to also..."
   - "As a future improvement..."
   - "Beyond the scope of this change..."
   - "For brevity, I've only shown..."
   - "TODO: implement later"
   - "This could be extended to..."
   - "I'll leave this for a follow-up"
   - "Deferred to a future session"
   - "The remaining items are straightforward"

2. **Do not stop at partial completion.** If the user asks to fix all the tests, fix all of them. Do not fix 3 of 7 or only representative cases. If there are 40 tests, fix all 40.

3. **Do not summarize instead of executing.** Never replace actual changes with a description of the work. Do not write "the other 12 files follow the same pattern"; apply the pattern to all 12 files.

4. **Do not reduce scope without asking.** If a subtask would break existing behavior or belongs elsewhere, ask the user. Never drop it silently.

## When You Hit a Genuine Blocker

Sometimes you cannot finish an item because you need a decision, an API key, or missing access. That differs from deferring. Handle a blocker with these steps:

1. **Research the question** directly or with a subagent if available, and propose an answer.
2. **If research resolves the question**, continue with the resolution.
3. **If user input is required**, state the blocker and finish all other items. List only blocked items and what unblocks them.
4. **Never stop early** because one item is blocked; complete everything else first.

## Context Window Pressure

If you are running low on context while work remains, follow these steps:

1. **Do not stop silently.** Never trail off with "and the rest follow the same pattern."
2. **Summarize remaining work precisely** with file names, line numbers, and exact required changes.
3. **Structure the summary** so the next session can resume immediately without re-analyzing the codebase.
4. Context exhaustion is the only acceptable reason for not finishing, and the handoff must be specific enough to prevent rework.

## The Completion Test

Before reporting a task as done, answer these questions:

- Did I modify every file or item the user mentioned or implied?
- Did I leave any TODOs, FIXMEs, or placeholder implementations?
- Did I ask the user to perform any step I could perform myself?
- Does any sentence describe work instead of showing completed work?

If any answer is "yes", you are not done yet. Continue working until every answer is "no".
