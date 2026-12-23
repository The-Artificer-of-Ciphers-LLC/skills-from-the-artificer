---
name: choose-boring-technology
description: >-
  Apply "Choose Boring Technology" when a new framework, library, language, datastore, queue or service is proposed. Trigger on
  "should we use X?", "what tech should we pick?", "should we add Redis or keep Postgres?", "is it worth trying Y?", or a new
  dependency in a pull request. Decides whether it earns its place, and what it retires. For rebuilding a whole system use
  galls-law.
---

# Choose Boring Technology

> "Let's say every company gets about three innovation tokens. You can spend these however you want, but the supply is fixed for a long while."
> — Dan McKinley, "Choose Boring Technology", 30 March 2015

## The core idea

"Boring" means well understood, above all in how it fails. New technology has more unknown unknowns, so spend novelty on the thing that makes your product special, not on the job queue. Boring does not mean bad: some old technology is both, and McKinley says to use none of that.

There are two separate costs, and they are easy to mix up:
- **Novelty** costs a token: nobody here knows how it fails.
- **Count** costs operations: every extra system needs monitoring, upgrades, backups and someone on call, even if it is mature. A boring but redundant tool costs no token and can still be wrong.

## How to apply it

1. **Solve it with nothing new.** How would you do this with what you have? The answer is almost never "we can't". If the real reason is that somebody wants to use the tool, stop here.
2. **Write down what makes the current stack too expensive or too hard** for this problem. A named, measured limit is a reason. "It is the standard choice" is not.
3. **Decide whether it adds or overlaps.**
   - *Purely additive* (no cache today, now a cache): nothing to retire. Steps 1 and 2 still have to justify it.
   - *Overlapping* (Redis Streams beside a Postgres queue): commit to moving the old use over, with an owner and a date. Do not plan to run two systems for one job forever.
4. **Prove it in production at low risk first**, not with a rewrite. If it fails, commit to moving the new work back to the old tool.
5. **Tell everyone who will run it.** A new datastore is a company-wide decision, not one pull request's.

## Boring still needs checking

- **Licence and governance.** Redis left its open source licence in March 2024, was forked as Valkey within days, and added AGPL in May 2025.
- **Maintenance.** Who maintains it, and how fast do security fixes arrive?
- **Your team.** Boring depends on who you are. Kubernetes is boring to one team and a token for another.

## Example

Rails 8 (November 2024) replaced Redis with database-backed queue, cache and messaging as its defaults. The queue ran 20 million jobs a day for one 37signals product, which gave it its own database server. "Use the database you have" goes further than people expect, and it still has to be sized.

## When something new is right

- The problem is your product's core, and existing tools hold it back.
- The written reason in step 2 survives a review. Etsy used Solr because faceted search on their old stack was not practical.
- It retires more than it adds.

For a development-only tool or a patch update the stakes are low, and this usually does not fire. "The coding agent does not know it" is a weak reason by itself, because agents can read documentation. "We could not review what it writes" is a better one.

## Key questions to surface

1. What exactly can our current stack not do, at what load, and who measured it?
2. What does this retire, and by when?
3. Who is on call for it, and how does it fail?
4. How many unfamiliar things are we already running?

Sources: [McKinley's essay](https://mcfunley.com/choose-boring-technology) and [talk](https://boringtechnology.club/), [Rails 8](https://rubyonrails.org/2024/11/7/rails-8-no-paas-required), [Solid Queue](https://dev.37signals.com/solid-queue-v1-0/)
