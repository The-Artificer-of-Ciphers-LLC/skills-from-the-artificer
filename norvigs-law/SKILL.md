---
name: norvigs-law
description: >-
  Apply Norvig's Law when someone claims adoption, penetration, or market share will double or keep growing exponentially:
  "smartphone ownership will double by 2028", "everyone will use this", or hockey-stick percentage charts. Checks the share
  ceiling. It does not limit revenue, units, traffic, or usage per person, which can continue doubling.
---

# Norvig's Law

> "Any technology that surpasses 50% penetration will never double again (in any number of months)."
> — Peter Norvig, after a July 1999 news story about PCs in half of all homes

## The core idea

A share cannot pass 100%. Past 50%, there is no room for another doubling. The bracket in the quote is a joke about Moore's Law.

Norvig adds what people omit: **"it all depends on what you count."** Units can double if everyone buys one, then two, then four. A percentage of people cannot.

## How to apply it

1. **Ask "percent of what?"** Check whether the number is a share of a fixed group: people, homes, customers, or servers. If not, stop; the law does not apply.
2. **Calculate the ceiling:** divide 100 by today's percentage to get the largest possible multiple.

   | Share today | Most it can grow |
   |---|---|
   | 26% | 3.8 times |
   | 40% | 2.5 times |
   | 60% | 1.67 times |
   | 84% | 1.19 times |

   This rule applies below 50% too: at 40%, tripling is impossible.
3. **Ask what else can grow:** usage per person, price, new regions, or new user types. That is where growth comes from in a saturated market.
4. **Watch the denominator.** Moving from "US homes" to "homes worldwide" resets the total. State which group you mean.
5. **Check the base.** Growth of 200% from 1% is easy and says little. Five points at 60% can be harder and mean more.

## Example

In Stack Overflow's 2026 survey, 83% use at least one AI tool at work. That share can grow by at most a fifth. Only 26% use agents or automated workflows, so that share can still almost quadruple. Spending and agent runs per developer have no such ceiling. One market gives three answers.

## Limits

- This law does not refute a revenue or usage forecast, even at 90% penetration. Ask what the growth rests on.
- The S-curve (slow, fast, flat) is a separate, observed pattern. A product can stall at 20%, or shrink and then double again.
- At exactly 50%, one doubling remains.
- A claim that breaks the law may simply count something else. Ask before you call it wrong.

## Key questions to surface

1. Is this number a share, and of which fixed group?
2. What is the largest multiple still possible?
3. If the share is nearly full, what is supposed to grow?
4. Did the market definition change between the two numbers?

Sources: [Norvig's page](https://norvig.com/norvigs-law.html), [Stack Overflow 2026](https://survey.stackoverflow.co/2026/ai/data/ai-select)
