---
name: asc-revenuecat-catalog-sync
description: Reconcile App Store Connect subscriptions and in-app purchases with RevenueCat products, entitlements, offerings, and packages using asc and RevenueCat MCP. Use this skill when configuring or syncing subscription catalogs across ASC and RevenueCat.
---

# asc RevenueCat catalog sync

Use this skill to keep App Store Connect (ASC) and RevenueCat aligned. This workflow includes creating missing ASC items and mapping them to RevenueCat resources.

## When to use
- Bootstrap RevenueCat from an existing ASC catalog.
- Create missing ASC subscriptions or IAPs, then map them into RevenueCat.
- Run a drift audit before release.
- Enforce deterministic product mapping based on identifiers.

## Preconditions
- Configure `asc` authentication with `asc auth login` or `ASC_*` environment variables.
- Configure and authenticate the RevenueCat MCP server.
- Cursor and VS Code support OAuth authentication for RevenueCat MCP. RevenueCat MCP also supports API key authentication.
- Gather these required values:
  - ASC app ID (`APP_ID`)
  - RevenueCat `project_id`
  - Target RevenueCat app type (`app_store` or `mac_app_store`) and bundle ID for create flows
- Use a write-enabled RevenueCat API v2 key when applying changes.

## Safety defaults and agent behavior
- Start in **audit mode** (read-only), and run the audit first even if the user requested apply mode.
- Ask for explicit confirmation before any create or update; never delete resources in this workflow.
- Match by `store_identifier` first; never use display names as identifiers.
- Use full pagination (`--paginate` for ASC, `starting_after` for RevenueCat tools).
- Continue past per-item failures and report every failure together at the end.

## Canonical identifiers
- Primary cross-system key: ASC `productId` == RevenueCat `store_identifier`.
- Keep `productId` stable once products are live.
- Do not use display names as unique identifiers.

## Scope boundary
- RevenueCat MCP configures RevenueCat resources; it does not create App Store Connect products directly.
- Run `asc` commands to create missing ASC subscription groups, subscriptions, and IAPs before RevenueCat mapping.

## Modes

### 1) Audit mode (default)
1. Read the ASC source catalog.
2. Read the RevenueCat target catalog.
3. Build a diff with these action categories:
   - Missing in ASC
   - Missing in RevenueCat
   - Mapping conflicts (identifier, type, or app mismatch)
4. Present a plan and wait for confirmation.

### 2) Apply mode (explicit)
Execute approved actions in this order:
- [ ] 1. Ensure ASC groups, subscriptions, and IAPs exist.
- [ ] 2. Ensure RevenueCat app and products exist.
- [ ] 3. Ensure entitlements and product attachments.
- [ ] 4. Ensure offerings, packages, and package attachments.
- [ ] 5. Verify and print a final reconciliation summary.

## Step-by-step workflow

### Step A - Read current ASC catalog

```bash
asc subscriptions groups list --app "APP_ID" --paginate --output json
asc iap list --app "APP_ID" --paginate --output json
# for each subscription group:
asc subscriptions list --group-id "GROUP_ID" --paginate --output json
```

### Step B - Read current RevenueCat catalog (MCP)

Call these MCP tools (with `project_id` and pagination where applicable):
- `mcp_RC_get_project`
- `mcp_RC_list_apps`
- `mcp_RC_list_products`
- `mcp_RC_list_entitlements`
- `mcp_RC_list_offerings`
- `mcp_RC_list_packages`

### Step C - Build mapping plan

Map ASC product types to RevenueCat product types:
- ASC subscription -> RevenueCat `subscription`
- ASC IAP `CONSUMABLE` -> RevenueCat `consumable`
- ASC IAP `NON_CONSUMABLE` -> RevenueCat `non_consumable`
- ASC IAP `NON_RENEWING_SUBSCRIPTION` -> RevenueCat `non_renewing_subscription`

Suggested entitlement policy:
- Subscriptions: one entitlement per subscription group, or an explicit map from the user
- Non-consumable IAP: one entitlement per product
- Consumable IAP: no entitlement by default unless the user requests one

### Step D - Ensure missing ASC items (if requested)

Create missing ASC resources first, then re-read ASC to capture canonical IDs.

```bash
# create subscription group
asc subscriptions groups create --app "APP_ID" --reference-name "Premium"

# create subscription
asc subscriptions create \
  --group-id "GROUP_ID" \
  --reference-name "Monthly" \
  --product-id "com.example.premium.monthly" \
  --subscription-period ONE_MONTH

# create iap
asc iap create \
  --app "APP_ID" \
  --type NON_CONSUMABLE \
  --ref-name "Lifetime" \
  --product-id "com.example.lifetime"
```

These commands create bare products. Before review or sale, each product also needs a version localization (`asc-subscription-localization`), a price and availability (`asc-ppp-pricing`), and an App Review screenshot. Run these checks and fix any reported issues before mapping in RevenueCat:

```bash
asc validate subscriptions --app "APP_ID" --strict --output table
asc validate iap --app "APP_ID" --strict --output table
```

### Step E - Ensure RevenueCat app and products

Use MCP tools:
- Create app if missing: `mcp_RC_create_app`
- Create products: `mcp_RC_create_product`
  - `store_identifier` = ASC `productId`
  - `app_id` = RevenueCat app ID
  - `type` from mapping above

### Step F - Ensure entitlements and attachments

Use MCP tools:
- List or create entitlements: `mcp_RC_list_entitlements`, `mcp_RC_create_entitlement`
- Attach products: `mcp_RC_attach_products_to_entitlement`
- Verify attachments: `mcp_RC_get_products_from_entitlement`

### Step G - Ensure offerings and packages (optional)

Use MCP tools:
- List, create, or update offerings:
  - `mcp_RC_list_offerings`
  - `mcp_RC_create_offering`
  - `mcp_RC_update_offering` (`is_current=true` only if requested)
- List or create packages:
  - `mcp_RC_list_packages`
  - `mcp_RC_create_package`
- Attach products to packages:
  - `mcp_RC_attach_products_to_package` with `eligibility_criteria: "all"`

Recommended package keys:
- `ONE_WEEK` -> `$rc_weekly`
- `ONE_MONTH` -> `$rc_monthly`
- `TWO_MONTHS` -> `$rc_two_month`
- `THREE_MONTHS` -> `$rc_three_month`
- `SIX_MONTHS` -> `$rc_six_month`
- `ONE_YEAR` -> `$rc_annual`
- lifetime IAP -> `$rc_lifetime`
- custom -> `$rc_custom_<name>`

## Expected output format

Return a final summary with:
- ASC created counts (groups, subscriptions, IAPs)
- RevenueCat created counts (apps, products, entitlements, offerings, packages)
- Attachment counts (entitlement-products, package-products)
- Skipped existing items
- Failed items with actionable errors

Example:

```text
ASC: created groups=1 subscriptions=2 iap=1, skipped=14, failed=0
RC: created apps=0 products=3 entitlements=2 offerings=1 packages=2, skipped=27, failed=1
Attachments: entitlement_products=3 package_products=2
Failures:
- com.example.premium.annual: duplicate store_identifier exists on another RC app
```

## Common pitfalls
- Wrong RevenueCat `project_id` or app ID.
- Creating RC products under the wrong platform app.
- Assigning consumables to entitlements by mistake.
- Skipping the post-create ASC re-read step.
- Missing offering or package verification after product creation.

## Additional resources
- Workflow examples: [examples.md](examples.md)
- Source references: [references.md](references.md)
