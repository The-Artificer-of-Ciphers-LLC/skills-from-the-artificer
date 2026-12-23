---
name: galls-law
description: >-
  Apply Gall's Law when someone wants to build a large system from scratch or replace one in a single step: a greenfield
  platform, a big-bang rewrite, a one-weekend cutover. Trigger on "let's rewrite this properly", "start fresh", "the
  architecture is too complex to fix", "build it right this time". For adding one new tool to a working stack, use
  choose-boring-technology.
---

# Gall's Law

> "A complex system that works is invariably found to have evolved from a simple system that worked. ... A complex system designed from scratch never works and cannot be made to work. You have to start over, beginning with a working simple system."
> — John Gall, *General Systemantics*, 1975 (quoted from secondary sources; endings vary by edition)

## The core idea

Nobody can foresee how the parts of a large system will interact. Systems that work got there by being used while they were small, and by being corrected as they grew. A large system that first meets reality on launch day has had no such correction.

Gall wrote a witty book about systems of all kinds, not a study of software. Use the law as a strong default, not as proof.

He adds a line that people forget: a simple system **may or may not work**. Being small is not enough. It has to work, and be in use, before you build on it.

## Rewrite, port or evolve

| Option | What happens to old behavior | Fits when |
|---|---|---|
| **Evolve** in place | Kept | The structure can be changed step by step |
| **Port** (same structure, new language or platform) | Kept, bugs included | The platform is the problem, not the design. TypeScript 7 was ported to Go line by line, because projects rely on every quirk of the old one |
| **Replace piece by piece** (strangler fig) | Checked slice by slice | The design is the problem and the system must stay up |
| **Rewrite and cut over at once** | Rediscovered in production | Rarely. The system is small, or nobody depends on it |

## How to apply it

1. Name the smallest version that does one real job end to end. Ship it to real users before you generate the rest. This matters more with coding agents, because producing a large untested system is now cheap.
2. For a replacement, run old and new side by side, replay real inputs through both, and sort every difference into "keep" or "drop on purpose". Some old behavior is unwanted, so do not rebuild it by reflex.
3. Move users in groups. If you must switch once, have a tested way back.
4. Budget for the transition: temporary routing code and two running systems cost money. It is usually worth it.
5. If a large new system has never worked, stop patching. Cut it back to a core that does, and grow from there.

## Evidence

- TSB moved 5.2 million bank customers mostly in one event in April 2018, with no way back. Service returned to normal only in December, and regulators fined it £48.65m. They faulted governance and testing as well as the cutover.
- Of 1,471 large IT projects, the average ran 27% over cost, but one in six ran about 200% over (Flyvbjerg and Budzier, 2011). The danger of a big project is the tail, not the average.

## Limits

- Start simple in **features**, not in everything. Tenancy, identity, the data model and security are expensive to add later, so decide them early.
- Some systems must be complete to be useful or legal. Then rehearse with copies of real data instead of real users.
- To remove one odd part rather than the system, use `chestertons-fence`.
- The law is no excuse to keep a system nobody can change. "Evolve" still means changing it.

## Key questions to surface

1. What working system are we evolving from? If none, what is the smallest one we can have running soon?
2. When does the first real user touch this, and what can we still change after that?
3. How do we learn what the old system does that nobody wrote down?
4. What is the way back if the switch fails?

Sources: [Gall's wording](https://en.wikiquote.org/wiki/John_Gall), [Strangler fig](https://martinfowler.com/bliki/StranglerFigApplication.html), [TypeScript port](https://github.com/microsoft/typescript-go/discussions/410), [FCA on TSB](https://www.fca.org.uk/news/press-releases/tsb-fined-48m-operational-resilience-failings), [Flyvbjerg and Budzier](https://arxiv.org/abs/1304.0265)
