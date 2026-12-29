---
name: brooks-law
description: >-
  Apply Brooks's Law when people or AI agents are added to work that is late or under way: "we are behind, can we add two
  developers?", "would more agents finish this sooner?", or "throw people at it". Evaluates whether additions help before the
  deadline and identifies alternatives. For maximum parallel speed-up, use amdahls-law; for a team that grows while work does
  not, use parkinsons-law.
---

# Brooks's Law

> "Oversimplifying outrageously, we state Brooks's Law: Adding manpower to a late software project makes it later."
> — Frederick P. Brooks Jr., *The Mythical Man-Month*, 1975, p. 25

## The core idea

Cost equals people times months, but progress does not. Adding a person costs effort in three ways. The first two occur before help arrives, and the third persists:

- **Re-partitioning the work**, which discards some completed work.
- **Training**, delivered by the experts who are currently the bottleneck.
- **Communication.** Potential communication pairs grow as n(n − 1)/2: 5 people have 10 pairs, and 10 people have 45 pairs.

Sequential steps set the shortest possible schedule. The number of independent subtasks sets how many people can contribute.

"Oversimplifying outrageously" is part of the original statement. In 1995, Brooks still defended it as a rule of thumb against making the instinctive fix blindly.

## When adding people helps

| Condition | Why |
|---|---|
| Early, with most of the schedule remaining | Enough time remains to recover ramp-up cost |
| New people already know the codebase | Minimal training required |
| Work is naturally separate: another platform, independent fixes, or per-file migration | Minimal coordination and no re-partitioning |
| New people remove non-core work: builds, support, documentation | Existing experts stay focused |

## How to apply Brooks's Law

1. **Identify the constraint.** If work waits on one decision, one review, or one expert, extra hands lengthen that queue.
2. **List the week-one tasks** each new person can complete without asking anyone. Without independent tasks, adding people adds no speed.
3. **Compare ramp-up time with remaining schedule.** Use your own historical data. For reference, new engineers at Google took 12 to 22 weeks to reach a steady pace. That range depended on the metric and remote onboarding. In another study, tasks per month leveled off after 6 to 7 months in smaller projects. In a large project, that took up to 12 months.
4. **Evaluate alternatives first:** cut scope openly, or move the deadline once by a realistic margin. Brooks quotes: "Take no small slips."
5. **If you add people, add them once**, early, with a named mentor whose existing workload you reduce.

## AI agents

Agents start fast, but splitting, merge conflicts, and review overhead remain.
- **Assign work explicitly.** Do not let agents self-select. In one study, pre-assigned teams ran a median 1.26 times as fast as one agent. Self-organizing teams ran 0.85 times as fast because they overwrote files.
- **Keep dependent steps with one agent.** Splitting a dependent chain doubled completion time in the same study.
- **Match team structure to task shape.** In another study, coordinator teams performed 81% better than one agent on parallelizable financial tasks. Every multi-agent design performed worse on step-by-step planning (39% to 70% worse) and slightly worse on fixing GitHub issues (2% to 15% worse).

## Evidence

- Simulations support a qualified law. Adding people to a late project always increases cost. However, it delays delivery only when added near the end (Abdel-Hamid and Madnick, 1989) or when tasks depend on each other (Hsia et al., 1999).
- Adding people can succeed. Brooks cites a project that doubled its staff after a mid-project slip and met the original deadline (Stutzke, 1994).
- Output per person fell as teams grew in 58 open-source projects (Scholtes et al., 2016). A study of 201 GitHub projects found the same pattern (Gote et al., 2022). An earlier study found the opposite (Sornette et al., 2014), and authors disagree on the cause. Those studies compare steady team sizes rather than late additions.

## Limits

- The law addresses **catching up**, not routine hiring. Output per person can fall while total output rises, which can be worthwhile when the deadline is distant.
- Replacing someone who leaves is not adding headcount.
- Do not use this law to defend an understaffed team. If the original plan lacked sufficient staff, state that fact and re-plan.

## Key questions to surface

1. What exactly are we waiting for, and can a new person execute that work?
2. When does ramp-up end, and how much schedule remains afterward?
3. Who will train the new people, and what work will that mentor drop?
4. What scope can we drop instead, and who can approve that decision today?

Sources: [Brooks, publisher's page](https://www.oreilly.com/library/view/mythical-man-month-the/0201835959/), [Abdel-Hamid and Madnick](https://doi.org/10.1002/sdr.4260050202), [Hsia et al.](https://doi.org/10.1109/cmpsac.1999.814310), [Scholtes et al.](https://link.springer.com/article/10.1007/s10664-015-9406-4), [Gote et al.](https://www.sg.ethz.ch/publications/2022/gote2022big_data_big_insights/gote2022big.pdf), ramp-up at [Google](https://ieeexplore.ieee.org/document/10273824) and [Zhou and Mockus](https://mockus.org/papers/fluency.pdf), agents: [Mieczkowski et al.](https://arxiv.org/abs/2603.12229), [Kim et al.](https://arxiv.org/abs/2512.08296)
