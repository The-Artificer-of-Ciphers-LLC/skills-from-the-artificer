# Model routing for Opus 5.6, Sonnet 5.6 and Haiku 5.5

Researched 2026-12-22, one day after Opus 5.6 and Sonnet 5.6 shipped. This is the evidence behind `cost-routing` and `cost-tier-routing`. Re-check it when a model changes.

## Contents

- [Published facts](#published-facts)
- [What each routing rule rests on](#what-each-routing-rule-rests-on)
- [When a handoff pays](#when-a-handoff-pays)
- [Claude Code behavior the skills depend on](#claude-code-behavior-the-skills-depend-on)
- [Subscription limits](#subscription-limits)
- [What is not proven](#what-is-not-proven)

## Published facts

| | Opus 5.6 | Sonnet 5.6 | Haiku 5.5 |
|---|---|---|---|
| Input / output per million tokens | $4 / $20 | $2 / $10 | $0.10 / $0.50, or $0.50 / $2.50 when the prompt is over 100K tokens |
| Cache read per million tokens | $0.20 | $0.10 | $0.01, or $0.05 over 100K |
| Context / max output | 1M / 128K | 1M / 128K | 1M / 128K |
| Default effort | `medium` | `medium` | `medium` |
| Effort levels | `low` to `max` | `low` to `max` | `low` to `max` |
| Comparative latency | Moderate | Fast | Fastest |
| Anthropic's description | Long-running agentic coding and knowledge work | Best combination of speed and intelligence | High-volume, latency-sensitive tasks |

Sources: [models overview][overview], [pricing][pricing]. Haiku was not part of the 5.6 release; 5.5 is the current Haiku. Fable 5.2 costs twice Opus ($8 / $40), and Anthropic suggests it when Opus at higher effort still falls short.

The earlier text in these skills said Opus cost about 5x Sonnet and 25x Haiku. It is now 2x and 40x.

## What each routing rule rests on

| Rule | Evidence |
|---|---|
| Unknown root cause goes to Opus | [Announcement][ann]: testers single out debugging and root-cause analysis. [Bito's test][bito] in Claude Code at default settings: 94.5% for Opus 5.6 against 75.0% for Sonnet 5.6 on analyzing a failure. |
| Settled implementation goes to Sonnet | Anthropic describes Sonnet 5.6 as built for [well-scoped coding][sonnet]. In Bito's test it scored highest of four models at implementing (85.5%, Opus 5.6 77.5%). |
| Visual and spatial work goes to Opus | The [announcement][ann] gives vision and spatial reasoning as Opus 5.6's largest gains. BenchCAD 2.1: 91.4% against 82.0%. |
| Code and security review goes to Opus | Anthropic's CVE rediscovery test: 91.2% against 85.6% ([announcement][ann]). Bito's audit step: 78.0% against 72.0%. |
| Search, IO and rule-based edits go to Haiku | Anthropic recommends Haiku 5.5 for high-volume work [whose output can be checked][cost]. An [independent test][devto] on one small repository passed 140 of 140 runs on seven short subagent tasks, lint cleanup and a small feature included. |
| Move up a model instead of raising Sonnet past `high` | FrontierCode 2.0: Opus 5.6 scores 56% at `medium`; Sonnet 5.6 scores 47% at `medium` and 52.1% at `xhigh` ([announcement][ann]). |
| Start at `medium` | Anthropic's [recommended level][effort] for all three models. For Haiku, `low` makes skipped searches and checks more likely in long agent prompts. |
| Retry a skipped step at `high` | Anthropic measured re-running only failures at `high` as cheaper than running everything at `high`, for the same pass rate ([cost guide][cost]). Measured on Opus 5.5. |
| Keep one dependent chain in one model | In Anthropic's tests an orchestrator with workers paid off for routine work with a few very expensive cases and for work larger than one context window. Otherwise the lead model alone at lower effort did better ([cost guide][cost]). Measured on earlier models. |

## When a handoff pays

An estimate from list prices, not a measurement. Assumes a 20,000-token subagent start with a cold cache, a 200-token brief, a 300-token report, and 10 later turns that re-read what the main conversation kept.

- **Haiku scout from Opus.** The handoff costs about $0.01. Reading directly costs about $0.007 per 1,000 tokens once re-reads are counted. Break-even is between 1,000 and 2,000 tokens, so the skills use 2,000 (about 200 lines) to leave room for latency and a lossy summary.
- **Sonnet coder from Opus.** Starting the coder costs about $0.05 before it does anything, and it must read the file again. A 50-line edit is about 600 output tokens, or $0.012 on Opus. Small edits are cheaper where they are; the case for Sonnet is a job with many turns, and that it implements well.
- **How many edits before a handoff pays.** Each extra turn re-reads the main conversation from cache: $0.02 per turn on Opus at 100,000 tokens of context, against about $0.003 for a coder working in 30,000. Starting the coder, writing the brief and reading the report costs about $0.075 at that size, so the handoff pays from the fifth edit or so. At 50,000 tokens of context it is closer to nine.

`tier-guard` in `claude-guards` uses these figures: 25 lines and 2,000 characters per edit (2,000 characters is about 600 tokens, or $0.012), and five edits per prompt. The old limits were 3 lines, 240 characters and five edits per session.

## Claude Code behavior the skills depend on

- **Subagent model order:** the call's `model` parameter, then the agent file, then `CLAUDE_CODE_SUBAGENT_MODEL`, then the main conversation's model. `Explore` and `Plan` inherit, and that variable alone does not change them ([subagents][sub]).
- **Subagent effort:** `effort` in the agent file, or on the call from 2.1.292. The session's `/effort` level does not reach a subagent on another model ([model config][mc]).
- **`omitClaudeMd: true`** starts a subagent without `CLAUDE.md`; other custom subagents load it ([subagents][sub]). Needs 2.1.271.
- **Hooks see `agent_id` inside a subagent,** and `model` from 2.1.345. A `PreToolUse` hook that exits 0 with text on stderr is not seen by Claude; `additionalContext` is ([hooks][hooks]).
- **No `Grep` or `Glob` by default on macOS and Linux.** Searches arrive at hooks as `Bash` calls ([tools][tools]).
- **The advisor tool in Claude Code is deprecated** and turns off for subscriptions on January 5, 2027, so the skills do not use it ([advisor][adv]).

## Subscription limits

Session and weekly limits are shared by all models. Some accounts can also reach an Opus or a Sonnet limit, which leaves the other families working ([errors][err]). The Claude Help Center articles on limits do not say how much each model draws. The independent test above watched the five-hour meter: two Haiku blocks moved it 0 points, and a Sonnet block and an Opus block 1 point each. The meter shows whole points only, so that supports sending work to Haiku and says nothing about Sonnet against Opus.

## What is not proven

- The 5.6 models are a day old. Bito's figures are one vendor's test, and the article does not say how many tasks it ran.
- Anthropic's cost guide had not been updated for 5.6. Rules marked as measured on earlier models are carried over as direction, not as 5.6 results.
- Haiku subagents on coding tasks were no better than lowering Opus 5.5's effort in one Anthropic test (32% cheaper, about 4 points fewer passes). The skills therefore give Haiku only edits with an exact rule and a check.

[overview]: https://platform.claude.com/docs/en/models/overview
[pricing]: https://platform.claude.com/docs/en/about-claude/pricing
[ann]: https://www.anthropic.com/claude-opus-5-6-and-sonnet-5-6
[sonnet]: https://platform.claude.com/docs/en/models/sonnet-5-6/overview
[cost]: https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence
[effort]: https://platform.claude.com/docs/en/build-with-claude/effort
[bito]: https://bito.ai/blog/claude-opus-5-6-sonnet-5-6-vs-opus-5-5-sonnet-5-5/
[devto]: https://dev.to/aidiveyt/your-claude-code-subagents-never-touch-haiku-55-i-measured-what-routing-them-there-gives-back-53h2
[sub]: https://code.claude.com/docs/en/sub-agents
[mc]: https://code.claude.com/docs/en/model-config
[hooks]: https://code.claude.com/docs/en/hooks
[tools]: https://code.claude.com/docs/en/tools-reference
[adv]: https://code.claude.com/docs/en/advisor
[err]: https://code.claude.com/docs/en/errors
