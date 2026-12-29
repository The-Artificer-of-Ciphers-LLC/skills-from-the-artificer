---
name: asc-metadata-sync
description: Sync and validate App Store metadata and localizations with asc, including migration from legacy metadata formats. Use when you update metadata or translations.
---

# asc metadata sync

Use this skill to keep local metadata synchronized with App Store Connect.

## Canonical JSON workflow
For new setups, prefer `asc metadata`. It stores app-info and version fields as JSON in one directory, checks limits, and shows a plan before writing:

```bash
asc metadata pull --app "APP_ID" --version "1.2.3" --platform IOS --dir "./metadata"
asc metadata validate --dir "./metadata" --output table
asc metadata push --app "APP_ID" --version "1.2.3" --platform IOS --dir "./metadata" --dry-run --output table
asc metadata push --app "APP_ID" --version "1.2.3" --platform IOS --dir "./metadata"
```

Run it once per platform because each platform has its own App Store version. Use the `.strings` commands below when the project already stores `.strings` files.

## Two Types of Localizations

### 1. Version Localizations (per-release)
Fields: `description`, `keywords`, `whatsNew`, `supportUrl`, `marketingUrl`, `promotionalText`

```bash
# List version localizations
asc localizations list --version "VERSION_ID"

# Download
asc localizations download --version "VERSION_ID" --path "./localizations"

# Upload from .strings files
asc localizations upload --version "VERSION_ID" --path "./localizations"
```

### 2. App Info Localizations (app-level)
Fields: `name`, `subtitle`, `privacyPolicyUrl`, `privacyChoicesUrl`, `privacyPolicyText`

```bash
# First, find the app info ID
asc apps info list --app "APP_ID"

# List app info localizations
asc localizations list --app "APP_ID" --type app-info --app-info "APP_INFO_ID"

# Upload app info localizations
asc localizations upload --app "APP_ID" --type app-info --app-info "APP_INFO_ID" --path "./app-info-localizations"
```

**Note:** If the command reports "multiple app infos found", specify `--app-info` with the correct ID.

## Legacy Metadata Format Workflow

### Export current state
```bash
asc migrate export --app "APP_ID" --version-id "VERSION_ID" --output-dir "./fastlane"
```

### Validate local files
```bash
asc migrate validate --fastlane-dir "./fastlane"
```
This command checks character limits and required fields. Read the report because it can exit 0 with `"valid": false`.

### Import updates
```bash
asc migrate import --app "APP_ID" --version-id "VERSION_ID" --fastlane-dir "./fastlane" --dry-run
asc migrate import --app "APP_ID" --version-id "VERSION_ID" --fastlane-dir "./fastlane" --confirm
```

## Quick Field Updates

### Version-specific fields
```bash
# What's New
asc apps info edit --app "APP_ID" --version-id "VERSION_ID" --locale "en-US" --whats-new "Bug fixes and improvements"

# Description
asc apps info edit --app "APP_ID" --version-id "VERSION_ID" --locale "en-US" --description "Your app description here"

# Keywords
asc apps info edit --app "APP_ID" --version-id "VERSION_ID" --locale "en-US" --keywords "keyword1,keyword2,keyword3"

# Support URL
asc apps info edit --app "APP_ID" --version-id "VERSION_ID" --locale "en-US" --support-url "https://support.example.com"
```

### Version metadata
```bash
# Copyright
asc versions update --version-id "VERSION_ID" --copyright "2026 Your Company"

# Release type
asc versions update --version-id "VERSION_ID" --release-type AFTER_APPROVAL
```

### TestFlight notes
```bash
asc builds test-notes create --build-id "BUILD_ID" --locale "en-US" --whats-new "TestFlight notes here"
```

## .strings File Format

For bulk updates, use `.strings` files:

```
// en-US.strings
"description" = "Your app description";
"keywords" = "keyword1,keyword2,keyword3";
"whatsNew" = "What's new in this version";
"supportUrl" = "https://support.example.com";
```

For app-info type:
```
// en-US.strings (app-info type)
"privacyPolicyUrl" = "https://example.com/privacy";
"name" = "Your App Name";
"subtitle" = "Your subtitle";
```

## Multi-Language Workflow

1. Export all localizations:
```bash
asc localizations download --version "VERSION_ID" --path "./localizations"
```

2. Translate the `.strings` files (or use a translation service).

3. Upload all files together:
```bash
asc localizations upload --version "VERSION_ID" --path "./localizations" --dry-run
asc localizations upload --version "VERSION_ID" --path "./localizations"
```

4. Verify:
```bash
asc localizations list --version "VERSION_ID" --output table
```

## Character Limits

| Field | Limit |
|-------|-------|
| Name | 30 |
| Subtitle | 30 |
| Keywords | 100 (comma-separated) |
| Description | 4000 |
| `whatsNew` | 4000 |
| Promotional Text | 170 |

**Keywords:** Apple's reference sets the limit at 100 bytes, while `asc` counts characters. In non-Latin scripts, one character takes 2 to 4 bytes, so keep the byte count under 100 if App Store Connect rejects a keyword list.

Run `asc metadata validate` (or `asc migrate validate` for fastlane trees) to check limits before upload.

## Notes
- Version localizations and app-info localizations are separate; use the matching command and `--type` flag.
- App Store Connect rejects `whatsNew` on the first version of an app and requires it on every later version.
- Run `asc localizations list` to confirm available locales and IDs.
- Privacy Policy URL belongs to app-info localizations, not version localizations.
