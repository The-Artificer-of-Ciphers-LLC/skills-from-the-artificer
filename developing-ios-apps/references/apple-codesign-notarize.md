# Apple Code Signing and Notarization Guide

This guide covers macOS desktop apps (Electron or native) distributed outside the App Store. Without signing and notarization, users see "Apple cannot check this app for malicious software."

---

## Contents

- [Prerequisites](#prerequisites)
- [Step 1: Create Developer ID Application Certificate](#step-1-create-developer-id-application-certificate)
- [Step 2: Export P12 (for CI)](#step-2-export-p12-for-ci)
- [Step 3: Create App Store Connect API Key (for notarization)](#step-3-create-app-store-connect-api-key-for-notarization)
- [Step 4: Configure GitHub Secrets](#step-4-configure-github-secrets)
- [Step 5: Electron Forge Configuration](#step-5-electron-forge-configuration)
- [Step 6: GitHub Actions Workflow](#step-6-github-actions-workflow)
- [Fail-Fast Three-Layer Defense](#fail-fast-three-layer-defense)
- [Troubleshooting](#troubleshooting)
- [Local Verification (without notarization)](#local-verification-without-notarization)

## Prerequisites

- Apple Developer Program (\$99/year)
- Record your **Team ID** from `developer.apple.com` under Account and Membership Details.

---

## Step 1: Create Developer ID Application Certificate

> **Developer ID Application** = distribution outside the App Store (DMG/ZIP).
> **Mac App Distribution** = App Store only.

### 1a. Generate CSR

Open Keychain Access, select Certificate Assistant, and click **Request a Certificate from a Certificate Authority**:

| Field | Value |
|-------|-------|
| User Email Address | Apple Developer email |
| Common Name | Anything (Apple overrides this) |
| CA Email Address | Leave empty |
| Request is | **Saved to disk** |

### 1b. Request Certificate

1. Go to [developer.apple.com/account/resources/certificates/add](https://developer.apple.com/account/resources/certificates/add).
2. Select **Developer ID Application**.
3. Choose **G2 Sub-CA (Xcode 11.4.1 or later)**, not Previous Sub-CA. The previous authority expires on February 1, 2027, and its certificates stop working that day. Installers (`.pkg`) signed with one no longer install. G2 certificates are valid for one year, so renew them yearly and update the P12 in CI.
4. Upload the CSR and download the `.cer` file.

### 1c. Install to Keychain

Double-click the `.cer` file and choose the **`login` keychain**. If you choose iCloud or System, macOS returns Error -25294 because the private key is not in the same keychain.

### 1d. Verify

```bash
security find-identity -v -p codesigning | grep "Developer ID Application"
```

---

## Step 2: Export P12 (for CI)

1. In Keychain Access, open My Certificates and locate `Developer ID Application: ...`.
2. Right-click the certificate, select Export, choose `.p12` format, and set a strong password.
3. Convert the `.p12` file to base64:

```bash
base64 -i ~/Desktop/codesign.p12 | pbcopy
```

---

## Step 3: Create App Store Connect API Key (for notarization)

> An API Key avoids 2FA prompts in CI and is Apple's recommended approach for automation.

1. Go to [appstoreconnect.apple.com/access/integrations/api](https://appstoreconnect.apple.com/access/integrations/api).
2. Generate an API Key with **Developer** access.
3. Download the `.p8` file (available one time only).
4. Record the **Key ID** (10 characters) and **Issuer ID** (UUID).

```bash
base64 -i ~/Downloads/AuthKey_KEYID.p8 | pbcopy
```

---

## Step 4: Configure GitHub Secrets

**5 secrets are required**, and the secret names must match the workflow references:

| Secret | Source |
|--------|--------|
| `MACOS_CERT_P12` | Step 2 base64 |
| `MACOS_CERT_PASSWORD` | Step 2 password |
| `APPLE_API_KEY` | Step 3 `.p8` base64 |
| `APPLE_API_KEY_ID` | Step 3 Key ID |
| `APPLE_API_ISSUER` | Step 3 Issuer ID |

> **`APPLE_TEAM_ID` is not required and must not be passed.** `@electron/notarize` v2.5.0 `isNotaryToolPasswordCredentials()` checks `teamId !== undefined`. If you pass `teamId` with API key credentials, it triggers: "Cannot use password credentials, API key credentials and keychain credentials at once." `notarytool` infers the team from the API key automatically.

### Setting secrets via gh CLI

```bash
# Short values
gh secret set MACOS_CERT_PASSWORD --body 'your-password' --repo owner/repo
gh secret set APPLE_API_KEY_ID --body 'KEYIDHERE' --repo owner/repo
gh secret set APPLE_API_ISSUER --body 'uuid-here' --repo owner/repo

# Long base64 values — use temp file to avoid zsh glob expansion errors
printf '%s' '<base64>' > /tmp/p12.txt
gh secret set MACOS_CERT_P12 < /tmp/p12.txt --repo owner/repo && rm /tmp/p12.txt

printf '%s' '<base64>' > /tmp/apikey.txt
gh secret set APPLE_API_KEY < /tmp/apikey.txt --repo owner/repo && rm /tmp/apikey.txt
```

> **Dual-repo architecture**: If you use a private dev repo and a public release repo, set secrets on both repos separately.

### Verify

```bash
gh secret list --repo owner/repo
```

---

## Step 5: Electron Forge Configuration

### osxSign (signing)

```typescript
const SHOULD_CODESIGN = process.env.FLOWZERO_CODESIGN === '1';
const SHOULD_NOTARIZE = process.env.FLOWZERO_NOTARIZE === '1';
const CODESIGN_IDENTITY = process.env.CODESIGN_IDENTITY || 'Developer ID Application';

// In packagerConfig:
...(SHOULD_CODESIGN ? {
  osxSign: {
    identity: CODESIGN_IDENTITY,
    hardenedRuntime: true,
    entitlements: 'entitlements.mac.plist',
    entitlementsInherit: 'entitlements.mac.plist',
    // CRITICAL: @electron/packager defaults continueOnError to true,
    // which silently swallows ALL signing failures and falls back to adhoc.
    continueOnError: false,
    // Skip non-binary files in large embedded runtimes (e.g. Python).
    // Without this, osx-sign traverses 50k+ files → EMFILE errors.
    // Native .so/.dylib/.node binaries are still signed.
    ignore: (filePath: string) => {
      if (!filePath.includes('python-runtime')) return false;
      if (/\.(so|dylib|node)$/.test(filePath)) return false;
      return true;
    },
    // CI: apple-actions/import-codesign-certs@v7 imports to signing_temp.keychain,
    // but @electron/osx-sign searches system keychain by default.
    ...(process.env.MACOS_SIGNING_KEYCHAIN
      ? { keychain: process.env.MACOS_SIGNING_KEYCHAIN }
      : {}),
  },
} : {}),
```

### osxNotarize (notarization)

```typescript
...(SHOULD_NOTARIZE ? {
  osxNotarize: {
    tool: 'notarytool',
    appleApiKey: process.env.APPLE_API_KEY_PATH,
    appleApiKeyId: process.env.APPLE_API_KEY_ID,
    appleApiIssuer: process.env.APPLE_API_ISSUER,
    // NOTE: Do NOT pass teamId. See Step 4 explanation above.
  },
} : {}),
```

### postPackage Fail-Fast Verification

Add `codesign --verify --deep --strict` and adhoc detection to the `postPackage` hook:

```typescript
import { execSync } from 'child_process';

// In postPackage hook:
if (SHOULD_CODESIGN && process.platform === 'darwin') {
  const appDir = fs.readdirSync(buildPath).find(e => e.endsWith('.app'));
  if (!appDir) throw new Error('CODESIGN FAIL-FAST: No .app bundle found');
  const appPath = path.join(buildPath, appDir);

  // 1. Verify signature is valid
  try {
    execSync(`codesign --verify --deep --strict "${appPath}"`, { stdio: 'pipe' });
  } catch (e) {
    const stderr = (e as { stderr?: Buffer })?.stderr?.toString() || '';
    throw new Error(`CODESIGN FAIL-FAST: Verification failed.\n  ${stderr}`);
  }

  // 2. Check it's NOT adhoc
  const info = execSync(`codesign -dvv "${appPath}" 2>&1`, { encoding: 'utf-8' });
  if (info.includes('Signature=adhoc')) {
    throw new Error('CODESIGN FAIL-FAST: App has adhoc signature! Signing silently failed.');
  }

  const authority = info.match(/Authority=(.+)/);
  if (authority) console.log(`Signed by: ${authority[1]}`);
}
```

### entitlements.mac.plist (Electron + Python)

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>com.apple.security.app-sandbox</key>
  <false/>
  <key>com.apple.security.cs.allow-unsigned-executable-memory</key>
  <true/>
  <key>com.apple.security.cs.disable-library-validation</key>
  <true/>
  <key>com.apple.security.cs.allow-jit</key>
  <true/>
  <key>com.apple.security.device.microphone</key>
  <true/>
  <key>com.apple.security.network.client</key>
  <true/>
</dict>
</plist>
```

---

## Step 6: GitHub Actions Workflow

### Key pattern: secrets in step `if:` conditions

You **cannot** use the `secrets.*` context directly in a step `if:` condition. Use `env:` intermediate variables instead:

```yaml
# WRONG — causes HTTP 422: "Unrecognized named-value: 'secrets'"
- name: Import certs
  if: ${{ secrets.MACOS_CERT_P12 != '' }}

# CORRECT — use env: intermediate variable
- name: Import certs
  if: ${{ env.HAS_CERT == 'true' }}
  env:
    HAS_CERT: ${{ secrets.MACOS_CERT_P12 != '' }}
```

### Complete workflow example

```yaml
- name: Import Apple certificates
  if: ${{ env.HAS_CERT == 'true' }}
  uses: apple-actions/import-codesign-certs@v7
  with:
    p12-file-base64: ${{ secrets.MACOS_CERT_P12 }}
    p12-password: ${{ secrets.MACOS_CERT_PASSWORD }}
  env:
    HAS_CERT: ${{ secrets.MACOS_CERT_P12 != '' }}

- name: Verify signing identity
  if: ${{ env.HAS_CERT == 'true' }}
  run: security find-identity -v -p codesigning | grep "Developer ID"
  env:
    HAS_CERT: ${{ secrets.MACOS_CERT_P12 != '' }}

- name: Prepare API key
  if: ${{ env.HAS_API_KEY == 'true' }}
  run: |
    set -euo pipefail
    if [[ "$APPLE_API_KEY" == *"BEGIN PRIVATE KEY"* ]]; then
      printf "%s" "$APPLE_API_KEY" > /tmp/AuthKey.p8
    else
      echo "$APPLE_API_KEY" | base64 --decode > /tmp/AuthKey.p8
    fi
  env:
    HAS_API_KEY: ${{ secrets.APPLE_API_KEY != '' }}
    APPLE_API_KEY: ${{ secrets.APPLE_API_KEY }}

- name: Build & sign
  env:
    FLOWZERO_CODESIGN: ${{ secrets.MACOS_CERT_P12 != '' && '1' || '' }}
    FLOWZERO_NOTARIZE: ${{ secrets.APPLE_API_KEY != '' && '1' || '' }}
    APPLE_API_KEY_PATH: /tmp/AuthKey.p8
    APPLE_API_KEY_ID: ${{ secrets.APPLE_API_KEY_ID }}
    APPLE_API_ISSUER: ${{ secrets.APPLE_API_ISSUER }}
    # NOTE: APPLE_TEAM_ID intentionally omitted — notarytool infers from API key
  run: |
    ulimit -n 65536  # Prevent EMFILE when signing large app bundles
    pnpm run forge:make -- --arch=arm64
```

---

## Fail-Fast Three-Layer Defense

Signing can fail silently in many ways. This architecture catches any failure immediately:

| Layer | Mechanism | What it catches |
|-------|-----------|-----------------|
| 1. `@electron/osx-sign` | `continueOnError: false` | Signing errors (EMFILE, cert not found, timestamp failures) |
| 2. `postPackage` hook | `codesign --verify --deep --strict` + adhoc detection | Silent signing failures, unexpected adhoc fallback |
| 3. Release trigger | Verify local HEAD matches remote branch | Stale code reaching CI (SHA vs branch name issue) |

### Release trigger script pattern

```bash
# Send branch name, NOT commit SHA
BRANCH=$(git rev-parse --abbrev-ref HEAD)
LOCAL_HEAD=$(git rev-parse HEAD)
REMOTE_HEAD=$(git ls-remote origin "$BRANCH" 2>/dev/null | awk '{print $1}')

if [[ "$LOCAL_HEAD" != "$REMOTE_HEAD" ]]; then
  echo "FAIL-FAST: Local HEAD does not match remote!"
  echo "  Local:  $LOCAL_HEAD"
  echo "  Remote: $REMOTE_HEAD"
  echo "  Push first: git push origin $BRANCH"
  exit 1
fi

# Dispatch with branch name (not SHA)
gh api repos/OWNER/REPO/dispatches -f event_type=release -f 'client_payload[ref]='"$BRANCH"
```

> **Why branch name, not SHA**: `actions/checkout` uses `refs/heads/<ref>*` glob matching for shallow clones. Commit SHAs do not match this pattern and cause checkout failures.

---

## Troubleshooting

| Symptom | Root Cause | Fix |
|---------|-----------|-----|
| App signed as adhoc despite certificate configured | `@electron/packager` defaults `continueOnError: true` in `createSignOpts()` (mac.js line 402-404). Signing error was silently swallowed. | Set `continueOnError: false` in osxSign config |
| "Cannot use password credentials, API key credentials and keychain credentials at once" | `@electron/notarize` v2.5.0 `isNotaryToolPasswordCredentials()` checks `teamId !== undefined`. Passing `teamId` with API key causes credential conflict. | Remove `teamId` from osxNotarize config. `notarytool` infers team from API key. |
| EMFILE: too many open files | `@electron/osx-sign` `walkAsync()` traverses all files in .app. Large embedded runtimes (Python: 51k+ files) exhaust file descriptors. | Add `ignore` filter to skip non-binary files + `ulimit -n 65536` in CI |
| CI signing: cert not found | `apple-actions/import-codesign-certs@v7` imports to `signing_temp.keychain`, but osx-sign searches system keychain. | Pass `keychain: process.env.MACOS_SIGNING_KEYCHAIN` in osxSign |
| Install .cer: Error -25294 | Certificate imported to wrong keychain (iCloud/System). Private key from CSR is in `login` keychain. | Re-import `.cer` choosing `login` keychain |
| `security find-identity` shows nothing | Private key and certificate in different keychains | Ensure CSR private key and imported cert are both in `login` keychain |
| CI step `if:` with secrets -> HTTP 422 | `secrets.*` context not available in step `if:` conditions | Use `env:` intermediate variable pattern (see workflow section) |
| CI checkout fails: "git failed with exit code 1" | `actions/checkout` shallow clone cannot resolve commit SHA as ref | Send branch name (not SHA) in `repository_dispatch`. Verify local HEAD matches remote before dispatch. |
| CI signing steps silently skipped | Secret names do not match workflow `secrets.XXX` references | `gh secret list` and compare against all `secrets.` references in workflow YAML |
| "The timestamp service is not available" | Apple's timestamp server intermittently unavailable during codesign | Retry the build. `ignore` filter reduces files needing timestamps, lowering failure probability. |
| Notarization: "Could not find valid private key" | `.p8` file base64 decoded incorrectly | Verify: `echo "$APPLE_API_KEY" \| base64 --decode \| head -1` should show `-----BEGIN PRIVATE KEY-----` |
| Notarization: `HTTP 403. A required agreement is missing or has expired` | Apple updated the Developer Program License Agreement. It blocks the Notary API for the whole team, although `codesign` and the API key still work | Account Holder accepts agreement at developer.apple.com/account. Wait a few minutes and check `xcrun notarytool history` before restarting build |
| zsh `permission denied` piping long base64 | Shell interprets base64 special chars as glob | Use temp file + `<` redirect: `gh secret set NAME < /tmp/file.txt` |

---

## Local Verification (without notarization)

```bash
# Sign only (fast verification that certificate works)
FLOWZERO_CODESIGN=1 pnpm run forge:make

# Verify signature
codesign --verify --deep --strict path/to/App.app

# Check signing authority
codesign -dvv path/to/App.app 2>&1 | grep Authority

# Gatekeeper assessment (fails until the app is notarized)
spctl --assess --type exec -vv path/to/App.app
```
