---
name: asc-shots-pipeline
description: Automate iOS screenshots with xcodebuild, simctl, AXe, Koubou (`asc screenshots frame`), and `asc screenshots upload`. Use when users ask for automated screenshot capture, AXe-driven simulator flows, frame composition, or screenshot-to-upload pipelines.
---

# asc screenshots pipeline (xcodebuild -> AXe -> frame -> asc)

Use this skill for agent-driven screenshot workflows. In these workflows, Xcode CLI tools build and launch the app, AXe drives the UI, and `asc` uploads the screenshots.

## Current scope
- Implemented features: build and run, AXe plan capture, frame composition, and upload.
- Device discovery uses `asc screenshots list-frame-devices`.
- Local screenshot automation commands are experimental in the asc CLI.
- Framing pins to Koubou `0.21.0` in asc 7.21.5. Version `0.20.0` still works for every frame except iPhone Duo. Other asc releases pin other versions, and the error message names the required version.
- Report feedback or issues: https://github.com/rorkai/App-Store-Connect-CLI/issues/new/choose

## Defaults
- Settings file: `.asc/shots.settings.json`
- Capture plan: `.asc/screenshots.json`
- Raw screenshots dir: `./screenshots/raw`
- Framed screenshots dir: `./screenshots/framed`
- Default frame device: `iphone-air`

## Agent behavior
- Confirm exact flags with `--help` before you run commands.
- Check command paths again with `asc screenshots --help` because screenshot commands change quickly.
- Keep outputs deterministic: default to JSON for machine steps.
- Run `asc screenshots list-frame-devices --output json` before you select a frame device.
- Verify that screenshot files exist before upload.
- Use explicit long flags (`--app`, `--output`, `--version-localization`, and similar flags).
- Treat local screenshot automation as experimental and note this in user-facing handoff notes.
- If framing fails with a version error, install the pinned Koubou again: `pip install -U koubou==0.21.0`, then run `kou setup-frames`.
- Upload to the size class of the framed image. `iphone-air` and `iphone-17-pro-max` frames are 6.9" images: use `IPHONE_69`, not `IPHONE_65`.

## Pipeline checklist

- [ ] 1. Write `.asc/shots.settings.json`, and decide framing and upload toggles
- [ ] 2. Build, install, and launch the app on the target simulator
- [ ] 3. Capture screenshots from the plan, and verify files in the raw directory
- [ ] 4. Verify Koubou 0.21.0, and frame screenshots (skip if `frame_enabled` is false)
- [ ] 5. Generate and approve the review, upload, and confirm the set with `asc screenshots list`

## 1) Create settings JSON first

Create or update `.asc/shots.settings.json`:

```json
{
  "version": 1,
  "app": {
    "bundle_id": "com.example.app",
    "project": "MyApp.xcodeproj",
    "scheme": "MyApp",
    "simulator_udid": "booted"
  },
  "paths": {
    "plan": ".asc/screenshots.json",
    "raw_dir": "./screenshots/raw",
    "framed_dir": "./screenshots/framed"
  },
  "pipeline": {
    "frame_enabled": true,
    "upload_enabled": false
  },
  "upload": {
    "version_localization_id": "",
    "device_type": "IPHONE_69",
    "source_dir": "./screenshots/framed"
  }
}
```

If you intentionally skip framing, set these values:
- `"frame_enabled": false`
- `"upload.source_dir": "./screenshots/raw"`

## 2) Build and run app on simulator

Use the Xcode CLI to build, install, and launch the app:

```bash
xcrun simctl boot "$UDID" || true

xcodebuild \
  -project "MyApp.xcodeproj" \
  -scheme "MyApp" \
  -configuration Debug \
  -destination "platform=iOS Simulator,id=$UDID" \
  -derivedDataPath ".build/DerivedData" \
  build

xcrun simctl install "$UDID" ".build/DerivedData/Build/Products/Debug-iphonesimulator/MyApp.app"
xcrun simctl launch "$UDID" "com.example.app"
```

Run `xcodebuild -showBuildSettings` if the path of the app bundle differs from the default location.

## 3) Capture screenshots with AXe (or `asc screenshots run`)

Prefer plan-driven capture:

```bash
asc screenshots run --plan ".asc/screenshots.json" --udid "$UDID" --output json
```

Use these AXe primitives when you author a plan:

```bash
axe describe-ui --udid "$UDID"
axe tap --id "search_field" --udid "$UDID"
axe type "wwdc" --udid "$UDID"
axe screenshot --output "./screenshots/raw/home.png" --udid "$UDID"
```

Minimal `.asc/screenshots.json` example:

```json
{
  "version": 1,
  "app": {
    "bundle_id": "com.example.app",
    "udid": "booted",
    "output_dir": "./screenshots/raw"
  },
  "steps": [
    { "action": "launch" },
    { "action": "wait", "duration_ms": 800 },
    { "action": "screenshot", "name": "home" }
  ]
}
```

## 4) Frame screenshots with `asc screenshots frame`

asc 7.21.5 pins framing to Koubou `0.21.0`.
Install and verify Koubou before you run framing steps:

```bash
pip install -U koubou==0.21.0
kou --version  # expect 0.21.0
kou setup-frames  # downloads the device frames; needs the network once
```

List supported frame device values first:

```bash
asc screenshots list-frame-devices --output json
```

Frame one screenshot (defaults to `iphone-air`):

```bash
asc screenshots frame \
  --input "./screenshots/raw/home.png" \
  --output-dir "./screenshots/framed" \
  --device "iphone-air" \
  --output json
```

Supported `--device` values:
- 6.9" iPhone (`IPHONE_69`): `iphone-air` (default), `iphone-17-pro-max`
- 6.1" and 6.3" iPhone (`IPHONE_61`): `iphone-17-pro`, `iphone-17`, `iphone-16e`
- iPhone Duo (`IPHONE_DUO`): `iphone-duo-outer`, `iphone-duo-inner`, each also with `-landscape`
- iPad: `ipad-pro-13`, `ipad-air-13` (`IPAD_PRO_3GEN_129`), `ipad-pro-11`, `ipad-air-11`, `ipad-mini` (`IPAD_PRO_3GEN_11`)
- Other: `mac`, `watch-series-11`, `watch-ultra-3`, `apple-tv`

`asc screenshots sizes --all` lists the pixel sizes that each device type accepts.

App Store Connect requires one 6.9" or 6.5" iPhone set, and a 13" iPad set if the app runs on iPad. From April 2027, apps built with the iOS 27.1 SDK or later also require iPhone Duo screenshots. Images must have no alpha channel.

## 5) Upload screenshots with asc

Generate and review artifacts before upload:

```bash
asc screenshots review-generate --framed-dir "./screenshots/framed" --output-dir "./screenshots/review"
asc screenshots review-open --output-dir "./screenshots/review"
asc screenshots review-approve --all-ready --output-dir "./screenshots/review"
```

Upload from the configured source directory (default `./screenshots/framed` when framing is enabled):

```bash
asc screenshots upload \
  --version-localization "LOC_ID" \
  --path "./screenshots/framed" \
  --device-type "IPHONE_69" \
  --output json
```

List or validate screenshots before upload when needed:

```bash
asc screenshots sizes --output table
asc screenshots validate --path "./screenshots/framed" --device-type "IPHONE_69" --output table
asc screenshots list --version-localization "LOC_ID" --output table
```

## 6) Multi-locale and parallel capture (optional)

For per-locale captures, parallel capture scripts, and a full multi-locale pipeline example, see [`references/multi-locale.md`](references/multi-locale.md). Set the locale through simulator defaults rather than `-e AppleLanguages`.
