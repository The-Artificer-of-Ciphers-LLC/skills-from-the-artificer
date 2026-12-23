---
name: parkinsons-law
description: >-
  Apply Parkinson's Law when work, headcount or process grows without the need growing: "we always use all the time we're
  given", "should we set tighter deadlines?", sprint length, meetings that fill the hour, a team that keeps asking to grow, a
  new approval layer. For estimates that turn out too short use hofstadters-law; for people added to a late project use
  brooks-law; for features beyond the purpose use zawinskis-law.
---

# Parkinson's Law

> "It is a commonplace observation that work expands so as to fill the time available for its completion."
> — C. Northcote Parkinson, *The Economist*, 19 November 1955

## The core idea

That famous line is only his opening remark. The law itself is about **organizations**: the number of officials and the amount of work "are not related to each other at all". Managers want subordinates, not rivals, and officials make work for each other. His figures: from 1914 to 1928 the Royal Navy's large ships fell from 62 to 20, while Admiralty officials rose from 2,000 to 3,569.

It was satire with real numbers. Both halves are useful.

## Half one: time

What is known is more modest than the saying.
- In a small experiment, people given 5 minutes for a task took about 5, and people given 15 took about 11, not 15 (Aronson and Landy, 1967). People there could follow the time; later small studies without time cues point the same way (Brannon et al., 1999).
- Students with a one-week deadline finished on day 4, and with a two-week deadline on day 9 (Buehler et al., 1994). Part of that is probably starting late, so an early checkpoint may help as well as a shorter deadline.
- Pressure has a price: most good studies of software teams find **more output and lower quality** (Kuutila et al., 2020).

What to do:
1. **Fix the time and the quality bar; let the scope vary.** "Two weeks, tested, whichever of these are done, in this order."
2. **Define done first.** Without it, spare time turns into polish.
3. **Set an early checkpoint**, not only a final date.
4. **Keep one visible buffer** for the project and tight targets for the tasks. That is how this fits with `hofstadters-law`: commit to the late date, and work towards the likely one.

Do not squeeze work with a hard floor: data migrations, security review, soak tests, outside approvals.

## Half two: people and process

Fires on a new coordination role, an extra approval, another status meeting, or a team asking to grow.
1. What work exists now that did not exist before? Name it.
2. How much of the new work is people serving each other?
3. What will we stop doing? A process that never retires anything grows on its own.
4. Give each new step an end date and someone who has to argue to keep it.

The same goes for automation: a check, bot or report that nobody acts on is work that made itself.

## Limits

- "Universal" is too strong. Many people finish early.
- It does not say that a team is lazy. Extra time often goes into real improvements; ask whether they were the ones needed.
- Do not cut a date that already matches the record of similar work.

## Key questions to surface

1. Is "done" written down?
2. If this had half the time, what would we drop, and would anyone miss it?
3. Is this deadline short because of a need, or in order to apply pressure?
4. Has the work grown, or only the number of people and steps around it?

Sources: [Parkinson 1955](https://www.economist.com/news/1955/11/19/parkinsons-law), [Aronson and Landy, with replication](https://www.academia.edu/82484168/Further_steps_beyond_Parkinsons_Law_A_replication_and_extension_of_the_excess_time_effect), [Kuutila et al.](https://arxiv.org/abs/1901.05771), [Buehler et al.](https://web.mit.edu/curhan/www/docs/Articles/biases/67_J_Personality_and_Social_Psychology_366%2C_1994.pdf)
