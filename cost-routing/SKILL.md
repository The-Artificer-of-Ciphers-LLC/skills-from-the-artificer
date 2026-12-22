---
name: cost-routing
description: >-
  Claude Code only. Classifies a request into scout / coder / architect tiers before the first
  tool call and dispatches it to the Claude model that is strongest for its cost. Use when a
  request lands in the main conversation and involves searching, reading several files, changing
  code, diagnosing a failure, or design. Haiku scouts take repo-wide searches and listings, bulk
  reading, data transforms and rule-based repo-wide edits. Sonnet coders take known-location
  edits, multi-file refactors, test authoring and bug fixes with a known cause. Opus takes
  unknown root causes, design questions, ADRs, tradeoffs, visual or spatial work and code
  review.
compatibility: Claude Code only. It dispatches to Haiku, Sonnet and Opus subagents through the Agent tool.
---

# Cost Routing

Decide who does the work before starting it. Per token, Sonnet 5.6 costs half of Opus 5.6, and Haiku 5.5 costs a fortieth (an eighth once its prompt passes 100K tokens). Haiku is where the saving is. Sonnet gets coding because it implements well, not because it is cheap, and Opus gets the problems where a wrong first attempt costs more than the model.

## The three tiers

| Tier          | Model  | Owns                                                                 | Example requests |
| ------------- | ------ | -------------------------------------------------------------------- | ---------------- |
| **scout**     | haiku  | Repo-wide search, bulk reading, named commands, data transforms, edits with an exact rule and a check | "List every caller of `Foo` and what it passes", "Run the full test suite and list failures", "Convert this CSV", "Rename `A` → `B` repo-wide" |
| **coder**     | sonnet | Settled changes that span files or need an edit-and-test loop        | "Add a test for `parseDate`", "Refactor `auth.ts` to use the new client", "Fix the off-by-one at `page.ts:42`" |
| **architect** | opus   | Unknown causes, design, visual and spatial work, code review         | "Why are customers double-charged?", "Redux or Zustand?", "Build this screen from the mockup", "Review this auth diff" |

Scout work goes to the `haiku-scout` agent, or to `haiku-importer` when it changes files. Coder work goes to `sonnet-coder`. All dispatches run at `medium` effort unless a rule below says otherwise.

## The dispatch decision

Run this against the request before the first tool call:

1. **Is it small?** One search, read or command that brings back less than about 200 lines, or up to five edits of about 25 lines or fewer in files already open → do it here.
2. **Is it all lookup, a data transform, or an edit with an exact rule and a command that proves it?** → **scout**.
3. **Is something failing and nobody knows why?** → **architect**, following the trail itself. Only bulky side jobs (long logs, a noisy test run) go to a scout. Once the cause is known, a small fix stays here and a larger one is coder work.
4. **Is the change and the design settled?** → **coder**, with a precise brief.
5. **Is it "should we", "what are the tradeoffs", "design X", work from a picture, or a code review?** → **architect**. If a detail only the user can settle is missing, ask them instead. Once a design or layout is decided, the remaining code is coder work.
6. **Mixed?** Scout first to gather facts, then classify the next step. The exception is one dependent chain where each step decides the next: keep it in the strongest tier it needs, start to finish.

**Architect work stays in the main conversation when that runs on Opus or Fable.** On a Sonnet or Haiku session, dispatch it with `model: "opus"`. On a Sonnet session, coder work can stay in the main conversation too.

**Tool order for code questions: Memtrace first, CodeGraph as the fallback.** While Memtrace is available, use it for symbol lookup, source spans, callers and callees, blast radius, history, decisions and cross-repo questions. Most calls count against its plan's allowance, so ask once and reuse the answer. **When Memtrace is unavailable, CodeGraph takes its place** (`codegraph_explore` or the `codegraph` CLI). That means not installed, not connected, not among your tools, failing twice, or out of quota (a quota message in a result, or `~/.claude/state/memtrace-quota.json` with a future `until`; a missing file proves nothing). Take history from git and decisions from the repo's own docs, say so, and keep going. The Haiku and Sonnet worker agents have no Memtrace tools, so they use the `codegraph` CLI: ask Memtrace yourself and put what it said in the brief.

## Dispatch templates

See [PROMPTS.md](PROMPTS.md) for the brief for each tier, and for the diagnosis brief. Fill in every field that applies.

## Worked examples

See [EXAMPLES.md](EXAMPLES.md) for classifications across the boundary cases (multi-file search, bug fixes with unknown root cause, "small" edits that hide design questions).

## When a result comes back wrong

- **The check never ran:** run that one command yourself. Dispatch again only if it fails.
- **A step was skipped:** same tier once more at `effort: high`, naming what was missed.
- **The approach was wrong, or the second attempt failed:** one tier up, with what was tried and the failing output.
- **The report says `ESCALATE:`:** re-classify it. A judgment call goes to architect, not to coder.
- **Opus found a different cause:** the fix is new work and can go to a coder. If the cause was right all along, Opus makes the fix.
- **Never** a third attempt at the same problem on one tier, and never `xhigh` or `max` on Sonnet or Haiku to rescue a hard task. Opus at `medium` beats Sonnet at `xhigh` on Anthropic's coding benchmark.

## Enforcement

The PreToolUse hook (`hooks/pre-tool-use-cost-check.sh`) counts lookups in the main conversation: `Read`, `Grep`, `Glob`, and `Bash` commands that start with a search or file-print command. Register it in `~/.claude/settings.json` (see EXAMPLES.md § Installing the hook).

- Default: **remind**. After three lookups for one prompt it asks Claude once whether the rest belongs with a scout. The calls proceed.
- `COST_ROUTING_BLOCK=1` denies every lookup in the main conversation, including the read that must come before an edit.
- `COST_ROUTING_BYPASS=1` silences it.

It ignores calls made inside subagents, so scouts and coders are never slowed or blocked, and it stays quiet when the main conversation runs on Haiku.

## On a Claude subscription

The order is the same: usage counts against session and weekly limits that all models share. Anthropic does not publish how much each model draws, so use the price ratios for direction and `/usage` to measure. If only the Opus limit is reached, scout and coder work can continue. A session or weekly limit stops every model.

## Common failure modes

- **Tier creep** — classifying a multi-file *search* as design work because it touches many files. Multi-file search is still scout.
- **Paying for a handoff that saves nothing** — sending a three-line edit in an open file to a coder. The coder has to read the file again.
- **Coding before diagnosing** — sending "fix checkout" to a coder with no known cause. It will fix a symptom.
- **Dispatch without `model:`** — `general-purpose`, `Explore` and `Plan` inherit the main conversation's model. Name a pinned agent or pass `model:`.
- **One enormous scout** — reading over 100K tokens costs five times as much per token and is easier to get wrong. Split big reading jobs; one `rg` over the whole repo needs no split.
- **Bundling tiers** — a coder brief that starts with a hunt through the repo. Find the location first (one search here, or a scout), then brief the coder with the path.
