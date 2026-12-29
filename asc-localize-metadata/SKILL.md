---
name: asc-localize-metadata
description: Translate and sync App Store metadata (description, keywords, whatsNew, and subtitle) to multiple languages with LLM translation and the asc CLI. Use when a user asks to localize an App Store listing, translate app descriptions, or add languages to App Store Connect.
---

# asc localize metadata

Use this skill to download App Store metadata, translate it with an LLM, and upload the translations.

## Command discovery and output conventions

- Always verify flags with `--help` for your installed `asc` version:
  - `asc localizations --help`
  - `asc localizations download --help`
  - `asc localizations upload --help`
  - `asc apps info edit --help`
- Prefer explicit long flags (`--app`, `--version`, `--version-id`, `--type`, `--app-info`).
- Output defaults to a table in a terminal and JSON in a pipe or CI. Pass `--output json` when parsing and `--output table` for human verification.
- Prefer deterministic ID-based operations. Do not pick the first row with `head -1` unless the user explicitly agrees.

## Preconditions
- Authentication is configured (`asc auth login` or `ASC_*` environment variables).
- You know the app ID (run `asc apps list` to find it).
- At least one locale (typically `en-US`) already has metadata in App Store Connect.

## Agent Behavior

1. **Always start by reading the source locale.** Never translate from memory or assumptions.
2. **Check existing localizations first.** Do not overwrite existing translations unless the user asks to update them.
3. **Keep version and app-info fields separate.** Version fields use `--version "VERSION_ID"`; subtitle, name, and privacy fields use `--app ... --type app-info`.
4. **Prefer deterministic IDs.** Do not select IDs with `head -1` unless requested; use `--output table` or `asc-id-resolver`.
5. **Validate character limits before upload.** Count characters for each field. If a field exceeds its limit, re-translate it shorter.
6. **Research keywords instead of translating literally:** choose search terms that local users enter in the App Store.
7. **Show translations before upload.** Present a summary table of all fields and locales for approval. Do not upload without confirmation.
8. **Process one locale at a time** when translating many languages to simplify review and error detection.
9. **Continue after single-locale upload failures.** Log the error, continue with the remaining locales, and report all failures at the end.
10. **Show a diff before updating existing localizations.** Download the current text, show the diff, obtain approval, and then upload.

## Supported Locales

App Store Connect supports these locales for version and app-info localizations:
```
ar-SA, bn-BD, ca, cs, da, de-DE, el, en-AU, en-CA, en-GB,
en-US, es-ES, es-MX, fi, fr-CA, fr-FR, gu-IN, he, hi, hr,
hu, id, it, ja, kn-IN, ko, ml-IN, mr-IN, ms, nl-NL, no,
or-IN, pa-IN, pl, pt-BR, pt-PT, ro, ru, sk, sl-SI, sv,
ta-IN, te-IN, th, tr, uk, ur-PK, vi, zh-Hans, zh-Hant
```

## Two Types of Metadata

### Version Localizations (per-release)
Fields: `description`, `keywords`, `whatsNew`, `supportUrl`, `marketingUrl`, `promotionalText`

### App Info Localizations (app-level, persistent)
Fields: `name`, `subtitle`, `privacyPolicyUrl`, `privacyChoicesUrl`, `privacyPolicyText`

## Character Limits (enforce before upload)

| Field | Limit |
|-------|-------|
| Name | 30 |
| Subtitle | 30 |
| Keywords | 100 (comma-separated) |
| Description | 4000 |
| `whatsNew` | 4000 |
| Promotional Text | 170 |

**Keywords:** Apple's reference sets the limit at 100 bytes, while `asc` counts characters. In non-Latin scripts, one character takes 2 to 4 bytes, so keep the byte count under 100 if App Store Connect rejects a keyword list.

**Always verify** that translated text fits within limits before you upload. If a translation exceeds the limit, shorten it instead of truncating mid-sentence.

## Workflow

### Step 1: Resolve IDs

```bash
# Find app ID
asc apps list --output table

# Find latest version ID
asc versions list --app "APP_ID" --state READY_FOR_DISTRIBUTION --output table
# or for editable version:
asc versions list --app "APP_ID" --state PREPARE_FOR_SUBMISSION --output table

# Find app info ID (for app-level fields like name/subtitle)
asc apps info list --app "APP_ID" --output table
```

Notes:
- Version-localization fields (`description`, `keywords`, `whatsNew`, etc.) belong to a specific version.
- App-info fields (`name`, `subtitle`, and privacy URLs or text) belong to the app level and use `--type app-info`.
- If you have only names (app name or version string), use `asc-id-resolver` to find IDs deterministically.

### Step 2: Download source locale

```bash
# Download version localizations to local .strings files
# (description, keywords, whatsNew, promotionalText, supportUrl, marketingUrl, ...)
asc localizations download --version "VERSION_ID" --path "./localizations"

# Download app-info localizations to local .strings files
# (name, subtitle, privacyPolicyUrl, privacyChoicesUrl, privacyPolicyText, ...)
asc localizations download --app "APP_ID" --type app-info --app-info "APP_INFO_ID" --path "./app-info-localizations"
```

These commands create files such as `./localizations/en-US.strings` and `./app-info-localizations/en-US.strings`. If download is unavailable, list fields individually:

```bash
# List version localizations to see existing locales and their content
asc localizations list --version "VERSION_ID" --output table
```

### Step 3: Translate with LLM

Translate the source text for each target locale and follow these rules:

