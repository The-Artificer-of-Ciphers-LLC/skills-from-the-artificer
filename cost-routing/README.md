# cost-routing

This dispatcher skill for Claude Code classifies a request into **scout**, **coder**, or **architect** tiers before the first tool call. It routes work to the strongest model for its cost, tuned for Opus 5.6, Sonnet 5.6, and Haiku 5.5. The evidence behind these rules is in [`docs/research/claude-5-6-model-routing.md`](../docs/research/claude-5-6-model-routing.md).

> **Orchestrator form:** classifier + dispatch templates + PreToolUse reminder hook.

## What you get

- **Classifier** (`SKILL.md`): a six-question decision list, the retry-and-escalate rule, and criteria for skipping dispatch.
- **Dispatch templates** (`PROMPTS.md`): briefs for scout, coder, architect, and diagnosis dispatches.
- **Worked examples** (`EXAMPLES.md`): request-to-tier mappings, including boundary cases that often get misclassified.
- **PreToolUse hook** (`hooks/pre-tool-use-cost-check.sh`): asks Claude once after three lookups for one prompt whether a scout must handle the rest. Ignores subagents. `COST_ROUTING_BLOCK=1` turns it into a deny.

## Install

Complete all three steps.

### 1. Install the skill files

```bash
npx skills add The-Artificer-of-Ciphers-LLC/skills-from-the-artificer -g -a claude-code --skill cost-routing
chmod +x ~/.claude/skills/cost-routing/hooks/*.sh
```

Or copy the folder directly with `cp -r cost-routing ~/.claude/skills/`.

The `haiku-scout`, `haiku-importer`, and `sonnet-coder` agents come from `cost-tier-routing/agents/`. They are optional here because the templates use `general-purpose` with an explicit `model:` when those agents are absent.

### 2. Register the PreToolUse hook in `~/.claude/settings.json`

Merge this entry into your existing `hooks.PreToolUse` array. Append the entry; do not overwrite existing hooks.

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Read|Grep|Glob|Bash",
        "hooks": [
          {
            "type": "command",
            "command": "$HOME/.claude/skills/cost-routing/hooks/pre-tool-use-cost-check.sh"
          }
        ]
      }
    ]
  }
}
```

If you are upgrading from an earlier version, change `"Read|Grep|Glob"` to `"Read|Grep|Glob|Bash"`. Claude Code on macOS and Linux has no `Grep` or `Glob` tool by default and searches through Bash. The hook ignores Bash commands that are not lookups.

### 3. Verify

```bash
bash ~/.claude/skills/cost-routing/hooks/pre-tool-use-cost-check.test.sh
```

The reminder enters the context of Claude, not your terminal, so no line appears on screen when it fires.

## Routing table

| Tier | Model | Owns |
| --- | --- | --- |
| **scout** | haiku | Repo-wide search, bulk reading, named commands, data transforms, edits with an exact rule and a check |
| **coder** | sonnet | Settled changes that span files or need an edit-and-test loop |
| **architect** | opus | Unknown causes, design, visual and spatial work, code review |

## Tuning the hook

| Goal | How |
| --- | --- |
| Change how many lookups are free per prompt | `export COST_ROUTING_FREE_LOOKUPS=5` (default 3) |
| Deny every lookup in the main conversation | `export COST_ROUTING_BLOCK=1` (also stops the read before an edit) |
| Silence the hook | `export COST_ROUTING_BYPASS=1` for the session |
| Disable entirely | Remove the matcher entry from `~/.claude/settings.json` |

## Uninstall

```bash
rm -rf ~/.claude/skills/cost-routing
```

Then delete the `command` object whose path ends in `cost-routing/hooks/pre-tool-use-cost-check.sh` from `~/.claude/settings.json`. Keep any other hooks under the same matcher intact.

## License

MIT — see the repository root README.
