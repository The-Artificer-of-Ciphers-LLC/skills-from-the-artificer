---
name: chestertons-fence
description: >-
  Apply Chesterton's Fence before removing, bypassing or simplifying something whose purpose is unknown: an odd check, a sleep, a
  retry, a config flag, a skipped test, an old rule or approval step. Trigger on "why is this here?", "this looks useless, can I
  delete it?", "nobody knows what this does". Finds the reason first, then decides. If the worry is callers who depend on
  behavior, use hyrums-law; for replacing a whole system, galls-law.
---

# Chesterton's Fence

> "If you don't see the use of it, I certainly won't let you clear it away. Go away and think. Then, when you can come back and tell me that you do see the use of it, I may allow you to destroy it."
> — G. K. Chesterton, "The Drift from Domesticity", in *The Thing*, 1929

## The core idea

Someone finds a fence across a road, sees no use for it and wants it gone. The quote is the answer. Not seeing a reason says something about you, not yet about the fence.

It is **not** a rule against removing things. Chesterton says that whoever knows the purpose may well find that it was a bad one, or is no longer served. Then the fence can go. The order matters: understand, then decide.

He was writing about social institutions, not code. The short version ("Don't ever take a fence down until…") is not his wording; it comes from a 1945 notebook of John F. Kennedy, who credited him.

## Two failures, one on each side

- **Removed without understanding.** In 2006 a Debian maintainer removed two near-identical lines from OpenSSL because a memory checker complained. One was safe to drop. The other fed in all the randomness except the process ID. For about 20 months, SSH keys of a given type and size had only 32,767 possible values. The maintainer had asked on the mailing list, and the replies favored removal, so **asking is not the same as finding out what the line does**.
- **Not needed, and left in place.** Knight Capital stopped using a trading function in 2003 but kept the code, and broke it unnoticed in 2005. In 2012 a new feature reused its flag, the rollout missed one of eight servers, and 45 minutes of trading cost $460 million.

## How to apply it

1. **Look for the reason**, in proportion to the risk: `git log -S` and blame back to the commit that added it (past reformatting and moves), its pull request and issue, tests that fail without it, comments, decision records, then the author.
2. **Say what it does**, from the code itself, and why, with the source. Mark a guess as a guess.
3. **Decide:**

| What you found | Do |
|---|---|
| The reason still holds | Keep it, and write the reason beside it |
| The reason is gone (old browser, fixed bug, dead customer) | Remove it all, flag and tests included, and name the reason in the commit |
| The reason holds, the solution is poor | Replace it, and test the case it covered |
| No reason after a fair search | Go to step 4 |

4. **Let use decide.** Check references and run logs. Switch it off in a way you can undo, wait through a full cycle (month end, a yearly job), then delete. Meta's removal system for unused code follows similar steps (check use, block, wait, delete) and has deleted over 100 million lines.
5. **When you add something odd**, write why, and when it can go.

## With AI agents

- An agent can always produce a believable reason. Accept one only with a commit, issue or test behind it.
- Agents also err the other way. In one study an estimated 29% of passing patches kept code that the developers had removed and routed around it. Some were valid fixes, but the old path stayed. When the reason is gone, delete.

## Evidence

- Reasons do go missing. Among 371 hard questions about code from 179 Microsoft developers, the largest of 21 groups was about rationale (42 questions; LaToza and Myers, 2010). Of 17 developers watched for about 90 minutes each, 6 looked for why code was written as it was, and put off or gave up 44% of those searches (Ko et al., 2007).
- No study was found that tests whether looking for the reason first prevents failures.

## Limits

- **Cheap to undo, small effect:** just try it.
- **Proven unused** is enough. You need not know why dead code was written.
- **Harm now** comes first. Switch off what is causing an outage or a leak, then find out why it was there.
- It puts the work on whoever wants the change. Do not use it to block one: if you defend the fence, say what it is for.

## Key questions to surface

1. What does this do, and who says why it is here?
2. Does that reason still hold today?
3. If nobody knows, how would we notice that we were wrong, and how fast could we put it back?
4. Are we removing all of it, or leaving a piece that can still run?

Sources: [Chesterton's text](https://www.gkc.org.uk/gkc/books/The_Thing.txt), [Kennedy's version](https://www.chesterton.org/taking-a-fence-down/), [Debian advisory](https://www.debian.org/security/2008/dsa-1571) and [Russ Cox's account](https://research.swtch.com/openssl), [SEC order on Knight](https://www.sec.gov/files/litigation/admin/2013/34-70694.pdf), [Meta](https://dl.acm.org/doi/10.1145/3611643.3613871), [agents and deletion](https://arxiv.org/abs/2607.28887), [LaToza and Myers](https://people.cs.gmu.edu/~tlatoza/papers/plateau2010.pdf), [Ko et al.](https://faculty.washington.edu/ajko/papers/Ko2007InformationNeeds.pdf)
