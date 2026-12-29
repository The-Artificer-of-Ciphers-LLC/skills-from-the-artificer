---
name: chestertons-fence
description: >-
  Apply Chesterton's Fence before removing, bypassing, or simplifying something whose purpose is unknown: an odd check, a sleep,
  a retry, a config flag, a skipped test, an old rule, or an approval step. Trigger on "why is this here?", "this looks useless,
  can I delete it?", or "nobody knows what this does". Determines the reason first, then decides. If callers depend on
  behavior, use hyrums-law; for replacing a whole system, use galls-law.
---

# Chesterton's Fence

> "If you don't see the use of it, I certainly won't let you clear it away. Go away and think. Then, when you can come back and tell me that you do see the use of it, I may allow you to destroy it."
> — G. K. Chesterton, "The Drift from Domesticity", in *The Thing*, 1929

## The core idea

Someone finds a fence across a road, sees no use for it, and wants it removed. Not seeing a reason reveals a gap in your knowledge, not a flaw in the fence.

This principle is **not** a rule against removing things. Chesterton notes that after you learn the purpose, you may find it was bad or is now obsolete. Then you can remove the fence. The order matters: understand first, then decide.

Chesterton wrote about social institutions, not software. The common short phrasing ("Don't ever take a fence down until…") comes from a 1945 notebook of John F. Kennedy, who credited Chesterton.

## Two failures, one on each side

- **Removed without understanding.** Rationale: in 2006, a Debian maintainer removed two near-identical lines from OpenSSL because a memory checker complained. One line was safe to drop, but the other supplied all entropy except the process ID. For approximately 20 months, generated SSH keys of a given type and size had only 32,767 possible values. Mailing-list replies had approved the removal, which shows that **asking opinions is not equivalent to tracing what code does**.
- **Obsolete code left in place.** Rationale: Knight Capital stopped using a trading function in 2003, kept the code, and broke it unnoticed in 2005. In 2012, a new feature reused its flag, deployment missed one of eight servers, and 45 minutes of trading cost $460 million.

## How to apply Chesterton's Fence

1. **Search for the reason** in proportion to the risk. Run `git log -S` and blame back to the originating commit past reformatting and moves. Check the pull request, issue, failing tests when removed, comments, decision records, and the original author.
2. **State what the code does** from reading it, and state why with a cited source. Label any guess explicitly as a guess.
3. **Decide based on the evidence:**

| Finding | Action |
|---|---|
| The reason still holds | Keep the code, and document the reason beside it |
| The reason is obsolete (old browser, fixed bug, former customer) | Remove the code, flag, and tests, and record the reason in the commit |
| The reason holds, but the implementation is poor | Replace the implementation, and add a test for the covered case |
| No reason found after a thorough search | Proceed to step 4 |

4. **Test removal through usage.** Check references and runtime logs. Disable the behavior reversibly, wait through a full cycle (month end or annual job), and then delete it. Meta's dead-code removal system follows similar steps (check use, block, wait, delete) and has deleted over 100 million lines.
5. **When you add unusual code**, document why it exists and when teams can remove it.

## With AI agents

- An agent can always invent a plausible reason. Accept an explanation only when backed by a commit, issue, or test.
- Agents also fail in the opposite direction. In one study, an estimated 29% of passing patches kept obsolete code and routed around it. When the reason is gone, delete the old code.

## Evidence

- Rationale often goes missing. Among 371 hard questions about code from 179 Microsoft developers, the largest of 21 categories concerned rationale (42 questions; LaToza and Myers, 2010). In another study, 17 developers were observed for 90 minutes each. Six searched for why code existed and postponed or abandoned 44% of those searches (Ko et al., 2007).
- No controlled study was found that tests whether checking rationale first prevents failures.

## Limits

- **Cheap to reverse with small impact:** test the change directly.
- **Proven unused code:** delete it without researching why someone originally wrote it.
- **Active harm takes priority.** Disable code causing an outage or data leak first, then investigate why it existed.
- This rule places the burden of investigation on the person proposing the change. Do not use it to block changes unfairly: if you defend the fence, state its purpose.

## Key questions to surface

1. What does this code do, and what source explains why it is here?
2. Does that reason still hold today?
3. If nobody knows, how will we detect a mistake, and how fast can we restore it?
4. Are we removing all of it, or leaving a fragment that can still execute?

Sources: [Chesterton's text](https://www.gkc.org.uk/gkc/books/The_Thing.txt), [Kennedy's version](https://www.chesterton.org/taking-a-fence-down/), [Debian advisory](https://www.debian.org/security/2008/dsa-1571) and [Russ Cox's account](https://research.swtch.com/openssl), [SEC order on Knight](https://www.sec.gov/files/litigation/admin/2013/34-70694.pdf), [Meta](https://dl.acm.org/doi/10.1145/3611643.3613871), [agents and deletion](https://arxiv.org/abs/2607.28887), [LaToza and Myers](https://people.cs.gmu.edu/~tlatoza/papers/plateau2010.pdf), [Ko et al.](https://faculty.washington.edu/ajko/papers/Ko2007InformationNeeds.pdf)
