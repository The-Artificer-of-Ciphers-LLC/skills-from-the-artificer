---
name: leaky-abstractions
description: >-
  Apply the Law of Leaky Abstractions when a library, ORM, framework, runtime, or platform stops hiding what it promised to
  hide. Trigger on "the ORM is doing something weird", "why do I need to know the SQL?", "it works locally but not in the
  container", Windows path or argv surprises, a remote call treated as local, and deciding how much a new wrapper should hide.
---

# Law of Leaky Abstractions

> "All non-trivial abstractions, to some degree, are leaky."
> — Joel Spolsky, *Joel on Software*, 11 November 2002

## The core idea

An abstraction lets you work without knowing the layer below, until that layer fails or slows down in a way the abstraction cannot hide. TCP promises reliable delivery, yet if a cable is cut, the message does not arrive.

Spolsky focused on learning: abstractions "save us time working, but they don't save us time learning". He said the same of code generators, which now covers AI-written code: you still must understand what the tool wrote.

## Two kinds of leak

| | Performance leak | Semantic leak |
|---|---|---|
| What shows | It is slow or heavy | It behaves differently |
| Examples | ORM running one query per row; walking a 2D array by column; a "stream lines" loop loading everything because a file has no newlines | Remote call timing out with unknown outcome; lost update; path separator; argument list too long |
| Raises an error? | Usually not | Sometimes, far from the cause |
| Response | Make it visible (query log, plan, trace, timing), then tune one layer down | Put it in the interface: a timeout, an "unknown" result, an idempotency key |

Waldo et al. (1994) explained why remote calls belong on the right. You can tune latency, but partial failure must appear in the interface.

A recent performance leak: until Go 1.25 (August 2025), the Go runtime ignored container CPU limits and sized itself for the whole machine. The kernel then paused the process, and tail latency rose with no error anywhere.

## How to apply it

**When something leaks**
1. State what the layer hides and what came through.
2. Inspect **one** layer down, not all of them: read the SQL, the query plan, or the system call.
3. Fix the leak at the level that owns it. Fix one-query-per-row with eager loading in the ORM; do not drop the ORM.
4. Handle the leak in one place. Repeating the same workaround at five call sites shows a missing wrapper.

**When you build a wrapper**
- Keep the simple interface simple, and add a deliberate escape hatch: raw SQL, a timeout setting, or a pool size.
- Do not promise what you cannot keep. If `save()` may not save, give it a different name or return a clear status.
- Fail loudly, and attach the error from the lower layer.

## Limits

- "It leaks" is not a reason to remove a layer. All abstractions leak, and they still make larger systems possible.
- You do not have to master every layer in advance. Learn the layer below when it matters.
- A change that uses a library as documented does not trigger this law.

## Key questions to surface

1. What does this change now depend on that the abstraction was meant to hide?
2. Is the leak about speed or about meaning?
3. Will we see this leak in production, or only feel its effect?
4. Is it handled at one seam or scattered across call sites?

Sources: [Spolsky 2002](https://www.joelonsoftware.com/2002/11/11/the-law-of-leaky-abstractions/), [Waldo et al., *A Note on Distributed Computing*](https://scholar.harvard.edu/waldo/publications/note-distributed-computing), [Go 1.25 and containers](https://go.dev/blog/container-aware-gomaxprocs)
