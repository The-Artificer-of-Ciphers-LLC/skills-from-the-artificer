---
name: hofstadters-law
description: >-
  Apply Hofstadter's Law when someone gives, asks for or relies on an estimate: "how long will this take?", "we always run
  over", "we keep missing deadlines", a schedule, a roadmap date, a buffer. Bases the number on what similar work really took.
  For work that expands because the deadline is far away, use parkinsons-law.
---

# Hofstadter's Law

> "It always takes longer than you expect, even when you take into account Hofstadter's Law."
> — Douglas Hofstadter, *Gödel, Escher, Bach*, 1979, p. 152

## The core idea

Hofstadter was writing about computer chess: experts kept saying that a world-champion program was ten years away. The joke in the second half is the lesson. Knowing that you underestimate does not fix it, because you correct a number that came from the wrong place.

The cause is the **planning fallacy** (Kahneman and Tversky, 1979): people picture how this job will go and leave out how the last ones went, even when they know that those ran late.

## Evidence

In one study (Buehler et al., 1994) students predicted 34 days for a thesis and took 56. Fewer than half finished by the date they gave for "if everything went as poorly as it possibly could". So a gut-feeling worst case is about a coin toss.

In another part of it, asking people to remember past jobs changed little. Making them **say how past finish times apply to this job** raised on-time completion from 29% to 60%.

## How to apply it

1. **Start from the record.** "The last three like this took 16, 18 and 21 days." Move away from that only for a difference you can name.
2. **Estimate twice**: once from the record, once by adding up the parts. If they disagree, find out what the parts list is missing: review, integration, deployment, waiting.
3. **Give a range that leans late.** Work can finish a little early and very late. "10 days, plus or minus 3" is the wrong shape.
4. **Commit to the late end, plan for the middle.** Keep the difference as one visible buffer at the end. Buffer hidden inside each task gets used (see `parkinsons-law`).
5. **Count the merges.** Two parallel tracks that are each 60% likely to be on time give 36% when both must be.
6. **Estimate again after the first real piece ships.** That is the best data you will get.

No record at all? Do a small slice first and time it. Doubling a guess is the last resort, and it is still a guess.

The three-point formula, (best + 4 × likely + worst) / 6, gives an expected value with about even odds. It is not a buffered date.

## Limits

- For large projects no average buffer is enough. Of 1,471 IT projects, one in six ran about 200% over cost (Flyvbjerg and Budzier, 2011). Cut the size, or set points at which you stop.
- History helps the average more than any single estimate.
- If the date is fixed, estimate the scope instead. Adding people near the end can make it later (see `brooks-law`).

## Key questions to surface

1. What did the last similar piece of work really take, from start to in use?
2. What is different this time, and does it make it longer or shorter?
3. Is this number a target, a forecast or a commitment?
4. Where is the buffer, and who can see it?

Sources: [Buehler, Griffin and Ross 1994](https://web.mit.edu/curhan/www/docs/Articles/biases/67_J_Personality_and_Social_Psychology_366%2C_1994.pdf), [Flyvbjerg and Budzier](https://arxiv.org/abs/1304.0265), [Jørgensen's review](https://cms.simula.no/sites/default/files/publications/SE.4.Joergensen.2004.c.pdf), [GAO Schedule Guide](https://www.gao.gov/products/gao-16-89g)
