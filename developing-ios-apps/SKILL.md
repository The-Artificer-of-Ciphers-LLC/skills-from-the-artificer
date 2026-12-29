---
name: developing-ios-apps
description: >-
  Build and ship iOS and macOS apps with XcodeGen, SwiftUI, and SPM. Use this
  skill for XcodeGen project.yml configuration, "Library not loaded @rpath"
  crashes, launch failures on the iOS 27 SDK, device deployment, or code
  signing errors (Error -25294, keychain mismatch, adhoc fallback, EMFILE). It
  also covers certificate and provisioning problems, camera and AVFoundation
  debugging, iOS version compatibility, notarytool, Electron @electron/osx-sign
  and @electron/notarize config, and CI/CD signing pipelines in GitHub Actions.
---

# iOS App Development

Build, configure, and deploy iOS applications with XcodeGen and Swift Package Manager.

## Critical Warnings

| Issue | Cause | Solution |
|-------|-------|----------|
| App built with Xcode 27 fails to launch | The 27 SDK requires the scene-based life cycle | Adopt scenes or SwiftUI `App`. See [Building with the iOS 27 SDK](#building-with-the-ios-27-sdk) |
| "Library not loaded: @rpath/Framework" | XcodeGen does not embed SPM dynamic frameworks automatically | **Set `embed: true`** on the package dependency. See [Troubleshooting](#spm-dynamic-framework-not-embedded) |
| `xcodegen generate` loses signing | Overwrites project settings | Configure in `project.yml` target settings, not global |
| Command-line signing fails | Free Apple ID limitation | Use Xcode GUI or paid developer account (\$99/yr) |
| "Cannot be set when automaticallyAdjustsVideoMirroring is YES" | Setting `isVideoMirrored` without disabling automatic | Set `automaticallyAdjustsVideoMirroring = false` first. See [Camera](#camera--avfoundation) |
| App signed as adhoc despite certificate | `@electron/packager` defaults `continueOnError: true` | Set `continueOnError: false` in osxSign. See [Code Signing](#macos-code-signing--notarization) |
| "Cannot use password credentials, API key credentials..." | Passing `teamId` to `@electron/notarize` with API key auth | **Remove `teamId`**. `notarytool` infers team from API key. See [Code Signing](#macos-code-signing--notarization) |
| EMFILE during signing (large embedded runtime) | `@electron/osx-sign` traverses all files in .app bundle | Add `ignore` filter + `ulimit -n 65536` in CI. See [Code Signing](#macos-code-signing--notarization) |

## Quick Reference

| Task | Command |
|------|---------|
| Generate project | `xcodegen generate` |
| Build simulator | `xcodebuild -destination 'platform=iOS Simulator,name=iPhone 17' build` |
| Build device (paid account) | `xcodebuild -destination 'platform=iOS,name=DEVICE' -allowProvisioningUpdates build` |
| Clean DerivedData | `rm -rf ~/Library/Developer/Xcode/DerivedData/PROJECT-*` |
| Find device name | `xcrun devicectl list devices` (real devices), `xcrun simctl list devices` (simulators) |

## Building with the iOS 27 SDK

Xcode 27 requires an Apple silicon Mac. Xcode 27.3 requires macOS 26.6 or later. Check these requirements when a project moves to this SDK:

- **Scene-based life cycle.** An app built with the 27 SDK fails to launch if it uses only an app delegate. This rule applies to iOS, iPadOS, tvOS, visionOS, and Mac Catalyst. SwiftUI `App` already complies. A UIKit app requires `UIApplicationSceneManifest` in Info.plist and a `UIWindowSceneDelegate`.
- **Launch screen key.** Info.plist must include `UILaunchScreen`, `UILaunchScreens`, `UILaunchStoryboardName`, or `UILaunchStoryboards`, or the App Store rejects the app. An empty `UILaunchScreen` dictionary is sufficient.
- **Any window size.** iPad windows are resizable, and iPhone Duo has two displays. Do not read `UIScreen.main` or `UIApplication` status bar properties for layout.
- **macOS.** With a deployment target of 27.0, `ARCHS_STANDARD` no longer builds `x86_64`.

App Store uploads require Xcode 26 or later. See `asc-xcode-build` for archive and upload steps.

## XcodeGen Configuration

XcodeGen 2.49 requires macOS 14. Read its output after an update because it warns about unknown spec keys.

### Minimal project.yml

```yaml
name: AppName
options:
  bundleIdPrefix: com.company
  deploymentTarget:
    iOS: "16.0"

settings:
  base:
    SWIFT_VERSION: "6.0"

packages:
  SomePackage:
    url: https://github.com/org/repo
    from: "1.0.0"

targets:
  AppName:
    type: application
    platform: iOS
    sources:
      - path: AppName
    settings:
      base:
        INFOPLIST_FILE: AppName/Info.plist
        PRODUCT_BUNDLE_IDENTIFIER: com.company.appname
        GENERATE_INFOPLIST_FILE: YES   # adds the INFOPLIST_KEY_ settings to the file above
        INFOPLIST_KEY_UILaunchScreen_Generation: YES
        CODE_SIGN_STYLE: Automatic
        DEVELOPMENT_TEAM: TEAM_ID_HERE
    dependencies:
      - package: SomePackage
```

### Code Signing Configuration

**Personal (free) account**: This account works in the Xcode GUI only. Command-line builds require a paid account.

```yaml
# In target settings
settings:
  base:
    CODE_SIGN_STYLE: Automatic
    DEVELOPMENT_TEAM: TEAM_ID  # Get from Xcode → Settings → Accounts
```

**Get Team ID**:
```bash
security find-identity -v -p codesigning | head -3
```

## iOS Version Compatibility

### API Changes by Version

| iOS 17+ Only | iOS 16 Compatible |
|--------------|-------------------|
| `.onChange { old, new in }` | `.onChange { new in }` |
| `ContentUnavailableView` | Custom VStack |
| `AVAudioApplication` | `AVAudioSession` |
| `@Observable` macro | `ObservableObject` with `@Published` |
| SwiftData | CoreData/Realm |

### Lowering Deployment Target

1. Update `project.yml`:
```yaml
deploymentTarget:
  iOS: "16.0"
```

2. Fix incompatible APIs:
```swift
// iOS 17
.onChange(of: value) { oldValue, newValue in }
// iOS 16
.onChange(of: value) { newValue in }

// iOS 17
ContentUnavailableView("Title", systemImage: "icon")
// iOS 16
VStack {
    Image(systemName: "icon").font(.system(size: 48))
    Text("Title").font(.title2.bold())
}

// iOS 17
AVAudioApplication.shared.recordPermission
// iOS 16
AVAudioSession.sharedInstance().recordPermission
```

`AVAudioApplication`, `onChange` with two parameters, and `ContentUnavailableView` replace APIs that Apple deprecated in iOS 17. To support both versions, place them behind `if #available`. For iOS 26 and 27 APIs, see [references/swiftui-compatibility.md](references/swiftui-compatibility.md).

3. Run `xcodegen generate` to regenerate the project.

## Device Deployment

### First-Time Setup

1. Connect the device via USB.
2. Trust the computer on the device.
3. In Xcode, open Settings, select Accounts, and add your Apple ID.
4. Select the device in the scheme dropdown.
5. Run the app with `Cmd + R`.
6. On the device, open Settings, General, VPN & Device Management, and trust the certificate.

### Command-line Build (Requires Paid Account)

```bash
xcodebuild \
  -project App.xcodeproj \
  -scheme App \
  -destination 'platform=iOS,name=DeviceName' \
  -allowProvisioningUpdates \
  build
```

### Common Issues

| Error | Solution |
|-------|----------|
| "Library not loaded: @rpath/Framework" | SPM dynamic framework not embedded. Set `embed: true` in project.yml and regenerate |
| "No Account for Team" | Add Apple ID in Xcode Settings -> Accounts |
| "Provisioning profile not found" | Free account limitation. Use Xcode GUI or get paid account |
| Device not listed | Reconnect USB, trust computer on device, restart Xcode |
| DerivedData fails to delete | Close Xcode first: `pkill -9 Xcode && rm -rf ~/Library/Developer/Xcode/DerivedData/PROJECT-*` |

### Free vs Paid Developer Account

| Feature | Free Apple ID | Paid (\$99/year) |
|---------|---------------|------------------|
| Xcode GUI builds | Yes | Yes |
| Command-line builds | No | Yes |
| App validity | 7 days | 1 year |
| App Store | No | Yes |
| CI/CD | No | Yes |

## SPM Dependencies

### SPM Dynamic Framework Not Embedded

**Root Cause**: For a `package:` dependency, XcodeGen adds the "Embed Frameworks" build phase only when `embed: true` is set. Dynamic products such as RealmSwift and Realm require this setting. The app builds, but it crashes on launch with this error:

```
dyld: Library not loaded: @rpath/RealmSwift.framework/RealmSwift
  Referenced from: /var/containers/Bundle/Application/.../App.app/App
  Reason: image not found
```

**Why This Happens**:
- Static frameworks (most SPM packages) link into the binary and require no embedding.
- You must copy dynamic frameworks (such as RealmSwift) into the app bundle.
- XcodeGen documentation states that application targets embed by default, but the generator embeds packages only on request.

**The Fix**:
```yaml
    dependencies:
      - package: RealmSwift
        product: RealmSwift
        embed: true      # only for a product that is a dynamic library
```
Run `xcodegen generate`. Do not set `embed: true` for static products because no framework exists to copy and the build can fail.

If you do not regenerate the project later, configure the same setting in Xcode under target, General, Frameworks, Libraries, and "Embed & Sign". Running `xcodegen generate` overwrites any setting made there.

**Identifying Dynamic Frameworks**:
```bash
# Check if a framework is dynamic
file ~/Library/Developer/Xcode/DerivedData/PROJECT-*/Build/Products/Debug-iphoneos/FRAMEWORK.framework/FRAMEWORK
# Dynamic: "Mach-O 64-bit dynamically linked shared library"
# Static: "current ar archive"
```

### Adding Packages

```yaml
packages:
  AudioKit:
    url: https://github.com/AudioKit/AudioKit
    from: "5.6.5"
  RealmSwift:
    url: https://github.com/realm/realm-swift
    from: "10.54.6"

targets:
  App:
    dependencies:
      - package: AudioKit
      - package: RealmSwift
        product: RealmSwift  # Explicit product name when package has multiple
        embed: true          # RealmSwift is a dynamic product
```

### Resolving Dependencies (China Proxy)

```bash
git config --global http.proxy http://127.0.0.1:1082
git config --global https.proxy http://127.0.0.1:1082
xcodebuild -scmProvider system -resolvePackageDependencies
```

**Never clear the global SPM cache** (`~/Library/Caches/org.swift.swiftpm`) because re-downloading is slow.

## Camera / AVFoundation

Camera preview requires a real device because the simulator has no camera.

### Quick Debugging Checklist

1. **Permission**: Did you add `NSCameraUsageDescription` to Info.plist?
2. **Device**: Does the app run on a real device instead of a simulator?
3. **Session running**: Does the app call `session.startRunning()` on a background thread?
4. **View size**: Does `UIViewRepresentable` have non-zero bounds?
5. **Video mirroring**: The preview mirrors the front camera automatically. If you set it manually, disable `automaticallyAdjustsVideoMirroring` before setting `isVideoMirrored`.

### Video Mirroring (Front Camera)

**CRITICAL**: Disable automatic adjustment before you set manual mirroring:

```swift
// WRONG - crashes with "Cannot be set when automaticallyAdjustsVideoMirroring is YES"
connection.isVideoMirrored = true

// CORRECT - disable automatic first
connection.automaticallyAdjustsVideoMirroring = false
connection.isVideoMirrored = true
```

### UIViewRepresentable Sizing Issue

A `UIViewRepresentable` in a `ZStack` can have zero bounds. Fix this issue with an explicit frame:

```swift
// BAD: UIViewRepresentable may get zero size in ZStack
ZStack {
    CameraPreviewView(session: session)  // May be invisible!
    OtherContent()
}

// GOOD: Explicit sizing
ZStack {
    GeometryReader { geo in
        CameraPreviewView(session: session)
            .frame(width: geo.size.width, height: geo.size.height)
    }
    .ignoresSafeArea()
    OtherContent()
}
```

### Debug Logging Pattern

Add logging to trace the camera flow:

```swift
import os
private let logger = Logger(subsystem: "com.app", category: "Camera")

func start() async {
    logger.info("start() called, isRunning=\(self.isRunning)")
    // ... setup code ...
    logger.info("session.startRunning() completed")
}

// For CGRect (doesn't conform to CustomStringConvertible)
logger.info("bounds=\(NSCoder.string(for: self.bounds))")
```

Filter logs in Console.app by subsystem.

**For detailed camera implementation**: See [references/camera-avfoundation.md](references/camera-avfoundation.md).

## macOS Code Signing & Notarization

To distribute macOS apps (Electron or native) outside the App Store, sign and notarize them. Without signing and notarization, users see "Apple cannot check this app for malicious software."

**5-step checklist:**

| Step | What | Critical detail |
|------|------|-----------------|
| 1 | Create CSR in Keychain Access | Common Name does not matter; choose "Saved to disk" |
| 2 | Request **Developer ID Application** cert at developer.apple.com | Choose **G2 Sub-CA** (not Previous Sub-CA). Certificates from the previous one stop working on February 1, 2027: see `asc-notarization` |
| 3 | Install `.cer` and choose **`login` keychain** | iCloud/System causes Error -25294 (private key mismatch) |
| 4 | Export P12 from `login` keychain with password | Base64: `base64 -i cert.p12 \| pbcopy` |
| 5 | Create App Store Connect API Key (Developer role) | Download `.p8` once only; record Key ID and Issuer ID |

**GitHub Secrets required (5 secrets):**

| Secret | Source |
|--------|--------|
| `MACOS_CERT_P12` | Step 4 base64 |
| `MACOS_CERT_PASSWORD` | Step 4 password |
| `APPLE_API_KEY` | Step 5 `.p8` base64 |
| `APPLE_API_KEY_ID` | Step 5 Key ID |
| `APPLE_API_ISSUER` | Step 5 Issuer ID |

> **`APPLE_TEAM_ID` is not required.** `notarytool` infers the team from the API key. If you pass `teamId` to `@electron/notarize` v2.5.0, it causes a credential conflict error.

**Electron Forge osxSign critical settings:**

```typescript
osxSign: {
  identity: 'Developer ID Application',
  hardenedRuntime: true,
  entitlements: 'entitlements.mac.plist',
  entitlementsInherit: 'entitlements.mac.plist',
  continueOnError: false,  // CRITICAL: default is true, silently falls back to adhoc
  // Skip non-binary files in large embedded runtimes (prevents EMFILE)
  ignore: (filePath: string) => {
    if (!filePath.includes('python-runtime')) return false;
    if (/\.(so|dylib|node)$/.test(filePath)) return false;
    return true;
  },
  // CI: explicitly specify keychain (apple-actions/import-codesign-certs uses signing_temp.keychain)
  ...(process.env.MACOS_SIGNING_KEYCHAIN
    ? { keychain: process.env.MACOS_SIGNING_KEYCHAIN }
    : {}),
},
```

**Fail-fast three-layer defense:**

1. `@electron/osx-sign`: Set `continueOnError: false` so a signing error throws immediately.
2. `postPackage` hook: Run `codesign --verify --deep --strict` and adhoc detection.
3. Release trigger script: Verify that local HEAD matches remote before dispatch.

**Verify signing:**
```bash
security find-identity -v -p codesigning | grep "Developer ID Application"
```

For the complete step-by-step guide, entitlements, workflow examples, and troubleshooting, see **[references/apple-codesign-notarize.md](references/apple-codesign-notarize.md)**.

---

## Resources

- [references/xcodegen-full.md](references/xcodegen-full.md) - Complete project.yml options
- [references/swiftui-compatibility.md](references/swiftui-compatibility.md) - iOS version API differences
- [references/camera-avfoundation.md](references/camera-avfoundation.md) - Camera preview debugging
- [references/testing-mainactor.md](references/testing-mainactor.md) - Testing @MainActor classes (state machines, regression tests)
- [references/apple-codesign-notarize.md](references/apple-codesign-notarize.md) - Apple Developer signing and notarization for macOS and Electron CI/CD
