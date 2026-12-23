---
name: asc-cli-usage
description: Guidance for using asc cli in this repo (flags, output formats, pagination, auth, and discovery). Use when asked to run or design asc commands or interact with App Store Connect via the CLI.
---

# asc cli usage

Use this skill when you need to run or design `asc` commands for App Store Connect.

## Command discovery
- Always use `--help` to discover commands and flags.
  - `asc --help`
  - `asc builds --help`
  - `asc builds list --help`
- Use `asc search "submit app for review"` when you know the task but not the command.
- Read commands are named `view` (not `get`), and most updates are `edit`. Older names were removed in major releases, so an "unknown command" error usually means a rename.

## Flag conventions
- Use explicit long flags (e.g., `--app`, `--output`).
- Pass every value as a flag in automation; some commands prompt for missing fields in a terminal.
- Destructive operations require `--confirm`.
- Use `--paginate` when the user wants all pages.

## Output formats
- The default depends on where the output goes: a table in a terminal, minified JSON in a pipe or CI. Pass `--output json` whenever the result is parsed.
- Use `--output table` or `--output markdown` only for human-readable output.
- `--pretty` is only valid with JSON output.

## Authentication and defaults
- Prefer keychain auth via `asc auth login`.
- Fallback env vars: `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_PRIVATE_KEY_PATH`, `ASC_PRIVATE_KEY`, `ASC_PRIVATE_KEY_B64`.
- `ASC_APP_ID` can provide a default app ID.

## Timeouts
- `ASC_TIMEOUT` / `ASC_TIMEOUT_SECONDS` control request timeouts.
- `ASC_UPLOAD_TIMEOUT` / `ASC_UPLOAD_TIMEOUT_SECONDS` control upload timeouts.
