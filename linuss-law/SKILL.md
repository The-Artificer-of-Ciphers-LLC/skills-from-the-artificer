---
name: linuss-law
description: >-
  Apply Linus's Law when the question is who, or how many, should look at code or run it: reviewer counts, dropping or adding a
  reviewer, several AI reviewers, "we don't have time for reviews", "open source is more secure", beta programs and staged
  rollouts. Asks whether the eyes are independent and on the risky part. To review the code itself, use a code review skill.
---

# Linus's Law

> "Given a large enough beta-tester and co-developer base, almost every problem will be characterized quickly and the fix obvious to someone. Or, less formally, 'Given enough eyeballs, all bugs are shallow.'"
> — Eric S. Raymond, *The Cathedral and the Bazaar*, 1997; he named it after Linus Torvalds

## The core idea

The words are Raymond's, and he was not writing about code review. He meant many **users and co-developers running released code** and reporting what broke: more users means more ways of stressing the program, and debugging can be done in parallel.

So there are two separate levers. Do not swap one for the other.

| Lever | Finds | Do |
|---|---|---|
| More people **using** it | Failures in situations you never thought of | Release small and often, roll out in stages, collect crash reports, make reporting easy |
| More people **reading** it | Unclear code, wrong assumptions, some bugs | Two suitable reviewers, small changes |

## What the evidence says about review

- **It finds fewer bugs than people think.** At Microsoft about 15% of review comments pointed to a possible defect, and at least half were about maintainability (Czerwonka et al., 2015).
- **It still matters.** In three large projects, low review coverage went with up to two more defects per component after release, and low participation with up to five (McIntosh et al., 2014).
- **Two reviewers is about right** (Rigby and Bird, 2013). After that, add a specialist, not a third generalist.
- **Newcomers to the code miss more.** One third of their comments were judged useful, against two thirds by their third review of the same code.

## When the eyes are not there

- **Many users, few readers.** In most of the top open source packages, fewer than ten people write over 90% of the code (Census II, 2022).
- **xz, 2024:** the backdoor was found because one engineer looked into logins that took half a second longer, not by reading the repository. Part of it was only in the release archives.
- **Copies of one reviewer.** Three runs of one model with one prompt share the same blind spots. That is close to one reviewer with three votes.

## How to apply it

1. Find the riskiest part of the change (auth, money, data migration, concurrency) and name who with that skill looks at it.
2. Make the reviewers different: another background, another model, another question ("how would you break this?"). Pair an outsider with someone who knows the code.
3. Keep changes small. A [vendor study](https://static1.smartbear.co/support/media/resources/cc/book/code-review-cisco-case-study.pdf) advises under 200 changed lines, and at most 400.
4. Let tests, fuzzing and static analysis do what reading does badly.
5. For a dependency, check maintainers, audits and patch speed. "It is open source" only says that somebody could have looked.

## Limits

- A small change to low-risk code does not need a panel. One careful reviewer, or good tests, is enough.
- Many **authors** are not many reviewers. In one Linux kernel study, files changed by nine or more developers were more likely to have a vulnerability, not less (Meneely and Williams, 2009).

## Key questions to surface

1. Did anyone who understands this risk look at this part?
2. Would the second reviewer catch what the first one misses, and why?
3. How will we hear about a bug that only users meet, and how fast can we ship the fix?
4. Is this approval a review or a formality?

Sources: [Raymond](http://www.catb.org/~esr/writings/cathedral-bazaar/cathedral-bazaar/ar01s04.html), [Czerwonka et al.](https://www.microsoft.com/en-us/research/wp-content/uploads/2015/05/PID3556473.pdf), [Rigby and Bird](https://users.encs.concordia.ca/~pcr/paper/Rigby2013FSE.pdf), [McIntosh et al.](https://doi.org/10.1145/2597073.2597076), [xz report](https://www.openwall.com/lists/oss-security/2024/03/29/4), [Census II](https://www.linuxfoundation.org/hubfs/Research%20Reports/lfr_harvard_censusII_mar2022_042824b.pdf)
