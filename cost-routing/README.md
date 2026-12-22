# cost-routing

A dispatcher skill for Claude Code that classifies a request into **scout**, **coder**, or **architect** tiers before the first tool call, and routes the work to the model that is strongest for its cost. Tuned for Opus 5.6, Sonnet 5.6 and Haiku 5.5; the evidence behind the rules is in [`docs/research/claude-5-6-model-routing.md`](../docs/research/claude-5-6-model-routing.md).

> **Orchestrator form:** classifier + dispatch templates + PreToolUse reminder hook.

## What you get

- **Classifier** (SKILL.md): a six-question decision list, the retry-and-escalate rule, and when to skip dispatching.
- **Dispatch templates** (PROMPTS.md): briefs for scout, coder, architect and diagnosis dispatches. Fill in the bracketed fields and go.
- **Worked examples** (EXAMPLES.md): request → tier mappings, including the boundary cases that get misclassified (multi-file search, ambiguous bug, "small" edit that hides a design question, a coder that came back wrong).
- **PreToolUse hook** (`hooks/pre-tool-use-cost-check.sh`): after three lookups for one prompt in the main conversation, asks Claude once whether the rest belongs with a scout. Ignores subagents. `COST_ROUTING_BLOCK=1` turns it into a deny.

## Install

Three steps. Do all three.

### 1. Install the skill files

```bash
npx skills add The-Artificer-of-Ciphers-LLC/skills-from-the-artificer -g -a claude-code --skill cost-routing
chmod +x ~/.claude/skills/cost-routing/hooks/*.sh
```

Or copy the folder: `cp -r cost-routing ~/.claude/skills/`.

The `haiku-scout`, `haiku-importer` and `sonnet-coder` agents come from `cost-tier-routing/agents/`. They are optional here: without them the templates use `general-purpose` with an explicit `model:`.

### 2. Register the PreToolUse hook in `~/.claude/settings.json`

Merge this entry into your existing `hooks.PreToolUse` array. **Do not overwrite — append.**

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

**Upgrading from an earlier version?** Your entry says `"Read|Grep|Glob"`. Change it to `"Read|Grep|Glob|Bash"`. Current Claude Code on macOS and Linux has no `Grep` or `Glob` tool by default and searches through Bash, so the old matcher misses every search. The hook ignores Bash commands that are not lookups.

### 3. Verify

```bash
bash ~/.claude/skills/cost-routing/hooks/pre-tool-use-cost-check.test.sh
```

The reminder goes into Claude's context, not your terminal, so you will not see a line on screen when it fires.

## Routing table

| Tier          | Model  | Owns                                       |
| ------------- | ------ | ------------------------------------------ |
| **scout**     | haiku  | Repo-wide search, bulk reading, named commands, data transforms, edits with an exact rule and a check |
| **coder**     | sonnet | Settled changes that span files or need an edit-and-test loop |
| **architect** | opus   | Unknown causes, design, visual and spatial work, code review |

## Tuning the hook

| Goal                                           | How                                                         |
| ---------------------------------------------- | ----------------------------------------------------------- |
| Change how many lookups are free per prompt    | `export COST_ROUTING_FREE_LOOKUPS=5` (default 3)            |
| Deny every lookup in the main conversation     | `export COST_ROUTING_BLOCK=1`. This also stops the read before an edit |
| Silence the hook                               | `export COST_ROUTING_BYPASS=1` for the session              |
| Disable entirely                               | Remove the matcher entry from `~/.claude/settings.json`     |

## Uninstall

```bash
rm -rf ~/.claude/skills/cost-routing
```

Then remove the hook entry from `~/.claude/settings.json` — delete just the `command` object whose path ends in `cost-routing/hooks/pre-tool-use-cost-check.sh`. Leave any other hooks under the same matcher intact.

## License

MIT — see the repo root README.
