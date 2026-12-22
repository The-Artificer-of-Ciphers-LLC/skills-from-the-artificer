# cost-tier-routing

A Claude Code skill + three companion subagents that route work to the model that is strongest for its cost. Stop paying Opus prices to grep a directory, and stop paying Sonnet to guess at a bug Opus would find. Tuned for Opus 5.6, Sonnet 5.6 and Haiku 5.5.

## The idea

Per token, Opus 5.6 costs **2x** Sonnet 5.6 and **40x** Haiku 5.5 (8x once a Haiku prompt passes 100K tokens). Much of a coding session is mechanical: locate a file, count lines, convert a CSV, rename a symbol. That is where Haiku pays for itself. Sonnet gets the implementation work because it is good at it, and Opus keeps diagnosis, design, visual work and security review.

The sources, the measurements and what is still unproven are in [`docs/research/claude-5-6-model-routing.md`](../docs/research/claude-5-6-model-routing.md).

This package gives you:

| Piece | Role | Model |
|---|---|---|
| `cost-tier-routing` skill | Teaches the orchestrator *when* to delegate | n/a (skill) |
| `haiku-scout` agent | File search, bounded reads, named test and log commands | `haiku`, `medium` effort |
| `haiku-importer` agent | CSV/JSON/YAML transforms, bulk file IO, rule-based repo-wide edits | `haiku`, `medium` effort |
| `sonnet-coder` agent | Implement a decided design, run tests | `sonnet`, `medium` effort |

Model and effort are pinned in each agent's frontmatter, so a dispatch gets the right tier without the main conversation having to remember it. A `model:` or `effort:` passed on the call still wins over the pin. Cheap workers refuse reasoning work via a one-line `ESCALATE:` response rather than fake their way through it.

The two Haiku agents also set `omitClaudeMd: true`, so they start without your `CLAUDE.md` files. That keeps their prompts small and keeps the routing rules below from reaching the agents they are about. If a scout needs a project rule ("ignore `vendor/`"), put it in the brief. `sonnet-coder` still loads `CLAUDE.md`, because it needs your conventions.

## Install

Claude Code only. Unlike the other skills in this repo, this package ships **both a skill and agents**. The `skills` CLI installs the skill; the agents are a copy:

```bash
# 1. The skill (teaches the orchestrator when to delegate)
npx skills add The-Artificer-of-Ciphers-LLC/skills-from-the-artificer -g -a claude-code --skill cost-tier-routing

# 2. The three agents (the actual model pins)
mkdir -p ~/.claude/agents
cp agents/*.md ~/.claude/agents/
```

Or by hand, from the package root:

```bash
mkdir -p ~/.claude/skills/cost-tier-routing ~/.claude/agents
cp SKILL.md ~/.claude/skills/cost-tier-routing/
cp agents/*.md ~/.claude/agents/
```

Current Claude Code picks up changes in `~/.claude/agents/` within a few seconds. If an agent is not found, restart the session.

**Versions.** Use Claude Code 2.1.354 or later for the 5.6 models. The aliases `opus`, `sonnet` and `haiku` resolve to Opus 5.6, Sonnet 5.6 and Haiku 5.5 on the Anthropic API and on Claude subscriptions. On Bedrock, Google Cloud and Foundry, `haiku` is still Haiku 4.5, which costs more, has a smaller context window and has no effort levels; put the full model ID in the agent files there if your provider offers Haiku 5.5.

## Recommended: CLAUDE.md entry

A skill runs when Claude decides it applies. For work Claude can do directly, it often just does it. On earlier models, testing showed searches running on Opus with the skill installed and no `CLAUDE.md` entry; this has not been re-measured on the 5.6 models. A standing instruction makes routing reliable.

The shortest version:

```markdown
## Cost discipline
In the main conversation, before a search that takes several tries, reading several files, a data transform, or a code change that spans files, use the cost-tier-routing skill and dispatch to haiku-scout, haiku-importer or sonnet-coder. Do short lookups and few-line edits directly.
```

[`CLAUDE-snippet.md`](./CLAUDE-snippet.md) has the full version, which adds the escalation rule and the rule about naming a model on every dispatch. **If you pasted the older "NON-NEGOTIABLE" block, replace it**; that file says why.

## Verify install

In a new Claude Code session in a project with the CLAUDE.md entry, run:

```
find all files in the project that import FinanceKit and list what each one uses it for
```

You should see:
1. `Skill(cost-tier-routing)` — the skill is consulted
2. An `Agent` call with `subagent_type: "haiku-scout"` — the work is dispatched

If you see a direct `Bash` or `Grep` call instead, check that the `CLAUDE.md` entry is present. A single quick search done directly is within the rules. Run `/tasks` while an agent works to see which model it is on.

## When it routes

| Action | Routes to |
|---|---|
| A repo-wide search or listing that takes several tries or returns a lot | `haiku-scout` |
| Reading more than about 200 lines to pull out facts | `haiku-scout` |
| Running a test suite, build or log command with long output | `haiku-scout` |
| Convert / parse / split / merge data files | `haiku-importer` |
| Repo-wide rename or codemod with an exact rule and a check | `haiku-importer` |
| A settled change that spans files or needs an edit-and-test loop | `sonnet-coder` |
| Tests, bounded refactors, bugs with a known cause | `sonnet-coder` |
| Failures with an unknown cause | Opus |
| Architecture, tradeoffs, visual and spatial work, code review | Opus |

Stays in the main conversation, whatever model it runs on:
- Short lookups and few-line edits in an open file
- Synthesis across multiple subagent reports
- User-facing explanations and recommendations

Full routing table and dispatch pattern: see `SKILL.md`.

## The escalation valve

Each haiku agent will refuse work that requires reasoning with a one-line response:

```
ESCALATE: this requires a reasoning model (sonnet/opus), not haiku-scout.
```

When the orchestrator sees that line, it moves the task to the model that fits it instead of sending it back. A result that fails its check follows the same path: one more try at `high` effort if a step was skipped, one model up if the approach was wrong.

## Why a skill *and* agents?

A skill can only *guide* the orchestrator. The `model:` and `effort:` fields in agent frontmatter set what a dispatch runs on unless the call overrides them, and without a pin a subagent inherits the main conversation's model. So the skill says when to delegate, the agents carry the settings, and the `CLAUDE.md` entry makes the trigger reliable.

## With the `claude-guards` hooks

`tier-guard` holds an Opus main conversation to this skill's small-edit rule: up to 25 lines and 2,000 characters per code edit, five edits per prompt, and no whole-file writes. Larger work goes to `sonnet-coder`. For Opus work that is itself a large edit (UI from a mockup, a fix Sonnet failed twice), dispatch `general-purpose` with `model: "opus"`; the guard does not apply inside subagents. `agent-dispatch-guard` wants an `OPUS-JUSTIFIED:` line on Opus dispatches; the skill includes it.

## Uninstall

```bash
rm -rf ~/.claude/skills/cost-tier-routing
rm ~/.claude/agents/haiku-scout.md
rm ~/.claude/agents/haiku-importer.md
rm ~/.claude/agents/sonnet-coder.md
```

Remove the cost discipline block from any `CLAUDE.md` files where you added it.
