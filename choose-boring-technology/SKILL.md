---
name: choose-boring-technology
description: >-
  Apply "Choose Boring Technology" when someone proposes a new framework, library, language, datastore, queue, or service.
  Trigger on "should we use X?", "what tech should we pick?", "should we add Redis or keep Postgres?", "is it worth trying Y?",
  or a new dependency in a pull request. Determines whether the technology earns its place and what it retires. For rebuilding a
  whole system, use galls-law.
---

# Choose Boring Technology

> "Let's say every company gets about three innovation tokens. You can spend these however you want, but the supply is fixed for a long while."
> — Dan McKinley, "Choose Boring Technology", 30 March 2015

## The core idea

"Boring" means well understood, especially in how it fails. New technology carries more unknown unknowns. Spend novelty on what makes your product distinct, not on the job queue. Boring does not mean bad: some old technology is both obscure and poor, and McKinley advises against using it.

Separate two distinct costs:
- **Novelty** spends an innovation token: nobody on the team knows how the tool fails.
- **Count** adds operational cost: every extra system needs monitoring, upgrades, backups, and on-call support, even when mature. A boring but redundant tool costs no token and can still be the wrong choice.

## How to apply this principle

1. **Try solving the problem with existing tools first.** Determine how to implement it with your current stack. If the real motive is wanting to try a new tool, stop here.
2. **Document why the current stack is too expensive or too limited** for this problem. A named, measured limit is a valid reason. "It is the standard choice" is not.
3. **Determine whether the tool adds a capability or overlaps.**
   - *Purely additive* (adding a first cache): nothing to retire, though steps 1 and 2 must still justify it.
   - *Overlapping* (adding Redis Streams beside a Postgres queue): commit to migrating the old usage, with an owner and a target date. Do not plan to run two systems for one job indefinitely.
4. **Prove the tool in production at low risk first**, not through a full rewrite. If it fails, commit to moving the new workload back to the old tool.
5. **Inform everyone who will operate it.** A new datastore is a company-wide decision, not a single pull request decision.

## Boring tools still require verification

- **License and governance.** Redis left its open-source license in March 2024, forked as Valkey within days, and added AGPL in May 2025.
- **Maintenance.** Check who maintains the project and how fast security fixes arrive.
- **Team fit.** What is boring depends on your team. Kubernetes is boring for one team and an innovation token for another.

## Example

Rails 8 (November 2024) replaced Redis with database-backed queue, cache, and messaging defaults. Solid Queue ran 20 million jobs per day for one 37signals product on its own database server. Existing databases handle more than teams expect, though capacity still requires sizing.

## When new technology is justified

- The problem is core to your product, and existing tools block progress.
- The written justification from step 2 survives peer review. Etsy adopted Solr because faceted search on their existing stack was impractical.
- The new tool retires more complexity than it adds.

For a development-only tool or a patch update, the stakes are low and this check rarely applies. "The coding agent does not know it" is a weak objection by itself, because agents can read documentation. "We cannot review what the agent writes in it" is a stronger objection.

## Key questions to surface

1. What specific task can our current stack not perform, at what load, and who measured it?
2. What existing tool does this retire, and by what date?
3. Who is on call for this tool, and how does it fail?
4. How many unfamiliar systems are we already operating?

Sources: [McKinley's essay](https://mcfunley.com/choose-boring-technology) and [talk](https://boringtechnology.club/), [Rails 8](https://rubyonrails.org/2024/11/7/rails-8-no-paas-required), [Solid Queue](https://dev.37signals.com/solid-queue-v1-0/)
