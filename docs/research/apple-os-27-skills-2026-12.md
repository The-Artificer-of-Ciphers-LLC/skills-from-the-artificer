# Mac and Swift skills against the OS 27 SDKs (December 2026)

What changed in the Apple and Swift skills, why, and what is still open. Checked 22 and 23 December 2026 against Xcode 27.3 (27C47,
Swift 6.4) and the 27.3 SDKs. iOS 27.4 was in beta and is not covered. Every change with its source is in
[apple-os-27-changes-2026-12.md](apple-os-27-changes-2026-12.md).

## Contents

- [What matters most when you write code](#what-matters-most-when-you-write-code)
- [Dates to know](#dates-to-know)
- [Each skill](#each-skill)
- [Copied skills: what was taken from upstream](#copied-skills-what-was-taken-from-upstream)
- [What was compiled and what was not](#what-was-compiled-and-what-was-not)
- [Check the SwiftUI samples on a Mac](#check-the-swiftui-samples-on-a-mac)
- [Not verified](#not-verified)
- [Sources](#sources)

## What matters most when you write code

- **An app built with the 27 SDK must use the scene-based life cycle, or it fails to launch** (141837548). SwiftUI's `App` already does.
- **Info.plist needs a launch screen key**, or the App Store rejects the app (168247372).
- **`@State` is a macro** (105893279). A class default is created once, also on iOS 17, but a property with a default can no longer be
  assigned in `init`.
- **Swift 6.4 warns about a throwing `Task` that nobody reads**, allows `await` in `defer`, and has a cancellation shield on OS 27.
- **UI tests can use Swift Testing** from Xcode 27.3 (95593221), and XCTest assertions inside a `@Test` are no longer lost without a trace.
- **Several APIs in the old texts never existed**, such as `navigationTransitionSource`, `CopyButton` and `chart3DPose(azimuth:inclination:)`.
  They came from the upstream projects and are corrected here.
- **MCP servers:** the Swift SDK reached 1.0 with new names. The old templates did not build against it.

## Dates to know

| Date | What | Source |
|---|---|---|
| January 12, 2027 | Every app needs answers to the new age rating questions (shared location, dating and relationships) | App Store Connect release notes, 19 November 2026 |
| February 1, 2027 | The first Developer ID authority expires. Installers (`.pkg`) signed under it stop installing; notarized apps with a timestamp keep working | [Apple Developer News, 1 October 2026](https://developer.apple.com/news/?id=w4atic4c) |
| April 2027 | iPhone Duo screenshots become required | App Store Connect release notes, 5 October 2026 |

Uploads need Xcode 26 or later today. Apple has not published a date for requiring the 27 SDKs.

## Each skill

| Skill | Result |
|---|---|
| `swiftui-expert-skill` | Upstream refresh merged, then corrected line by line: invented API names, wrong OS versions, samples that do not compile, 27 additions |
| `swiftui-pro` | Same |
| `mobile-ios-design` | Rewritten where the guidelines or API moved: toolbars, menus, tabs, sheets, tap targets, Reduce Motion, iPhone Duo |
| `swift-concurrency` | New reference for Swift 6.3 and 6.4; samples that Swift 6.4 rejects fixed |
| `swift-testing-expert` | UI tests, interoperability modes, exit tests, attachments, repetition |
| `swift-mcp-server-generator` | New templates for SDK 1.x |
| `developing-ios-apps` | 27 SDK requirements, XcodeGen facts, camera and test samples for Swift 6 mode |
| `xcodebuildmcp-cli` | Renamed tool (MobileBuildMCP) and its current commands. The folder keeps its name, so installed copies still update |
| `trace-fix` | Isolation traps, launch failure with the 27 SDK, new command-line tools |
| `ios-simulator-boot-health` | Known Xcode 27 causes to rule out first |
| `money-boundary-judgment` | One wrong example and one wrong assumption fixed |
| `swift-agents` (16 agents, three copies each) | All checked. Largest: Foundation Models, Core AI, MLX 3.x, Meta wearables 1.x, StoreKit, App Review |
| 19 `asc-*` skills, `testflight-publish`, `testflight-release-notes` | Commands that `asc` removed since version 5.0 replaced; App Store and notarization rules updated. They need a recent `asc` (checked at 7.21.5) |
| `debug-test-capture`, `test-orphan-guard` | Checked and left: the Swift Testing samples are right, and the orphan guard deals with Node, not Apple's SDKs |

Guidance for older systems stays, behind `#available` or a version label.

## Copied skills: what was taken from upstream

All MIT. The merges are three-way, from the exact upstream version that our copy came from, so the restructuring from pull request 48 is kept.

| Skill | Upstream (commit, date) | Taken? |
|---|---|---|
| `swiftui-expert-skill` | AvdLee/SwiftUI-Agent-Skill `5d05fea`, 14 December 2026 | Merged, then corrected. Left out: promotion of an app, logos, `openai.yaml` |
| `swiftui-pro` | twostraws/SwiftUI-Agent-Skill `f2920b6`, 26 October 2026 | Merged, then corrected |
| `swift-concurrency` | AvdLee/Swift-Concurrency-Agent-Skill `73194a0`, 14 December 2026 | Merged, then extended |
| `swift-testing-expert` | AvdLee/Swift-Testing-Agent-Skill `798e9b1`, 22 April 2026 | Nothing new there; extended here |
| `mobile-ios-design` | wshobson/agents `1f81e6c`, 22 December 2026 | No: upstream has the same old text |
| `developing-ios-apps` | daymade/claude-code-skills `731cbaa`, 22 December 2026 | Two corrections only (import action v7, agreement error) |
| `xcodebuildmcp-cli` | getsentry/MobileBuildMCP `2998ac7`, 22 October 2026 | Facts, not text |
| `asc-*` | rorkai/app-store-connect-cli-skills `6b09259`, 18 December 2026 | Command corrections. Its newer skills were not added |
| `swift-agents` | Techopolis/swift-agents `fccaea7`, 13 December 2026 | Nothing new there |

The licence notice is now next to the four copies that lacked it: `swiftui-expert-skill`, `swiftui-pro`, `swift-concurrency` and `swift-testing-expert`.
Nothing was taken from `dpearson2699/swift-ios-skills`.

## What was compiled and what was not

No Mac was available, so **no sample that needs SwiftUI, UIKit, AVFoundation, StoreKit, Foundation Models, MLX or Meta's SDK was compiled**.
Those were checked against Apple's documentation: name, argument labels, OS version and deprecation.

| Checked with the Swift 6.4.4 compiler on Linux | Result |
|---|---|
| Project from the `swift-mcp-server-generator` templates | Builds, 6 tests pass, answers `initialize` and `tools/call` over stdio |
| Swift 6.3 and 6.4 language features in `swift-concurrency` | Compile, or fail in the way the text says |
| `swift-testing-expert` samples without UI | The self-contained ones build and run, including exit tests, attachments and the interoperability modes |
| Camera session and model in `developing-ios-apps` | Type-check against stand-ins with the same `Sendable` shape as Apple's types |
| Rounding examples in `money-boundary-judgment` | Run |
| Multi-locale scripts in `asc-shots-pipeline` | Run in zsh, with stand-ins for `asc` and `simctl` |

Most samples in the reference files are fragments that need surrounding code. For those the compiler can only confirm the syntax.
The `asc` commands were checked against the CLI's source and never run. The repo's 21 test suites passed before and after; with the one that pull request 53 added, all 22 pass.

## Check the SwiftUI samples on a Mac

Run this from the repo root in zsh. It type-checks every Swift block against the installed SDK and prints only the errors that point at a wrong API
name, argument label or OS version. Fragments cause other errors, which it hides; "has no member" can also come from a sample type that is not shown.

```zsh
out=$(mktemp -d)
for f in swiftui-*/references/*.md mobile-ios-design/references/*.md swift-concurrency/references/*.md developing-ios-apps/references/*.md; do
  awk -v p="$out/${f//\//_}" '/^```swift/{on=1;n=NR;next} /^```/{on=0} on{print > (p "." n ".swift")}' $f
done
check() {
  { print 'import SwiftUI\nimport Charts\nimport WebKit'; grep -v '^import SwiftUI$' $1 } > $1.w.swift
  xcrun -sdk iphonesimulator swiftc -typecheck -swift-version 6 -target arm64-apple-ios27.3-simulator $1.w.swift 2>&1 |
    grep -E 'error: .*(has no member|argument label|extra argument|no exact matches|only available in)' | sed "s|^.*/||"
}
for s in $out/*.swift(N); do check $s & (( ++n % 8 )) || wait; done; wait
```

The MCP templates can be tried with a new project: `swift build && swift test`.

## Not verified

- **SwiftUI:** the "soft-deprecated" state of a few overloads; whether the SwiftUI lane stays empty in Simulator traces; the two readings of
  `ArrangementView` inside `NavigationSplitView` (Apple's guidelines and API page differ, the text follows the stricter one); `-LogForEachSlowPath`.
- **Xcode:** the name of the `DocumentationSearch` MCP tool, and the exact flags of `xctrace triage` beyond the release note. The text points to `xctrace help`.
- **Swift Testing:** the default interoperability mode for packages with tools version 6.4 comes from the proposal; only the modes themselves were run.
- **App Store Connect:** Apple's screenshot page contradicts itself on the required iPhone size. The skills follow its size table, as `asc` does.
  Apple counts keywords in bytes, `asc` in characters.
- **Meta wearables:** what changed in 1.1 and 1.2. The published changelog copy ended at 1.0.1.
- **On-device AI:** memory rules of thumb and device tiers are heuristics, and are labelled so.
- **Free Apple accounts:** the claim in `developing-ios-apps` that command-line device builds need a paid account. Kept as it was.

## Sources

- Xcode 27, 27.1, 27.2 and 27.3 release notes, and the iOS, macOS, watchOS, tvOS and visionOS 27 to 27.3 release notes: [developer.apple.com/documentation](https://developer.apple.com/documentation/xcode-release-notes)
- [Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/), including the iPhone Duo page
- [Upcoming requirements](https://developer.apple.com/news/upcoming-requirements/) and [App Store Connect release notes](https://developer.apple.com/help/app-store-connect/release-notes/)
- [Swift Evolution](https://github.com/swiftlang/swift-evolution) and the official `swift:6.4` image
- [MCP Swift SDK 1.0.0](https://github.com/modelcontextprotocol/swift-sdk), [XcodeGen 2.49.1](https://github.com/yonaskolb/XcodeGen), [App Store Connect CLI 7.21.5](https://github.com/rorkai/App-Store-Connect-CLI)
