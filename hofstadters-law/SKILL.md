---
name: hofstadters-law
description: >-
  Apply Hofstadter's Law when someone gives, requests, or relies on an estimate: "how long will this take?", "we always run
  over", "we keep missing deadlines", a schedule, a roadmap date, or a buffer. Bases estimates on what similar work actually
  took. For work that expands because a deadline is distant, use parkinsons-law.
---

# Hofstadter's Law

> "It always takes longer than you expect, even when you take into account Hofstadter's Law."
> — Douglas Hofstadter, *Gödel, Escher, Bach*, 1979, p. 152

## The core idea

Hofstadter wrote about computer chess, where experts repeatedly predicted a world-champion program was ten years away. The recursive second half carries the lesson: knowing you underestimate does not fix the estimate, because you adjust a number derived from the wrong method.

The underlying cause is the **planning fallacy** (Kahneman and Tversky, 1979). People imagine an ideal execution path and ignore past durations, even when they know previous tasks ran late.

## Evidence

In one study (Buehler et al., 1994), students predicted 34 days for a thesis and took 56 days. Fewer than half finished by the date they gave for a worst-case scenario. An intuitive worst-case estimate is roughly a coin toss.

In the same study, merely recalling past projects changed little. Requiring people to **explain how past finish times apply to the current task** raised on-time completion from 29% to 60%.

## How to apply Hofstadter's Law

1. **Use historical data.** When similar tasks took 16, 18, and 21 days, adjust only for named differences.
2. **Estimate twice**: once from historical records, and once by summing subtasks. If they disagree, identify what the task list omits: review, integration, deployment, or waiting.
3. **Give a skewed range.** Work rarely finishes much early, but often finishes very late. "10 days, plus or minus 3" misrepresents the distribution.
4. **Commit to the late end and plan for the middle.** Keep the difference as one visible buffer at the end. Buffers hidden inside individual tasks get consumed (see `parkinsons-law`).
5. **Count integration points.** Suppose two parallel tracks are each 60% likely to finish on time. The chance that both finish on time is only 36%.
6. **Re-estimate after the first real slice ships.** Real delivery speed is the best available data.

If no historical record exists, deliver a small slice first and measure it. Doubling a guess is a last resort, and it remains a guess.

The three-point formula `(best + 4 × likely + worst) / 6` yields an expected value with roughly even odds, not a safe commitment date.

## Limits

- For large projects, no average buffer suffices. Across 1,471 IT projects, one in six ran roughly 200% over cost (Flyvbjerg and Budzier, 2011). Reduce project size or define explicit stop gates.
- Historical data improves averages more than any single estimate.
- If the deadline is fixed, estimate the deliverable scope instead. Adding people near the end can delay delivery further (see `brooks-law`).

## Key questions to surface

1. How long did the last similar task take from start to production use?
2. What differs this time, and does each difference lengthen or shorten the work?
3. Is this number a target, a forecast, or a commitment?
4. Where is the schedule buffer, and who can see it?

Sources: [Buehler, Griffin and Ross 1994](https://web.mit.edu/curhan/www/docs/Articles/biases/67_J_Personality_and_Social_Psychology_366%2C_1994.pdf), [Flyvbjerg and Budzier](https://arxiv.org/abs/1304.0265), [Jørgensen's review](https://cms.simula.no/sites/default/files/publications/SE.4.Joergensen.2004.c.pdf), [GAO Schedule Guide](https://www.gao.gov/products/gao-16-89g)
