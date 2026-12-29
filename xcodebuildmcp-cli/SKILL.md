---
name: xcodebuildmcp-cli
description: >-
  Official skill for the MobileBuildMCP CLI (named XcodeBuildMCP up to version 2.7.0). Use when
  doing iOS, macOS, watchOS, tvOS, or visionOS build, test, run, debug, log, or UI automation
  tasks.
---

# MobileBuildMCP CLI (formerly XcodeBuildMCP)

This skill targets AI agents and provides a low-overhead alternative to MCP tool calls. Agents can run shell commands directly, and the CLI exposes the same tools without schema-exchange overhead. Prefer this CLI over raw `xcodebuild`, `xcrun`, or `simctl`.

## Which Executable

Version 2.7.1 renamed the project to `mobilebuildmcp`. The command, npm package, and Homebrew formula now use `mobilebuildmcp`, while `xcodebuildmcp` stays at version 2.7.0.

```bash
command -v mobilebuildmcp || command -v xcodebuildmcp
```

- Use whichever executable is installed. All commands below work with both names.
- If only `xcodebuildmcp` is installed, keep using it and inform the user that updates use the new name.
- Install or switch executables only when the user asks (`npm install -g mobilebuildmcp@latest`, or `brew tap getsentry/xcodebuildmcp && brew install mobilebuildmcp`).
- After a switch, the CLI ignores old settings. Rename `.xcodebuildmcp/config.yaml` to `.mobilebuildmcp/config.yaml` and `XCODEBUILDMCP_*` environment variables to `MOBILEBUILDMCP_*`.
- Xcode 27 replaced the Simulator app window with Device Hub. UI automation in Device Hub requires version 2.7.0 or later.

## When To Use This CLI (Capabilities And Workflows)

- When you need build, test, run, debugging, logging, or UI automation capabilities.
- When you need simulator or device management capabilities.
- When you want AI-optimized tools and tool responses.
- When you need project discovery capabilities such as schemes, bundle IDs, or app paths.

## Command Discovery

Run `--help` to discover workflows, tools, and arguments.

```bash
mobilebuildmcp --help
mobilebuildmcp tools --json
mobilebuildmcp <workflow> --help
mobilebuildmcp <workflow> <tool> --help
```

Notes:
- Use `--json '{...}'` for complex arguments. Use `--output json` only if you need machine-readable output (not recommended).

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

- If you omit `--configuration`, build and test commands use the scheme configuration (this behavior started in version 2.7.0; earlier versions defaulted to Debug). Pass `--configuration Debug` when you need a Debug build.
- Do not run `build` before `build-and-run`, because `build-and-run` already builds the target.

Workflows: `simulator`, `simulator-management`, `device`, `macos`, `swift-package`, `debugging`, `ui-automation`, `coverage`, `project-discovery`, `project-scaffolding`, `session-management`, `xcode-ide`

**UI automation**: `snapshot-ui` returns element references. Act on element references instead of guessed coordinates, use `wait-for-ui` instead of sleeping, and use `batch` for multiple taps on one screen.

**Daemon**: Stateful tools (logs, debug, video) use a per-workspace daemon. If issues occur, run `mobilebuildmcp daemon restart`.
