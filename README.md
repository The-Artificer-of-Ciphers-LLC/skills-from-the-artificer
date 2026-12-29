# skills-from-the-artificer

This repository provides agent skills for [Claude Code](https://code.claude.com/docs/en/overview), [Codex](https://developers.openai.com/codex), and [Antigravity](https://antigravity.google/docs), distributed as drop-in directories. Each top-level folder is a self-contained skill. Install skills with the [`skills`](https://github.com/vercel-labs/skills) CLI; see [Install](#install).

## Skills

| Skill | What it does |
|---|---|
| [`skills-from-the-artificer/`](skills-from-the-artificer/) | **Meta dispatcher.** Given a change, fix, diff, design, or decision, classifies it and recommends relevant law/principle skills from the 27-law collection below. Serves as the entry point for "which laws apply here?" and the Bug Remediation Step 2 cross-reference. |
| [`cost-tier-routing/`](cost-tier-routing/) | **Claude Code only.** Routes work to the strongest model for its cost: Haiku for search, IO, and rule-based edits; Sonnet for settled designs; Opus for diagnosis, design, visual work, and security. Includes effort levels, an escalation rule, a skill, and three pinned subagents. |
| [`cost-routing/`](cost-routing/) | **Claude Code only.** Top-level dispatcher that classifies requests into scout, coder, or architect tiers. Includes dispatch templates and a PreToolUse reminder hook. |
| [`rubber-duck/`](rubber-duck/) | Interactive rubber-duck debugging session. Forces you to rebuild your mental model of the bug from scratch, where the defect usually surfaces. |
| [`test-first-bugfix/`](test-first-bugfix/) | Test-driven bug fixing: reproduce the bug as a failing test before you write the fix. Catches ineffective fixes and prevents regressions. |
| [`trust-but-verify/`](trust-but-verify/) | Re-validates every subagent claim against a primary source (code, docs, ADRs, memory dir, context7, or a language spec) before you act on it. Treats a report as a lead, not a fact: nothing is verified until you open and quote a source. |
| [`artifact-gates/`](artifact-gates/) | **Makes workflow steps enforceable.** Each blocking step writes a file, and the hook denies the next action until that file exists. Includes a config-driven PreToolUse hook, two example contracts, and an 81-case behavioral suite for Claude Code, Codex, and Antigravity. Rationale: steps that produce no files are skipped, so machine-checked preconditions replace self-attestation and prose policy. |
| [`ci-preflight/`](ci-preflight/) | Pre-push checklist that prevents CI whiplash (multiple red pushes catchable locally). Guards against missing registration surfaces for new shipped files, skipping `npm test` before push, and guessing at cross-platform fixes instead of diagnosing the root cause. |
| [`gsd-core-hooks/`](gsd-core-hooks/) | **Full hook suite from a real project (Claude Code only).** Sixteen scripts, mostly `PreToolUse` and `PostToolUse`, each closing a specific past failure: commit-SHA-bound test verdicts before push, no local `node --test`, blast-radius evidence for PR approval, and guards against harness poll/timeout false negatives. Backs the prose rules in `commands/`. Not generic; see its `README.md` for adaptation. |
| [`writing-docs-with-diataxis/`](writing-docs-with-diataxis/) | Write, restructure, or audit documentation with the Diátaxis framework (tutorial, how-to, reference, explanation). Splits mixed READMEs by reader need and maps how to document a skills repository. |

### Migrated from the Mac mini (Swift/iOS, App Store Connect, ADR coverage)

Some skills originate upstream (such as the `swiftui-*` and `asc-*` sets); this repository collects them so one install covers every machine. This repository intentionally omits the Dimillian/Skills set (`swiftui-ui-patterns`, `swiftui-liquid-glass`, `swiftui-performance-audit`, `ios-debugger-agent`, and others). Install it from [upstream](https://github.com/Dimillian/Skills).

We verified the Mac and Swift skills against Xcode 27.3 and Swift 6.4 in December 2026. See [what changed and what could not be verified](docs/research/apple-os-27-skills-2026-12.md).

This collection also excludes `apple-on-device-ai`, `ios-accessibility`, and `swiftdata`. They come from [dpearson2699/swift-ios-skills](https://github.com/dpearson2699/swift-ios-skills) under the PolyForm Perimeter License 1.0.0, not MIT. Read that license, then install them from that repository under the same names:

```zsh
npx skills add dpearson2699/swift-ios-skills -g \
  --skill apple-on-device-ai ios-accessibility swiftdata -a claude-code -a codex -a antigravity
```

| Skill | What it does |
|---|---|
| [`adr-phase-coverage/`](adr-phase-coverage/) | Use when a user needs to turn a design doc, ADR, RFC, or spec into a phased implementation plan, or verify an existing phase. |
| [`asc-app-create-ui/`](asc-app-create-ui/) | Create a new App Store Connect app record via browser automation when no public API exists for app creation. |
| [`asc-build-lifecycle/`](asc-build-lifecycle/) | Track build processing, find latest builds, and clean up old builds with asc. Use when managing build retention or waiting on processing. |
| [`asc-cli-usage/`](asc-cli-usage/) | Guidance for using the asc CLI in this repository (flags, output formats, pagination, auth, and discovery). Use when asked to run or design asc commands. |
| [`asc-crash-triage/`](asc-crash-triage/) | Triage TestFlight crashes, beta feedback, and performance diagnostics using asc. Use when the user asks about TF crashes or TestFlight crash reports. |
| [`asc-id-resolver/`](asc-id-resolver/) | Resolve App Store Connect IDs (apps, builds, versions, groups, testers) from human-friendly names using asc. Use when commands require IDs. |
| [`asc-localize-metadata/`](asc-localize-metadata/) | Automatically translate and sync App Store metadata (description, keywords, what is new, subtitle) to multiple languages using LLM translation and asc. |
| [`asc-metadata-sync/`](asc-metadata-sync/) | Sync and validate App Store metadata and localizations with asc, including legacy metadata format migration. Use when updating metadata or translations. |
| [`asc-notarization/`](asc-notarization/) | Archive, export, and notarize macOS apps using xcodebuild and asc. Use when preparing a macOS app for distribution outside the App Store. |
| [`asc-ppp-pricing/`](asc-ppp-pricing/) | Set territory-specific pricing for subscriptions and in-app purchases using asc setup, pricing summary, price import, and price schedule commands. |
| [`asc-release-flow/`](asc-release-flow/) | End-to-end release workflows for TestFlight and App Store using asc publish, builds, versions, and review commands. |
| [`asc-revenuecat-catalog-sync/`](asc-revenuecat-catalog-sync/) | Reconcile App Store Connect subscriptions and in-app purchases with RevenueCat products, entitlements, offerings, and packages using asc. |
| [`asc-shots-pipeline/`](asc-shots-pipeline/) | Orchestrate iOS screenshot automation with xcodebuild/simctl for build-run, AXe for UI actions, JSON settings and plan files, and Koubou framing. |
| [`asc-signing-setup/`](asc-signing-setup/) | Configure bundle IDs, capabilities, signing certificates, and provisioning profiles with the asc CLI. Use when onboarding a new app or rotating signing assets. |
| [`asc-submission-health/`](asc-submission-health/) | Preflight App Store submissions, submit builds, and monitor review status with asc. Use when shipping or troubleshooting review submissions. |
| [`asc-subscription-localization/`](asc-subscription-localization/) | Bulk-localize subscription and in-app purchase display names across all App Store locales using asc. |
| [`asc-testflight-orchestration/`](asc-testflight-orchestration/) | Orchestrate TestFlight distribution, groups, testers, and What to Test notes using asc. Use when rolling out betas. |
| [`asc-wall-submit/`](asc-wall-submit/) | Submit a Wall of Apps entry in the App-Store-Connect-CLI repository using `asc apps wall submit`. |
| [`asc-workflow/`](asc-workflow/) | Define, validate, and run repo-local multi-step automations with `asc workflow` and `.asc/workflow.json`. |
| [`asc-xcode-build/`](asc-xcode-build/) | Build, archive, and export iOS/macOS apps with xcodebuild before uploading to App Store Connect. |
| [`developing-ios-apps/`](developing-ios-apps/) | Builds and ships iOS/macOS apps with XcodeGen, SwiftUI, and SPM. Covers XcodeGen project.yml setup and "Library not loaded @rpath" crashes. |
| [`mobile-ios-design/`](mobile-ios-design/) | Apply iOS Human Interface Guidelines and SwiftUI patterns for building native iOS apps. |
| [`swift-concurrency/`](swift-concurrency/) | Diagnose Swift Concurrency issues, refactor callback-based code to async/await, and guide Swift 6 migration. |
| [`swift-mcp-server-generator/`](swift-mcp-server-generator/) | Generate a complete Model Context Protocol server project in Swift using the official MCP Swift SDK package. |
| [`swift-testing-expert/`](swift-testing-expert/) | Guidance for Swift Testing: test structure, #expect/#require macros, traits and tags, parameterized tests, test plans, and XCTest migration. |
| [`swiftui-expert-skill/`](swiftui-expert-skill/) | Write, review, or refactor SwiftUI code for iOS or macOS, including state and `@Observable` data flow and view composition. |
| [`swiftui-pro/`](swiftui-pro/) | Review SwiftUI code for modern APIs, maintainability, and performance. |
| [`xcodebuildmcp-cli/`](xcodebuildmcp-cli/) | Official skill for the MobileBuildMCP CLI (named XcodeBuildMCP up to version 2.7.0) for iOS, macOS, watchOS, tvOS, and visionOS work. |
| [`test-orphan-guard/`](test-orphan-guard/) | Reaps orphaned test-runner processes left behind by agent test runs; includes a guarded test wrapper, a Stop-hook entry, and shell integration. |
| [`no-defer/`](no-defer/) | Prevents an agent from deferring, postponing, or skipping parts of a task so every item finishes before reporting done. |
| [`qa-test-architect/`](qa-test-architect/) | Risk-first test planning and authoring for any codebase: risk assessment, test-case design, implementation in the project stack, and a verified run. |
| [`swift-agents/`](swift-agents/) | **Swift agent team (fork of [Techopolis/swift-agents](https://github.com/Techopolis/swift-agents), MIT).** `swift-lead` orchestrator plus 15 specialist subagents (concurrency, SwiftUI, SwiftData, StoreKit, accessibility, on-device AI) and a hook that delegates Swift tasks to the lead. Installs to `~/.claude/agents/`, not `skills/`, so the `skills` CLI does not install it; see its README. Maintained here; upstream last updated March 2026. Fork: [The-Artificer-of-Ciphers-LLC/swift-agents](https://github.com/The-Artificer-of-Ciphers-LLC/swift-agents). |

### Debugging, release and money-handling workflow (generalized from a production iOS project)

| Skill | What it does |
|---|---|
| [`fix-regression-guard/`](fix-regression-guard/) | Mandatory regression check before committing a bug fix. Run before any fix commit or after any change to a guard, condition, or ownership check. |
| [`post-fix-trace/`](post-fix-trace/) | Second-pass regression trace after a bug fix to catch what the fix itself broke. Run after completing a fix from your debug workflow. |
| [`debug-test-capture/`](debug-test-capture/) | Turns a finished debug session into permanent regression tests. Use right after verifying or committing a bug fix. |
| [`trace-fix/`](trace-fix/) | Evidence-gated debugging protocol for iOS/macOS and Swift apps: trace the execution path, locate the exact divergence, and prove the root cause. |
| [`work-journal/`](work-journal/) | Record and recall per-branch session decisions across sessions and agent worktrees using an append-only local markdown journal. |
| [`testflight-publish/`](testflight-publish/) | Orchestrates an end-to-end TestFlight release: preflight checks, archive, upload to App Store Connect, build processing wait, and distribution. |
| [`testflight-release-notes/`](testflight-release-notes/) | Writes tester-facing TestFlight "What to Test" notes and App Store "What's New" release notes from raw developer input such as a git log. |
| [`money-boundary-judgment/`](money-boundary-judgment/) | Crosses an API that forces Double without breaking a "Decimal for money" rule. |
| [`ios-simulator-boot-health/`](ios-simulator-boot-health/) | Diagnose and handle iOS simulator boot failures ("PosterBoard status -5", no healthy simulator, or a shard that ran no tests) on a shared Mac. Explains safe versus unsafe `simctl` commands and how to judge a test run by its log and xcresult instead of an exit status. Written for Coincert's `scripts/test-ios.sh`; adapt the UDIDs and environment variables. |

## Not a skill

| Directory | What it is |
|---|---|
| [`claude-guards/`](claude-guards/) | **Personal guard hooks, version-controlled.** Thirteen `PreToolUse`, `SessionStart`, `Stop`, and `SubagentStop` scripts live here and symlink into `~/.claude/hooks/`, keeping the canonical copy in git. Registered at user scope across every project: graph-first code discovery (Memtrace, with CodeGraph as fallback), model-tier routing, no-defer enforcement, worktree discipline, and CI-rerun blocking. Most include a regression suite. Not packaged, no `SKILL.md`, and not installable with the `skills` CLI; read it as a worked example of hook scoping. |

Distinct from [`gsd-core-hooks/`](gsd-core-hooks/), which is a packaged skill documenting *one project's* suite. `claude-guards/` enforces cross-project policy.

## Commands

[`commands/`](commands/) holds workflows as Claude Code **slash commands**: `/triage-review`, `/bug-fixer`, `/feature-builder`, and `/review-open-prs`. They move issues and pull requests from the tracker to the merge. Because they target one project's test runner, labels, and hooks, adapt them before using them elsewhere.

[Overview](commands/README.md) · [Install](commands/docs/install-the-commands.md) · [Run](commands/docs/run-the-commands.md) · [Adapt](commands/docs/adapt-to-your-repo.md) · [Reference](commands/docs/reference.md) · [Design](commands/docs/about-the-design.md)

### Laws of software (27 reference skills)

A pack of software-engineering laws, each loaded as an on-demand reference skill. Each skill gives the original wording with its source, how to apply the law, when it does **not** apply, and what evidence exists. We verified quotes, credits, and advice against the original sources in December 2026: [what was wrong, what was added and what could not be verified](docs/research/software-laws-2026-12.md).

Each law occupies its own top-level directory:

- [`amdahls-law/`](amdahls-law/)
- [`brooks-law/`](brooks-law/)
- [`chestertons-fence/`](chestertons-fence/)
- [`choose-boring-technology/`](choose-boring-technology/)
- [`conways-law/`](conways-law/)
- [`cunninghams-law/`](cunninghams-law/)
- [`doerrs-law/`](doerrs-law/)
- [`fitts-law/`](fitts-law/)
- [`galls-law/`](galls-law/)
- [`goodharts-law/`](goodharts-law/)
- [`greenspuns-tenth-rule/`](greenspuns-tenth-rule/)
- [`hofstadters-law/`](hofstadters-law/)
- [`hyrums-law/`](hyrums-law/)
- [`kerckhoffs-principle/`](kerckhoffs-principle/)
- [`kernighans-law/`](kernighans-law/)
- [`knuths-optimization-principle/`](knuths-optimization-principle/)
- [`lady-lovelaces-objection/`](lady-lovelaces-objection/)
- [`leaky-abstractions/`](leaky-abstractions/)
- [`linuss-law/`](linuss-law/)
- [`moores-law/`](moores-law/)
- [`norvigs-law/`](norvigs-law/)
- [`parkinsons-law/`](parkinsons-law/)
- [`peter-principle/`](peter-principle/)
- [`postels-law/`](postels-law/)
- [`shirky-principle/`](shirky-principle/)
- [`wirths-law/`](wirths-law/)
- [`zawinskis-law/`](zawinskis-law/)

### Book-derived design skills

Review and audit skills distilled from *A Philosophy of Software Design* and *Domain-Driven Design*. Each skill reports findings and hands off to a neighboring skill for redesign or documentation:

[`aposd-red-flag-review/`](aposd-red-flag-review/) ·
[`ddd-strategic-audit/`](ddd-strategic-audit/) ·
[`ddd-tactical-review/`](ddd-tactical-review/)

## Install

The [`skills`](https://github.com/vercel-labs/skills) CLI is the install route for every tool. It finds each top-level skill, keeps one copy, and links it where each tool looks. It requires Node 22.20 or later.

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

Omit `-g` to install into the current project instead. Do not use **`--all`**. That flag installs every skill for every known tool and creates folders for 25 tools.

| Tool | `-a` name | Global folder | Project folder | Call a skill with |
|---|---|---|---|---|
| Claude Code | `claude-code` | `~/.claude/skills/` | `.claude/skills/` | `/name` |
| Codex | `codex` | `~/.agents/skills/` | `.agents/skills/` | `$name` or `/skills` |
| Antigravity App and IDE | `antigravity` | `~/.gemini/config/skills/` | `.agents/skills/` | `/name` |
| Antigravity CLI | `antigravity-cli` | `~/.agents/skills/` | `.agents/skills/` | `/name` |

Start a new session afterwards. In Antigravity, `/skills reload` also works.

**Three skills are for Claude Code only:** `cost-routing`, `cost-tier-routing`, and `gsd-core-hooks`. Codex hides them from its automatic list. For Codex and Antigravity alone, add `--exclude 'cost-*' gsd-core-hooks`.

**In Codex, enable descriptions.** Since version 0.176, Codex shows the model only skill *names*. It can pick only a skill whose name matches the task. `galls-law` rarely matches by name. Add this setting in `~/.codex/config.toml` to restore the first 200 characters of each description:

```toml
[features]
omit_skill_descriptions = false
```

### What the CLI does not install

The CLI copies skill folders and nothing else. Place agents, hooks, and commands manually:

| Piece | Claude Code | Codex | Antigravity |
|---|---|---|---|
| [`cost-tier-routing/agents/`](cost-tier-routing/agents/) | Copy to `~/.claude/agents/` | Not for Codex (Claude models) | Not for Antigravity |
| [`swift-agents/`](swift-agents/) | `swift-agents/install.sh` or `link.sh` | Not ported: Codex agents are TOML files in `~/.codex/agents/` | Not ported: other tool names and folder |
| [`artifact-gates`](artifact-gates/) hook | `settings.json` | `~/.codex/hooks.json`, then approve it in `/hooks` | `~/.gemini/config/hooks.json` |
| [`cost-routing`](cost-routing/) hook | `settings.json`, matcher `Read\|Grep\|Glob\|Bash` | No | No |
| [`gsd-core-hooks`](gsd-core-hooks/) | `settings.json` | No | No |
| [`claude-guards/`](claude-guards/) | Symlinks plus `settings.json` | No | No |
| [`commands/`](commands/) | Link or copy to `~/.claude/commands/` | No: they rely on Claude Code's agents and hooks, and Codex has retired custom prompts | No |

Each folder's `README.md` has the exact snippet. For the agents, run:

```zsh
mkdir -p ~/.claude/agents
cp cost-tier-routing/agents/*.md ~/.claude/agents/
```

An unregistered hook, or one registered with an unexpanded path, fails open **silently**, which looks identical to a passing hook. `artifact-gates/` includes `test/gate-test.sh` so you can verify the engine works before trusting it. Confirm the wiring separately by triggering a gate on purpose. Codex skips a new or edited hook until you approve it in `/hooks`.

### Without the CLI

You can also copy each skill directly with `cp -r`. Copy it to the tool's folder from the table above:

```zsh
cp -r rubber-duck ~/.claude/skills/
```

## How skills work

A skill is a directory containing a `SKILL.md` file with YAML frontmatter (`name` and `description`) followed by agent instructions. The description is the trigger surface: the tool lists skill names and descriptions to the model, and the model loads the matching skill. Skills can include supporting files (eval suites, scripts, and reference pages) alongside `SKILL.md`.

The format follows the shared [Agent Skills](https://agentskills.io) standard. See each tool's documentation: [Claude Code](https://code.claude.com/docs/en/skills), [Codex](https://developers.openai.com/codex/skills), [Antigravity](https://antigravity.google/docs/skills).

## Evals

Some skills include an `evals/evals.json` file with prompts and expected behaviors. The `skill-creator` workflow uses these files to benchmark trigger accuracy and routing decisions. The format is minimal:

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

Every `SKILL.md` in this repository follows four rules, verified in December 2026 against Claude Code, Codex, and Antigravity guidance (evidence in [`docs/research/cross-agent-skills-2026-12.md`](docs/research/cross-agent-skills-2026-12.md)):

1. **The first 100 lines carry the skill.** Put trigger context, safety rules, "agent behavior" sections, and the workflow outline first. Keep `SKILL.md` under 500 lines. Put bulky detail (templates, long scripts, pitfalls, API catalogs) in `references/*.md`. Link it from `SKILL.md` with a sentence stating when to read it. Open every reference file longer than 100 lines with a `## Contents` list so the model can jump to a section.
2. **Match prescriptiveness to the step.** Use low freedom (exact commands, output shapes, hard rules) when mistakes are costly. Examples: uploads, deletes, merges, money, accessibility, and evidence gates. Use medium freedom (a goal plus boundaries or a template) for most workflow steps. Use high freedom for synthesis and judgment. Reserve MUST for rules that close a named failure; otherwise state the goal and let the model choose the method.
3. **Multi-step workflows carry a progress checklist and a feedback loop.** Place a `- [ ]` list near the top. Name each step and its completion proof. For any step with a validator, instruct the model to fix findings and re-run the validator rather than running once.
4. **The skill works in all three tools, or states its limits.**
   - **Valid frontmatter, portable fields only:** `name`, `description`, `license`, `compatibility`, `metadata`, `allowed-tools`. Write the description as a `>-` block: an unquoted `: ` breaks YAML, causing the `skills` CLI to skip the skill.
   - **`name` matches the folder and states what the skill does.** Codex may show the model nothing else.
   - **The first 200 characters state what it does and when to use it.** Codex keeps roughly 200 characters when many skills are installed. Keep the whole description under 1,024 characters, in the third person.
   - **Keep the body under 24,000 bytes.** Antigravity truncates anything longer.
   - **Do not use tool names specific to one agent.** Say "search for", "run", or "a subagent". Add the exact name in brackets where it helps. Give script paths relative to the skill folder.
   - **Do not use bare `$0` to `$9` in the body.** Claude Code replaces them with the skill's arguments, which corrupts Swift closures and shell snippets. Name the parameter, or put the snippet in `references/`.
   - **A one-tool skill states its scope explicitly.** State the tool first in the description and add a `compatibility:` line. If it excludes Codex, add `agents/openai.yaml` with `allow_implicit_invocation: false`.

The law and principle skills (about 60 lines each) are reference lenses rather than workflows and require only rules 1 and 4.

## Contributing a skill

1. Create a top-level directory named after the skill in kebab-case.
2. Add a `SKILL.md` file with `name:` and `description:` frontmatter fields, followed by agent instructions written per the conventions above.
3. Optionally add `evals/evals.json` with trigger prompts and expected behaviors.
4. Optionally add a per-skill `README.md` documenting any unusual install steps (such as companion agents).
5. Run `npx skills add . --list` to verify the CLI finds the skill and prints no `SKILLS_SKILL_SKIPPED` line.
6. Open a pull request.

## License

Skills in this repository use the MIT license unless a skill's own directory specifies otherwise.
