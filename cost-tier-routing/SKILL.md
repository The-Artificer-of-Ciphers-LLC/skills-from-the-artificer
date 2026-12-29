---
name: cost-tier-routing
description: >-
  Claude Code only. Use before a repo-wide search, reading several files, data import/export,
  repo-wide mechanical edits, or writing code in the main conversation, and when a subagent
  check fails. Routes work to the Claude model strongest for its cost (Haiku for search, IO,
  and rule-based edits; Sonnet for settled code; Opus for unknown causes, design, visual work,
  and security review) and sets effort. Triggers on "list all Y", "what references Z", batch
  CSV/JSON transforms, "why is this failing", and known-location code. Not for one quick search
  or a few-line edit.
compatibility: Claude Code only. Dispatches to Haiku, Sonnet, and Opus subagents through the Agent tool.
---

# Cost-Tier Routing

Send each piece of work to the cheapest model that will get it right the first time. A failed cheap attempt is paid for twice, so match the work to model strength before comparing price.

Per token, compared with Opus 5.6 (December 2026):

| Model | Price against Opus | Strongest at |
| --- | --- | --- |
| Haiku 5.5 | 1/40 while the prompt is under 100K tokens, 1/8 above that | High-volume work whose result can be checked |
| Sonnet 5.6 | 1/2 | Well-scoped coding: implementing a design, bug fixes with a known cause, tests |
| Opus 5.6 | 1 | Finding root causes, design, long multi-step work, visual and spatial reasoning, security |

Haiku provides the main cost saving. Sonnet handles implementation well, but at half price it does not justify a handoff for a small edit or an undiagnosed problem.

> **This skill requires three companion agents** — `haiku-scout`, `haiku-importer`, and `sonnet-coder` — installed in `~/.claude/agents/`. See `README.md` in this package; the model and effort pins live in the agent files.

## Do it directly when

Check this list before using the routing table below:

- **It is a short lookup.** One search or read brings back less than about 200 lines.
- **One command completes the job with short output.** Examples include `gh pr view`, a small `jq` conversion, or one focused test.
- **It is a small edit.** You make up to 25 lines per edit, and at most five edits per request, in open files. Here, a handoff costs more than half-price tokens save.
- **It is one dependent chain.** Each step decides the next, such as tracing a value across services. One model in one context costs less than re-explaining the trail at each handoff. Once the chain finds a known cause, do a small fix directly or route a larger fix to `sonnet-coder`.
- **You are a subagent,** or the user asked you to do the task directly.

## Where the rest goes

| Work | Route to |
| --- | --- |
| "What references Y", listings and counts across the repo, when it takes several searches or brings back a lot | `haiku-scout` |
| Reading more than about 200 lines to pull out facts or excerpts | `haiku-scout` |
| Running a test suite, build or log command with long output to see what fails | `haiku-scout` |
| Convert, parse, split or merge data files; download and parse a fixture | `haiku-importer` |
| Repo-wide rename, import-path update or codemod with an exact rule and a command that proves it | `haiku-importer` |
| Implement a settled design that spans files or needs an edit-and-test loop | `sonnet-coder` |
| Write tests, bounded refactor, fix a bug whose cause is known | `sonnet-coder` (runs the tests too) |
| Failure with an unknown cause | Opus follows the trail itself. Only bulky side jobs (long logs, a noisy test run) go to `haiku-scout`. |
| Architecture, tradeoffs, an ambiguous request | Opus |
| UI from a mockup or screenshot, dense charts or documents, 3D, simulation | Opus, until the layout is settled |
| Reviewing code for correctness or security | Opus |

"Opus" means the main conversation when it already runs on Opus or Fable. On a Sonnet or Haiku session, dispatch `general-purpose` with `model: "opus"` and `effort: "medium"`, and include `OPUS-JUSTIFIED: <why Sonnet is not enough>`. On a Sonnet session, `sonnet-coder` work can stay in the main conversation unless its output would flood the context.

Keep report synthesis, next-step decisions, and user-facing replies in the main conversation.

**Tool order for code questions: Memtrace first, CodeGraph fallback.** When Memtrace is available, use it for symbols, spans, callers, history, and decisions. Most Memtrace calls count against its plan allowance, so ask once and reuse the answer. When Memtrace is unavailable, use CodeGraph (`codegraph_explore` or the `codegraph` CLI). Memtrace is unavailable when it is not installed, not connected, absent from your tools, fails twice, or is out of quota. Out of quota means a quota message in a result, or `~/.claude/state/memtrace-quota.json` with a future `until` (a missing file proves nothing). In that fallback, take history from git and decisions from the repo docs, state that source, and continue. Because Haiku and Sonnet workers lack Memtrace tools, query Memtrace yourself and include the findings in their brief.

If an entire session is bounded coding, tell the user once that starting on Sonnet costs less than Opus directing Sonnet. Do not suggest switching mid-session, because the new model re-reads the conversation without the cache.

## Effort

All three agents pin `effort: medium` as their default. Change it per dispatch with the `effort` parameter of the `Agent` tool:

- **`high`**: Use for retries after skipped steps, and for costly mistakes (money, auth, concurrency, data migration).
- **`low`**: Use for many small, independent Haiku jobs with easy-to-check answers. Do not use `low` for "find all" questions, because Haiku is more likely to skip a search.
- **Never use `xhigh` or `max` on Sonnet or Haiku to rescue a hard task.** Move up a model instead. Opus at `medium` beats Sonnet at `xhigh` on the Anthropic coding benchmark.

## The dispatch pattern

1. **Write the brief as a closed ticket.** State exact files, the change or question, output shape, and verification command. Because Haiku agents do not load `CLAUDE.md`, include any needed project rule.
2. **Name the agent.** `Explore`, `Plan`, and `general-purpose` inherit the main conversation model, so from Opus they run as Opus. Use `haiku-scout` or pass `model:`.
3. **Split big reading jobs.** Keep each scout under 100K tokens, where Haiku price increases fivefold. Split by reading volume rather than file count. Fire independent scouts in one message.
4. **Check the report instead of redoing the work.** For code, inspect the diff and verification result. For "not found", inspect what was searched.

## When a result comes back wrong

| What went wrong | Next step |
| --- | --- |
| The check never ran, or the report does not say | Run that one command yourself. Dispatch again only if it fails |
| A step was skipped or a file missed | Dispatch once more at `effort: high`, naming what was missed |
| The approach was wrong, or the second attempt failed | One model up: Haiku → Sonnet → Opus. Include what was tried and the failing output |
| The report says `ESCALATE:` | Find the row in the table that fits the work now. A judgment call goes to Opus, not to `sonnet-coder` |
| `sonnet-coder` stopped to ask | Answer and dispatch again. This does not count as an attempt |
| Opus is stuck at `medium` | `high` once. Then tell the user what is known and ruled out; Fable at twice the price is their call |

Never send a third attempt at the same problem to the same model. If Opus finds a different cause, route the fix as new work to Sonnet. If the original cause was right, Opus makes the fix.

## On a Claude subscription

Follow the same tier order, because usage counts against shared session and weekly limits. Anthropic does not publish per-model draw rates, so use the price ratios as direction and `/usage` as the measure. If the message reports an "Opus limit", Sonnet and Haiku work can continue. If it reports a "session" or "weekly" limit, changing models does not help.
