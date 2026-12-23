# Multi-locale screenshot capture

Companion to the `asc-shots-pipeline` skill: capturing the same plan across several locales, running
captures in parallel, and a full capture -> frame -> review -> upload example. Assumes the settings
file, plan and framing setup from `SKILL.md` already exist. The scripts run in zsh and in the bash
that ships with macOS.

## Contents

- [Multi-locale capture (optional)](#multi-locale-capture-optional)
- [Parallel execution for speed](#parallel-execution-for-speed)
- [Full multi-locale pipeline example](#full-multi-locale-pipeline-example)

## Multi-locale capture (optional)

Do not use `xcrun simctl launch ... -e AppleLanguages` for localization.
`-e` is an environment variable pattern and does not reliably switch app language.

For this pipeline, use simulator-wide locale defaults per UDID. This works with
`asc screenshots capture`, which relaunches the app internally.

```bash
# "locale:simulator UDID" pairs, one simulator per locale.
# (Create these simulators once with `xcrun simctl create`.)
SHOTS=(
  "en-US:UDID_EN_US"
  "de-DE:UDID_DE_DE"
  "fr-FR:UDID_FR_FR"
  "ja-JP:UDID_JA_JP"
)

set_simulator_locale() {
  local UDID="$1"
  local LOCALE="$2"            # e.g. de-DE
  local APP_LANG="${LOCALE%%-*}"   # de
  local APPLE_LOCALE="${LOCALE/-/_}" # de_DE

  xcrun simctl boot "$UDID" || true
  xcrun simctl spawn "$UDID" defaults write NSGlobalDomain AppleLanguages -array "$APP_LANG"
  xcrun simctl spawn "$UDID" defaults write NSGlobalDomain AppleLocale -string "$APPLE_LOCALE"
}

for PAIR in "${SHOTS[@]}"; do
  LOCALE="${PAIR%%:*}"
  UDID="${PAIR##*:}"
  echo "Capturing $LOCALE on $UDID..."
  set_simulator_locale "$UDID" "$LOCALE"

  xcrun simctl terminate "$UDID" "com.example.app" || true
  asc screenshots capture \
    --bundle-id "com.example.app" \
    --name "home" \
    --udid "$UDID" \
    --output-dir "./screenshots/raw/$LOCALE" \
    --output json
done
```

Add `--wait-for-label "LABEL"` to `asc screenshots capture` to wait for an accessibility label on the
target screen, so that the capture does not catch a launch or loading screen.

If you launch manually (outside `asc screenshots capture`), use app launch arguments:

```bash
xcrun simctl launch "$UDID" "com.example.app" -AppleLanguages "(de)" -AppleLocale "de_DE"
```

## Parallel execution for speed

Run one locale per simulator UDID in parallel:

```bash
#!/bin/zsh
# parallel-capture.sh

# "locale:simulator UDID" pairs, one simulator per locale.
SHOTS=(
  "en-US:UDID_EN_US"
  "de-DE:UDID_DE_DE"
  "fr-FR:UDID_FR_FR"
  "ja-JP:UDID_JA_JP"
)

capture_locale() {
  local LOCALE="$1"
  local UDID="$2"
  local APP_LANG="${LOCALE%%-*}"
  local APPLE_LOCALE="${LOCALE/-/_}"

  echo "Starting $LOCALE on $UDID"
  xcrun simctl boot "$UDID" || true
  xcrun simctl spawn "$UDID" defaults write NSGlobalDomain AppleLanguages -array "$APP_LANG"
  xcrun simctl spawn "$UDID" defaults write NSGlobalDomain AppleLocale -string "$APPLE_LOCALE"
  xcrun simctl terminate "$UDID" "com.example.app" || true

  asc screenshots capture \
    --bundle-id "com.example.app" \
    --name "home" \
    --udid "$UDID" \
    --output-dir "./screenshots/raw/$LOCALE" \
    --output json

  echo "Completed $LOCALE"
}

for PAIR in "${SHOTS[@]}"; do
  capture_locale "${PAIR%%:*}" "${PAIR##*:}" &
done

wait
echo "All captures done. Now framing..."
```

Or use `xargs` with `locale:udid` pairs:

```bash
printf "%s\n" \
  "en-US:UDID_EN_US" \
  "de-DE:UDID_DE_DE" \
  "fr-FR:UDID_FR_FR" \
  "ja-JP:UDID_JA_JP" | xargs -n 1 -P 4 zsh -c '
    PAIR="$1"
    LOCALE="${PAIR%%:*}"
    UDID="${PAIR##*:}"
    APP_LANG="${LOCALE%%-*}"
    APPLE_LOCALE="${LOCALE/-/_}"
    xcrun simctl boot "$UDID" || true
    xcrun simctl spawn "$UDID" defaults write NSGlobalDomain AppleLanguages -array "$APP_LANG"
    xcrun simctl spawn "$UDID" defaults write NSGlobalDomain AppleLocale -string "$APPLE_LOCALE"
    xcrun simctl terminate "$UDID" "com.example.app" || true
    asc screenshots capture --bundle-id "com.example.app" --name "home" --udid "$UDID" --output-dir "./screenshots/raw/$LOCALE" --output json
  ' zsh
```

## Full multi-locale pipeline example

```bash
#!/bin/zsh
# full-pipeline-multi-locale.sh

# "locale:simulator UDID" pairs, one simulator per locale.
SHOTS=(
  "en-US:UDID_EN_US"
  "de-DE:UDID_DE_DE"
  "fr-FR:UDID_FR_FR"
  "es-ES:UDID_ES_ES"
  "ja-JP:UDID_JA_JP"
)

DEVICE="iphone-air"
RAW_DIR="./screenshots/raw"
FRAMED_DIR="./screenshots/framed"

# Step 1: Parallel capture with per-simulator locale defaults
for PAIR in "${SHOTS[@]}"; do
  (
    LOCALE="${PAIR%%:*}"
    UDID="${PAIR##*:}"
    APP_LANG="${LOCALE%%-*}"
    APPLE_LOCALE="${LOCALE/-/_}"

    xcrun simctl boot "$UDID" || true
    xcrun simctl spawn "$UDID" defaults write NSGlobalDomain AppleLanguages -array "$APP_LANG"
    xcrun simctl spawn "$UDID" defaults write NSGlobalDomain AppleLocale -string "$APPLE_LOCALE"
    xcrun simctl terminate "$UDID" "com.example.app" || true

    asc screenshots capture \
      --bundle-id "com.example.app" \
      --name "home" \
      --udid "$UDID" \
      --output-dir "$RAW_DIR/$LOCALE" \
      --output json
    echo "Captured $LOCALE"
  ) &
done
wait

# Step 2: Parallel framing
for PAIR in "${SHOTS[@]}"; do
  (
    LOCALE="${PAIR%%:*}"
    asc screenshots frame \
      --input "$RAW_DIR/$LOCALE/home.png" \
      --output-dir "$FRAMED_DIR/$LOCALE" \
      --device "$DEVICE" \
      --output json
    echo "Framed $LOCALE"
  ) &
done
wait

# Step 3: Generate review (single run, aggregates all locales)
asc screenshots review-generate \
  --framed-dir "$FRAMED_DIR" \
  --output-dir "./screenshots/review"

# Step 4: Upload (run per locale if needed)
for PAIR in "${SHOTS[@]}"; do
  LOCALE="${PAIR%%:*}"
  asc screenshots upload \
    --version-localization "LOC_ID_FOR_$LOCALE" \
    --path "$FRAMED_DIR/$LOCALE" \
    --device-type "IPHONE_69" \
    --output json
done
```
