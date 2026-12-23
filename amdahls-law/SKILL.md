---
name: amdahls-law
description: >-
  Apply Amdahl's Law to work out how much a speed-up can gain overall: more CI shards, workers, threads, runners or parallel
  agents, or one step made much faster. Trigger on "we doubled the runners and it's barely faster", "how many shards do we need?",
  "will 10 agents be 10 times as fast?", "AI makes coding twice as fast, so we ship twice as fast". Before optimizing one piece
  of code use knuths-optimization-principle; for people added to a late project use brooks-law.
---

# Amdahl's Law

> "the effort expended on achieving high parallel processing rates is wasted unless it is accompanied by achievements in sequential processing rates of very nearly the same magnitude."
> — Gene Amdahl, "Validity of the single processor approach to achieving large scale computing capabilities", AFIPS Spring Joint Computer Conference, April 1967, p. 483

## The core idea

The part you do not speed up sets the limit. If a share *s* of the time stays serial, and the rest runs on *N* workers:

**speed-up = 1 / (s + (1 − s) / N)**, and never more than **1 / s**

| Serial share | 4 workers | 8 workers | 16 workers | Ceiling |
|---|---|---|---|---|
| 5% | 3.5× | 5.9× | 9.1× | 20× |
| 10% | 3.1× | 4.7× | 6.4× | 10× |
| 25% | 2.3× | 2.9× | 3.4× | 4× |
| 50% | 1.6× | 1.8× | 1.9× | 2× |

The formula is not in the printed paper. Amdahl later wrote that he made it for the talk, as an upper limit.

## It holds for any step, not only parallel ones

Put the step's own speed-up in place of *N*. In a 2024 survey at Microsoft, developers reported spending on average about 14% of their week on coding, not counting refactoring, tests and debugging. If only that part became twice as fast, they would get about 8% more done; if it took no time at all, 16%. The rest has to come from review, testing, waiting and deciding.

## How to apply it

1. **Measure the whole**, from start to finish as the user sees it, and split it into parts. Include queues, setup, downloads, merging and review.
2. **Work out the ceiling before you build.** If the best case is not worth it, stop here.
3. **Shorten the serial part first** when it is a large share. It raises the ceiling for everything else.
4. **Balance the pieces.** The slowest shard sets the time. Split by measured duration, not by file count.
5. **Add workers until the next one is not worth its price**, then measure. If the result is far below the formula, look for shared locks, one database, one runner queue, or rate limits.

**Example.** A 20-minute CI run has 6 minutes of setup and 14 of tests. With 4 shards it takes 9.5 minutes, with 8 it takes 7.75, and never less than 6. If each shard repeats the setup, 8 shards use 62 machine-minutes instead of 20. Caching the setup down to 2 minutes gives 5.5 with only 4 shards.

## Parallel AI agents

- In one study five agents on work that was 90% independent came close to the limit with one model (3.35× of a possible 3.57×). Three other models stayed under 1.6×. On mostly serial work, more agents made it slower.
- In another, letting coding agents start helpers made the average run **longer** in 14 of 15 combinations of agent and benchmark, and used 1.4 to 3.3 times the tokens. Some long tasks were solved more often, but two of the three agents solved clearly fewer short ones.
- Your own review is serial. Ten agents that produce ten pull requests wait for one reader.

## Limits

- **It assumes a fixed amount of work.** When more workers are used to do *more* (a larger data set, more test cases, more users), the serial part shrinks as a share. Gustafson (1988) measured speed-ups above 1,000 on 1,024 processors this way.
- **It is an optimistic bound.** It leaves out the cost of coordination. With that, more workers can make things slower past some point (Gunther's Universal Scalability Law).
- It is about finishing one job sooner. Independent jobs, like separate requests, scale until they meet something they share.

## Key questions to surface

1. What share of the total time does this change touch?
2. What is the best possible result, and is that enough?
3. What stays serial, and who is working on that?
4. Which part becomes the slowest one afterwards?

Sources: [Amdahl 1967](https://www.cs.cmu.edu/~18742/papers/Amdahl1967.pdf) and [his later account](https://bitsavers.org/pdf/univOfWiscMadison/wisc/Computer_Architecture_and_Amdahls_Law.pdf), [Gustafson 1988](https://dl.acm.org/doi/pdf/10.1145/42411.42415), [Gunther](https://www.perfdynamics.com/Manifesto/USLscalability.html), [Microsoft survey](https://arxiv.org/abs/2502.15287), agents: [Mieczkowski et al.](https://arxiv.org/abs/2603.12229), [Li et al.](https://arxiv.org/abs/2610.10263)
