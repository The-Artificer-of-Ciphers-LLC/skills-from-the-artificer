---
name: asc-id-resolver
description: Resolve App Store Connect IDs (apps, builds, versions, groups, and testers) from human-friendly names with asc. Use when commands require IDs.
---

# asc id resolver

Use this skill to map names to IDs that other commands require.

## App ID
- By bundle ID or name:
  - `asc apps list --bundle-id "com.example.app"`
  - `asc apps list --name "My App"`
- Fetch everything:
  - `asc apps list --paginate`
- Set default:
  - `ASC_APP_ID=...`

## Build ID
- Latest build:
  - `asc builds info --app "APP_ID" --latest --version "1.2.3" --platform IOS`
- Recent builds:
  - `asc builds list --app "APP_ID" --sort -uploadedDate --limit 5`

## Version ID
- `asc versions list --app "APP_ID" --paginate`

## In-app purchase and subscription version IDs
These IDs are separate from product, subscription, and group IDs. Localizations and review items use the version ID.
- `asc iap versions list --iap-id "IAP_ID" --paginate`
- `asc subscriptions versions list --subscription-id "SUB_ID" --paginate`
- `asc subscriptions groups versions list --group-id "GROUP_ID" --paginate`

## TestFlight IDs
- Groups:
  - `asc testflight groups list --app "APP_ID" --paginate`
- Testers:
  - `asc testflight testers list --app "APP_ID" --paginate`

## Pre-release version IDs
- `asc testflight pre-release list --app "APP_ID" --platform IOS --paginate`

## Review submission IDs
- `asc review submissions-list --app "APP_ID" --paginate`

## Output tips
- Output defaults to a table in a terminal and JSON in a pipe or CI. Pass `--output json` when you parse output, and add `--pretty` for debugging.
- For human viewing, pass `--output table` or `--output markdown`.

## Guardrails
- Prefer `--paginate` on list commands to avoid missing IDs.
- Use `--sort` where available to keep results deterministic.
