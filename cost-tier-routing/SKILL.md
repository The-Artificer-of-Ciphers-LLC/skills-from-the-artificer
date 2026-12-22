---
name: cost-tier-routing
description: >-
  Claude Code only. Use before a search that spans a repo, reading several files, data
  import/export, repo-wide mechanical edits, or writing code in the main conversation, and when
  a subagent's work failed its check. Routes each piece of work to the Claude model that is
  strongest for its cost (Haiku for search, IO and rule-based edits; Sonnet for implementing a
  settled design; Opus for unknown root causes, design decisions, visual and spatial work, and
  security review) and sets the effort level. Triggers on "list all Y", "what references Z",
  batch CSV/JSON transforms, "why is this failing", and straightforward code at a known
  location. Not for one quick search or a few-line edit.
compatibility: Claude Code only. It dispatches to Haiku, Sonnet and Opus subagents through the Agent tool.
---

# Cost-Tier Routing

Send each piece of work to the cheapest model that will get it right the first time. A cheap attempt that fails is paid for twice, so match the work to what the model is good at, then look at the price.

Per token, compared with Opus 5.6 (December 2026):

| Model | Price against Opus | Strongest at |
|---|---|---|
| Haiku 5.5 | 1/40 while the prompt is under 100K tokens, 1/8 above that | High-volume work whose result can be checked |
| Sonnet 5.6 | 1/2 | Well-scoped coding: implementing a design, bug fixes with a known cause, tests |
| Opus 5.6 | 1 | Finding root causes, design, long multi-step work, visual and spatial reasoning, security |

So the saving is in Haiku. Sonnet earns its work by being good at implementation; at half price it does not pay for the handoff of a small edit, and it is a poor buy for a problem nobody has diagnosed yet.

> **This skill requires three companion agents** — `haiku-scout`, `haiku-importer`, and `sonnet-coder` — installed in `~/.claude/agents/`. See this package's `README.md`. The model and effort pins live in the agent files, not here.

## Do it directly when

Check this list first. It wins over the table below.

- **It is a short lookup.** One search or read that brings back less than about 200 lines.
- **One command does the whole job and prints little.** `gh pr view`, a `jq` conversion of a small file, one focused test. A full test run or a build log is not this.
- **It is a small edit.** Up to about 25 lines at a time, and no more than five such edits for one request, in files you already have open. The handoff costs more than the half-price tokens save.
- **It is one dependent chain.** Each step decides the next, as in tracing a value through several services. One model in one context is cheaper than re-explaining the trail at every handoff. Once the trail ends in a known cause, a small fix stays here and a larger one goes to `sonnet-coder`.
- **You are a subagent,** or the user asked you to do it directly.

## Where the rest goes

| Work | Route to |
|---|---|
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

**"Opus" means the main conversation when it already runs on Opus or Fable.** On a Sonnet or Haiku session, dispatch `general-purpose` with `model: "opus"` and `effort: "medium"`, and put `OPUS-JUSTIFIED: <why Sonnet is not enough>` in the prompt (the `claude-guards` dispatch guard asks for that line). On a Sonnet session, `sonnet-coder` work can stay where it is unless its output would flood the conversation.

Synthesis across reports, the next step, and anything said to the user stay in the main conversation.

**Tool order for code questions: Memtrace first, CodeGraph as the fallback.** While Memtrace is available, use it for symbol lookup, source spans, callers and callees, blast radius, history, decisions and cross-repo questions. Most calls count against its plan's allowance, so ask once and reuse the answer. **When Memtrace is unavailable, CodeGraph takes its place** (`codegraph_explore` or the `codegraph` CLI). That means not installed, not connected, not among your tools, failing twice, or out of quota (a quota message in a result, or `~/.claude/state/memtrace-quota.json` with a future `until`; a missing file proves nothing). Take history from git and decisions from the repo's own docs, say so, and keep going. The Haiku and Sonnet worker agents have no Memtrace tools, so they use the `codegraph` CLI: ask Memtrace yourself and put what it said in the brief.

If a whole session is bounded coding, tell the user once that starting it on Sonnet costs less than Opus directing Sonnet. Do not suggest switching mid-session: the new model re-reads the conversation without the cache.

## Effort

All three agents pin `effort: medium`, the default for these models. Change it per dispatch with the `Agent` tool's `effort` parameter:

- **`high`** — any retry after a skipped step, and a first attempt where a quiet mistake is expensive: money, auth, concurrency, data migration.
- **`low`** — many small independent Haiku jobs whose answers are easy to check. Not for "find all" questions: at `low`, Haiku is more likely to skip a search.
- **Never `xhigh` or `max` on Sonnet or Haiku to rescue a hard task.** Move up a model instead. Opus at `medium` beats Sonnet at `xhigh` on Anthropic's coding benchmark.

## The dispatch pattern

1. **Write the brief as a closed ticket.** Exact files or directories, exact change or question, output shape, verification command. The Haiku agents do not load `CLAUDE.md`, so add any project rule they need (package manager, directories to leave alone).
2. **Name the agent.** `Explore`, `Plan` and `general-purpose` inherit the main conversation's model, so from Opus they are Opus. Use `haiku-scout`, or pass `model:`.
3. **Split big reading jobs** so each scout stays under 100K tokens, where Haiku's price goes up five times. Go by how much has to be read, not by the number of files: one `rg` over 900 files is one scout. Fire independent scouts in one message.
4. **Check the report, don't redo the work.** For code, look at the diff and the verification result. For "not found", look at what was searched.

## When a result comes back wrong

| What went wrong | Next step |
|---|---|
| The check never ran, or the report doesn't say | Run that one command yourself. Dispatch again only if it fails |
| A step was skipped or a file missed | Dispatch once more at `effort: high`, naming what was missed |
| The approach was wrong, or the second attempt failed | One model up: Haiku → Sonnet → Opus. Include what was tried and the failing output |
| The report says `ESCALATE:` | Find the row in the table that fits the work now. A judgment call goes to Opus, not to `sonnet-coder` |
| `sonnet-coder` stopped to ask | Answer and dispatch again. This does not count as an attempt |
| Opus is stuck at `medium` | `high` once. Then tell the user what is known and ruled out; Fable at twice the price is their call |

Never send a third attempt at the same problem to the same model. If Opus finds a different cause, the fix is new work and can go to Sonnet. If the cause was right all along, Opus makes the fix.

## On a Claude subscription

The same order applies, because usage counts against session and weekly limits that all models share. Anthropic does not publish how much each model draws, so treat the price ratios as the direction and `/usage` as the measure. If the message says "Opus limit", Sonnet and Haiku work can continue; if it says "session" or "weekly" limit, changing models does not help.
