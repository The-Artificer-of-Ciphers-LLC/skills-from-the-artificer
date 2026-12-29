---
name: asc-subscription-localization
description: Bulk-localize display names of subscriptions and in-app purchases across all App Store locales with asc. Use this skill to set subscription or IAP names for every language without manual clicks in App Store Connect.
---

# asc subscription localization

Use this skill to bulk-create or bulk-update display names and descriptions across all App Store Connect locales. It supports subscriptions, subscription groups, and in-app purchases. This workflow replaces manual language-by-language entry in App Store Connect.

## Preconditions
- Configure authentication (`asc auth login` or `ASC_*` environment variables).
- Obtain your app ID (`ASC_APP_ID` or `--app`).
- Ensure that the subscription groups and subscriptions already exist.

## Agent Behavior

- Localizations belong to a version of the product or group, not to the product itself. Resolve the version ID first. Never pass a product, subscription, or group ID as `--version-id`.
- Always list existing localizations first to prevent duplicate creation errors.
- Skip locales that already have a localization. Create only missing locales.
- If the user provides a single display name, use that name for all locales.
- If the user provides translated names per locale, use the locale-specific name for each locale.
- A new subscription or in-app purchase locale requires a description of at least one character. If the user provides only names, ask for a description before you create missing locales. On updates, omit `--description` unless the user provides a new description. Subscription groups have no description.
- Use `--output table` for verification steps so the user can confirm results visually.
- Use `--output json` for intermediate automation steps.
- After bulk creation, always run the list command to verify completeness.
- Check text lengths first. Apple allows display names of 2 to 30 characters and in-app purchase descriptions of up to 45 characters.
- If an app has many subscriptions, process them sequentially per group to keep output readable.
- If a create call fails for a locale, log the locale and error, then continue with the remaining locales. After the batch completes, report all failures together so the user can resolve them.

## Supported App Store Locales

App Store Connect supports these locales for subscription and IAP localizations:

```
ar-SA, ca, cs, da, de-DE, el, en-AU, en-CA, en-GB, en-US,
es-ES, es-MX, fi, fr-CA, fr-FR, he, hi, hr, hu, id, it,
ja, ko, ms, nl-NL, no, pl, pt-BR, pt-PT, ro, ru, sk,
sv, th, tr, uk, vi, zh-Hans, zh-Hant
```

In March 2026, App Store Connect added app metadata in `bn-BD`, `gu-IN`, `kn-IN`, `ml-IN`, `mr-IN`, `or-IN`, `pa-IN`, `sl-SI`, `ta-IN`, `te-IN`, and `ur-PK`. Apple does not state whether subscriptions and in-app purchases accept these locales. Test one locale before you add them to a bulk run.

## Resolve the Version

List the editable version of each item:

```bash
asc subscriptions versions list --subscription-id "SUB_ID" --state PREPARE_FOR_SUBMISSION --paginate --output table
asc subscriptions groups versions list --group-id "GROUP_ID" --state PREPARE_FOR_SUBMISSION --paginate --output table
asc iap versions list --iap-id "IAP_ID" --state PREPARE_FOR_SUBMISSION --paginate --output table
```

- One match: use its ID as `VERSION_ID`.
- No match: create a version (`asc subscriptions versions create --subscription-id "SUB_ID"`, `asc subscriptions groups versions create --group-id "GROUP_ID"`, or `asc iap versions create --iap-id "IAP_ID"`).
- More than one match: stop and ask the user which version to use. You cannot delete versions, so never create a new version when in doubt.

## Workflow: Bulk-Localize a Subscription

### 1. Resolve IDs

```bash
# Find subscription groups
asc subscriptions groups list --app "APP_ID" --output table

# Find subscriptions within a group
asc subscriptions list --group-id "GROUP_ID" --output table
```

### 2. Check existing localizations

```bash
asc subscriptions versions localizations list --version-id "VERSION_ID" --paginate --output table
```

This command shows which locales already have a name. Create localizations only for missing locales.

### 3. Create localizations for all missing locales

For each locale that does not have a localization, run:

```bash
asc subscriptions versions localizations create \
  --version-id "VERSION_ID" \
  --locale "LOCALE" \
  --name "Display Name" \
  --description "Description"
```

For example, set "Monthly Pro" on every missing locale. Remove any locale that appeared in step 2 from the list. Then run one loop instead of 38 manual commands:

