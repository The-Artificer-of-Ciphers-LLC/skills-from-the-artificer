# PosterBoard boot rejection research (2026-10-26)

## Local evidence (VERIFIED)

- Environment: Xcode 27.1 (`27A9275`), macOS 27.0.1 (`26A434`), installed runtimes iOS 27.0 (`24A434`) and watchOS 27.0. Free disk space: 2.3Ti. CoreSimulator Devices directory: 15G across 15 devices. System `load1`: 12 to 20 at boot (`quiet.txt`), uptime 5d19h.
- Found 6 `PosterBoard-*.ips` reports in `~/Library/Logs/DiagnosticReports`: 10-25 13:00, 10-25 17:01, 10-26 02:33, 03:12, 03:46, and 10:41. All show `EXC_BREAKPOINT`/`SIGTRAP`, parent `launchd_sim`, and coalition matching simulator UDIDs (`4DE38443`, `85330DFD` x3, `5CEF7C7B`).
- Five of six reports (all except 10-25 17:01) crash in `+[NSURL(PosterFoundation) pf_posterPathInstanceURLForVersionsURL:version:].cold.1` called from `PBFPosterModelStoreCoordinator _accessQueue_configureFileSystemForNewContents:atPath:error:`, `addNewVersionWithContents`/`stageNewVersionWithContents`, and `PBFPosterExtensionDataStore _stateLock_ingestReloadedDescriptors...` (10:41) or `PBFPosterRoleCoordinator _ingestIncomingPosterConfiguration` (03:46). The `.cold` suffix marks a failure assertion while PosterBoard ingests a poster version at first boot. The same fault address (`0x1f856cc80`) across runs shows a deterministic code path. The 10-25 17:01 report crashes in `BSXPCServiceConnectionProxy invokeMethod` (XPC callout trap).
- Report 10:41:08 shows `procLaunch` at 10:41:02 and capture at 10:41:06. The process exited 4 s after launch with small `vmSummary`. No jetsam, `dyld`, or codesign signal appears in any report.
- Wrapper `/tmp/coincert-results-ios-0c3760cf-83794-1793025480-diag/settle.txt` records `load1=12.99` at boot, baseline PosterBoard `pid=-`, and `REJECT` at `+7s` with `status -5`. `repair.txt` shows the wrapper diagnosed, shut down, and erased `85330DFD`.
- The `simctl-diagnose-85330DFD` folder is empty (0 files), though `simctl-diagnose.log` exists. `~/Library/Logs/CoreSimulator/<UDID>/` does not exist for either UDID, and `CoreSimulator.log` contains no PosterBoard lines or `launchd_sim` throttling messages.
- `status -5`: `scripts/lib/ios-diag.sh:165-187` reads column 2 of `com.apple.PosterBoard` from `xcrun simctl spawn <UDID> launchctl list` (line 174). `launchctl` prints the last exit status, where `-5` equals `SIGTRAP`, matching the `.ips` reports. Any non-zero status triggers rejection (lines 174, 209-210). A `-` PID with baseline passes (lines 183-185).
- Conclusion: the check is not overly strict; it detects a real PosterBoard crash logged by macOS. The current window and baseline do not allow a `launchd` respawn that might succeed, and system load only shifts timing.

## Correlation

- **Load:** Failures occurred at 02:33, 03:12, and 03:46 (overnight) and at 10:41 (`load1` 13). Load is not proven to cause this deterministic assertion. Disk and memory are not involved.
- **Stale store:** Likely (the assertion occurs in poster model-store filesystem setup, and erase sometimes resolves it), but unverified. The wrapper erased the device data directory at 10:41:12 before anyone could inspect `Library`.

## Web (no authoritative source for this crash found)

- Anecdotal: [Apple Developer Forums 806908](https://developer.apple.com/forums/thread/806908) and [806225](https://developer.apple.com/forums/thread/806225) (Nov 2025, iOS 26.1 simulator). Reports describe `MercuryPosterExtension` crash loops and high `ReportCrash` CPU, and Apple DTS requested `simctl diagnose`. Replies disagree on 26.1.1 versus 26.2 beta, and some suggest setting a wallpaper. This uses a different symbol.
- [Apple Developer Forums 851886](https://developer.apple.com/forums/thread/851886) (Xcode 27.1 iPhone Duo "Data Migration Failed" on `bootstatus`; `FB25221101`): related first-boot data failure on a different device.
- [Apple Developer Forums 811259](https://developer.apple.com/forums/thread/811259) (iOS 26.x `launchd_sim` could not bind to session): different failure.
- [Apple Developer Forums 711121](https://developer.apple.com/forums/thread/711121) (2022 PosterBoard quit, old beta): irrelevant to iOS 27.
- CircleCI (`discuss.circleci.com/t/xcode-26-rc/54066`): reports ~10% iOS 26 simulator hangs with a 60s force-shutdown and reboot workaround (anecdotal).
- Release notes: searches across Xcode 26/27 release notes found nothing for `pf_posterPathInstanceURL`. We did not open the release note pages directly (unverified).

## Pasted advice, item by item

1. **Erase all / erase device:** Partially supported (`repair.txt` shows erase sometimes resolves it, matching anecdotal forum reports). `simctl erase all` is **unsafe** here because it wipes iPhone 18 Pro and 17e state once other sessions shut them down. Run `xcrun simctl erase <UDID>` only on our shut-down test device.
2. **Kill `CoreSimulatorService` / `Simulator`:** No source links this to the crash, and it is **unsafe**. It terminates other sessions' booted simulators (`18 Pro 28D8B2DE`, `17e 70BA6F3F`) and their tests. Do not run it.
3. **Switch runtime:** Not possible because only iOS 27.0 is installed. Downloading another runtime requires owner approval.
4. **Cold boot:** Valid and low-cost; the wrapper already boots from `Shutdown`. No Apple documentation indicates paused state matters.

Verdict: the pasted advice is generic and not specific to this crash.

## Recommendations (ranked)

1. **Scoped erase + retry:** Scoped erase and one retry already exist in repair. Add one additional retry before failing, and keep it UDID-scoped (high benefit, low risk). Edit the settle reject path and repair loop in `scripts/lib/ios-diag.sh`.
2. **Soften PosterBoard respawn:** On `status -5`, wait up to ~20s for `launchctl` PID `status 0` and verify stability. Do not reject immediately at `ios-diag.sh:208-210`. This helps only if PosterBoard recovers after crashing (unverified; inspect later PIDs in a failed run).
3. **Boot with `bootstatus -b`:** Run `simctl bootstatus <UDID> -b` after boot to wait for data migration and expose `status 3` (low risk).
4. **Serialize boots:** Wait on a lock file so only one session boots at a time. A quiet-load gate with threshold 13.5 already exists. Low benefit for a deterministic assertion.
5. **Golden clone:** Erase and boot one device once, set a wallpaper, shut it down, and run `simctl clone` per run. Likely avoids first-boot poster ingestion (unverified; moderate effort).
6. **Capture evidence on failure:** The `simctl diagnose` folder was empty. Copy the matching `~/Library/Logs/DiagnosticReports/PosterBoard-*.ips` file next to `settle.txt` (`ios-diag.sh:146-158` locates it). File Apple Feedback with the `.ips` file and symbol `pf_posterPathInstanceURLForVersionsURL`.

No documented Apple setting disables lock-screen or wallpaper ingestion.
