---
name: conways-law
description: >-
  Apply Conway's Law when system boundaries and team boundaries meet: splitting a monolith, service or API ownership, a core
  versus plugin split, team reorganizations. Trigger on "who owns this service?", "our teams keep stepping on each other", "how
  should we split this system?", "why does our architecture look like this?". It says little about a system that one small team
  owns.
---

# Conway's Law

> "organizations which design systems (in the broad sense used here) are constrained to produce designs which are copies of the communication structures of these organizations."
> — Melvin Conway, "How Do Committees Invent?", *Datamation*, April 1968; named by Fred Brooks

## The core idea

Two parts of a system fit together only as well as the people behind them talked. For two components to work together, their designers must agree on an interface, so the paths along which people communicate limit the designs they can produce.

Conway wrote *communication* structure, not org chart. Look at who reviews whose code and who talks to whom; the chart is only a first guess.

## How to apply it

**Diagnosing.** When a boundary causes trouble, compare it with who changes each side. Typical mismatches:
- Two teams must change the same module for most features: the module boundary is in the wrong place, or the ownership is.
- One team owns both sides of a network call: the split needs a technical reason (scaling, isolation, another runtime), because the team structure gives none.
- An interface is vague or brittle: its two owners never really negotiated it.

**Planning.** Sketch the system first, form teams around that sketch, and expect to change both. Conway puts a preliminary concept before the organization, and warns that the first design is almost never the best, so keep the organization flexible. Freezing teams around an unproven split is the costly mistake.

**Setting a boundary.** Talk a lot to agree the contract, then little. A clean interface comes from close work at the start, not from two teams avoiding each other. *Team Topologies* has names for both phases: collaboration to find the boundary, X-as-a-Service to run it.

**Reshaping teams on purpose** (the Inverse Conway Maneuver, named by LeRoy and Simons, 2010) works best for a new system. With a rigid old one, the code does not follow the new chart by itself, and for a while people and code do not match.

## Evidence

- Organization metrics predicted failure-prone Windows Vista binaries with 86% precision and 84% recall, better than code churn or test coverage (Nagappan et al., 2008; one product).
- A review of 142 studies found the pattern fully in 70% of 50 studies of firms, but in only 28% of 18 studies of open collaborative projects (Colfer and Baldwin, 2016). It is a strong tendency, not a rule, and cause can run both ways.

## Limits

- **Small groups are exempt in practice.** Martin Fowler: a dozen or two people can talk informally, so the law does not affect the design. Do not propose a reorganization to one team or one maintainer.
- A module split inside one owner's code is a design question. Judge it on cohesion, not on this law.
- Let knowledge be wider than ownership. Teams that know only their own box miss the dependencies that bite them.

## Key questions to surface

1. Who changes each side of this boundary, and how often do both sides change together?
2. Did the owners negotiate this interface, or did it just happen?
3. Does the split match people who exist, or a chart we hope for?
4. If the boundary is wrong, what is cheaper to move: the code or the ownership?

Sources: [Conway 1968](https://www.melconway.com/Home/Committees_Paper.html), [Fowler](https://martinfowler.com/bliki/ConwaysLaw.html), [Nagappan et al.](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/tr-2008-11.pdf), [Colfer and Baldwin](https://academic.oup.com/icc/article/25/5/709/2198460)
