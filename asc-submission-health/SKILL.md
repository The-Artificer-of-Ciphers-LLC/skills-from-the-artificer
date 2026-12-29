---
name: asc-submission-health
description: Preflight App Store submissions, submit builds, and monitor review status with asc. Use when shipping or troubleshooting review submissions.
---

# asc submission health

Use this skill to reduce review submission failures and monitor status.

## Preconditions
- Configure authentication and resolve the app, version, and build IDs.
- Verify that the build is processed and not in the processing state.
- Verify that all required metadata is complete.

## Pre-submission Checklist

Start with the CLI report to list blockers and fixes. Then run the steps below for each listed item:
```bash
asc validate --app "APP_ID" --version "1.2.3" --platform IOS --output table
asc review doctor --app "APP_ID" --version "1.2.3" --platform IOS --output table
```

### 1. Verify Build Status
```bash
asc builds info --build-id "BUILD_ID"
```
Verify these fields:
- `processingState` is `VALID`
- `usesNonExemptEncryption` is `false`, or `true` with an encryption declaration

### 2. Encryption Compliance
If `usesNonExemptEncryption` is `true`:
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

If the app uses no encryption or only exempt encryption such as system HTTPS, no declaration is required. Set `ITSAppUsesNonExemptEncryption` to `NO` in Info.plist and rebuild.
This setting is a legal statement about the app. Never set it only to clear a blocker. Ask the user when you do not know the answer.

### 3. Content Rights Declaration
All App Store submissions require this declaration:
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
Set copyright to the year the rights were obtained, followed by the owner. The store adds the copyright symbol.

### 5. Localizations Complete
```bash
# List version localizations
asc localizations list --version "VERSION_ID"

# Check required fields: description, keywords, whatsNew, supportUrl
```

### 6. Screenshots Present
The primary locale requires every required size. A locale without screenshots uses the screenshots of the primary locale. Use PNG or JPEG images, up to 10 per size, with no alpha channel.
- iPhone: provide a 6.9" set (`IPHONE_69`: 1260x2736, 1290x2796, or 1320x2868) or a 6.5" set (`IPHONE_65`: 1284x2778 or 1242x2688). App Store Connect scales smaller sizes from this set.
- iPad, if the app runs on iPad: provide a 13" set (`IPAD_PRO_3GEN_129`: 2064x2752 or 2048x2732).
- iPhone Duo (`IPHONE_DUO`: outer 1398x2034, inner 2007x2853, or landscape): required from April 2027 for apps built with the iOS 27.1 SDK or later. You can upload these screenshots now.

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
Apple adds questions during the year, and an unanswered question blocks the next update. In July 2026, Apple added social media capabilities. In November 2026, Apple added shared location and dating and relationships, required for every app by January 12, 2027.
```bash
asc age-rating view --app "APP_ID" --output table
asc age-rating edit --app "APP_ID" --shared-location false --dating-and-relationships false
```
These values are statements about the app. Ask the user, and do not assume `false`.

### 9. Web-only Checks
Configure App Privacy answers, EU trader status, and the App Compliance page in App Store Connect. The App Compliance page covers regional permits, regulated medical devices, and AI content in China mainland. Accessibility Nutrition Labels remain voluntary.

## Submit

### Using Review Submissions API
Use this API when the submission also holds other items, such as in-app purchases or events.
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
`asc review submit` attaches the build, then runs the three steps above:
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
Fix the reported issues, then submit again.

## Common Submission Errors

### "Version is not in valid state"
Verify these items:
1. The build is attached and VALID
2. The encryption declaration is approved or exempt
3. The content rights declaration is set
4. All localizations are complete
5. Screenshots are present for the primary locale

### "Export compliance must be approved"
The build has `usesNonExemptEncryption: true`. Choose one option:
- Upload export compliance documentation.
- If the app uses only exempt encryption, rebuild with `ITSAppUsesNonExemptEncryption = NO` in Info.plist.

### "Multiple app infos found"
Use the `--app-info` flag with the correct app info ID:
```bash
asc apps info list --app "APP_ID"
```

## Notes
- `asc submit create` and `asc submit preflight` are removed. Use `asc review submit` and `asc validate`. `asc submit status` and `asc submit cancel` remain available.
- Use `--output table` when you want human-readable status.
- macOS submissions follow the same process, but use `--platform MAC_OS`.
