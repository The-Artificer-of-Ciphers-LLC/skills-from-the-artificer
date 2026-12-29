---
name: ios-simulator-boot-health
description: >-
  Diagnose and resolve iOS simulator boot failures on the shared Mac when running scripts/test-ios.sh, including "PosterBoard status -5", exit 77 (no healthy simulator), settle-gate REJECT, and shards that run zero tests. Use before re-running, erasing, or shutting down any simulator, and before judging whether a test run passed.
---

# iOS simulator boot health (shared Mac)

Other sessions share this Mac. Our session owns only two simulators: **iPhone 17** (`85330DFD-25C3-402F-A529-36CA09154BC1`) and **iPhone 18 Pro Max** (`5CEF7C7B-7E33-40F7-B5D8-4736CD14222F`). Another session owns iPhone 18 Pro and iPhone 17e, and we avoid iPhone Air. Alternate between our two simulators on each run (`rotate-ios-simulators`).

## What the failure is

The `PosterBoard status -5` message in `<results>-diag/settle.txt` comes from `coincert_diag_settle_sample` in `scripts/lib/ios-diag.sh`. That function reads column 2 of `launchctl list` for `com.apple.PosterBoard` inside the simulator. A negative status indicates termination by that signal, and `-5` means `SIGTRAP`.

This status indicates a real crash, not an overly strict check. macOS wrote six `PosterBoard-*.ips` crash reports on 10-25 and 10-26. Five reports crash in `+[NSURL(PosterFoundation) pf_posterPathInstanceURLForVersionsURL:version:]`, which is an assertion during first-boot poster ingestion. No jetsam, memory, or disk signal appears. The root cause remains unconfirmed, though a stale poster store is likely. See `references/posterboard-research.md` for full evidence.

## Exclude Xcode 27 causes first

These symptoms appear as boot, discovery, or clone failures and are unrelated to the PosterBoard crash:

- **No simulators found after installing Xcode 27.3:** Xcode 27.3 verifies runtime protection. `/Library`, `/Library/Developer`, and `/Library/Developer/CoreSimulator` must have owner `root:wheel` and mode `755` (check with `ls -ld`). Accounts in the `daemon` group saw this same symptom before 27.3. Because changing permissions affects all sessions, ask the owner first.
- **A device shuts down unexpectedly:** Xcode 27.3 can fail when a runtime mounts first as a disk image and later as a cryptex. Boot the device again; this is not a rejection.
- **`simctl clone` fails on a 27.2 runtime:** A known permissions bug causes this failure. Delete `*.sb-????????-??????` files in the source device's `data` folder (only on our devices), then retry cloning.
- **`xcrun simctl reboot <UDID>` (Xcode 27):** This command restarts one device without shutting it down first. The settle check still runs afterward.

## Run it this way

```
COINCERT_SIM_PINNED_ERASE=1 COINCERT_SIM_UDID=<ours> COINCERT_SIM_NAME=<name> \
COINCERT_DERIVED_DATA=/private/tmp/claude-501/derived-X scripts/test-ios.sh ...
```

- Run only one `test-ios.sh` command at a time, and never edit source files during a build.
- With `COINCERT_SIM_PINNED_ERASE=1`, a pinned device receives **two** boot attempts (`coincert_sim_try_budget`): reject, scoped `simctl erase <that UDID>`, and one retry. Without it, a pinned device receives one attempt and no erase.
- On rejection, the diag folder records matching `PosterBoard-*.ips` files and `poster-watch` lines in `settle.txt`. Those lines log the PosterBoard PID and status for ~20 s after rejection (`COINCERT_SIM_POSTER_WATCH=0` disables this). These logs only observe behavior; the gate still rejects the device.

## Judge a run only by its log and xcresult

Never judge a run by the exit status of a background task. A command ending in `echo` exits 0 even after a failed boot. A run passes only when all of these conditions hold:

- The `Test run with N tests ... passed` line is present.
- One `TEST EXECUTE SUCCEEDED` line appears.
- Zero relaunch lines appear.
- The console test count equals the xcresult total.
- The log explains every skipped test.

Rationale: four whole-shard attempts once ran zero tests while returning exit status 0.

## Safe and unsafe actions

- **Safe:** Run `simctl shutdown <one UDID>` or `simctl erase <one UDID>` on a device our run booted, read `~/Library/Logs/DiagnosticReports`, or run `simctl diagnose --udid`.
- **Unsafe (never run):** `simctl erase all`, `killall Simulator`, `killall com.apple.CoreSimulator.CoreSimulatorService` (terminates other sessions' booted simulators), or modifying any simulator our run did not boot.
- Clean up (shut down, or erase if it fails to boot) only the devices our run used.

## Open items

- Whether PosterBoard recovers after `SIGTRAP` remains **unverified**; we kept the strict rejection rule. Read the `poster-watch` lines on the next failure before relaxing the gate (research recommendation 2).
- The crash occurred on Xcode 27.1 with the iOS 27.0 runtime. Release notes up to Xcode and iOS 27.3 do not mention PosterBoard, so newer-runtime fixes remain **unverified**. Record the runtime version on the next rejection.
- Unimplemented options: golden `simctl clone` (recommendation 5, unverified benefit, affected by the 27.2 clone bug) and boot lock (recommendation 4, low benefit). The script already uses `bootstatus -b`.
- File an Apple Feedback report with the `.ips` file and symbol `pf_posterPathInstanceURLForVersionsURL`.
- A pinned and recently erased device enters the recreate path in `ios-repair.sh`, which deletes the device and invalidates the pin.
