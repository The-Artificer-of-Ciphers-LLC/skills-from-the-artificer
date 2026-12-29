---
name: asc-release-flow
description: Execute end-to-end release workflows for TestFlight and the App Store with asc publish, builds, versions, and review commands. Use this skill when uploading a build, distributing to TestFlight, or submitting to the App Store.
---

# Release flow (TestFlight and App Store)

Use this skill to upload a new build to TestFlight or submit it to the App Store.

## Preconditions
- Configure credentials with `asc auth login` or `ASC_*` environment variables.
- Use a new build number for each upload.
- Prefer `ASC_APP_ID` or pass `--app` explicitly.
- Resolve encryption compliance on the build (see `asc-submission-health` skill).

## iOS Release

### Preferred end-to-end commands
- TestFlight:
  - `asc publish testflight --app <APP_ID> --ipa <PATH> --group <GROUP_ID>[,<GROUP_ID>]`
  - Optional: `--wait`, `--notify`, `--platform`, `--poll-interval`, `--timeout`
- App Store:
  - `asc publish appstore --app <APP_ID> --ipa <PATH> --version <VERSION>`
  - Optional: `--wait`, `--submit --confirm`, `--platform`, `--poll-interval`, `--timeout`
  - Add `--dry-run` first to preview the plan.

### Manual sequence (when you need more control)
1. Upload the build:
   - `asc builds upload --app <APP_ID> --ipa <PATH>`
2. Find the build ID if needed:
   - `asc builds info --app <APP_ID> --latest [--version <VERSION>] [--platform <PLATFORM>]`
3. Distribute to TestFlight:
   - `asc builds add-groups --build-id <BUILD_ID> --group <GROUP_ID>[,<GROUP_ID>]`
4. Attach and submit to the App Store:
   - `asc versions attach-build --version-id <VERSION_ID> --build-id <BUILD_ID>`
   - `asc validate --app <APP_ID> --version <VERSION> --platform IOS`
   - `asc review submit --app <APP_ID> --version <VERSION> --build-id <BUILD_ID> --dry-run`
   - `asc review submit --app <APP_ID> --version <VERSION> --build-id <BUILD_ID> --confirm`
   - `asc review submit` attaches the build if needed, creates the review submission, adds the version, and submits it.
5. Check or cancel the submission:
   - `asc submit status --id <SUBMISSION_ID>` or `--version-id <VERSION_ID>`
   - `asc submit cancel --id <SUBMISSION_ID> --confirm`

## macOS Release

Distribute macOS apps as `.pkg` files, not `.ipa` files.

### Build and Export
See `asc-xcode-build` skill for the full build, archive, and export workflow.

### Preferred end-to-end command
```bash
asc publish appstore \
  --app <APP_ID> \
  --pkg <PATH_TO_PKG> \
  --version <VERSION> \
  --build-number <BUILD_NUMBER> \
  --wait
```
Add `--submit --confirm` to submit the build for review as well. `asc publish testflight` accepts `--pkg` in the same way.

### Upload PKG only
Upload the exported `.pkg` with `asc`:
```bash
asc builds upload \
  --app <APP_ID> \
  --pkg <PATH_TO_PKG> \
  --version <VERSION> \
  --build-number <BUILD_NUMBER> \
  --wait
```

Notes:
- `--pkg` sets the platform to `MAC_OS` automatically.
- A `.pkg` requires explicit `--version` and `--build-number` flags, because `asc` does not read them from the package.
- `asc` no longer accepts `--ipa` with `--platform MAC_OS`.

### Attach and Submit
`asc review submit --platform MAC_OS` works the same as on iOS. Run the separate steps when the submission must include more than the version:
```bash
# Wait for build to process
asc builds list --app <APP_ID> --platform MAC_OS --limit 5

# Attach to version
asc versions attach-build --version-id <VERSION_ID> --build-id <BUILD_ID>

# Create submission
asc review submissions-create --app <APP_ID> --platform MAC_OS

# Add version item
asc review items-add \
  --submission <SUBMISSION_ID> \
  --item-type appStoreVersions \
  --item-id <VERSION_ID>

# Submit
asc review submissions-submit --id <SUBMISSION_ID> --confirm
```

## visionOS / tvOS Release

Follow the iOS flow and pass the appropriate `--platform`:
- `VISION_OS`
- `TV_OS`

## Multi-Platform Release

When releasing the same version across platforms:
1. Upload each platform build separately.
2. Create a version for each platform if none exists.
3. Attach each build to its respective version.
4. Submit each platform separately, or submit them together via the `reviewSubmissions` API.

## Pre-submission Checklist
Before submitting, verify these items:
- [ ] Built with an SDK that App Store Connect accepts (see `asc-xcode-build`)
- [ ] Build status is `VALID` (not processing)
- [ ] Encryption compliance resolved
- [ ] Content rights declaration set
- [ ] Copyright field populated
- [ ] All localizations complete
- [ ] Screenshots present
- [ ] Age rating questions answered, including the newest ones

See `asc-submission-health` skill for detailed preflight checks.

## Notes
- Always run `--help` to verify flags for the exact command.
- Output defaults to a table in a terminal and JSON in a pipe or CI; pass `--output` when format matters.
- On every platform, `ITSAppUsesNonExemptEncryption` in `Info.plist` answers the export compliance question for each upload. Set it to match what the app actually uses.
