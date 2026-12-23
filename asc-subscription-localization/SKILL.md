---
name: asc-subscription-localization
description: Bulk-localize subscription and in-app purchase display names across all App Store locales using asc. Use when you want to fill in subscription/IAP names for every language without clicking through App Store Connect manually.
---

# asc subscription localization

Use this skill to bulk-create or bulk-update display names (and descriptions) for subscriptions, subscription groups, and in-app purchases across all App Store Connect locales. This eliminates the tedious manual process of clicking through each language in App Store Connect to set the same display name.

## Preconditions
- Auth configured (`asc auth login` or `ASC_*` env vars).
- Know your app ID (`ASC_APP_ID` or `--app`).
- Subscription groups and subscriptions already exist.

## Agent Behavior

- Localizations belong to a version of the product or group, not to the product itself. Resolve the version ID first (see below), and never pass a product, subscription or group ID as `--version-id`.
- Always list existing localizations first to avoid duplicate creation errors.
- Skip locales that already have a localization; only create missing ones.
- When the user provides a single display name, use it for all locales (same name everywhere).
- When the user provides translated names per locale, use the locale-specific name for each.
- A new subscription or in-app purchase locale needs a description of at least one character. If the user gave only names, ask for a description before creating missing locales. On updates, omit `--description` unless the user gave a new one. Groups have no description.
- Use `--output table` for verification steps so the user can visually confirm.
- Use `--output json` for intermediate automation steps.
- After bulk creation, always run the list command to verify completeness.
- Check lengths first. Apple's reference allows display names of 2 to 30 characters and in-app purchase descriptions of up to 45.
- For apps with many subscriptions, process them sequentially per group to keep output readable.
- If a create call fails for a locale, log the locale and error, then continue with the remaining locales. After the batch completes, report all failures together so the user can address them.

## Supported App Store Locales

These are the locales supported by App Store Connect for subscription and IAP localizations:

```
ar-SA, ca, cs, da, de-DE, el, en-AU, en-CA, en-GB, en-US,
es-ES, es-MX, fi, fr-CA, fr-FR, he, hi, hr, hu, id, it,
ja, ko, ms, nl-NL, no, pl, pt-BR, pt-PT, ro, ru, sk,
sv, th, tr, uk, vi, zh-Hans, zh-Hant
```

In March 2026 App Store Connect added app metadata in bn-BD, gu-IN, kn-IN, ml-IN, mr-IN, or-IN, pa-IN, sl-SI, ta-IN, te-IN and ur-PK. Apple does not say whether subscriptions and in-app purchases take them, so try one locale before adding them to a bulk run.

## Resolve the Version

List the editable version of each item:

```bash
asc subscriptions versions list --subscription-id "SUB_ID" --state PREPARE_FOR_SUBMISSION --paginate --output table
asc subscriptions groups versions list --group-id "GROUP_ID" --state PREPARE_FOR_SUBMISSION --paginate --output table
asc iap versions list --iap-id "IAP_ID" --state PREPARE_FOR_SUBMISSION --paginate --output table
```

- One match: use its ID as `VERSION_ID`.
- No match: create a version (`asc subscriptions versions create --subscription-id "SUB_ID"`, `asc subscriptions groups versions create --group-id "GROUP_ID"` or `asc iap versions create --iap-id "IAP_ID"`).
- More than one: stop and ask which. Versions cannot be deleted, so never create one to get out of a doubt.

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

This shows which locales already have a name set. Only create localizations for missing locales.

### 3. Create localizations for all missing locales

For each locale that does not already have a localization, run:

```bash
asc subscriptions versions localizations create \
  --version-id "VERSION_ID" \
  --locale "LOCALE" \
  --name "Display Name" \
  --description "Description"
```

For example, to set "Monthly Pro" on every locale that is still missing. Remove from the list any
locale that already appeared in step 2, then run one loop instead of 38 hand-typed commands:

```bash
for LOCALE in ar-SA ca cs da de-DE el en-AU en-CA en-GB en-US es-ES es-MX fi fr-CA fr-FR he hi hr hu id it \
              ja ko ms nl-NL no pl pt-BR pt-PT ro ru sk sv th tr uk vi zh-Hans zh-Hant; do
  asc subscriptions versions localizations create --version-id "VERSION_ID" --locale "$LOCALE" \
    --name "Monthly Pro" --description "All Pro features" \
    || echo "FAILED: $LOCALE"
done
```

A failed locale is reported and the loop continues; collect the `FAILED:` lines for the final report.

When each locale has its own text, put them all in one JSON file and import it. Import creates missing locales, updates those that differ and deletes nothing:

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

`asc iap versions localizations import` takes the same fields. `asc subscriptions groups versions localizations import` takes `name` and `customAppName`.

### 4. Verify

```bash
asc subscriptions versions localizations list --version-id "VERSION_ID" --paginate --output table
```

## Workflow: Bulk-Localize a Subscription Group

Subscription groups also have their own display name per locale (this is the "group name" shown to users in the subscription management sheet).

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

IAPs have their own localization commands with the same pattern.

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

To change the display name for existing localizations:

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

To bulk-update, list existing localizations first, extract the IDs, then update each one.

## Bulk-Localize All Subscriptions in an App

For a full app with multiple subscription groups and subscriptions:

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
- Subscription display names are what users see on the subscription management sheet and in purchase dialogs.
- Creating a localization for a locale that already exists will fail; always check first.
- Apple has no bulk endpoint; `import` also writes one locale at a time.
- The commands without `versions` (`asc subscriptions localizations`, `asc subscriptions groups localizations`, `asc iap localizations`) were removed in asc 5.0.
- New text goes through App Review with its version. Submit it with the app version or as its own review item.
- Use `--paginate` on list commands to ensure all existing localizations are returned.
- Use the `asc-id-resolver` skill if you only have app names instead of IDs.
