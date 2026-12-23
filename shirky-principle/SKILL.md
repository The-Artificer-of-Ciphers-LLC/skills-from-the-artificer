---
name: shirky-principle
description: >-
  Apply the Shirky Principle when a tool, team, vendor or process seems to keep alive the problem it exists to solve: a legacy
  system that will not die, "we only keep it because ops says we need it", a vendor who says the problem can never be fully
  solved. Weighs incentives on both sides without treating an incentive as proof.
---

# Shirky Principle

> "Institutions will try to preserve the problem to which they are the solution."
> — Clay Shirky, SXSW talk, March 2010, as reported at the time; named by Kevin Kelly

## The core idea

An organization built around a problem has budget, jobs and skills that depend on that problem. A real fix threatens them, so the fix tends to be slow, partial or "not ready yet". Kelly's version says that they often do this **inadvertently**. Expect inertia more often than sabotage.

It is an observation, not a measured law.

## An incentive is not a proof

The easy mistake is to answer an objection by pointing at who made it. A platform team that objects to a hosted service may protect its job **and** be right about data residency.

1. **Take the objection on its merits first.** Is it true? Check the contract, the regulation, the numbers.
2. **Then use the incentive to decide who should check.** A claim that serves the person making it needs evidence from someone who gains nothing.
3. **Apply it to both sides.** The vendor selling the replacement, and the engineer who wants to build it, have incentives too.

## In a codebase

- A sync job whose main work is repairing drift that the sync job causes.
- A wrapper kept for old callers, where the only callers left are its own tests.
- A manual approval kept because the tool that would replace it "needs approval".
- A cron server that everyone keeps because everyone believes someone else needs it.

The test is the same: turn it off somewhere safe, or measure its use, and see whether the problem is still there without it.

## What to do about it

- **Measure the problem, not the activity.** A team rewarded for tickets handled will always have tickets.
- **Make solving it safe.** Agree on the next role or project before the current one disappears.
- **Set an end condition when you start:** "we delete this when X is below Y".
- **Ask vendors** what their customers look like when they no longer need the product.

## Counterexamples

- Let's Encrypt set out to remove the cost and effort of web certificates, and did. A mission and funding that reward solving the problem change the outcome.
- The March of Dimes funded the polio vaccine, then chose a new mission in 1958. Solving the problem did not end it.

## Limits

- Old and still running is not evidence. It may simply work.
- It fires when you can name who gains from the problem lasting, or a part that only serves the problem it creates. If you can name neither, clear it.

## Key questions to surface

1. If the problem vanished tomorrow, who would lose what?
2. Is the objection true, whoever raised it?
3. Who without a stake could check?
4. What number would show the problem shrinking, and does anyone track it?

Sources: [Kevin Kelly 2010](https://kk.org/thetechnium/the-shirky-prin/), [ISRG annual report 2025](https://www.isrg.org/documents/2025-ISRG-Annual-Report.pdf), [March of Dimes history](https://www.marchofdimes.org/about-us/mission/history/history-march-dimes)
