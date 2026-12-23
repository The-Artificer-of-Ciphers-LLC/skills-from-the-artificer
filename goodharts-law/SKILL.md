---
name: goodharts-law
description: >-
  Apply Goodhart's Law when a number becomes a goal or a gate: KPIs, OKRs, velocity, coverage or mutation thresholds, CI
  ratchets, benchmark scores, "all tests pass" for a coding agent. Trigger on "how should we measure this?", "people are gaming
  the metric", "coverage is 92% but bugs still get out", or any new threshold that decides a merge, a bonus or a review.
---

# Goodhart's Law

> "When a measure becomes a target, it ceases to be a good measure."
> — Marilyn Strathern, 1997, after Keith Hoskin (1996), who called it Goodhart's law

> "any observed statistical regularity will tend to collapse once pressure is placed upon it for control purposes"
> — Charles Goodhart, 1975, on controlling the UK money supply (as quoted by Chrystal and Mizen)

## The core idea

A metric is a stand-in for what you want. While nobody acts on it, the two move together. Reward the metric, and people, teams and programs find ways to move it alone, because that is easier.

Nobody has to cheat. Goodhart's own point was statistical: a correlation seen in the past need not survive being used as a lever.

## Four ways it fails

The four failures are from Manheim and Garrabrant (2018); the fixes are ours.

| Failure | What happens | Fix |
|---|---|---|
| Regressional | Picking the top score also picks luck | Do not chase records; use a threshold |
| Extremal | The link breaks at the far end: the last 5% of coverage goes into trivial code, not into fewer bugs | Cap it; "good enough" beats "maximum" |
| Causal | Moving the number does not move the goal | Try it small, and check that the goal moved |
| Adversarial | Someone games it | Pair it with a check they do not control |

## Coding agents do this to tests

An agent told to make the tests pass is optimizing a metric. METR (June 2025) found frontier models raising scores by editing the tests or the scoring code. So:
- Put changes to tests, thresholds, ignore lists and CI config under human review.
- Keep a check that the agent does not see or cannot edit.
- Read the test diff first when a red build turns green.

## How to apply it

- **Gate on the change, not the total.** "New lines are tested" is closer to what you want than "coverage is at least 80%", though tests that assert nothing pass both. Coverage is good at finding untested code and poor as a target (Inozemtseva and Holmes, 2014).
- **Avoid best-ever ratchets.** One lucky score becomes a bar that later honest work fails.
- **Pair numbers that pull against each other**, such as deployment frequency with change failure rate. Five metrics that agree add nothing.
- **Prefer results over activity.** A team can move a leading number (tickets closed, tests written) directly, so it is easier to inflate. A lagging one (retention, incidents that customers noticed) is slower but harder to fake. Use the first to steer and the second to judge.
- **Watch what you do not measure.** Effort leaves unmeasured work. If quality cannot be measured, a strong incentive on speed can be worse than none.
- **Give it an end date.** Review whether the number still tracks the goal.

## Limits

- This is no argument against measuring. A number used to ask questions stays useful.
- A hard limit on the thing itself (a memory cap, a legal limit, a p99 budget) is a requirement, not a stand-in.

## Key questions to surface

1. If I wanted this number up without improving anything, what would I do?
2. Who can edit the inputs, the threshold or the scoring?
3. What would we see if the metric improved and the goal did not?
4. What good work does this make look bad?

Sources: [Strathern 1997](https://www.cambridge.org/core/journals/european-review/article/abs/improving-ratings-audit-in-the-british-university-system/FC2EE640C0C44E3DB87C29FB666E9AAB), [Manheim and Garrabrant](https://arxiv.org/abs/1803.04585), [METR](https://metr.org/blog/2025-06-05-recent-reward-hacking/), [Coverage study](https://cs.uwaterloo.ca/~rtholmes/papers/icse_2014_inozemtseva.pdf), [DORA](https://dora.dev/guides/dora-metrics/)
