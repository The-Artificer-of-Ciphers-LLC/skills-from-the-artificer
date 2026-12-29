---
name: asc-app-create-ui
description: Create an App Store Connect app record through browser automation. Use when no public API exists for app creation and an agent must operate the New App form.
---

# asc app create (UI automation)

Use this skill to create a new App Store Connect app through the web UI.
This local automation is opt-in and requires a signed-in user.

## Preconditions
- A browser automation tool (Playwright, Cursor browser MCP, or equivalent) is available.
- The user is signed in to App Store Connect, or can complete login and two-factor authentication.
- The bundle ID is already registered in the Apple Developer portal.
- The required inputs are known:
  - App name (maximum 30 characters)
  - Bundle ID (must exist and not belong to another app)
  - SKU
  - Platform (iOS, macOS, tvOS, or visionOS)
  - Primary language
  - User access (Full Access or Limited Access)

## Safety Guardrails
- Do not export or store cookies.
- Use a visible browser session only.
- For standalone scripts, pause for final confirmation before you click Create.
- Do not retry the Create action automatically after a failure.

## Workflow

### 1. Preflight: register the bundle ID and verify no app exists
```bash
# Register the bundle ID via public API (if not already registered)
asc bundle-ids create --identifier "com.example.app" --name "My App" --platform IOS

# Confirm no app record exists yet
asc apps list --bundle-id "com.example.app" --output json
```

### 2. Open App Store Connect
Open `https://appstoreconnect.apple.com/apps` and verify that the user is signed in.

### 3. Open the New App form
The "New App" button (blue "+" icon) opens a dropdown menu, not a dialog.
- Click the "New App" button to open the dropdown menu.
- Click the "New App" menu item in the dropdown.
- Wait for the creation dialog to appear.

### 4. Fill required fields in order

#### Platform (checkboxes)
Platforms use checkboxes instead of radio buttons. Select one or more checkboxes for the target platforms (iOS, macOS, tvOS, visionOS).

#### Name (text input)
- Label: `Name`
- Maximum length: 30 characters

#### Primary Language (select or combobox)
- Label: `Primary Language`
- Use `select_option` or an equivalent action with the language label (for example, `"English (U.S.)"`).

#### Bundle ID (select or combobox)
- Label: `Bundle ID`
- This field is a `<select>` dropdown. Options load asynchronously after you select a platform.
- Wait until the dropdown finishes loading and no longer shows "Loading...".
- Select the option whose label matches both the name and identifier, such as `"My App - com.example.app"`.

#### SKU (text input)
- Label: `SKU`

#### User Access (radio buttons) -- REQUIRED
- This field is required. The Create button stays disabled until you select one option.
- Available options: `Limited Access` or `Full Access`.
- These controls are custom radio buttons with `<span>` overlays.
- Known issue: accessibility-based clicks can hit the overlay `<span>` and fail.
- Workaround: run `scrollIntoView` on the radio element first, then click the radio ref directly.

### 5. Click Create
- The "Create" button stays disabled until you fill all required fields and select User Access.
- After you click it, the button text changes to "Creating" during processing.
- Wait for navigation to the new app page (URL pattern: `/apps/<APP_ID>/...`).

### 6. Verify creation via API
```bash
asc apps view --id "APP_ID" --output json --pretty
# or
asc apps list --bundle-id "com.example.app" --output json
```

### 7. Hand off to post-create setup
```bash
asc app-setup info set --app "APP_ID" --primary-locale "en-US"
asc app-setup categories set --app "APP_ID" --primary GAMES
asc pricing availability create \
  --app "APP_ID" \
  --territory "USA,GBR" \
  --available true \
  --available-in-new-territories true
```

The `asc pricing availability create` command creates only the first availability record. Use `asc pricing availability edit` to change an existing record. If Apple rejects the first record through the public API, configure it under Pricing and Availability in App Store Connect.

## Known UI Automation Issues

### "New App" is a dropdown menu, not a direct action
The first click opens a menu with "New App" and "New App Bundle". Click the menu item, not only the button.

### User Access radio buttons have span overlays
Apple's custom radio buttons wrap `<input type="radio">` in styled `<span>` elements. Direct ref-based clicks can fail with "click target intercepted". To avoid this error:
1. Scroll the radio element into view with `scrollIntoView`.
2. Click the radio ref directly instead of using an offset or label click.

### Bundle ID dropdown loads asynchronously
After you select a platform, the Bundle ID dropdown shows "Loading..." and stays disabled. Wait until it becomes enabled and populated before you select an item.

### browser_fill may not trigger form validation
Apple's Ember.js forms use custom change handlers, so `browser_fill` (atomic set) may not trigger validation. If the Create button stays disabled after you fill all fields:
- Retype the value character by character in at least one text field.
- Or click the field, clear it, and type slowly.

## Failure Handling
- If you cannot locate a field or button, stop and ask the user for help.
- Capture a screenshot and report the last completed step.
- Do not retry the Create click automatically.
- On failure, ask the user to check the browser for validation errors such as red outlines or inline messages.

## Notes
- This skill is a workaround for a missing public API. Apple's documentation states:
  > "Don't use this API to create new apps; instead, create new apps on the App Store Connect website."
- The CLI also provides `asc web apps create`, which uses an Apple web session (`asc web auth login`) instead of a browser tool. Check `--help` first because it does not use public API coverage.
- UI selectors can change without notice. Prefer role, label, or text selectors over CSS selectors.
- Sign-in should be the only manual step. An agent can automate all other steps.