```bash
for LOCALE in ar-SA ca cs da de-DE el en-AU en-CA en-GB en-US es-ES es-MX fi fr-CA fr-FR he hi hr hu id it \
              ja ko ms nl-NL no pl pt-BR pt-PT ro ru sk sv th tr uk vi zh-Hans zh-Hant; do
  asc subscriptions versions localizations create --version-id "VERSION_ID" --locale "$LOCALE" \
    --name "Monthly Pro" --description "All Pro features" \
    || echo "FAILED: $LOCALE"
done
```

The loop reports each failed locale and continues. Collect the `FAILED:` lines for the final report.

When each locale has its own text, put all entries in one JSON file and import it. The import command creates missing locales, updates entries that differ, and deletes nothing:

```json
{
  "en-US": {"name": "Monthly Pro", "description": "All Pro features"},
  "de-DE": {"name": "Pro monatlich", "description": "Alle Pro-Funktionen"}
}
```

```bash
asc subscriptions versions localizations import --version-id "VERSION_ID" --file "./localizations.json" --dry-run
asc subscriptions versions localizations import --version-id "VERSION_ID" --file "./localizations.json" --confirm
```

`asc iap versions localizations import` uses the same fields. `asc subscriptions groups versions localizations import` uses `name` and `customAppName`.

### 4. Verify

```bash
asc subscriptions versions localizations list --version-id "VERSION_ID" --paginate --output table
```

## Workflow: Bulk-Localize a Subscription Group

Subscription groups also have a display name per locale. Users see this group name in the subscription management sheet.

### 1. Check existing group localizations

```bash
asc subscriptions groups versions localizations list --version-id "VERSION_ID" --paginate --output table
```

### 2. Create for missing locales

```bash
asc subscriptions groups versions localizations create \
  --version-id "VERSION_ID" \
  --locale "LOCALE" \
  --name "Group Display Name"
```

Optional: set a custom app name for the group:

```bash
asc subscriptions groups versions localizations create \
  --version-id "VERSION_ID" \
  --locale "LOCALE" \
  --name "Group Display Name" \
  --custom-app-name "My App"
```

### 3. Verify

```bash
asc subscriptions groups versions localizations list --version-id "VERSION_ID" --paginate --output table
```

## Workflow: Bulk-Localize an In-App Purchase

In-app purchases use separate localization commands with the same pattern.

### 1. Resolve IAP ID

```bash
asc iap list --app "APP_ID" --output table
```

### 2. Check existing localizations

```bash
asc iap versions localizations list --version-id "VERSION_ID" --paginate --output table
```

### 3. Create for missing locales

```bash
asc iap versions localizations create \
  --version-id "VERSION_ID" \
  --locale "LOCALE" \
  --name "Unlock All Features" \
  --description "Unlocks all premium features, for good"
```

### 4. Verify

```bash
asc iap versions localizations list --version-id "VERSION_ID" --paginate --output table
```

## Updating Existing Localizations

To change the display name for existing localizations, run the update command for the item type:

### Subscriptions
```bash
asc subscriptions versions localizations update --id "LOC_ID" --name "New Name"
```

### Subscription Groups
```bash
asc subscriptions groups versions localizations update --id "LOC_ID" --name "New Group Name"
```

### In-App Purchases
```bash
asc iap versions localizations update --localization-id "LOC_ID" --name "New Name"
```

To bulk-update localizations, list existing localizations first, extract the IDs, and then update each one.

## Bulk-Localize All Subscriptions in an App

For an app with multiple subscription groups and subscriptions, run this sequence:

```bash
# 1. List all groups
asc subscriptions groups list --app "APP_ID" --paginate

# 2. For each group, localize the group itself
#    (repeat group localization workflow above)

# 3. For each group, list subscriptions
asc subscriptions list --group-id "GROUP_ID" --paginate

# 4. For each subscription, localize it
#    (repeat subscription localization workflow above)
```

## Notes
- Users see subscription display names on the subscription management sheet and in purchase dialogs.
- Creating a localization for an existing locale fails. Always check existing localizations first.
- Apple provides no bulk endpoint. The `import` command also writes one locale at a time.
- Asc 5.0 removed the commands without `versions` (`asc subscriptions localizations`, `asc subscriptions groups localizations`, and `asc iap localizations`).
- New text goes through App Review with its version. Submit the text with the app version or as its own review item.
- Use `--paginate` on list commands to ensure that all existing localizations are returned.
- Use the `asc-id-resolver` skill if you have only app names instead of IDs.
