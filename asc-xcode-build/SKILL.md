---
name: asc-xcode-build
description: Build, archive, and export iOS/macOS apps with xcodebuild before uploading to App Store Connect. Use when you need to create an IPA or PKG for upload.
---

# Xcode Build and Export

Use this skill when you need to build an app from source and prepare it for upload to App Store Connect.

## Preconditions
- Xcode installed and command line tools configured
- Valid signing identity and provisioning profiles (or automatic signing enabled)
- An accepted SDK: iOS, iPadOS, tvOS, visionOS and watchOS uploads must be built with Xcode 26 or later and a 26 or later SDK, and iOS and iPadOS apps must target iOS 13 or later. App Store Connect accepts Xcode 27.3 builds. Check https://developer.apple.com/news/upcoming-requirements/ before a release, because the minimum moves every year.
- Xcode 27 runs only on Apple silicon Macs. Xcode 27.3 needs macOS 26.6 or later.

### Before the first build with an iOS 27 SDK
- The app must adopt the UIKit scene-based life cycle (SwiftUI's `App` already does). An app built with the 27 SDK that does not adopt it fails to launch. This also applies to tvOS, visionOS and Mac Catalyst.
- Info.plist must hold a launch screen key: `UILaunchScreen`, `UILaunchScreens`, `UILaunchStoryboardName` or `UILaunchStoryboards`. The App Store rejects iOS and iPadOS apps without one.
- Do not count on the archive step to catch either problem. Launch the Release build on an iOS 27 simulator or device before uploading.

## iOS Build Flow

### 1. Clean and Archive
```bash
xcodebuild clean archive \
  -scheme "YourScheme" \
  -configuration Release \
  -archivePath /tmp/YourApp.xcarchive \
  -destination "generic/platform=iOS"
```

### 2. Export IPA
```bash
xcodebuild -exportArchive \
  -archivePath /tmp/YourApp.xcarchive \
  -exportPath /tmp/YourAppExport \
  -exportOptionsPlist ExportOptions.plist \
  -allowProvisioningUpdates
```

A minimal `ExportOptions.plist` for App Store distribution:
```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>method</key>
    <string>app-store-connect</string>
    <key>teamID</key>
    <string>YOUR_TEAM_ID</string>
</dict>
</plist>
```

Other values of `method`: `release-testing` (registered devices), `debugging`, `enterprise` and, on macOS, `developer-id`. The older names `app-store`, `ad-hoc` and `development` are deprecated. `xcodebuild -help` lists the keys and values of the installed Xcode.

### 3. Upload with asc
```bash
asc builds upload --app "APP_ID" --ipa "/tmp/YourAppExport/YourApp.ipa"
```

## macOS Build Flow

### 1. Archive
```bash
xcodebuild archive \
  -scheme "YourMacScheme" \
  -configuration Release \
  -archivePath /tmp/YourMacApp.xcarchive \
  -destination "generic/platform=macOS"
```

Architectures: a target whose macOS deployment target is 27.0 or later builds for Apple silicon only, because `ARCHS_STANDARD` no longer includes `x86_64`. With an earlier deployment target (macOS 12 or later) the build stays universal. To keep Intel support at 27.0, add `x86_64` to `ARCHS`. The Mac App Store lets a universal app drop Intel once its minimum system version is 13 or later. Check the result with `lipo -archs YourApp.app/Contents/MacOS/YourApp`.

### 2. Export PKG
```bash
xcodebuild -exportArchive \
  -archivePath /tmp/YourMacApp.xcarchive \
  -exportPath /tmp/YourMacAppExport \
  -exportOptionsPlist ExportOptions.plist \
  -allowProvisioningUpdates
```

### 3. Upload PKG with asc
macOS apps export as `.pkg` files. Upload with `asc`:
```bash
asc builds upload \
  --app "APP_ID" \
  --pkg "/tmp/YourMacAppExport/YourApp.pkg" \
  --version "1.0.0" \
  --build-number "123"
```

Notes:
- `--pkg` automatically sets platform to `MAC_OS`.
- For `.pkg` uploads, `--version` and `--build-number` are required (they are not auto-extracted like IPA uploads).
- Add `--wait` if you want to wait for build processing to complete.

## asc Wrappers

`asc xcode archive` and `asc xcode export` run the same `xcodebuild` steps with fixed output paths, and write the export options themselves:
```bash
asc xcode archive --project "YourApp.xcodeproj" --scheme "YourScheme" --configuration Release --clean \
  --destination "generic/platform=iOS" --archive-path ".asc/artifacts/YourApp.xcarchive" --output json
asc xcode export --archive-path ".asc/artifacts/YourApp.xcarchive" --ipa-path ".asc/artifacts/YourApp.ipa" \
  --xcodebuild-flag=-allowProvisioningUpdates --output json
asc xcode validate --ipa ".asc/artifacts/YourApp.ipa"
```
Use `--pkg-path` for macOS. `asc xcode validate` has Apple check the file without uploading it. Developer ID exports are not supported there; use `xcodebuild` (see `asc-notarization`).

## Build Number Management

Each upload requires a unique build number higher than previously uploaded builds.

In Xcode project settings:
- `CURRENT_PROJECT_VERSION` - build number (e.g., "316")
- `MARKETING_VERSION` - version string (e.g., "2.2.0")

Check existing builds:
```bash
asc builds list --app "APP_ID" --platform IOS --limit 5
asc builds next-build-number --app "APP_ID" --platform IOS
```

## Troubleshooting

### "No profiles for bundle ID" during export
- Add `-allowProvisioningUpdates` flag
- Verify your Apple Account is signed in to Xcode. On a CI machine without one, pass `-authenticationKeyPath`, `-authenticationKeyID` and `-authenticationKeyIssuerID` to `xcodebuild`

### Build rejected for missing icon (macOS)
Use an Icon Composer file, or a macOS app icon in the asset catalog with an image for every size:
- 16x16, 32x32, 128x128, 256x256, 512x512 (1x and 2x)

Xcode makes the `.icns` file from it.

### Upload fails on macOS 26.6 with automatic signing
Apps that use the Hardware-Checked Pointer Arithmetic Slice feature cannot be uploaded from macOS 26.6 with automatic signing. Use macOS 27, or sign manually.

### Upload rejected for the quarantine attribute (macOS)
Mac apps for the App Store and TestFlight must not contain files with `com.apple.quarantine`. Remove it from the source resources (`xattr -dr com.apple.quarantine <path>`) and rebuild, so that the signature stays valid.

### CFBundleVersion too low
The build number must be higher than any previously uploaded build. Increment `CURRENT_PROJECT_VERSION` and rebuild.

## Notes
- Always clean before archive for release builds
- Use `xcodebuild -showBuildSettings` to verify configuration
- For submission issues (encryption, content rights), see `asc-submission-health` skill
