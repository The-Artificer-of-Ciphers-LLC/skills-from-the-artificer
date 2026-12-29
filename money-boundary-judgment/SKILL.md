---
name: money-boundary-judgment
description: >-
  How to cross an API that requires Double (framework parameters, progress values, or any Double-only library) without breaking a "Decimal for money" rule. Use when a linter flags decimal-for-money, or when writing code that converts between Double and Decimal for monetary values.
---

# money-boundary-judgment

This skill assumes a policy where all monetary values use `Decimal`. Some frameworks accept only `Double`. You satisfy the rule by converting once at the boundary in the correct direction.

## 1. Is Double actually forced?

Check the accepted types of the API in current framework documentation before assuming `Double` is required. If `Decimal` works, use `Decimal` and stop. On Apple platforms, `Decimal` often works. `Decimal` conforms to `Plottable` in Swift Charts, and `Decimal.FormatStyle.Currency` formats it. StoreKit `Product.price` and FinanceKit `CurrencyAmount.amount` also use `Decimal`. By contrast, `ProgressView(value:)`, `Slider`, and `Gauge` accept only binary floating-point types.

## 2. Which direction?

| Direction | Where it happens | Rule |
| --- | --- | --- |
| Decimal -> Double | Display-only sinks (progress, gauges, or a chart library that accepts only Double) | Convert on the last line before calling the framework (`NSDecimalNumber(decimal:).doubleValue`). Never pass the Double back into money math. |
| Double -> Decimal | Inputs (framework parameters, parsed numbers) | Do not use `Decimal(double)`, because it preserves binary error for many values (`Decimal(19.99)` yields `19.98999999999999488`, while `Decimal(0.1)` happens to succeed). Convert through a string (`Decimal(string: "\(double)")`) or round to currency minor units, then use only the Decimal. |

## 3. Is there math on the Double side?

Compute averages, sums, and percentages of money in `Decimal` first, and convert afterward. A `Double` on a money-named variable that feeds arithmetic is a bug, not a boundary.

## 4. Mark it

Add `// money-boundary: <which framework, which direction>` on the declaration line, for example `// money-boundary: progress value, Decimal -> Double`. This optional convention lets linters or grep checks for `Double` money variables accept the line and documents the reason.

## 5. Test the conversion

For `Double` to `Decimal` inputs, write tests at `limit-1`, `limit`, and `limit+1` of the minor-unit precision (for example, 19.989, 19.99, and 19.991). Assert the exact `Decimal` result.
