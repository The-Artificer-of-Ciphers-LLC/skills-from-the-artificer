# cost-tier-routing

This package provides a Claude Code skill and three companion subagents that route work to the strongest model for its cost. It prevents paying Opus prices to grep a directory or paying Sonnet to guess at a bug that Opus finds. The rules are tuned for Opus 5.6, Sonnet 5.6, and Haiku 5.5.

## The idea

Per token, Opus 5.6 costs **2x** Sonnet 5.6 and **40x** Haiku 5.5 (8x once a Haiku prompt passes 100K tokens). Much of a coding session is mechanical work, such as locating a file, counting lines, converting a CSV, or renaming a symbol. Haiku handles that mechanical work efficiently, Sonnet handles implementation, and Opus handles diagnosis, design, visual work, and security review.

The sources, measurements, and open questions are in [`docs/research/claude-5-6-model-routing.md`](../docs/research/claude-5-6-model-routing.md).

This package gives you:

| Piece | Role | Model |
| --- | --- | --- |
| `cost-tier-routing` skill | Teaches the orchestrator *when* to delegate | n/a (skill) |
| `haiku-scout` agent | File search, bounded reads, named test and log commands | `haiku`, `medium` effort |
| `haiku-importer` agent | CSV/JSON/YAML transforms, bulk file IO, rule-based repo-wide edits | `haiku`, `medium` effort |
| `sonnet-coder` agent | Implement a decided design, run tests | `sonnet`, `medium` effort |

Each agent frontmatter pins `model` and `effort`, so dispatches use the right tier automatically. Passing `model:` or `effort:` on a call overrides the pin. Cheap workers refuse reasoning work with a one-line `ESCALATE:` response instead of guessing.

The two Haiku agents also set `omitClaudeMd: true` to start without your `CLAUDE.md` files. This keeps their prompts small and prevents the main-conversation routing rules from reaching them. If a scout needs a project rule (such as ignoring `vendor/`), include it in the brief. `sonnet-coder` still loads `CLAUDE.md` because it needs your project conventions.

## Install

This package is for Claude Code only and ships both a skill and three agents. Install the skill with the `skills` CLI, and copy the agents:

```bash
# 1. The skill (teaches the orchestrator when to delegate)
npx skills add The-Artificer-of-Ciphers-LLC/skills-from-the-artificer -g -a claude-code --skill cost-tier-routing

# 2. The three agents (the actual model pins)
mkdir -p ~/.claude/agents
cp agents/*.md ~/.claude/agents/
```

Or install manually from the package root:

```bash
mkdir -p ~/.claude/skills/cost-tier-routing ~/.claude/agents
cp SKILL.md ~/.claude/skills/cost-tier-routing/
cp agents/*.md ~/.claude/agents/
```

Claude Code detects changes in `~/.claude/agents/` within a few seconds. If an agent is not found, restart the session.

**Versions:** Use Claude Code 2.1.354 or later for the 5.6 models. On the Anthropic API and subscriptions, `opus`, `sonnet`, and `haiku` resolve to the 5.6 and 5.5 models. On Bedrock, Google Cloud, and Foundry, `haiku` resolves to Haiku 4.5, which costs more and lacks effort levels. It also has a smaller context window. Put the full model ID in the agent files there if your provider offers Haiku 5.5.

## Recommended: CLAUDE.md entry

A skill runs when Claude decides it applies, so Claude often performs direct work itself. Rationale: earlier testing showed searches running on Opus when the skill was installed without a `CLAUDE.md` entry. A standing instruction makes routing reliable.

The shortest version:

```markdown
## Cost discipline
In the main conversation, before a search that takes several tries, reading several files, a data transform, or a code change that spans files, use the cost-tier-routing skill and dispatch to haiku-scout, haiku-importer or sonnet-coder. Do short lookups and few-line edits directly.
```

[`CLAUDE-snippet.md`](./CLAUDE-snippet.md) has the full version with the escalation rule and model-naming rule. If you pasted the older "NON-NEGOTIABLE" block, replace it as described in that file.

## Verify install

In a new Claude Code session inside a project with the `CLAUDE.md` entry, run this prompt:

```
find all files in the project that import FinanceKit and list what each one uses it for
```

Verify that Claude makes these two calls:
1. `Skill(cost-tier-routing)` — the skill is consulted
2. An `Agent` call with `subagent_type: "haiku-scout"` — the work is dispatched

If you see a direct `Bash` or `Grep` call instead, verify that the `CLAUDE.md` entry is present. A single quick search done directly is within the rules. Run `/tasks` while an agent works to see its model.

## When it routes

| Action | Routes to |
| --- | --- |
| A repo-wide search or listing that takes several tries or returns a lot | `haiku-scout` |
| Reading more than about 200 lines to pull out facts | `haiku-scout` |
| Running a test suite, build or log command with long output | `haiku-scout` |
| Convert / parse / split / merge data files | `haiku-importer` |
| Repo-wide rename or codemod with an exact rule and a check | `haiku-importer` |
| A settled change that spans files or needs an edit-and-test loop | `sonnet-coder` |
| Tests, bounded refactors, bugs with a known cause | `sonnet-coder` |
| Failures with an unknown cause | Opus |
| Architecture, tradeoffs, visual and spatial work, code review | Opus |

These tasks stay in the main conversation, regardless of the active model:
- Short lookups and few-line edits in an open file
- Synthesis across multiple subagent reports
- User-facing explanations and recommendations

See `SKILL.md` for the full routing table and dispatch pattern.

## The escalation valve

Each Haiku agent refuses work that requires reasoning with a one-line response:

```
ESCALATE: this requires a reasoning model (sonnet/opus), not haiku-scout.
```

When the orchestrator sees that line, it moves the task to the fitting model instead of sending it back. A failed check follows the same path. Retry once at `high` effort for a skipped step, or escalate for a wrong approach.

## Why a skill *and* agents?

A skill only guides the orchestrator. The `model:` and `effort:` fields in agent frontmatter pin the subagent model, because unpinned subagents inherit the model of the main conversation. Thus, the skill defines when to delegate, the agents pin the model settings, and the `CLAUDE.md` entry makes the trigger reliable.

## With the `claude-guards` hooks

`tier-guard` holds an Opus main conversation to the small-edit rule. It allows 25 lines, 2,000 characters, five edits, and no whole-file writes. Route larger work to `sonnet-coder`. For large Opus edits (such as mockup UI), dispatch `general-purpose` with `model: "opus"`. The guard ignores subagents. `agent-dispatch-guard` requires an `OPUS-JUSTIFIED:` line on Opus dispatches, and this skill includes it.

## Uninstall

```bash
rm -rf ~/.claude/skills/cost-tier-routing
rm ~/.claude/agents/haiku-scout.md
rm ~/.claude/agents/haiku-importer.md
rm ~/.claude/agents/sonnet-coder.md
```

Remove the cost discipline block from any `CLAUDE.md` files where you added it.
