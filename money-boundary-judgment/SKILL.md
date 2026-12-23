---
name: money-boundary-judgment
description: How to cross an API that forces Double (framework parameters, progress values, any Double-only library) without breaking a "Decimal for money" rule. Use when a lint flags decimal-for-money, or when writing code that converts between Double and Decimal for monetary values.
---

# money-boundary-judgment

Policy assumed: all monetary values are `Decimal`. Some frameworks only accept `Double`. The rule is kept by converting exactly once, at the edge, in the right direction.

## 1. Is Double actually forced?

Check the API's accepted types in the framework's current documentation before assuming. If `Decimal` works, use it and stop. On Apple platforms it often does: `Decimal` is `Plottable` in Swift Charts, StoreKit's `Product.price` and FinanceKit's `CurrencyAmount.amount` are `Decimal`, and `Decimal.FormatStyle.Currency` formats it. `ProgressView(value:)`, `Slider` and `Gauge` take binary floating point only.

## 2. Which direction?

| Direction | Where it happens | Rule |
| --- | --- | --- |
| Decimal -> Double | Display-only sinks (progress, gauges, a chart library that takes only Double) | Convert at the last line before the framework (`NSDecimalNumber(decimal:).doubleValue`). The Double never flows back into money math. |
| Double -> Decimal | Inputs (framework parameters, parsed numbers) | Do not use `Decimal(double)`: it keeps binary error for many values (`Decimal(19.99)` is `19.98999999999999488`, while `Decimal(0.1)` happens to come out right, so a quick test can miss it). Go through a string (`Decimal(string: "\(double)")`) or round to currency minor units, then use only the Decimal. |

## 3. Is there math on the Double side?

Averages, sums, percentages of money are computed in Decimal first and converted after. A Double on a money-named variable that feeds arithmetic is not a boundary; it is the bug.

## 4. Mark it

Put `// money-boundary: <which framework, which direction>` on the declaration line, for example `// money-boundary: progress value, Decimal -> Double`. This is an optional convention: any linter or grep-based check for Double-typed money variables can look for the marker and accept the line, and the reason stays on record.

## 5. Test the conversion

For Double -> Decimal inputs: a test at `limit-1`, `limit`, `limit+1` of the minor-unit precision (e.g. 19.989, 19.99, 19.991), asserting the exact Decimal.
