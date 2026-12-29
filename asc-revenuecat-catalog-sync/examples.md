# Examples: asc RevenueCat catalog sync

Use these examples as execution templates for realistic workflows that synchronize catalogs.

## Example 1: Drift audit only (read-only)

Goal: compare ASC and RevenueCat, and produce a no-write reconciliation report.

### User request
`Audit my ASC subscriptions and IAP catalog against RevenueCat and show what is missing on either side.`

### Expected behavior
1. Read ASC:
   - `asc subscriptions groups list --app "APP_ID" --paginate --output json`
   - `asc iap list --app "APP_ID" --paginate --output json`
   - `asc subscriptions list --group-id "GROUP_ID" --paginate --output json` (for each group)
2. Read RevenueCat with MCP:
   - List apps, products, entitlements, offerings, and packages for `project_id`
3. Build and show a diff:
   - Missing in ASC
   - Missing in RevenueCat
   - Type mismatch
   - App or platform mismatch
4. Stop for confirmation without writes.

## Example 2: Create missing ASC subscriptions, then map to RevenueCat

Goal: bootstrap both systems when store products are partially missing.

### User request
`Ensure monthly and annual subscriptions exist in ASC for app APP_ID, then sync them to RevenueCat project PROJECT_ID under my iOS app.`

### Expected behavior
1. Audit existing resources first.
2. If resources are missing in ASC:
   - Create a group:
     - `asc subscriptions groups create --app "APP_ID" --reference-name "Premium"`
   - Create subscriptions:
     - `asc subscriptions create --group-id "GROUP_ID" --reference-name "Monthly" --product-id "com.example.premium.monthly" --subscription-period ONE_MONTH`
     - `asc subscriptions create --group-id "GROUP_ID" --reference-name "Annual" --product-id "com.example.premium.annual" --subscription-period ONE_YEAR`
3. Read ASC again to capture authoritative IDs.
4. In RevenueCat:
   - Create an app if it is missing (`type: app_store`, same bundle identifier)
   - Create products with a matching `store_identifier`
   - Create an entitlement (for example `premium`) and attach products
   - Optionally create a `default` offering with `$rc_monthly` and `$rc_annual`
5. Verify with a final summary and a list of failures.

## Example 3: Sync one-time IAP and keep consumables entitlement-free

Goal: model recommended entitlement behavior by product type.

### User request
`Sync my non-consumable lifetime IAP and consumable coin pack to RevenueCat.`

### Expected behavior
1. Confirm the mapping of product types:
   - `NON_CONSUMABLE` -> `non_consumable`
   - `CONSUMABLE` -> `consumable`
2. Create missing ASC IAPs if the user requests them:
   - `asc iap create --app "APP_ID" --type NON_CONSUMABLE --ref-name "Lifetime" --product-id "com.example.lifetime"`
   - `asc iap create --app "APP_ID" --type CONSUMABLE --ref-name "Coins 100" --product-id "com.example.coins.100"`
3. In RevenueCat:
   - Create both products
   - Attach the **non-consumable** product to an entitlement (for example `lifetime_access`)
   - Skip entitlement attachment for the consumable product by default, unless the user explicitly asks for it
4. Return counts of created, skipped, and failed items.

## Example 4: Controlled apply in CI-style automation

Goal: make apply mode safe and repeatable in team workflows.

### User request
`Run a full sync and apply missing resources.`

### Expected behavior
1. Run the audit and print the plan.
2. Request explicit approval.
3. Apply changes in deterministic order:
   - ASC group, subscription, and IAP
   - RC app and product
   - RC entitlement and attachments
   - RC offering, package, and attachments
4. Continue after item failures and aggregate errors.
5. Print a machine-readable summary and a human-readable recap.

## Suggested natural-language prompts for MCP

- `List all apps in RevenueCat project PROJECT_ID and show which one matches bundle id com.example.app`
- `Create RevenueCat product com.example.premium.monthly as subscription in app APP_ID`
- `Create entitlement premium and attach product PRODUCT_ID`
- `Create offering default with packages $rc_monthly and $rc_annual`
- `Show complete offering configuration including packages and attached products`
