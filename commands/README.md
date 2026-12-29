# commands

These slash commands run workflows for Claude Code. They triage issues, fix bugs, build features, and review pull requests with minimal questions.

| Command | Purpose | Result |
|---|---|---|
| [`/triage-review`](docs/reference.md#triage-review) | Gives every new issue an outcome: a verified diagnosis for a defect, or a decision for a request | Labels and comments on the tracker |
| [`/bug-fixer`](docs/reference.md#bug-fixer) | Fixes every `confirmed-bug` issue through diagnosis, a failing test, a fix, and two reviews | Merged PRs |
| [`/feature-builder`](docs/reference.md#feature-builder) | Builds one approved feature or epic from a plan that you approve once | Merged PRs with every promise verified |
| [`/review-open-prs`](docs/reference.md#review-open-prs) | Reviews every open PR from contributors in a fresh session | A verdict on each PR, with approved PRs merged |

```text
new issue ──▶ /triage-review ──┬─ confirmed-bug ─────▶ /bug-fixer ───────┐
                               └─ approved-… ──────▶ /feature-builder ─┴─▶ merged
contributor's PR ───────────────────────────────────▶ /review-open-prs ────▶ merged, or changes requested
```

> [!IMPORTANT]
> The commands target [open-gsd/gsd-core](https://github.com/open-gsd/gsd-core) and use its test runner, labels, and hooks. Before you use them in another repository, [adapt them](docs/adapt-to-your-repo.md). `/bug-fixer`, `/feature-builder`, and `/review-open-prs` push, post, and merge without asking each time. `/triage-review` closes some issues automatically. The [reference](docs/reference.md) lists every automatic action.

## Documentation

| Task | Document |
|---|---|
| Install the commands | [How to install the workflow commands](docs/install-the-commands.md) |
| Run, continue, or clean up after a command | [How to run the workflow commands](docs/run-the-commands.md) |
| Use the commands in your repository | [How to adapt the commands to your repository](docs/adapt-to-your-repo.md) |
| Look up an argument, state, file, script, or requirement | [Commands reference](docs/reference.md) |
| Understand the design of the commands | [About the design of the commands](docs/about-the-design.md) |

These commands work only in Claude Code because they require its agents and hooks.
