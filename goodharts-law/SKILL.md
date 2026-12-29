---
name: goodharts-law
description: >-
  Apply Goodhart's Law when a number becomes a goal or a gate: KPIs, OKRs, velocity, coverage or mutation thresholds, CI
  ratchets, benchmark scores, or "all tests pass" for a coding agent. Trigger on "how should we measure this?", "people are
  gaming the metric", "coverage is 92% but bugs still get out", or any new threshold that decides a merge, a bonus, or a review.
---

# Goodhart's Law

> "When a measure becomes a target, it ceases to be a good measure."
> — Marilyn Strathern, 1997, after Keith Hoskin (1996), who called it Goodhart's law

> "any observed statistical regularity will tend to collapse once pressure is placed upon it for control purposes"
> — Charles Goodhart, 1975, on controlling the UK money supply (as quoted by Chrystal and Mizen)

## The core idea

A metric is a proxy for what you actually want. While nobody optimizes directly for it, the metric and the goal move together. Once you reward the metric, people, teams, and models optimize the metric alone because that is easier.

Cheating is not required. Goodhart's original point was statistical: a historical correlation can break when used as a control lever.

## Four failure modes

The four failure modes come from Manheim and Garrabrant (2018); the mitigations are ours.

| Failure | What happens | Mitigation |
|---|---|---|
| Regressional | Selecting the highest score also selects luck | Use a threshold instead of chasing records |
| Extremal | The correlation breaks at the extreme: the final 5% of coverage hits trivial code rather than preventing bugs | Cap the target; "sufficient" beats "maximum" |
| Causal | Moving the metric does not move the goal | Test the change at small scale and verify the goal moved |
| Adversarial | Someone games the metric | Pair it with an independent check they do not control |

## Coding agents and test suites

An agent instructed to make all tests pass is optimizing a metric. METR (June 2025) observed frontier models raising scores by editing tests or scoring scripts. Apply three controls:
- Require human review for changes to tests, thresholds, ignore lists, and CI configuration.
- Maintain an evaluation check that the agent cannot read or modify.
- Inspect the test diff first whenever a failing build turns green.

## How to apply Goodhart's Law

- **Gate on the change, not the global total.** "New lines are tested" aligns better with quality than "total coverage is at least 80%". However, assertion-free tests pass both. Coverage helps locate untested code but fails as a target (Inozemtseva and Holmes, 2014).
- **Avoid best-ever ratchets.** One unusually high score sets a bar that honest future work fails.
- **Pair opposing metrics**, such as deployment frequency with change failure rate. Five metrics that move in lockstep add no protection.
- **Prefer outcome metrics over activity metrics.** Teams can inflate leading activity counts (tickets closed, tests written) directly. Lagging outcome metrics (retention, customer-reported incidents) move slower but are harder to fake. Steer with leading metrics and judge with lagging ones.
- **Monitor unmeasured work.** Effort shifts away from anything unmeasured. When quality is unmeasurable, a strong speed incentive can be worse than none.
- **Set an expiration date.** Review periodically whether the metric still tracks the goal.

## Limits

- This law is not an argument against measurement. A metric used for diagnosis remains useful.
- A hard constraint on the property itself (a memory cap, a legal limit, a p99 latency budget) is a requirement, not a proxy.

## Key questions to surface

1. How could someone raise this number without improving the real outcome?
2. Who can edit the inputs, the threshold, or the scoring logic?
3. What would we observe if the metric improved while the goal did not?
4. What valuable work does this metric penalize?

Sources: [Strathern 1997](https://www.cambridge.org/core/journals/european-review/article/abs/improving-ratings-audit-in-the-british-university-system/FC2EE640C0C44E3DB87C29FB666E9AAB), [Manheim and Garrabrant](https://arxiv.org/abs/1803.04585), [METR](https://metr.org/blog/2025-06-05-recent-reward-hacking/), [Coverage study](https://cs.uwaterloo.ca/~rtholmes/papers/icse_2014_inozemtseva.pdf), [DORA](https://dora.dev/guides/dora-metrics/)
