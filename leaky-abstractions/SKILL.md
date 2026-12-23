---
name: leaky-abstractions
description: >-
  Apply the Law of Leaky Abstractions when a library, ORM, framework, runtime or platform stops hiding what it promised to
  hide. Trigger on "the ORM is doing something weird", "why do I need to know the SQL?", "it works locally but not in the
  container", Windows path or argv surprises, a remote call treated as local, and on deciding how much a new wrapper should
  hide.
---

# Law of Leaky Abstractions

> "All non-trivial abstractions, to some degree, are leaky."
> — Joel Spolsky, *Joel on Software*, 11 November 2002

## The core idea

An abstraction lets you work without knowing the layer below, until that layer fails or gets slow in a way the abstraction cannot hide. TCP promises reliable delivery, but if the cable is cut, the message does not arrive.

Spolsky's point was mostly about learning: abstractions "save us time working, but they don't save us time learning". He said the same of code generators, which now covers AI-written code: you still need to understand what it wrote.

## Two kinds of leak

| | Performance leak | Semantic leak |
|---|---|---|
| What shows | It is slow or heavy | It behaves differently |
| Examples | An ORM that runs one query per row; walking a two-dimensional array by column instead of by row; a "stream lines" loop that loads everything because the file has no newlines | A remote call that times out with unknown outcome; a lost update; a path separator; an argument list that is too long |
| Raises an error? | Usually not | Sometimes, far from the cause |
| Response | Make it visible (query log, plan, trace, timing), then tune one layer down | Put it in the interface: a timeout, an "unknown" result, an idempotency key |

Waldo et al. (1994) showed why remote calls belong on the right: latency can be tuned, but partial failure cannot be hidden and has to appear in the interface.

A recent performance leak between two layers: until Go 1.25 (August 2025) the Go runtime ignored container CPU limits and sized itself for the whole machine. The kernel then paused the process, and tail latency rose with no error anywhere.

## How to apply it

**When something leaks**
1. Say what the layer hides and what came through.
2. Go down **one** layer, not all of them: read the SQL, the plan, the system call.
3. Fix it at the level that owns it. One query per row is cured by eager loading in the ORM, not by dropping the ORM.
4. Handle it in one place. The same workaround at five call sites means that a wrapper is missing.

**When building a wrapper**
- Keep the simple interface simple, and add a separate, deliberate way to reach through: raw SQL, a timeout setting, a pool size.
- Do not promise what you cannot keep. `save()` that may not have saved needs a different name or a result that says so.
- Fail loudly, with the lower layer's error attached.

## Limits

- "It leaks" is not a reason to remove a layer. All of them leak, and they still make larger systems possible.
- You do not have to master every layer in advance. Learn the one below when it matters.
- A change that only uses a library as documented does not fire this law.

## Key questions to surface

1. What does this change now depend on that the abstraction was meant to hide?
2. Is the leak about speed or about meaning?
3. Would we see it in production, or only feel it?
4. Is it handled at one seam or scattered?

Sources: [Spolsky 2002](https://www.joelonsoftware.com/2002/11/11/the-law-of-leaky-abstractions/), [Waldo et al., *A Note on Distributed Computing*](https://scholar.harvard.edu/waldo/publications/note-distributed-computing), [Go 1.25 and containers](https://go.dev/blog/container-aware-gomaxprocs)
