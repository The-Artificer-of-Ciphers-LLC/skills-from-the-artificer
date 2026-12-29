---
name: ci-preflight
description: >-
  Run before pushing any branch that adds shipped files, hooks, or platform-specific code.
  Prevents the CI-whiplash pattern of multiple red pushes that local checks catch.
---

# CI Preflight

> A green CI is not a reward for guessing correctly. It is the outcome of a local gate that already ran.

## The three CI-whiplash anti-patterns

This skill exists because three failures happen repeatedly. All three have the same root cause: pushing before checking.

---

### Anti-pattern 1: Missing registration surfaces

**What happens:** A new shipped file (hook, agent, command, or module) passes unit tests. It then fails integration tests because a repository registry or inventory does not list it.

**Why it is hard:** These registration surfaces are spread across multiple files with no obvious connection. You can find one surface and miss two others.

**Rule:** Before pushing any new file that ships to users, run a completeness search.

```bash
# Find every place "existing-hook.js" is referenced in the repo
grep -r "gsd-existing-hook" . --include="*.js" --include="*.cjs" --include="*.md" --include="*.json" -l
```

Use an existing sibling file as the probe. If `gsd-existing-hook.js` appears in N files, add your new hook to the same N files. Missing even one surface fails CI.

**In this repository, adding a new hook requires updating all of these files:**
- `hooks/managed-hooks-registry.cjs` — `MANAGED_HOOKS` array
- `scripts/build-hooks.js` — `HOOKS_TO_COPY` array
- `bin/install.js` — registration block with `fs.existsSync` guard
- `get-shit-done/bin/lib/installer-migration-report.cjs` — `BUNDLED_GSD_HOOK_FILES` Set
- `docs/INVENTORY.md` — headline count and table row
- `docs/INVENTORY-MANIFEST.json` — run `node scripts/gen-inventory-manifest.cjs --write`

**The pattern generalizes:** Every repository with drift-guard tests has its own set of registration surfaces. Find them before you write the first line.

---

### Anti-pattern 2: No local test run before pushing

**What happens:** Tests that catch a problem run in CI, not locally. Each failure costs a 5 to 15 minute CI round-trip instead of a 30-second local run.

**Rule:** Run the full test command of the repository before every push. Do not run only a subset.

```bash
npm test           # or whatever this repo uses
npm run lint       # catch lint errors before they hit CI
```

If the full suite is too slow for every push, run `npm test:affected` (or the repository equivalent). Know what that subset misses.

**Warning:** `npm test` does not always mirror the unit scope of CI. In gsd-core, `npm test` (`node scripts/run-tests.cjs`) selects a different test set than the CI unit job. Rationale: an earlier run reported `fail 0` locally while the CI unit job failed on `inventory-counts`. Mirror the CI unit job directly before pushing:

```bash
npm run test:unit          # mirrors CI's "test (ubuntu, NN)" / "full test" unit scope; catches drift-guard tests npm test can skip
```

**Specific CI gates to run locally before pushing:**
```bash
npm run lint:changeset     # catches missing/malformed changeset
npm run lint:docs          # catches missing docs update
node scripts/gen-inventory-manifest.cjs  # verify manifest is current
node --test tests/inventory-counts.test.cjs tests/inventory-manifest-sync.test.cjs tests/bug-3628*
```

When you add a new shipped surface, run the drift-guard tests explicitly. They run fast and catch missing registry updates.

---

### Anti-pattern 3: Guessing at cross-platform fixes

**What happens:** A test fails on a platform you cannot run locally, such as Windows. You guess a fix, push it, and it fails three times.

**Why it is expensive:** Each guess costs a 10-minute Windows CI run. Three guesses cost 30 minutes of CI time and create a messy commit history.

**Rule:** Diagnose the failure before you write a fix. Understand what the platform does differently before you write any code.

**Diagnosis checklist for cross-platform path failures:**

1. **Read the failure message literally.** `"Path inside worktree should pass. stderr: (empty)"` means the hook exits 2 (blocking) when it must pass. The path comparison produces false negatives, not false positives.

2. **Identify the data sources.** List every path-valued variable and its origin:
   - Test-constructed path (via `path.join`, `os.tmpdir`, `fs.realpathSync`)
   - Git-returned path (`git rev-parse --show-toplevel` output)
   - `path.resolve()` output
   - `fs.realpathSync()` output
   On Windows, these values can differ in separator (`/` vs `\`), case (`Runner` vs `runner`), and 8.3 short name vs long name.

3. **Find the mismatch.** On Windows, `os.tmpdir()` returns `C:\Users\RUNNER~1\AppData\Local\Temp` (an 8.3 short name), and `fs.realpathSync` expands to the long name. `git --show-toplevel` returns the form used when the working tree was registered. All three values can differ.

4. **Design for sameness, not normalization.** Ensure two compared path values come from the same source instead of normalizing disparate sources. Rationale: in an earlier PR, comparing two `git --show-toplevel` outputs worked, while comparing `path.resolve` against `realpathSync` failed.

**Key insight:** Normalization fights the platform. Sameness of origin avoids the fight.

---

## Pre-push checklist

Run this checklist before every `git push` on a branch that changes shipped files:

```
[ ] npm run test:unit (mirrors CI's unit job — npm test alone can under-cover it; see Anti-pattern 2)
[ ] npm run lint
[ ] If adding a new shipped file:
    [ ] Grepped for an existing sibling to find all registration surfaces
    [ ] Added to every surface the sibling appears in
    [ ] Ran drift-guard tests directly: node --test tests/inventory-*.test.cjs tests/bug-*whitelist*.test.cjs
[ ] If writing cross-platform path code:
    [ ] Listed every path variable and its origin (test-constructed / git / path.resolve / realpathSync)
    [ ] Identified which sources can diverge on Windows (8.3 names, case, separators)
    [ ] Chosen "same source" over "normalise disparate sources"
[ ] No TODOs left in the diff that belong in CI
```

## Quick reference: common drift-guard test patterns in this repo

| Test file pattern | What it guards |
|---|---|
| `inventory-counts` | `docs/INVENTORY.md` headline numbers match filesystem counts |
| `inventory-manifest-sync` | `docs/INVENTORY-MANIFEST.json` matches filesystem |
| `bug-3628-bundled-hook-*` | `BUNDLED_GSD_HOOK_FILES` matches `hooks/` directory |
| `bug-1754-js-hook-guard` | Every `.js` hook has `fs.existsSync` guard in `install.js` |
| `managed-hooks` | `managed-hooks-registry.cjs` matches `hooks/` directory |

When you add a new hook, run all five test patterns before pushing.
