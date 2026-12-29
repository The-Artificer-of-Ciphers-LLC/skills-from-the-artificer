---
name: amdahls-law
description: >-
  Apply Amdahl's Law to calculate the maximum overall speed-up from more CI shards, workers, threads, runners, parallel agents,
  or a faster step. Trigger on "we doubled the runners and it is barely faster", "how many shards do we need?", "will 10 agents
  be 10 times as fast?", or "AI makes coding twice as fast, so we ship twice as fast". Before you optimize one piece of code,
  use knuths-optimization-principle; for people added to a late project, use brooks-law.
---

# Amdahl's Law

> "the effort expended on achieving high parallel processing rates is wasted unless it is accompanied by achievements in sequential processing rates of very nearly the same magnitude."
> — Gene Amdahl, "Validity of the single processor approach to achieving large scale computing capabilities", AFIPS Spring Joint Computer Conference, April 1967, p. 483

## The core idea

The part that you do not accelerate sets the limit. If a share *s* of the total time stays serial and the rest runs on *N* workers:

**speed-up = 1 / (s + (1 − s) / N)**, and the speed-up never exceeds **1 / s**.

| Serial share | 4 workers | 8 workers | 16 workers | Ceiling |
|---|---|---|---|---|
| 5% | 3.5× | 5.9× | 9.1× | 20× |
| 10% | 3.1× | 4.7× | 6.4× | 10× |
| 25% | 2.3× | 2.9× | 3.4× | 4× |
| 50% | 1.6× | 1.8× | 1.9× | 2× |

The formula is not in the printed paper. Amdahl later wrote that he created it for the talk as an upper limit.

## Non-parallel steps follow the same rule

Put the step speed-up in place of *N*. In a 2024 Microsoft survey, developers spent 14% of their week on coding. That figure excludes refactoring, tests, and debugging. If only coding becomes twice as fast, total output increases by approximately 8%. If coding takes zero time, total output increases by 16%. Additional gains must come from review, testing, waiting, and decision-making.

## How to apply Amdahl's Law

1. **Measure the full workflow** from start to finish as the user sees it, and divide it into parts. Include queues, setup, downloads, merging, and review.
2. **Calculate the ceiling before you build.** If the best possible gain is too small, stop.
3. **Shorten the serial part first** when it is a large share. This raises the ceiling for all other steps.
4. **Balance the parallel pieces.** The slowest shard sets the total time. Split work by measured duration, not by file count.
5. **Add workers until the next worker costs more than it saves**, then measure. If results fall far below the formula, inspect shared locks, databases, queues, or rate limits.

**Example.** A 20-minute CI run has 6 minutes of setup and 14 minutes of tests. With 4 shards, the run takes 9.5 minutes. With 8 shards, it takes 7.75 minutes, and it never takes less than 6 minutes. If each shard repeats the setup, 8 shards consume 62 machine-minutes instead of 20. Caching the setup down to 2 minutes gives 5.5 minutes with only 4 shards.

## Parallel AI agents

- In one study, five agents on work that was 90% independent approached the limit with one model (3.35× of a possible 3.57×). Three other models stayed under 1.6×. On mostly serial work, additional agents made execution slower.
- In another study, letting coding agents start helpers made the average run **longer** in 14 of 15 combinations of agent and benchmark. Those runs also used 1.4 to 3.3 times the tokens. Agents solved some long tasks more often, but two of the three agents solved fewer short tasks.
- Human review is serial. Ten agents that produce ten pull requests wait for one reviewer.

## Limits

- **The law assumes a fixed amount of work.** Additional workers can process larger data sets, more tests, or more users. In that case, the serial share shrinks. Gustafson (1988) measured speed-ups above 1,000 on 1,024 processors in this way.
- **The formula is an upper bound.** It omits coordination cost. With coordination overhead, additional workers can slow execution past a threshold (Gunther's Universal Scalability Law).
- The law applies to finishing one job sooner. Independent jobs, such as separate requests, scale until they contend for a shared resource.

## Key questions to surface

1. What share of the total time does this change affect?
2. What is the best possible result, and is that gain sufficient?
3. What stays serial, and who is reducing it?
4. Which part becomes the slowest step afterward?

Sources: [Amdahl 1967](https://www.cs.cmu.edu/~18742/papers/Amdahl1967.pdf) and [his later account](https://bitsavers.org/pdf/univOfWiscMadison/wisc/Computer_Architecture_and_Amdahls_Law.pdf), [Gustafson 1988](https://dl.acm.org/doi/pdf/10.1145/42411.42415), [Gunther](https://www.perfdynamics.com/Manifesto/USLscalability.html), [Microsoft survey](https://arxiv.org/abs/2502.15287), agents: [Mieczkowski et al.](https://arxiv.org/abs/2603.12229), [Li et al.](https://arxiv.org/abs/2610.10263)
