---
name: asc-submission-health
description: Preflight App Store submissions, submit builds, and monitor review status with asc. Use when shipping or troubleshooting review submissions.
---

# asc submission health

Use this skill to reduce review submission failures and monitor status.

## Preconditions
- Auth configured and app/version/build IDs resolved.
- Build is processed (not in processing state).
- All required metadata is complete.

## Pre-submission Checklist

Start with the CLI's own report, which lists the blockers and a fix for each, then use the steps below for whatever it names:
```bash
asc validate --app "APP_ID" --version "1.2.3" --platform IOS --output table
asc review doctor --app "APP_ID" --version "1.2.3" --platform IOS --output table
```

### 1. Verify Build Status
```bash
asc builds info --build-id "BUILD_ID"
```
Check:
- `processingState` is `VALID`
- `usesNonExemptEncryption` - if `true`, requires encryption declaration

### 2. Encryption Compliance
If `usesNonExemptEncryption: true`:
```bash
# List existing declarations
asc encryption declarations list --app "APP_ID"

# Create declaration if needed
asc encryption declarations create \
  --app "APP_ID" \
  --app-description "Uses standard HTTPS/TLS" \
  --contains-proprietary-cryptography=false \
  --contains-third-party-cryptography=true \
  --available-on-french-store=true

# Assign to build
asc encryption declarations assign-builds \
  --id "DECLARATION_ID" \
  --build-id "BUILD_ID"
```

If the app uses no encryption, or only exempt encryption such as HTTPS through the system frameworks, no declaration is needed. Set `ITSAppUsesNonExemptEncryption` to `NO` in Info.plist and rebuild. This is a legal statement about the app: never set it only to clear the blocker. Ask the user when the answer is not known.

### 3. Content Rights Declaration
Required for all App Store submissions:
```bash
# Check current status
asc apps view --id "APP_ID" --output json | jq '.data.attributes.contentRightsDeclaration'

# Set if missing
asc apps update --id "APP_ID" --content-rights "DOES_NOT_USE_THIRD_PARTY_CONTENT"
```
Valid values:
- `DOES_NOT_USE_THIRD_PARTY_CONTENT`
- `USES_THIRD_PARTY_CONTENT`

### 4. Version Metadata
```bash
# Check version details
asc versions view --version-id "VERSION_ID" --include build

# Verify copyright is set
asc versions update --version-id "VERSION_ID" --copyright "2026 Your Company"
```
Copyright is the year the rights were obtained, then the owner. The store adds the symbol.

### 5. Localizations Complete
```bash
# List version localizations
asc localizations list --version "VERSION_ID"

# Check required fields: description, keywords, whatsNew, supportUrl
```

### 6. Screenshots Present
The primary locale needs every required size; a locale with none of its own uses the primary locale's. PNG or JPEG, up to 10 per size, no alpha channel.
- iPhone: a 6.9" set (`IPHONE_69`: 1260x2736, 1290x2796 or 1320x2868) or a 6.5" set (`IPHONE_65`: 1284x2778 or 1242x2688). Smaller sizes are scaled from it.
- iPad, if the app runs on it: 13" (`IPAD_PRO_3GEN_129`: 2064x2752 or 2048x2732).
- iPhone Duo (`IPHONE_DUO`: outer 1398x2034, inner 2007x2853, or landscape): required from April 2027 for apps built with the iOS 27.1 SDK or later. Uploading them already is allowed.

```bash
asc screenshots coverage --app "APP_ID" --version "1.2.3" --output table
```

### 7. App Info Localizations (Privacy Policy)
```bash
# List app info IDs (if multiple exist)
asc apps info list --app "APP_ID"

# Check privacy policy URL
asc localizations list --app "APP_ID" --type app-info --app-info "APP_INFO_ID"
```

### 8. Age Rating
Apple adds questions during the year, and an unanswered one blocks the next update. In 2026 it added social media capabilities (July), then shared location and dating and relationships (November; needed for every app by January 12, 2027).
```bash
asc age-rating view --app "APP_ID" --output table
asc age-rating edit --app "APP_ID" --shared-location false --dating-and-relationships false
```
The values are statements about the app. Ask the user, and do not assume `false`.

### 9. Web-only Checks
App Privacy answers, EU trader status and the App Compliance page (regional permits, regulated medical devices, AI content in China mainland) are set in App Store Connect. Accessibility Nutrition Labels are still voluntary.

## Submit

### Using Review Submissions API
Use this when the submission also holds other items, such as in-app purchases or events.
```bash
# Create submission
asc review submissions-create --app "APP_ID" --platform IOS

# Add version to submission
asc review items-add \
  --submission "SUBMISSION_ID" \
  --item-type appStoreVersions \
  --item-id "VERSION_ID"

# Submit for review
asc review submissions-submit --id "SUBMISSION_ID" --confirm
```

### Using One Command
`asc review submit` attaches the build, then does the three steps above:
```bash
asc review submit --app "APP_ID" --version "1.2.3" --build-id "BUILD_ID" --dry-run
asc review submit --app "APP_ID" --version "1.2.3" --build-id "BUILD_ID" --confirm
```
Use `--platform` when multiple platforms exist.

## Monitor
```bash
# Check submission status
asc submit status --id "SUBMISSION_ID"
asc submit status --version-id "VERSION_ID"

# List all submissions
asc review submissions-list --app "APP_ID" --paginate
```

## Cancel / Retry
```bash
# Cancel submission
asc submit cancel --id "SUBMISSION_ID" --confirm

# Or via review API
asc review submissions-cancel --id "SUBMISSION_ID" --confirm
```
Fix issues, then re-submit.

## Common Submission Errors

### "Version is not in valid state"
Check:
1. Build is attached and VALID
2. Encryption declaration approved (or exempt)
3. Content rights declaration set
4. All localizations complete
5. Screenshots present for the primary locale

### "Export compliance must be approved"
The build has `usesNonExemptEncryption: true`. Either:
- Upload export compliance documentation
- Or, only if the app uses nothing beyond exempt encryption, rebuild with `ITSAppUsesNonExemptEncryption = NO` in Info.plist

### "Multiple app infos found"
Use `--app-info` flag with the correct app info ID:
```bash
asc apps info list --app "APP_ID"
```

## Notes
- `asc submit create` and `asc submit preflight` were removed. Use `asc review submit` and `asc validate`. `asc submit status` and `asc submit cancel` remain.
- Use `--output table` when you want human-readable status.
- macOS submissions follow the same process but use `--platform MAC_OS`.
