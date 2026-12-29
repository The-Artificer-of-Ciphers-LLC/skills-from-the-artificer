---
name: parkinsons-law
description: >-
  Apply Parkinson's Law when work, headcount, or process grows without matching need: "we always use all the time we are
  given", "should we set tighter deadlines?", sprint length, meetings that fill the hour, a team asking to grow, or a new
  approval layer. Use hofstadters-law for short estimates; use brooks-law for people added late; use zawinskis-law for
  feature creep.
---

# Parkinson's Law

> "It is a commonplace observation that work expands so as to fill the time available for its completion."
> — C. Northcote Parkinson, *The Economist*, 19 November 1955

## The core idea

That famous line is only his opening remark. The law itself addresses **organizations**: the number of officials and the amount of work "are not related to each other at all". Managers want subordinates, not rivals, and officials create work for each other. His figures: from 1914 to 1928, Royal Navy large ships fell from 62 to 20, while Admiralty officials rose from 2,000 to 3,569.

It was satire with real numbers. Both halves are useful.

## Half one: time

Observed effects are more modest than the saying.
- In a small experiment, people given 5 minutes took about 5, and people given 15 took about 11, not 15 (Aronson and Landy, 1967). Later small studies without time cues point the same way (Brannon et al., 1999).
- Students with a one-week deadline finished on day 4, and with a two-week deadline on day 9 (Buehler et al., 1994). Starting late explains part of that gap, so an early checkpoint helps as much as a shorter deadline.
- Time pressure has a cost: most good studies of software teams find **more output and lower quality** (Kuutila et al., 2020).

What to do:
1. **Fix time and quality; let scope vary.** State: "Two weeks, tested, whichever of these items finish, in priority order."
2. **Define "done" first.** Without a clear finish line, spare time turns into polish.
3. **Set an early checkpoint**, not only a final date.
4. **Keep one visible buffer** for the project and tight targets for tasks. That pairs with `hofstadters-law`: commit to the late date, and work toward the likely date.

Do not squeeze work with a hard floor: data migrations, security reviews, soak tests, or external approvals.

## Half two: people and process

Trigger on a new coordination role, an extra approval, another status meeting, or a team asking to grow.
1. Name the new work that exists now and did not exist before.
2. Measure how much of the new work consists of people serving each other.
3. Decide what you will stop doing. A process that never retires anything grows on its own.
4. Give each new step an end date and an owner who must justify keeping it.

The same rule applies to automation: a check, bot, or report that nobody acts on is self-generating work.

## Limits

- "Universal" is too strong. Many people finish early.
- The law does not imply a lazy team. Extra time often funds real improvements; ask whether those were the needed ones.
- Do not cut a date that already matches the historical record of similar work.

## Key questions to surface

1. Did anyone write down the definition of "done"?
2. If this had half the time, what would we drop, and would anyone miss it?
3. Is this deadline short because of a real need, or to apply pressure?
4. Did the actual work grow, or only the people and steps around it?

Sources: [Parkinson 1955](https://www.economist.com/news/1955/11/19/parkinsons-law), [Aronson and Landy, with replication](https://www.academia.edu/82484168/Further_steps_beyond_Parkinsons_Law_A_replication_and_extension_of_the_excess_time_effect), [Kuutila et al.](https://arxiv.org/abs/1901.05771), [Buehler et al.](https://web.mit.edu/curhan/www/docs/Articles/biases/67_J_Personality_and_Social_Psychology_366%2C_1994.pdf)
