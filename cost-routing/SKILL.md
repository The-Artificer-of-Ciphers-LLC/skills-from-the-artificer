---
name: cost-routing
description: >-
  Claude Code only. Classifies a request into scout, coder, or architect tiers before the first
  tool call and dispatches it to the Claude model strongest for its cost. Use when a main
  conversation request involves searching, reading several files, changing code, diagnosing a
  failure, or design. Haiku scouts take repo-wide searches, bulk reading, data transforms, and
  rule-based edits. Sonnet coders take known-location edits, multi-file refactors, tests, and
  known-cause fixes. Opus takes unknown root causes, design questions, ADRs, tradeoffs, visual
  work, and code review.
compatibility: Claude Code only. Dispatches to Haiku, Sonnet, and Opus subagents through the Agent tool.
---

# Cost Routing

Decide which model does the work before starting it. Per token, Sonnet 5.6 costs half of Opus 5.6, and Haiku 5.5 costs one fortieth (one eighth above 100K tokens). Haiku provides the main cost saving. Sonnet handles coding because it implements well, and Opus handles problems where a wrong first attempt costs more than the model.

## The three tiers

| Tier | Model | Owns | Example requests |
| --- | --- | --- | --- |
| **scout** | haiku | Repo-wide search, bulk reading, named commands, data transforms, edits with an exact rule and a check | "List every caller of `Foo` and what it passes", "Run the full test suite and list failures", "Convert this CSV", "Rename `A` → `B` repo-wide" |
| **coder** | sonnet | Settled changes that span files or need an edit-and-test loop | "Add a test for `parseDate`", "Refactor `auth.ts` to use the new client", "Fix the off-by-one at `page.ts:42`" |
| **architect** | opus | Unknown causes, design, visual and spatial work, code review | "Why are customers double-charged?", "Redux or Zustand?", "Build this screen from the mockup", "Review this auth diff" |

Route scout work to `haiku-scout`, or to `haiku-importer` when it changes files. Route coder work to `sonnet-coder`. Run all dispatches at `medium` effort unless a rule below specifies otherwise.

## The dispatch decision

Evaluate the request against these rules before the first tool call:

1. **Is it small?** Do it directly for one lookup under 200 lines. Also do up to five edits under 25 lines in open files.
2. **Lookup, transform, or rule-based edit?** Route lookups, data transforms, or exact-rule edits with a check to **scout**.
3. **Unknown failure cause?** Route to **architect** to follow the trail. Send only bulky side jobs to a scout. Once the cause is known, do a small fix directly or route a larger fix to **coder**.
4. **Are the change and design settled?** Route to **coder** with a precise brief.
5. **Design, visual work, or review?** Route to **architect**, or ask the user for missing details. Route settled code to **coder**.
6. **Is it mixed?** Run **scout** first to gather facts, then classify the next step. Keep a dependent chain, where each step decides the next, in its strongest tier.

Keep architect work in the main conversation when it runs on Opus or Fable. On a Sonnet or Haiku session, dispatch it with `model: "opus"`. On a Sonnet session, coder work can stay in the main conversation.

**Tool order for code questions: Memtrace first, CodeGraph fallback.** When Memtrace is available, use it for symbols, spans, callers, history, and decisions. Most Memtrace calls count against its plan allowance, so ask once and reuse the answer. When Memtrace is unavailable, use CodeGraph (`codegraph_explore` or the `codegraph` CLI). Memtrace is unavailable when it is not installed, not connected, absent from your tools, fails twice, or is out of quota. Out of quota means a quota message in a result, or `~/.claude/state/memtrace-quota.json` with a future `until` (a missing file proves nothing). In that fallback, take history from git and decisions from the repo docs, state that source, and continue. Because Haiku and Sonnet workers lack Memtrace tools, query Memtrace yourself and include the findings in their brief.

## Dispatch templates

See [PROMPTS.md](PROMPTS.md) for the brief for each tier and for the diagnosis brief. Fill in every field that applies.

## Worked examples

See [EXAMPLES.md](EXAMPLES.md) for classifications across boundary cases, including multi-file search, unknown-cause bugs, and small edits that hide design questions.

## When a result comes back wrong

- **The check never ran:** Run that one command yourself. Dispatch again only if it fails.
- **A step was skipped:** Retry on the same tier once at `effort: high`, and name what was missed.
- **The approach was wrong, or the second attempt failed:** Escalate one tier up with what was tried and the failing output.
- **The report says `ESCALATE:`:** Re-classify the work. Route a judgment call to architect, not to coder.
- **Opus found a different cause:** Route the fix as new work to a coder. If the original cause was right, Opus makes the fix.
- **Never retry a third time on one tier:** Do not use `xhigh` or `max` on Sonnet or Haiku. Opus at `medium` beats Sonnet at `xhigh` on the Anthropic coding benchmark.

## Enforcement

The PreToolUse hook (`hooks/pre-tool-use-cost-check.sh`) counts lookups in the main conversation: `Read`, `Grep`, `Glob`, and `Bash` search or file-print commands. Register it in `~/.claude/settings.json` as shown in `EXAMPLES.md`.

- Default: **remind**. After three lookups for one prompt, it asks Claude once whether a scout must handle the rest, and the calls proceed.
- `COST_ROUTING_BLOCK=1` denies every lookup in the main conversation, including the read before an edit.
- `COST_ROUTING_BYPASS=1` silences the hook.

The hook ignores calls inside subagents, so it never slows or blocks scouts and coders. It also stays quiet when the main conversation runs on Haiku.

## On a Claude subscription

Follow the same tier order, because usage counts against shared session and weekly limits. Anthropic does not publish per-model draw rates, so use the price ratios for direction and `/usage` to measure. If only the Opus limit is reached, scout and coder work can continue. A session or weekly limit stops every model.

## Common failure modes

- **Tier creep:** Classifying a multi-file search as design work because it touches many files. Multi-file search stays with **scout**.
- **Paying for a handoff that saves nothing:** Do not send a three-line edit in an open file to a coder. The coder must re-read it.
- **Coding before diagnosing:** Sending "fix checkout" to a coder with no known cause, which patches a symptom.
- **Dispatch without `model:`:** Letting `general-purpose`, `Explore`, and `Plan` inherit the main conversation model. Always name a pinned agent or pass `model:`.
- **One enormous scout:** Reading over 100K tokens in one scout costs five times as much per token and increases errors. Split large reading jobs, but keep one `rg` over the whole repository in one scout.
- **Bundling tiers:** Writing a coder brief that starts with a repository hunt. Locate the file first, then brief the coder with the path.
