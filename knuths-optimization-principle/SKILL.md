---
name: knuths-optimization-principle
description: >-
  Apply Knuth's Optimization Principle when speed is the reason for a change: a cache, a clever data structure, hand-tuned
  code, "I should make this faster", "I used X instead of Y for performance", "this might be slow". Asks whether the critical
  code was identified by measurement, and allows small wins once it was. For software that is slow overall or bloated, use
  wirths-law; for how much more workers or shards can gain, use amdahls-law.
---

# Knuth's Optimization Principle

> "We should forget about small efficiencies, say about 97% of the time: premature optimization is the root of all evil. Yet we should not pass up our opportunities in that critical 3%. A good programmer will not be lulled into complacency by such reasoning, he will be wise to look carefully at the critical code; but only after that code has been identified."
> — Donald Knuth, "Structured Programming with go to Statements", *ACM Computing Surveys* 6(4), December 1974, p. 268

## The core idea

The test is not "is this an optimization?" but **"has the critical code been identified?"**

Knuth was defending optimization. The passage follows a hand-tuned loop that gained 12%, and he argues that an easy 12% is never marginal in other engineering fields. What he objects to is effort spent on code that somebody only guessed was slow, because programmers who measure keep finding that their guesses were wrong.

## Two ways to get it wrong

- **Optimizing on a hunch.** Complexity is paid for at once, by every reader, for a gain nobody has shown.
- **Quoting the line to stop a measured fix.** With a profile, a goal and a before-and-after number, "premature" does not apply. At Meta, a profile led to one missing `&` in C++ that caused needless copies; fixing it reportedly saved about 15,000 servers a year.

## How to apply it

1. **State the goal.** Which operation, how fast, on what input and hardware.
2. **Choose a sensible design first.** The algorithm, data structure, number of queries and number of round trips are design, not micro-optimization. Choose them for the n you expect: a scan over 20 items is fine, over 2 million it is not.
3. **Measure.** Profile a realistic run. In a service that waits on a database or network, look at queries and round trips before CPU.
4. **Change the part that dominates**, and only that.
5. **Measure again** and keep the numbers in the pull request. No gain, no merge.
6. **Pin it** with a benchmark or budget if it matters, and comment the odd-looking code with the reason.

Keep cheap measurement running all the time (timings, slow-query log, traces). You want the evidence before users complain.

## Judging a change

| Evidence in the change | Verdict |
|---|---|
| Profile, before and after, contained code | Honored |
| Plausible and free: a clearer built-in, one query instead of N | Fine. Do not demand a profile |
| "For speed", no numbers, more state or code | Fires: ask for a measurement or remove it |
| Code that runs once, or on tiny input | Fires: there is nothing to gain |
| A cache | Also ask what invalidates it, and what happens when it is stale |

Connection pools, timeouts and batch limits are usually about scarce resources, not speed. Judge them as design.

## Limits

- "3%" describes programs that are busy computing. It says nothing about I/O-bound services.
- Some budgets are known in advance (a frame time, a real-time deadline). Design for them from the start, and still measure.
- Better complexity is not always faster. Fancy algorithms lose when n is small.

## Key questions to surface

1. Which measurement identified this code as critical?
2. What is the goal, and are we missing it today?
3. What did the change gain, on realistic input?
4. What does it cost the next reader, and is that cost contained?

Sources: [Knuth 1974](https://dl.acm.org/doi/pdf/10.1145/356635.356640), [Meta's one-character fix, The Register](https://www.theregister.com/software/2025/03/09/ebpf-it-doesnt-stand-for-anything-but-it-might-mean-bank/1495487), [Pike's rules](https://www.cs.princeton.edu/courses/archive/spr01/cs217/pike.html)
