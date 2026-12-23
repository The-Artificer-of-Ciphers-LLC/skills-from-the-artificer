---
name: xcodebuildmcp-cli
description: Official skill for the MobileBuildMCP CLI (named XcodeBuildMCP up to version 2.7.0). Use when doing iOS/macOS/watchOS/tvOS/visionOS work (build, test, run, debug, log, UI automation).
---

# MobileBuildMCP CLI (formerly XcodeBuildMCP)

This skill is for AI agents. It positions the CLI as a low‑overhead alternative to MCP tool calls: agents can already run shell commands, and the CLI exposes the same tool surface without the schema‑exchange cost. Prefer the CLI over raw `xcodebuild`, `xcrun`, or `simctl`.

## Which Executable

The project was renamed in version 2.7.1. The command, npm package and Homebrew formula are now `mobilebuildmcp`; the `xcodebuildmcp` package stays at 2.7.0.

```bash
command -v mobilebuildmcp || command -v xcodebuildmcp
```

- Use whichever is installed. The commands below work with both names.
- If only `xcodebuildmcp` is there, keep using it and tell the user that updates now come under the new name. Install or switch only when they ask (`npm install -g mobilebuildmcp@latest`, or `brew tap getsentry/xcodebuildmcp && brew install mobilebuildmcp`).
- After a switch, the old settings are not read: rename `.xcodebuildmcp/config.yaml` to `.mobilebuildmcp/config.yaml` and `XCODEBUILDMCP_*` environment variables to `MOBILEBUILDMCP_*`.
- Xcode 27 replaced the Simulator app's window with Device Hub. UI automation there needs version 2.7.0 or later.

## When To Use This CLI (Capabilities And Workflows)

- When you need build/test/run/debugging/logging/UI automation capabilities.
- When you want simulator/device management capabilities.
- When you want AI optimized tools and tool responses.
- When you need project discovery capabilities (schemes, bundle IDs, app paths).

## Command Discovery

Use `--help` to discover workflows, tools, and arguments.

```bash
mobilebuildmcp --help
mobilebuildmcp tools --json
mobilebuildmcp <workflow> --help
mobilebuildmcp <workflow> <tool> --help
```

Notes:
- Use `--json '{...}'` for complex arguments and `--output json` if you need machine-readable results (not recommended).

## Quick Reference

```bash
# Discovery
mobilebuildmcp project-discovery discover-projects --workspace-root .
mobilebuildmcp project-discovery list-schemes --project-path ./MyApp.xcodeproj
mobilebuildmcp simulator list

# Build + Run (simulator)
mobilebuildmcp simulator build-and-run --scheme MyApp --project-path ./MyApp.xcodeproj --simulator-name "iPhone 17 Pro"
mobilebuildmcp simulator build ...    # compile-only
mobilebuildmcp simulator test ...     # run tests

# Build the tests once, then run them without rebuilding
mobilebuildmcp simulator build --scheme MyApp --project-path ./MyApp.xcodeproj --simulator-name "iPhone 17" --build-for-testing --test-products-path ./MyApp.xctestproducts
mobilebuildmcp simulator test --test-products-path ./MyApp.xctestproducts --simulator-name "iPhone 17"

# Debug, UI, macOS, SwiftPM, Device, Scaffolding
mobilebuildmcp <workflow> --help          # full options for any workflow
```

- Without `--configuration`, build and test use the scheme's configuration (since 2.7.0; it was always Debug before). Pass `--configuration Debug` when you need Debug.
- Do not run `build` before `build-and-run`: it builds already.

Workflows: `simulator`, `simulator-management`, `device`, `macos`, `swift-package`, `debugging`, `ui-automation`, `coverage`, `project-discovery`, `project-scaffolding`, `session-management`, `xcode-ide`

**UI automation**: `snapshot-ui` returns element references; act on those instead of guessed coordinates, use `wait-for-ui` instead of sleeping, and `batch` for several taps on one screen.

**Daemon**: Stateful tools (logs, debug, video) use a per-workspace daemon. Fix issues with `mobilebuildmcp daemon restart`.
