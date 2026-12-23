# skills-from-the-artificer

A collection of agent skills for [Claude Code](https://code.claude.com/docs/en/overview), [Codex](https://developers.openai.com/codex) and [Antigravity](https://antigravity.google/docs), distributed as drop-in directories. Each top-level folder is a self-contained skill. Install with the [`skills`](https://github.com/vercel-labs/skills) CLI: see [Install](#install).

## Skills

| Skill | What it does |
|---|---|
| [`skills-from-the-artificer/`](skills-from-the-artificer/) | **Meta dispatcher.** Given a change, fix, diff, design, or decision, classifies it and points you at the relevant law/principle skill(s) from the 27-law collection below. The entry point for "which laws apply here?" and the Bug Remediation Step 2 cross-reference. |
| [`cost-tier-routing/`](cost-tier-routing/) | **Claude Code only.** Routes work to the model that is strongest for its cost — Haiku for search, IO and rule-based edits, Sonnet for implementing settled designs, Opus for diagnosis, design, visual work and security — with effort levels and an escalation rule. Ships a skill **and** three pinned subagents. |
| [`cost-routing/`](cost-routing/) | **Claude Code only.** Top-level dispatcher that classifies requests into scout / coder / architect tiers and ships dispatch templates + a PreToolUse reminder hook. |
| [`rubber-duck/`](rubber-duck/) | Interactive rubber-duck debugging session. Forces you to reconstruct your mental model of the bug from scratch, which is where the bug usually surfaces. |
| [`test-first-bugfix/`](test-first-bugfix/) | Test-driven bug fixing — reproduce the bug as a failing test before you touch the fix. Catches "fixes" that don't actually fix anything and prevents regressions. |
| [`trust-but-verify/`](trust-but-verify/) | Re-validates every claim a subagent hands back against a primary source — the code, docs/ADRs, the memory dir, context7, or a language spec — before you act on it. Treats a report as a lead, not a fact: nothing is verified until a source was opened and quoted. |
| [`artifact-gates/`](artifact-gates/) | **Makes workflow steps enforceable.** A step that produces no artifact cannot be enforced, and will be skipped — so each blocking step writes a file, and the next action is denied until that file exists. Ships a config-driven PreToolUse hook, two example contracts, and an 81-case behavioral suite. The hook runs in Claude Code, Codex and Antigravity. Turns self-attestation ("I ran the review") and prose policy ("admin-merge only for a missing reviewer") into machine-checked preconditions. |
| [`ci-preflight/`](ci-preflight/) | Pre-push checklist that prevents CI whiplash — multiple red pushes that could have been caught locally. Guards against three anti-patterns: missing registration surfaces when adding new shipped files, skipping `npm test` before pushing, and guessing at cross-platform fixes instead of diagnosing the root cause. |
| [`gsd-core-hooks/`](gsd-core-hooks/) | **A full hook suite, lifted from a real project (Claude Code only).** Sixteen scripts, nearly all `PreToolUse`/`PostToolUse`, each closing one named, dated incident: a passing test-runner verdict bound to the exact commit sha before push, no local `node --test`, blast-radius evidence required on a PR approval, and guards against harness poll/timeout false-negatives (backgrounded dispatch, foreground poll-loop kills, self-matching `pgrep` waits). Backs the rules `commands/` states in prose. Not generic — see its `README.md` for what to adapt. |
| [`writing-docs-with-diataxis/`](writing-docs-with-diataxis/) | Write, restructure, or audit docs with the Diátaxis framework (tutorial / how-to / reference / explanation). Splits mixed READMEs by reader need and includes a mapping for documenting a skills repo. |

### Migrated from the Mac mini (Swift/iOS, App Store Connect, ADR coverage)

Some of these originate upstream (e.g. the `swiftui-*` and `asc-*` sets); they're collected here so one install covers every machine. The Dimillian/Skills set (`swiftui-ui-patterns`, `swiftui-liquid-glass`, `swiftui-performance-audit`, `ios-debugger-agent`, …) is deliberately not vendored — install it from [upstream](https://github.com/Dimillian/Skills).

The Mac and Swift skills were checked against Xcode 27.3 and Swift 6.4 in December 2026: [what changed and what could not be verified](docs/research/apple-os-27-skills-2026-12.md).

`apple-on-device-ai`, `ios-accessibility` and `swiftdata` are not in this collection either. They come from [dpearson2699/swift-ios-skills](https://github.com/dpearson2699/swift-ios-skills), under the PolyForm Perimeter License 1.0.0, not MIT. Read that licence, then install them from there under the same names:

```zsh
npx skills add dpearson2699/swift-ios-skills -g \
  --skill apple-on-device-ai ios-accessibility swiftdata -a claude-code -a codex -a antigravity
```

| Skill | What it does |
|---|---|
| [`adr-phase-coverage/`](adr-phase-coverage/) | Use when a user needs to turn a design doc, ADR, RFC, or spec into a phased implementation plan — or verify that an existing phase… |
| [`asc-app-create-ui/`](asc-app-create-ui/) | Create a new App Store Connect app record via browser automation. Use when there is no public API for app creation and you need an agent to… |
| [`asc-build-lifecycle/`](asc-build-lifecycle/) | Track build processing, find latest builds, and clean up old builds with asc. Use when managing build retention or waiting on processing. |
| [`asc-cli-usage/`](asc-cli-usage/) | Guidance for using asc cli in this repo (flags, output formats, pagination, auth, and discovery). Use when asked to run or design asc… |
| [`asc-crash-triage/`](asc-crash-triage/) | Triage TestFlight crashes, beta feedback, and performance diagnostics using asc. Use when the user asks about TF crashes, TestFlight crash… |
| [`asc-id-resolver/`](asc-id-resolver/) | Resolve App Store Connect IDs (apps, builds, versions, groups, testers) from human-friendly names using asc. Use when commands require IDs. |
| [`asc-localize-metadata/`](asc-localize-metadata/) | Automatically translate and sync App Store metadata (description, keywords, what's new, subtitle) to multiple languages using LLM… |
| [`asc-metadata-sync/`](asc-metadata-sync/) | Sync and validate App Store metadata and localizations with asc, including legacy metadata format migration. Use when updating metadata or… |
| [`asc-notarization/`](asc-notarization/) | Archive, export, and notarize macOS apps using xcodebuild and asc. Use when you need to prepare a macOS app for distribution outside the… |
| [`asc-ppp-pricing/`](asc-ppp-pricing/) | Set territory-specific pricing for subscriptions and in-app purchases using current asc setup, pricing summary, price import, and price… |
| [`asc-release-flow/`](asc-release-flow/) | End-to-end release workflows for TestFlight and App Store using asc publish, builds, versions, and review commands. Use when asked to… |
| [`asc-revenuecat-catalog-sync/`](asc-revenuecat-catalog-sync/) | Reconcile App Store Connect subscriptions and in-app purchases with RevenueCat products, entitlements, offerings, and packages using asc… |
| [`asc-shots-pipeline/`](asc-shots-pipeline/) | Orchestrate iOS screenshot automation with xcodebuild/simctl for build-run, AXe for UI actions, JSON settings and plan files, Koubou-based… |
| [`asc-signing-setup/`](asc-signing-setup/) | Set up bundle IDs, capabilities, signing certificates, and provisioning profiles with the asc cli. Use when onboarding a new app or… |
| [`asc-submission-health/`](asc-submission-health/) | Preflight App Store submissions, submit builds, and monitor review status with asc. Use when shipping or troubleshooting review submissions. |
| [`asc-subscription-localization/`](asc-subscription-localization/) | Bulk-localize subscription and in-app purchase display names across all App Store locales using asc. Use when you want to fill in… |
| [`asc-testflight-orchestration/`](asc-testflight-orchestration/) | Orchestrate TestFlight distribution, groups, testers, and What to Test notes using asc. Use when rolling out betas. |
| [`asc-wall-submit/`](asc-wall-submit/) | Submit a Wall of Apps entry in the App-Store-Connect-CLI repository using `asc apps wall submit`. Use when the user says "submit to wall… |
| [`asc-workflow/`](asc-workflow/) | Define, validate, and run repo-local multi-step automations with `asc workflow` and `.asc/workflow.json`. Use when migrating from lane… |
| [`asc-xcode-build/`](asc-xcode-build/) | Build, archive, and export iOS/macOS apps with xcodebuild before uploading to App Store Connect. Use when you need to create an IPA or PKG… |
| [`developing-ios-apps/`](developing-ios-apps/) | Builds and ships iOS/macOS apps with XcodeGen, SwiftUI and SPM. Use for XcodeGen project.yml setup, "Library not loaded @rpath" crashes, a… |
| [`mobile-ios-design/`](mobile-ios-design/) | Master iOS Human Interface Guidelines and SwiftUI patterns for building native iOS apps. Use when designing iOS interfaces, implementing… |
| [`swift-concurrency/`](swift-concurrency/) | Diagnose Swift Concurrency issues, refactor callback-based code to async/await, and guide Swift 6 migration when working with tasks,… |
| [`swift-mcp-server-generator/`](swift-mcp-server-generator/) | Generate a complete Model Context Protocol server project in Swift using the official MCP Swift SDK package. |
| [`swift-testing-expert/`](swift-testing-expert/) | Expert guidance for Swift Testing: test structure, #expect/#require macros, traits and tags, parameterized tests, test plans, parallel… |
| [`swiftui-expert-skill/`](swiftui-expert-skill/) | Use when writing, reviewing, or refactoring SwiftUI code for iOS or macOS, including state and `@Observable` data flow, view composition,… |
| [`swiftui-pro/`](swiftui-pro/) | Comprehensively reviews SwiftUI code for best practices on modern APIs, maintainability, and performance. Use when reading, writing, or… |
| [`xcodebuildmcp-cli/`](xcodebuildmcp-cli/) | Official skill for the MobileBuildMCP CLI (named XcodeBuildMCP up to version 2.7.0). Use when doing iOS/macOS/watchOS/tvOS/visionOS work… |
| [`test-orphan-guard/`](test-orphan-guard/) | Reaps orphaned test-runner processes left behind by agent test runs; ships a guarded test wrapper, a Stop-hook entry, and shell integration. |
| [`no-defer/`](no-defer/) | Prevents an agent from deferring, postponing, or skipping parts of a task — every item must be completed before reporting done. |
| [`qa-test-architect/`](qa-test-architect/) | Risk-first test planning and authoring for any codebase: risk assessment, test-case design (happy / boundary / negative / independence), then implementation in the project's own stack with a verified run. |
| [`swift-agents/`](swift-agents/) | **Swift agent team (fork of [Techopolis/swift-agents](https://github.com/Techopolis/swift-agents), MIT).** `swift-lead` orchestrator plus 15 specialist subagents (concurrency, SwiftUI, SwiftData, StoreKit, accessibility, on-device AI, …) and a hook that delegates Swift tasks to the lead. Installs to `~/.claude/agents/`, not `skills/`, so the `skills` CLI does not install it; see its README. Upstream last updated March 2026; maintained here. Fork: [The-Artificer-of-Ciphers-LLC/swift-agents](https://github.com/The-Artificer-of-Ciphers-LLC/swift-agents). |

### Debugging, release and money-handling workflow (generalized from a production iOS project)

| Skill | What it does |
|---|---|
| [`fix-regression-guard/`](fix-regression-guard/) | Mandatory regression analysis before committing a bug fix. Use before any fix commit, after any change to a guard, condition, ownership check, or… |
| [`post-fix-trace/`](post-fix-trace/) | Second-pass regression trace after a bug fix, to catch what the fix itself broke. Use after completing a fix from your debug workflow (trace-based… |
| [`debug-test-capture/`](debug-test-capture/) | Turns a finished debug session into permanent regression tests. Use right after a bug fix is verified or committed: after a post-fix regression trace… |
| [`trace-fix/`](trace-fix/) | Evidence-gated debugging protocol for iOS/macOS and Swift apps: trace the execution path, locate the exact divergence, prove the root cause, and only… |
| [`work-journal/`](work-journal/) | Record and recall per-branch session decisions across sessions and agent worktrees using an append-only local markdown journal. Use at the end of… |
| [`testflight-publish/`](testflight-publish/) | Orchestrates an end-to-end TestFlight release: pre-flight checks, archive, upload to App Store Connect, waiting for build processing, distributing to… |
| [`testflight-release-notes/`](testflight-release-notes/) | Writes tester-facing TestFlight "What to Test" notes and App Store "What's New" release notes from raw developer input such as a git log since the… |
| [`money-boundary-judgment/`](money-boundary-judgment/) | How to cross an API that forces Double (framework parameters, progress values, any Double-only library) without breaking a "Decimal for money"… |
| [`ios-simulator-boot-health/`](ios-simulator-boot-health/) | Diagnose and handle iOS simulator boot failures ("PosterBoard status -5", no healthy simulator, a shard that ran no tests) on a shared Mac: what the failure is, safe vs unsafe `simctl` commands, and judging a test run by its log and xcresult instead of an exit status. Written for Coincert's `scripts/test-ios.sh`; adapt the UDIDs and env vars. |

## Not a skill

| Directory | What it is |
|---|---|
| [`claude-guards/`](claude-guards/) | **Personal guard hooks, version-controlled.** Thirteen `PreToolUse`/`SessionStart`/`Stop`/`SubagentStop` scripts kept here and symlinked into `~/.claude/hooks/`, so the canonical copy is in git rather than only on one machine. Registered at user scope, so they apply across every project: graph-first code discovery (Memtrace, with CodeGraph taking over when it is unavailable), model-tier routing, no-defer enforcement, worktree discipline, CI-rerun blocking. Most ship a regression suite. Not packaged, no `SKILL.md`, not installable with the `skills` CLI — read it as a worked example of hook scoping, not as a drop-in. |

Distinct from [`gsd-core-hooks/`](gsd-core-hooks/), which is a packaged skill documenting *one
project's* suite. `claude-guards/` is cross-project policy.

## Commands

[`commands/`](commands/) holds workflow directives as Claude Code **slash commands** —
`/feature-builder`, `/bug-fixer`, `/triage-review`, `/review-open-prs`. These replace the former
`directives/` folder: same procedures, now invocable rather than pasted, with frontmatter declaring
the tools each may touch.

```zsh
for f in "$PWD"/commands/*.md; do [[ ${f:t} == README.md ]] || ln -sfn "$f" ~/.claude/commands/; done
```

They are written against one project's toolchain (its test runner, label vocabulary, and controlling
files) and are a starting shape rather than a drop-in — see [`commands/README.md`](commands/README.md)
for what to adapt. Three of them depend on [`artifact-gates/`](artifact-gates/) for enforcement;
without that hook their artifact contracts are just prose. [`gsd-core-hooks/`](gsd-core-hooks/) ships
the fuller suite these commands were originally run against — test-verdict gating, no-local-test,
Memtrace-first — as a reference for what "machine-enforced" looked like in the source project.

### Laws of software (27 reference skills)

A pack of software-engineering laws, each loaded as an on-demand reference skill. Each one gives the original wording with its source, how to apply the law, when it does **not** apply, and what evidence exists. Quotes, credits and advice were checked against the original sources in December 2026: [what was wrong, what was added and what could not be verified](docs/research/software-laws-2026-12.md).

Every law is its own top-level directory:

[`amdahls-law/`](amdahls-law/) ·
[`brooks-law/`](brooks-law/) ·
[`chestertons-fence/`](chestertons-fence/) ·
[`choose-boring-technology/`](choose-boring-technology/) ·
[`conways-law/`](conways-law/) ·
[`cunninghams-law/`](cunninghams-law/) ·
[`doerrs-law/`](doerrs-law/) ·
[`fitts-law/`](fitts-law/) ·
[`galls-law/`](galls-law/) ·
[`goodharts-law/`](goodharts-law/) ·
[`greenspuns-tenth-rule/`](greenspuns-tenth-rule/) ·
[`hofstadters-law/`](hofstadters-law/) ·
[`hyrums-law/`](hyrums-law/) ·
[`kerckhoffs-principle/`](kerckhoffs-principle/) ·
[`kernighans-law/`](kernighans-law/) ·
[`knuths-optimization-principle/`](knuths-optimization-principle/) ·
[`lady-lovelaces-objection/`](lady-lovelaces-objection/) ·
[`leaky-abstractions/`](leaky-abstractions/) ·
[`linuss-law/`](linuss-law/) ·
[`moores-law/`](moores-law/) ·
[`norvigs-law/`](norvigs-law/) ·
[`parkinsons-law/`](parkinsons-law/) ·
[`peter-principle/`](peter-principle/) ·
[`postels-law/`](postels-law/) ·
[`shirky-principle/`](shirky-principle/) ·
[`wirths-law/`](wirths-law/) ·
[`zawinskis-law/`](zawinskis-law/)

### Book-derived design skills

Review and audit skills distilled from *A Philosophy of Software Design* and *Domain-Driven Design*. Each reports findings and hands off to a neighboring skill for redesign or documentation:

[`aposd-red-flag-review/`](aposd-red-flag-review/) ·
[`ddd-strategic-audit/`](ddd-strategic-audit/) ·
[`ddd-tactical-review/`](ddd-tactical-review/)

## Install

The [`skills`](https://github.com/vercel-labs/skills) CLI is the install route for every tool. It finds each top-level skill, keeps one copy, and links it where each tool looks. It needs Node 22.20 or later.

```zsh
# every skill, for Claude Code, Codex and Antigravity
npx skills add The-Artificer-of-Ciphers-LLC/skills-from-the-artificer -g \
  --skill '*' -a claude-code -a codex -a antigravity

# only some skills (names are separated by spaces, not commas)
npx skills add The-Artificer-of-Ciphers-LLC/skills-from-the-artificer -g --skill conways-law rubber-duck

# choose from a list
npx skills add The-Artificer-of-Ciphers-LLC/skills-from-the-artificer -g

# later: see what is out of date, then update
npx skills check -g
npx skills update -g
```

Leave out `-g` to install into the current project instead. **Do not use `--all`**: it means every skill for every tool the CLI knows, and it creates folders for about 25 tools you may not have.

| Tool | `-a` name | Global folder | Project folder | Call a skill with |
|---|---|---|---|---|
| Claude Code | `claude-code` | `~/.claude/skills/` | `.claude/skills/` | `/name` |
| Codex | `codex` | `~/.agents/skills/` | `.agents/skills/` | `$name` or `/skills` |
| Antigravity App and IDE | `antigravity` | `~/.gemini/config/skills/` | `.agents/skills/` | `/name` |
| Antigravity CLI | `antigravity-cli` | `~/.agents/skills/` | `.agents/skills/` | `/name` |

Start a new session afterwards. In Antigravity, `/skills reload` also works.

**Three skills are for Claude Code only:** `cost-routing`, `cost-tier-routing` and `gsd-core-hooks`. They are hidden from Codex's automatic list. For Codex and Antigravity alone, add `--exclude 'cost-*' gsd-core-hooks`.

**In Codex, turn descriptions on.** Since version 0.176 Codex shows the model only skill *names*, so it can only pick a skill whose name matches the task. `galls-law` will rarely be one. This setting in `~/.codex/config.toml` brings back the first 200 or so characters of each description:

```toml
[features]
omit_skill_descriptions = false
```

### What the CLI does not install

The CLI copies skill folders and nothing else. Agents, hooks and commands are yours to place:

| Piece | Claude Code | Codex | Antigravity |
|---|---|---|---|
| [`cost-tier-routing/agents/`](cost-tier-routing/agents/) | Copy to `~/.claude/agents/` | Not for Codex (Claude models) | Not for Antigravity |
| [`swift-agents/`](swift-agents/) | `swift-agents/install.sh` or `link.sh` | Not ported: Codex agents are TOML files in `~/.codex/agents/` | Not ported: other tool names and folder |
| [`artifact-gates`](artifact-gates/) hook | `settings.json` | `~/.codex/hooks.json`, then approve it in `/hooks` | `~/.gemini/config/hooks.json` |
| [`cost-routing`](cost-routing/) hook | `settings.json`, matcher `Read\|Grep\|Glob\|Bash` | No | No |
| [`gsd-core-hooks`](gsd-core-hooks/) | `settings.json` | No | No |
| [`claude-guards/`](claude-guards/) | Symlinks plus `settings.json` | No | No |
| [`commands/`](commands/) | Link or copy to `~/.claude/commands/` | No: they rely on Claude Code's agents and hooks, and Codex has retired custom prompts | No |

Each folder's `README.md` has the exact snippet. For the agents:

```zsh
mkdir -p ~/.claude/agents
cp cost-tier-routing/agents/*.md ~/.claude/agents/
```

An unregistered hook, or one registered with a path the tool does not expand, fails open **silently**, and that looks exactly like a hook that is working and has nothing to complain about. `artifact-gates/` ships `test/gate-test.sh` so you can prove the engine works before trusting it; confirm the wiring separately by triggering a gate on purpose. Codex skips a new or edited hook until you approve it in `/hooks`.

### Without the CLI

Each skill is also a `cp -r` away. Copy it to the tool's folder from the table above:

```zsh
cp -r rubber-duck ~/.claude/skills/
```

## How skills work

A skill is a directory containing a `SKILL.md` with YAML frontmatter (`name` and `description`) followed by the instructions the agent reads when the skill triggers. The description is the trigger surface: the tool lists skill names and descriptions to the model, and the model loads the one that matches the task. Skills can ship supporting files (eval suites, scripts, reference pages) alongside `SKILL.md`.

The format is the shared [Agent Skills](https://agentskills.io) standard. Each tool's own rules: [Claude Code](https://code.claude.com/docs/en/skills), [Codex](https://developers.openai.com/codex/skills), [Antigravity](https://antigravity.google/docs/skills).

## Evals

Some skills include an `evals/evals.json` file with prompts and expected behaviors. These are consumed by the `skill-creator` workflow to benchmark whether a skill triggers correctly and produces the expected routing decisions. The format is intentionally minimal:

```json
{
  "skill_name": "<name>",
  "evals": [
    {
      "id": 0,
      "prompt": "<user prompt that should trigger the skill>",
      "expected_output": "<what Claude should do, prose>",
      "files": []
    }
  ]
}
```

## Skill authoring conventions

Every `SKILL.md` here follows four rules (checked December 2026 against the current Claude Code, Codex and Antigravity guidance; evidence in [`docs/research/cross-agent-skills-2026-12.md`](docs/research/cross-agent-skills-2026-12.md)):

1. **The first 100 lines carry the skill.** Trigger context, safety rules, "agent behavior" sections and the workflow outline come first, and a `SKILL.md` stays under 500 lines. Bulky detail (templates, long scripts, project-specific pitfalls, API catalogs) lives in `references/*.md`, linked from `SKILL.md` with a sentence saying when to read it, and every reference file longer than about 100 lines opens with a `## Contents` list so the model can jump to a section instead of reading the file whole.
2. **Match prescriptiveness to the step.** Low freedom (exact commands, required output shapes, hard rules) where a mistake is expensive or irreversible: uploads, deletes, merges, money, accessibility requirements, evidence gates. Medium freedom (a goal plus boundaries or a template) for most workflow steps. High freedom for synthesis and judgment. A rule earns a MUST only when it closes a named failure; otherwise state the goal and let the model pick the method.
3. **Multi-step workflows carry a progress checklist and a feedback loop.** A `- [ ]` list near the top names each step and what proves it done, and any step with a validator says "fix what it found, then run it again" instead of running once.

4. **It works in all three tools, or says it does not.**
   - **Valid frontmatter, portable fields only:** `name`, `description`, `license`, `compatibility`, `metadata`, `allowed-tools`. Write the description as a `>-` block: an unquoted `: ` inside it breaks the YAML, and the `skills` CLI then skips the skill.
   - **`name` matches the folder and says what the skill does.** Codex may show the model nothing else.
   - **The first 200 characters say what it does and when to use it.** That is about all Codex keeps with this many skills installed. The whole description stays under 1,024 characters, in the third person.
   - **The body stays under 24,000 bytes.** Antigravity cuts the rest.
   - **No tool names that only one agent has.** Say "search for", "run", "a subagent"; add the exact name in brackets where it helps. Give script paths relative to the skill folder.
   - **No bare `$0` to `$9` in the body.** Claude Code replaces them with the skill's arguments, which corrupts Swift closures and shell snippets. Name the parameter, or put the snippet in `references/`.
   - **A one-tool skill says so:** first words of the description, a `compatibility:` line, and `agents/openai.yaml` with `allow_implicit_invocation: false` if it is not for Codex.

The law and principle skills (about 60 lines each) are reference lenses rather than workflows and only need rules 1 and 4.

## Contributing a skill

1. Create a top-level directory named after the skill (kebab-case).
2. Drop in a `SKILL.md` with the frontmatter `name:` and `description:` fields, followed by the body the agent should read, laid out per the authoring conventions above.
3. Optionally add `evals/evals.json` with trigger prompts and expected behaviors.
4. Optionally add a per-skill `README.md` documenting anything unusual about the install (e.g. companion agents).
5. Check that the CLI finds it: `npx skills add . --list` must show the skill and print no `SKILLS_SKILL_SKIPPED` line.
6. PR.

## License

Skills in this repo are MIT-licensed unless a skill's own directory says otherwise.
