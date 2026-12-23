---
name: norvigs-law
description: >-
  Apply Norvig's Law when someone says that adoption, penetration or market share will double or keep growing exponentially:
  "smartphone ownership will double by 2028", "everyone will use this", hockey-stick charts of a percentage. Checks the ceiling
  of a share. It does not limit revenue, units, traffic or usage per person, which can go on doubling.
---

# Norvig's Law

> "Any technology that surpasses 50% penetration will never double again (in any number of months)."
> — Peter Norvig, after a July 1999 news story about PCs in half of all homes

## The core idea

A share cannot pass 100%. Past 50% there is no room for another doubling. The bracket in the quote is a joke about Moore's Law.

Norvig adds the part that people leave out: **"it all depends on what you count."** Units can keep doubling, if everybody buys one, then two, then four. A percentage of people cannot.

## How to apply it

1. **Ask "percent of what?"** Is the number a share of a fixed group: people, homes, customers, servers? If not, stop. The law does not apply.
2. **Work out the ceiling:** 100 divided by today's percentage is the largest possible multiple.

   | Share today | Most it can grow |
   |---|---|
   | 26% | 3.8 times |
   | 40% | 2.5 times |
   | 60% | 1.67 times |
   | 84% | 1.19 times |

   This works below 50% too: at 40%, tripling is impossible.
3. **Ask what else could grow:** usage per person, price, new regions, new kinds of user. That is where growth comes from in a full market.
4. **Watch the denominator.** Moving from "US homes" to "homes worldwide" resets the sum. Say which group you mean.
5. **Look at the base.** 200% growth from 1% is easy and says little. Five points at 60% may be harder and mean more.

## Example

In Stack Overflow's 2026 survey, 83% of respondents use at least one AI tool at work, so that share can grow by at most a fifth. 26% use agents or automated workflows, so that share could still almost quadruple. Spending and agent runs per developer have no such ceiling. One market, three answers.

## Limits

- A revenue or usage forecast is not refuted by this law, even at 90% penetration. Ask what the growth rests on.
- The S-curve (slow, fast, flat) is a separate, observed pattern. A product can stall at 20%, or shrink and then double again.
- At exactly 50%, one doubling is left.
- A claim that breaks the law may just count something else. Ask before you call it wrong.

## Key questions to surface

1. Is this a share, and of which fixed group?
2. What is the largest multiple still possible?
3. If the share is nearly full, what is supposed to grow?
4. Did the definition of the market change between the two numbers?

Sources: [Norvig's page](https://norvig.com/norvigs-law.html), [Stack Overflow 2026](https://survey.stackoverflow.co/2026/ai/data/ai-select)
