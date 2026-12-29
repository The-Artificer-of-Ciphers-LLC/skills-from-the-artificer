---
name: galls-law
description: >-
  Apply Gall's Law when someone proposes building a large system from scratch or replacing one in a single step: a greenfield
  platform, a big-bang rewrite, or a one-weekend cutover. Trigger on "let us rewrite this properly", "start fresh", "the
  architecture is too complex to fix", or "build it right this time". For adding one new tool to a working stack, use
  choose-boring-technology.
---

# Gall's Law

> "A complex system that works is invariably found to have evolved from a simple system that worked. ... A complex system designed from scratch never works and cannot be made to work. You have to start over, beginning with a working simple system."
> — John Gall, *General Systemantics*, 1975 (quoted from secondary sources; endings vary by edition)

## The core idea

Nobody can predict how all parts of a large system will interact. Working systems evolved by running in production while small and receiving corrections as they grew. A large system that meets reality for the first time on launch day lacks those corrections.

Gall wrote a satirical book about systems in general, not an empirical study of software. Treat the law as a strong default, not a mathematical proof.

Gall also notes that a simple system **may or may not work**. Being small is insufficient; the system must work in real use before you expand it.

## Rewrite, port, or evolve

| Option | Effect on old behavior | Fits when |
|---|---|---|
| **Evolve** in place | Preserved | The structure can change in incremental steps |
| **Port** (same structure, new language or platform) | Preserved, bugs included | The platform is the bottleneck, not the design (for example, TypeScript 7 ported to Go line-by-line to preserve edge-case behavior) |
| **Replace in slices** (strangler fig) | Verified slice by slice | The design is flawed and the system must stay online |
| **Rewrite and switch together** | Rediscovered in production | Rare: the system is small, or nobody depends on it |

## How to apply Gall's Law

1. Define the smallest version that completes one real job end to end. Ship it to real users before building the rest. This discipline matters more with coding agents because generating large untested systems is now cheap.
2. For a replacement, run old and new systems in parallel and replay real inputs through both. Classify every difference as "keep" or "drop intentionally". Some legacy behavior is unwanted, so do not rebuild it by reflex.
3. Migrate users in cohorts. If you must switch everyone together, prepare a tested rollback path.
4. Budget for the transition: temporary routing code and running two systems cost money, and that cost is usually justified.
5. If a large new system has never worked, stop patching it. Cut it back to a working core and grow from there.

## Evidence

- Rationale: TSB migrated 5.2 million bank customers largely in one event in April 2018 with no rollback path. Normal service returned only in December, and regulators fined the bank £48.65m, citing governance, testing, and cutover failures.
- Across 1,471 large IT projects, average cost overrun was 27%, while one in six ran roughly 200% over budget (Flyvbjerg and Budzier, 2011). The primary risk of a big project is the extreme tail, not the average.

## Limits

- Start simple in **features**, not in foundational architecture. Multi-tenancy, identity, the data model, and security are expensive to retrofit, so decide them early.
- Some systems must be complete to be useful or compliant. Rehearse those systems with copies of real data before exposing real users.
- To remove one mysterious part rather than the whole system, use `chestertons-fence`.
- This law does not excuse keeping an unchangeable system. Evolution still requires active refactoring.

## Key questions to surface

1. What working system are we evolving from, or what is the smallest version we can run soon?
2. When does the first real user touch this system, and what can we still change afterward?
3. How will we discover undocumented behavior in the old system?
4. What is the rollback plan if the switch fails?

Sources: [Gall's wording](https://en.wikiquote.org/wiki/John_Gall), [Strangler fig](https://martinfowler.com/bliki/StranglerFigApplication.html), [TypeScript port](https://github.com/microsoft/typescript-go/discussions/410), [FCA on TSB](https://www.fca.org.uk/news/press-releases/tsb-fined-48m-operational-resilience-failings), [Flyvbjerg and Budzier](https://arxiv.org/abs/1304.0265)
