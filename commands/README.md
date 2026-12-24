# commands

Workflows for Claude Code as **slash commands**: they triage issues, fix bugs, build features and review pull requests, from the tracker to the merge, with as few questions as possible.

| Command | What it does | Ends with |
|---|---|---|
| [`/triage-review`](docs/reference.md#triage-review) | Gives every new issue an outcome: a verified diagnosis for a defect, your decision for a request | labels and comments on the tracker |
| [`/bug-fixer`](docs/reference.md#bug-fixer) | Fixes every `confirmed-bug` issue: diagnosis, failing test, fix, two reviews | merged PRs |
| [`/feature-builder`](docs/reference.md#feature-builder) | Builds one approved feature or epic from a plan you approve once | merged PRs, every promise checked |
| [`/review-open-prs`](docs/reference.md#review-open-prs) | Reviews every open PR you did not write, each in a fresh session | a verdict on each PR; approved ones merged |
| [`/test`](docs/reference.md#test) | Runs the test suite on Mac, Linux and Windows and compares the failures | a summary |

```text
new issue ──▶ /triage-review ──┬─ confirmed-bug ─────▶ /bug-fixer ───────┐
                               └─ approved-… ──────▶ /feature-builder ─┴─▶ merged
contributor's PR ───────────────────────────────────▶ /review-open-prs ────▶ merged, or changes requested
```

> [!IMPORTANT]
> The commands are written for one project, [open-gsd/gsd-core](https://github.com/open-gsd/gsd-core), and its test runner, labels and hooks. In another repository, [adapt them](docs/adapt-to-your-repo.md) first. `/bug-fixer`,
> `/feature-builder` and `/review-open-prs` push, post and merge without asking each time, and `/triage-review` closes some issues on its own. The [reference](docs/reference.md) lists what each one does unasked.

## Documentation

| You want to | Read |
|---|---|
| install the commands | [How to install the workflow commands](docs/install-the-commands.md) |
| run one, continue it, or clean up after it | [How to run the workflow commands](docs/run-the-commands.md) |
| use them in your own repository | [How to adapt the commands to your repository](docs/adapt-to-your-repo.md) |
| look up an argument, state, file, script or requirement | [Commands reference](docs/reference.md) |
| understand why they work this way | [About the design of the commands](docs/about-the-design.md) |

They are for Claude Code only, because they rely on its agents and hooks.