#### Translation Guidelines
- **Tone and Register**: Always use formal, polite language. Use formal "you" forms when a language distinguishes register (for example, Russian «вы», German «Sie», and French «vous»). App Store descriptions are professional marketing copy; never use casual or informal register.
- **description**: Translate naturally and adapt the tone to the local market. Keep line breaks, bullet points, and emoji, and stay within 4000 characters.
- **keywords**: Do not translate literally. Research local search terms and separate them with commas. Stay within 100 characters. Omit duplicates and the app name.
- **whatsNew**: Translate release notes concisely within 4000 characters.
- **promotionalText**: Translate the marketing hook within 170 characters. You can update this field without a new version.
- **subtitle**: Translate or adapt the tagline within 30 characters.
- **name**: Keep the original app name unless the user explicitly asks to translate it. Stay within 30 characters.

#### LLM Translation Prompt Template

Use this prompt template for each target locale:

```
Translate the following App Store metadata from {source_locale} to {target_locale}.

Rules:
- description: Natural, fluent translation. Preserve formatting (line breaks, bullets, emoji). Max 4000 chars.
- keywords: Do NOT literally translate. Choose keywords native speakers would search for in the App Store. Comma-separated, max 100 chars total. Do not include the app name.
- whatsNew: Translate release notes naturally. Max 4000 chars.
- promotionalText: Translate marketing tagline. Max 170 chars.
- subtitle: Adapt tagline creatively to fit 30 chars max.
- name: Keep the original app name unless explicitly requested to translate it. Max 30 chars.
- Use formal, polite language and formal "you" forms (Russian: вы, German: Sie, French: vous, Spanish: usted, Dutch: u, etc.). App Store copy is professional marketing — never use informal register.
- Respect cultural context. A playful tone in English may need adjustment for formal markets (e.g., ja, de-DE).

Source ({source_locale}):
description: """
{description}
"""

keywords: {keywords}

whatsNew: """
{whatsNew}
"""

promotionalText: {promotionalText}

name: {name}

subtitle: {subtitle}
```

### Step 4: Upload translations

#### Option A: Via .strings files (bulk)

Create one `.strings` file per locale in the target directory.

Version localization example:

```
// nl-NL.strings
"description" = "Je app-beschrijving hier";
"keywords" = "wiskunde,kinderen,tafels,leren";
"whatsNew" = "Bugfixes en verbeteringen";
"promotionalText" = "Leer de tafels van vermenigvuldiging!";
```

Then upload version localizations:
```bash
asc localizations upload --version "VERSION_ID" --path "./localizations"
```

App-info localization example:

```
// nl-NL.strings
"subtitle" = "Leer tafels spelenderwijs";
```

Then upload app-info localizations:
```bash
asc localizations upload --app "APP_ID" --type app-info --app-info "APP_INFO_ID" --path "./app-info-localizations"
```

#### Option B: Via individual commands (fine control)

```bash
# Version localization fields (fine control).
# Prefer passing the explicit version ID for determinism.
asc apps info edit --app "APP_ID" --version-id "VERSION_ID" --locale "nl-NL" \
  --description "Je beschrijving..." \
  --keywords "wiskunde,kinderen,tafels" \
  --whats-new "Bugfixes en verbeteringen"
```

For app-level fields:
```bash
# Subtitle/name (app-info localization) is managed via app-info localizations.
# Use the app-info localization .strings + upload flow.
#
# 1) Edit: ./app-info-localizations/nl-NL.strings
# "subtitle" = "Leer tafels spelenderwijs";
#
# 2) Upload:
asc localizations upload --app "APP_ID" --type app-info --app-info "APP_INFO_ID" --path "./app-info-localizations"
```

### Step 5: Verify

```bash
# Check all locales are present
asc localizations list --version "VERSION_ID" --output table

# Check app info localizations
asc localizations list --app "APP_ID" --type app-info --app-info "APP_INFO_ID" --output table
```

## Full Example: Add nl-NL and ru to Roxy Math

```bash
# 1) Resolve IDs deterministically (do not auto-pick the "first" row)
# If you only have names, use asc-id-resolver skill.
asc apps list --output table
APP_ID="APP_ID_HERE"

asc versions list --app "$APP_ID" --state PREPARE_FOR_SUBMISSION --output table
VERSION_ID="VERSION_ID_HERE"

asc apps info list --app "$APP_ID" --output table
APP_INFO_ID="APP_INFO_ID_HERE"

# 2) Download English source (or your chosen source locale)
asc localizations download --version "$VERSION_ID" --path "./localizations"
asc localizations download --app "$APP_ID" --type app-info --app-info "$APP_INFO_ID" --path "./app-info-localizations"

# 3) Read en-US.strings, translate to nl-NL and ru (LLM step)

# 4) Write nl-NL.strings and ru.strings to:
#    - ./localizations/ (version localization fields)
#    - ./app-info-localizations/ (subtitle/name/privacy fields)

# 5) Upload all
asc localizations upload --version "$VERSION_ID" --path "./localizations"
asc localizations upload --app "$APP_ID" --type app-info --app-info "$APP_INFO_ID" --path "./app-info-localizations"

# 6) Verify
asc localizations list --version "$VERSION_ID" --output table
asc localizations list --app "$APP_ID" --type app-info --app-info "$APP_INFO_ID" --output table
```

## Notes
- Version localizations belong to a specific version. If the version does not exist, create it first.
- You can update `promotionalText` at any time without a new version submission.
- `whatsNew` applies only to app updates, not to the first version.
- Use the `asc-id-resolver` skill if you have app or version names instead of IDs.
- Use the `asc-metadata-sync` skill for non-translation metadata operations.
- For subscription or IAP display name localization, use the `asc-subscription-localization` skill instead.
