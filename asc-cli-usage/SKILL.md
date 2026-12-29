---
name: asc-cli-usage
description: Guide for using the asc CLI in this repository (flags, output formats, pagination, authentication, and discovery). Use when you run or design asc commands or interact with App Store Connect via the CLI.
---

# asc cli usage

Use this skill when you run or design `asc` commands for App Store Connect.

## Command discovery
- Always pass `--help` to discover commands and flags:
  - `asc --help`
  - `asc builds --help`
  - `asc builds list --help`
- Use `asc search "submit app for review"` when you know the task, not the command.
- Read commands use `view` (not `get`), and most updates use `edit`. Major releases removed older names, so an "unknown command" error usually indicates a rename.

## Flag conventions
- Use explicit long flags (for example, `--app`, `--output`).
- Pass every value as a flag in automation because some commands prompt for missing fields in a terminal.
- Destructive operations require `--confirm`.
- Pass `--paginate` when the user wants all pages.

## Output formats
- Output defaults to a table in a terminal and minified JSON in a pipe or CI. Pass `--output json` whenever you parse the result.
- Use `--output table` or `--output markdown` only for human-readable output.
- `--pretty` works only with JSON output.

## Authentication and defaults
- Prefer keychain authentication via `asc auth login`.
- Fallback environment variables: `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_PRIVATE_KEY_PATH`, `ASC_PRIVATE_KEY`, `ASC_PRIVATE_KEY_B64`.
- `ASC_APP_ID` can provide a default app ID.

## Timeouts
- `ASC_TIMEOUT` and `ASC_TIMEOUT_SECONDS` control request timeouts.
- `ASC_UPLOAD_TIMEOUT` and `ASC_UPLOAD_TIMEOUT_SECONDS` control upload timeouts.
