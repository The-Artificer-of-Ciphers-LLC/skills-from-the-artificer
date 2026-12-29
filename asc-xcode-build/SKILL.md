---
name: asc-xcode-build
description: Build, archive, and export iOS and macOS apps with xcodebuild before you upload them to App Store Connect. Use this skill when you need to create an IPA or PKG for upload.
---

# Xcode Build and Export

Use this skill to build an app from source. It prepares the build for upload to App Store Connect.

## Preconditions
- Install Xcode and configure command line tools.
- Configure a valid signing identity and provisioning profiles, or enable automatic signing.
- Use an accepted SDK. Build iOS, iPadOS, tvOS, visionOS, and watchOS uploads with Xcode 26 or later and SDK 26 or later. Target iOS 13 or later for iOS and iPadOS apps. App Store Connect accepts Xcode 27.3 builds. Check https://developer.apple.com/news/upcoming-requirements/ before a release, because the minimum version increases every year.
- Xcode 27 runs only on Apple silicon Macs. Xcode 27.3 requires macOS 26.6 or later.

### Before the first build with an iOS 27 SDK
- Adopt the UIKit scene-based life cycle in your app (SwiftUI `App` already adopts it). An app built with the 27 SDK that does not adopt it fails to launch. This rule also applies to tvOS, visionOS, and Mac Catalyst.
- Ensure that Info.plist contains a launch screen key: `UILaunchScreen`, `UILaunchScreens`, `UILaunchStoryboardName`, or `UILaunchStoryboards`. The App Store rejects iOS and iPadOS apps without one.
- Do not rely on the archive step to catch either problem. Launch the Release build on an iOS 27 simulator or device before you upload.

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

Other values of `method` are `release-testing` (registered devices), `debugging`, `enterprise`, and `developer-id` on macOS. Apple deprecated the older names `app-store`, `ad-hoc`, and `development`. Run `xcodebuild -help` to list the keys and values of the installed Xcode.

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

Architectures: a target with a macOS deployment target of 27.0 or later builds for Apple silicon only, because `ARCHS_STANDARD` no longer includes `x86_64`. With an earlier deployment target (macOS 12 or later), the build remains universal. To keep Intel support at 27.0, add `x86_64` to `ARCHS`. The Mac App Store allows a universal app to drop Intel once its minimum system version is 13 or later. Check the result with `lipo -archs YourApp.app/Contents/MacOS/YourApp`.

### 2. Export PKG
```bash
xcodebuild -exportArchive \
  -archivePath /tmp/YourMacApp.xcarchive \
  -exportPath /tmp/YourMacAppExport \
  -exportOptionsPlist ExportOptions.plist \
  -allowProvisioningUpdates
```

### 3. Upload PKG with asc
macOS apps export as `.pkg` files. Upload the package with `asc`:
```bash
asc builds upload \
  --app "APP_ID" \
  --pkg "/tmp/YourMacAppExport/YourApp.pkg" \
  --version "1.0.0" \
  --build-number "123"
```

Notes:
- `--pkg` automatically sets the platform to `MAC_OS`.
- For `.pkg` uploads, `--version` and `--build-number` are required because `asc` does not extract them automatically like IPA uploads.
- Add `--wait` if you want to wait for build processing to complete.

## asc Wrappers

`asc xcode archive` and `asc xcode export` run the same `xcodebuild` steps with fixed output paths, and write the export options automatically:
```bash
asc xcode archive --project "YourApp.xcodeproj" --scheme "YourScheme" --configuration Release --clean \
  --destination "generic/platform=iOS" --archive-path ".asc/artifacts/YourApp.xcarchive" --output json
asc xcode export --archive-path ".asc/artifacts/YourApp.xcarchive" --ipa-path ".asc/artifacts/YourApp.ipa" \
  --xcodebuild-flag=-allowProvisioningUpdates --output json
asc xcode validate --ipa ".asc/artifacts/YourApp.ipa"
```
Use `--pkg-path` for macOS. `asc xcode validate` asks Apple to check the file without uploading it. The command does not support Developer ID exports; use `xcodebuild` instead (see `asc-notarization`).

## Build Number Management

Each upload requires a unique build number that is higher than previously uploaded builds.

In Xcode project settings:
- `CURRENT_PROJECT_VERSION` - build number (for example, "316")
- `MARKETING_VERSION` - version string (for example, "2.2.0")

Check existing builds:
```bash
asc builds list --app "APP_ID" --platform IOS --limit 5
asc builds next-build-number --app "APP_ID" --platform IOS
```

## Troubleshooting

### "No profiles for bundle ID" during export
- Add the `-allowProvisioningUpdates` flag.
- Verify that your Apple Account is signed in to Xcode. On a CI machine without a signed-in account, pass `-authenticationKeyPath`, `-authenticationKeyID`, and `-authenticationKeyIssuerID` to `xcodebuild`.

### Build rejected for missing icon (macOS)
Use an Icon Composer file. Alternatively, use a macOS app icon in the asset catalog with an image for each size:
- 16x16, 32x32, 128x128, 256x256, 512x512 (1x and 2x)

Xcode creates the `.icns` file from this asset.

### Upload fails on macOS 26.6 with automatic signing
You cannot upload apps that use the Hardware-Checked Pointer Arithmetic Slice feature from macOS 26.6 with automatic signing. Use macOS 27, or sign manually.

### Upload rejected for the quarantine attribute (macOS)
Mac apps for the App Store and TestFlight must not contain files with `com.apple.quarantine`. Remove the attribute from source resources (`xattr -dr com.apple.quarantine <path>`) and rebuild so the signature stays valid.

### CFBundleVersion too low
The build number must be higher than any previously uploaded build. Increment `CURRENT_PROJECT_VERSION` and rebuild.

## Notes
- Always clean before you archive release builds.
- Use `xcodebuild -showBuildSettings` to verify configuration.
- For submission issues (encryption, content rights), see the `asc-submission-health` skill.
