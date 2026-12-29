---
name: conways-law
description: >-
  Apply Conway's Law when system boundaries and team boundaries meet: splitting a monolith, service or API ownership, a core
  versus plugin split, or team reorganizations. Trigger on "who owns this service?", "our teams keep stepping on each other",
  "how should we split this system?", or "why does our architecture look like this?". It has little effect on a system owned by
  one small team.
---

# Conway's Law

> "organizations which design systems (in the broad sense used here) are constrained to produce designs which are copies of the communication structures of these organizations."
> — Melvin Conway, "How Do Committees Invent?", *Datamation*, April 1968; named by Fred Brooks

## The core idea

Two parts of a system integrate only as well as the people behind them communicate. For two components to work together, their designers must agree on an interface. Communication paths therefore limit the designs an organization can produce.

Conway wrote *communication* structure, not org chart. Inspect who reviews whose code and who talks to whom; the org chart is only an initial approximation.

## How to apply Conway's Law

**Diagnosing.** When a boundary causes friction, compare it against who modifies each side. Common mismatches:
- Two teams modify the same module for most features: either the module boundary or team ownership is misplaced.
- One team owns both sides of a network call. The split needs a technical reason (scaling, isolation, or another runtime), because team structure provides none.
- An interface is vague or brittle: its two owners never negotiated the contract.

**Planning.** Sketch the system first, form teams around that sketch, and expect to adjust both. Conway places a preliminary concept before the organization and warns that the first design is rarely optimal. Keep the organization flexible; freezing teams around an unproven split is costly.

**Setting a boundary.** Communicate closely to agree on the contract, then communicate less. A clean interface comes from active collaboration at the start, not from teams avoiding each other. *Team Topologies* names two modes for this. Teams use collaboration to discover the boundary, and X-as-a-Service to operate it.

**Reshaping teams intentionally** (the Inverse Conway Maneuver, named by LeRoy and Simons, 2010) works best for a new system. With a rigid legacy system, code does not reorganize itself to match a new org chart, so people and code stay misaligned for a time.

## Evidence

- Organization metrics predicted failure-prone Windows Vista binaries with 86% precision and 84% recall, outperforming code churn and test coverage (Nagappan et al., 2008; single product).
- A review of 142 studies found the mirroring pattern fully in 70% of 50 firm studies. It appeared in only 28% of 18 open collaborative projects (Colfer and Baldwin, 2016). It is a strong tendency, not a deterministic rule, and causality can run in both directions.

## Limits

- **Small groups are exempt in practice.** As Martin Fowler notes, a dozen or two people can communicate informally. Thus, the law does not constrain their design. Do not propose a reorganization to one small team or a single maintainer.
- A module split inside one owner's codebase is a design question. Judge it on cohesion, not on this law.
- Keep knowledge broader than ownership. Teams that understand only their own component miss cross-boundary dependencies.

## Key questions to surface

1. Who modifies each side of this boundary, and how often do both sides change together?
2. Did the owners negotiate this interface, or did it emerge accidentally?
3. Does the split match actual people and teams, or an ideal chart?
4. If the boundary is wrong, what is cheaper to move: the code or the ownership?

Sources: [Conway 1968](https://www.melconway.com/Home/Committees_Paper.html), [Fowler](https://martinfowler.com/bliki/ConwaysLaw.html), [Nagappan et al.](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/tr-2008-11.pdf), [Colfer and Baldwin](https://academic.oup.com/icc/article/25/5/709/2198460)
