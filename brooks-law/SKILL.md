---
name: brooks-law
description: >-
  Apply Brooks's Law when people or AI agents would be added to work that is late or under way: "we're behind, can we add two
  developers?", "would more agents finish this sooner?", "throw people at it". Asks whether they can help before the deadline,
  and what to do instead. For how much a parallel run can gain at most, use amdahls-law; for a team that grows while the work
  does not, use parkinsons-law.
---

# Brooks's Law

> "Oversimplifying outrageously, we state Brooks's Law: Adding manpower to a late software project makes it later."
> — Frederick P. Brooks Jr., *The Mythical Man-Month*, 1975, p. 25

## The core idea

Cost is people times months. Progress is not. Adding someone costs effort in three ways. The first two come before the help does; the third stays:

- **Splitting the work again**, which loses some finished work.
- **Training**, given by the people who are now the bottleneck.
- **Communication.** Pairs who may need to talk grow as n(n − 1)/2: 5 people have 10, 10 people have 45.

So the **sequential steps** set the shortest schedule, and the number of **independent subtasks** sets how many people can help.

"Oversimplifying outrageously" is part of the law. In 1995 he still stood by it as a rule of thumb against "blindly making the instinctive fix".

## When adding does help

| Condition | Why |
|---|---|
| Early, with most of the schedule left | There is time to earn back the ramp-up |
| The new people already know the code | Little training |
| The work is separate by nature: another platform, a list of independent fixes, a migration by file | Little talk, no new split |
| They take work **off** the team: builds, support, documentation | The experts keep going |

## How to apply it

1. **Find the constraint.** If the work waits on one decision, one review or one expert, more hands lengthen that queue.
2. **Name the tasks** each new person would do in week one without asking anyone. No list, no gain.
3. **Compare ramp-up with the time left.** Use your own record. For orientation: new engineers at Google took 12 to 22 weeks to reach a steady pace, depending on the measure and on remote onboarding. In another study the number of tasks per month leveled off after 6 to 7 months in smaller projects and up to 12 in a large one.
4. **Price the alternatives first:** cut scope openly, or move the date once and by enough. Brooks quotes "Take no small slips."
5. **If you add, add once**, early, with a named mentor whose own work you reduce.

## AI agents

Agents start fast, but splitting, conflicts and review remain.
- **Assign the work; do not let agents pick it.** In one study teams with coding tasks assigned in advance ran a median 1.26 times as fast as one agent, and self-organizing teams 0.85 times, so slower. They overwrote each other's files.
- **Keep steps that depend on each other with one agent.** Splitting such a chain doubled the time in the same study.
- **Match the shape of the task.** In another, teams with a coordinator did 81% better than one agent on financial analysis that splits well. Every team design did worse on step-by-step planning (39 to 70%) and slightly worse on fixing GitHub issues (2 to 15%).

## Evidence

- Simulations support a softer law: adding people to a late project always costs more, but makes it later only when they come near the end (Abdel-Hamid and Madnick, 1989, medium-sized projects) or when the tasks depend on each other (Hsia et al., 1999).
- It can work. Brooks himself cites a project that doubled its staff after a slip halfway and met the original date (Stutzke, 1994).
- Output per person fell as teams grew in 58 open-source projects (Scholtes et al., 2016) and in 201 GitHub projects (Gote et al., 2022). An earlier study found the opposite (Sornette et al., 2014), and the authors disagree on why. All of them compare team sizes, not people added to a late project.

## Limits

- It is about **catching up**, not about hiring. Output per person can fall while total output rises, and with the date far away that can be worth paying for.
- Replacing someone who leaves is not adding.
- It is no defense for an understaffed team. If the plan never had enough people, say so and plan again.

## Key questions to surface

1. What exactly are we waiting for, and can a new person do that part?
2. When does ramp-up end, and what date is left after that?
3. Who will train them, and what will that person stop doing?
4. What could we drop instead, and who can decide that today?

Sources: [Brooks, publisher's page](https://www.oreilly.com/library/view/mythical-man-month-the/0201835959/), [Abdel-Hamid and Madnick](https://doi.org/10.1002/sdr.4260050202), [Hsia et al.](https://doi.org/10.1109/cmpsac.1999.814310), [Scholtes et al.](https://link.springer.com/article/10.1007/s10664-015-9406-4), [Gote et al.](https://www.sg.ethz.ch/publications/2022/gote2022big_data_big_insights/gote2022big.pdf), ramp-up at [Google](https://ieeexplore.ieee.org/document/10273824) and [Zhou and Mockus](https://mockus.org/papers/fluency.pdf), agents: [Mieczkowski et al.](https://arxiv.org/abs/2603.12229), [Kim et al.](https://arxiv.org/abs/2512.08296)
