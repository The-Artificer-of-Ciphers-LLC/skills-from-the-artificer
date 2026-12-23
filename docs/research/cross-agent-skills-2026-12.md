# Skills in Claude Code, Codex and Antigravity (December 2026)

What the three tools and the `skills` CLI do with a skill today, what that changed in this repo, and what was left alone.
Checked 22 December 2026 with Claude Code 2.1.356, codex-cli 0.179.0 and `skills` 1.12.2. Antigravity was not installed;
everything about it comes from its documentation.

## Contents

- [What each tool does](#what-each-tool-does)
- [What was tested here](#what-was-tested-here)
- [What changed, and why](#what-changed-and-why)
- [Left alone](#left-alone)
- [Copied skills: upstream and licence](#copied-skills-upstream-and-licence)
- [CodeGraph as the stand-in for Memtrace](#codegraph-as-the-stand-in-for-memtrace)
- [Open questions](#open-questions)
- [Sources](#sources)

## What each tool does

| | Claude Code | Codex | Antigravity |
|---|---|---|---|
| Global skills folder | `~/.claude/skills` | `~/.agents/skills` | `~/.gemini/config/skills`; the App and CLI also read `~/.agents/skills` |
| What the model sees at the start | Name and description, within 1% of the context window; least-used skills lose their description first | **Names and paths only** since 0.176.0. `omit_skill_descriptions = false` brings descriptions back, shortened to fit 2% of the context window | Name and description, within a 20,000-token budget shared by all user skills, subagents and MCP tools. These 80 use about half |
| Description limit | 1,536 characters in the list; 1,024 in the shared standard | Shared standard | 1,024 recommended |
| Body limit | Under 500 lines recommended | None stated | **Cut at 24,000 bytes** when preloaded |
| Text it rewrites in the body | `$0` to `$9`, `$ARGUMENTS`, `` !`command` ``, `${CLAUDE_*}` | None | None |
| Custom agents | Markdown in `~/.claude/agents` | TOML in `~/.codex/agents` | Markdown in `~/.gemini/config/agents`, with its own tool names |
| Hooks | `settings.json` | `~/.codex/hooks.json`, same shape as Claude Code. Edits arrive as `apply_patch`. Skipped until trusted in `/hooks`. `"ask"` is not supported | `~/.gemini/config/hooks.json`, its own shape. Input is `toolCall.name` and `toolCall.args`; output is `{"decision":"deny"}` with exit code 0. Any other failure lets the call through |
| Slash commands | `~/.claude/commands`, now merged with skills | Custom prompts are deprecated in favour of skills | Skills run as `/name` |
| Always-loaded instructions | `CLAUDE.md` | `AGENTS.md` | `AGENTS.md`, `GEMINI.md` |

## What was tested here

| Check | Before | After |
|---|---|---|
| `skills add <repo> --list` | 78 found, 2 skipped with a YAML error | 80 found, none skipped |
| Install for Claude Code, Codex and Antigravity into an empty home folder | 78 in each | 80 in each: one copy in `~/.agents/skills`, links in the other two |
| `--skill conways-law,rubber-duck` (the README's old example) | Fails: no such skill | README now uses spaces, which works |
| `--all -g` (the README's old recommendation) | Creates folders for about 25 tools | README now names the three tools |
| Skills listed by Claude Code on start | 80 names | 80 names |
| Skills listed by Codex (`codex debug prompt-input`) | 78, names only | 77: the three Claude-only skills are hidden |
| Codex with `omit_skill_descriptions = false` | Descriptions shortened to about 220 characters each | Same, and the trigger now falls inside that window for this repo's own skills |
| Writing to `.git` in Codex's `workspace-write` sandbox | Refused | `work-journal` says so |
| Installing over a hand-copied skill folder | | The folder is replaced by a link; local edits in it are lost |

Skill *quality* was not measured: no session here was signed in, so there are no trigger rates or before-and-after runs.

## What changed, and why

- **`ddd-strategic-audit` and `ddd-tactical-review` never installed.** Their descriptions held an unquoted `: `, which is
  invalid YAML. Rewritten as block text.
- **`no-defer` named Codex and claimed to trigger on every prompt.** It now fits all three tools and says when to use it.
  A rule for every task belongs in `CLAUDE.md`, `AGENTS.md` or `GEMINI.md`; the skill gives the line to paste.
- **`cost-routing`, `cost-tier-routing` and `gsd-core-hooks` only work in Claude Code.** They say so first, carry a
  `compatibility:` line, and are hidden from Codex's automatic list with `agents/openai.yaml`.
- **`artifact-gates` now runs in all three tools.** The hook reads Codex patches (every file in the patch) and
  Antigravity tool calls, and answers Antigravity in its own format. 12 new cases, with payloads taken from each tool's docs.
- **Triggers moved to the front** of `qa-test-architect`, `testflight-publish`, `testflight-release-notes`,
  `test-orphan-guard`, `gsd-core-hooks` and `cost-routing`. `swift-mcp-server-generator` had no trigger at all.
- **Wording tied to one tool** in `test-first-bugfix`, `trust-but-verify` and `test-orphan-guard` is now neutral, with the
  exact name in brackets where it helps.
- **`$0` in Swift samples** in `debug-test-capture` and `swiftui-pro` is gone: Claude Code replaces it when the skill is
  called with arguments.
- **References to skills that are not in this repo** (`codebase-design`, `domain-modeling`, `update-config`) no longer
  assume they are installed.
- **README:** install commands, a per-tool table of what to place by hand, and a fourth authoring rule.

The three existing authoring rules still match Anthropic's current guide (short bodies, freedom matched to risk,
checklists and feedback loops, references one level deep with a contents list).

## Left alone

- **The 24 law skills and their names.** Descriptions already open with the trigger. Renaming them for Codex would break
  the commands and `skills-from-the-artificer`, which call them by name. The Codex setting above is the better fix.
- **`adr-phase-coverage`, `rubber-duck`, `trace-fix`, `post-fix-trace`, `fix-regression-guard`, `ci-preflight`,
  `writing-docs-with-diataxis`, `money-boundary-judgment`, `ios-simulator-boot-health`:** already neutral and within limits.
- **`swift-agents`:** porting 16 agents to Codex's TOML and Antigravity's tool names is a project of its own.
- **`commands/`:** they depend on Claude Code's agents, hooks and permission rules.
- **`pi-tools/`:** already built on CodeGraph.

## Copied skills: upstream and licence

Similarity compares `SKILL.md` line by line with the upstream copy fetched on 22 December 2026.

| Here | Upstream | Licence | State |
|---|---|---|---|
| `apple-on-device-ai`, `ios-accessibility`, `swiftdata` (**removed**, see below) | [dpearson2699/swift-ios-skills](https://github.com/dpearson2699/swift-ios-skills) | **PolyForm Perimeter 1.0.0, not MIT.** Requires its notice to travel with every copy, and bars competing products | 41 to 76% alike; upstream now covers iOS 27. No notice was kept here |
| 19 `asc-*` skills | [rorkai/app-store-connect-cli-skills](https://github.com/rorkai/app-store-connect-cli-skills) (moved from rudrankriyam) | MIT | Most have changed a lot upstream (19 to 96% alike); 7 newer skills are not here |
| `swift-concurrency` | [AvdLee/Swift-Concurrency-Agent-Skill](https://github.com/AvdLee/Swift-Concurrency-Agent-Skill) | MIT | 98% alike; one new reference upstream |
| `swift-testing-expert` | [AvdLee/Swift-Testing-Agent-Skill](https://github.com/AvdLee/Swift-Testing-Agent-Skill) | MIT | `SKILL.md` identical |
| `swiftui-expert-skill` | [AvdLee/SwiftUI-Agent-Skill](https://github.com/AvdLee/SwiftUI-Agent-Skill) | MIT | 75% alike; upstream covers SDK 27 |
| `swiftui-pro` | [twostraws/SwiftUI-Agent-Skill](https://github.com/twostraws/SwiftUI-Agent-Skill) | MIT | 83% alike; three new references upstream |
| `xcodebuildmcp-cli` | [getsentry/XcodeBuildMCP](https://github.com/getsentry/XcodeBuildMCP) | MIT | **Renamed MobileBuildMCP**; the `xcodebuildmcp` package stopped at 2.7.0 in July 2026 |
| `developing-ios-apps` | [daymade/claude-code-skills](https://github.com/daymade/claude-code-skills) | MIT | 99% alike |
| `mobile-ios-design` | [wshobson/agents](https://github.com/wshobson/agents) | MIT | 91% alike |
| `swift-agents` | [Techopolis/swift-agents](https://github.com/Techopolis/swift-agents) | MIT | Maintained fork |

The three PolyForm skills were unmodified copies of upstream files dated April and May 2026, after upstream's move to that licence in
March 2026. The owner had them removed on 22 December 2026, which leaves **77 skills**; the README points to upstream instead. The
counts of 80 in the tables above were measured before that. A few short passages in `swift-agents` (its Core ML, Foundation Models and accessibility
agents) match text in those skills. They came with the MIT-licensed Techopolis agents, unchanged; which project had them first was not
established.

None of the others were refreshed from upstream: that would replace local restructuring and deserves its own review. That review followed
with the OS 27 update: see [apple-os-27-skills-2026-12.md](apple-os-27-skills-2026-12.md).

## CodeGraph as the stand-in for Memtrace

Issue #41 and the maintainer's request asked for CodeGraph to take over whenever Memtrace is unavailable. Why it did not:

1. The guards learned that Memtrace was out only from a file written after a Memtrace tool answered with a quota message.
   "Not installed" and "not connected" never produce that message.
2. Any successful **free** Memtrace call cleared the quota cooldown, and the commands require free calls (`fleet_*`,
   `list_indexed_repositories`) all through a run. Reproduced on `main`.
3. Connection errors were not recognised. `MCP error -32000: Connection closed` was not recorded.
4. `agent-register-guard` kept asking for a registration in Memtrace, and the quota gate denied that same call.
5. The commands said "Memtrace is REQUIRED" and "substituting is a violation". The fallback was one sentence about the
   quota file, and `triage-review` said a missing file means Memtrace is available.

`claude-guards/README.md` describes the behaviour now.

The commands and the two cost-routing skills also split the work, with CodeGraph first for lookups. The owner settled that on
2026-12-22: Memtrace first for everything while it is available, CodeGraph only as the fallback. `review-open-prs` no longer caps
Memtrace at two calls per PR; it asks each question once for the whole PR, about 10 to 15 calls plus the source it reads (it was 35 to 40
plus reads), and switches to CodeGraph in the middle of a PR when the quota runs out.

## Open questions

- Do the new descriptions trigger more reliably? Needs signed-in runs with each skill's `evals/`.
- Does the `artifact-gates` hook behave in a live Antigravity session? Only its documented payloads were tested.

## Sources

- Claude Code: [skills](https://code.claude.com/docs/en/skills), [hooks](https://code.claude.com/docs/en/hooks),
  [subagents](https://code.claude.com/docs/en/sub-agents), [changelog](https://code.claude.com/docs/en/changelog);
  [Agent Skills best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)
- Codex: [skills](https://developers.openai.com/codex/skills), [hooks](https://developers.openai.com/codex/hooks),
  [subagents](https://developers.openai.com/codex/subagents)
- Antigravity: [skills](https://antigravity.google/docs/skills), [hooks](https://antigravity.google/docs/hooks)
- `skills` CLI: [repository and docs](https://github.com/vercel-labs/skills)
- CodeGraph: [`@colbymchenry/codegraph`](https://www.npmjs.com/package/@colbymchenry/codegraph) 1.6.7, command options read from the package
- macOS [`stat(1)`](https://keith.github.io/xcode-man-pages/stat.1.html): no `-c` option, non-zero exit on error
