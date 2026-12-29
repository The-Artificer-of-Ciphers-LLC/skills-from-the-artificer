---
name: shirky-principle
description: >-
  Apply the Shirky Principle when a tool, team, vendor, or process seems to preserve the problem it exists to solve: a
  legacy system that will not die, "we only keep it because ops says we need it", or a vendor claiming the problem can never
  be solved. Weighs incentives on both sides without treating an incentive as proof.
---

# Shirky Principle

> "Institutions will try to preserve the problem to which they are the solution."
> — Clay Shirky, SXSW talk, March 2010, as reported at the time; named by Kevin Kelly

## The core idea

An organization built around a problem has budget, jobs, and skills that depend on that problem. A real fix threatens them, so the fix tends to be slow, partial, or "not ready yet". Kelly's version notes that they often do this **inadvertently**. Expect inertia more often than sabotage.

It is an observation, not a measured law.

## An incentive is not a proof

Do not answer an objection simply by pointing at who made it. A platform team that objects to a hosted service may protect its jobs **and** be right about data residency.

1. **Evaluate the objection on its merits first.** Is it true? Check the contract, regulation, and numbers.
2. **Use the incentive to choose who checks.** A claim that serves its speaker needs evidence from someone who gains nothing.
3. **Apply this rule to both sides:** replacement vendors and engineers who want to build also have incentives.

## In a codebase

- A sync job whose main work is repairing drift that the sync job itself causes.
- A wrapper kept for old callers, where the only remaining callers are its own tests.
- A manual approval kept because the tool that would replace it "needs approval".
- A cron server kept because everyone assumes someone else needs it.

The test is the same: disable it somewhere safe, or measure its use, and see whether the problem remains without it.

## How to apply it

- **Measure the problem, not the activity.** A team rewarded for tickets closed will always have tickets.
- **Make solving the problem safe.** Agree on the next role or project before the current one disappears.
- **Set an end condition when you start:** "we delete this when X drops below Y."
- **Ask vendors** what their customers look like when they no longer need the product.

## Counterexamples

- ISRG set out to remove the cost and effort of web certificates, and succeeded. A mission and funding model that reward solving the problem change the outcome.
- The March of Dimes funded the polio vaccine, then chose a new mission in 1958. Solving the problem did not end the institution.

## Limits

- Old and still running is not evidence. It may simply work.
- The principle fires when you can name who gains if the problem lasts, or a part that serves only its own problem. If neither exists, clear it.

## Key questions to surface

1. If the problem vanished tomorrow, who would lose what?
2. Is the objection true, regardless of who raised it?
3. Who without a stake can verify the claim?
4. What number tracks the problem shrinking, and does anyone monitor it?

Sources: [Kevin Kelly 2010](https://kk.org/thetechnium/the-shirky-prin/), [ISRG annual report 2025](https://www.isrg.org/documents/2025-ISRG-Annual-Report.pdf), [March of Dimes history](https://www.marchofdimes.org/about-us/mission/history/history-march-dimes)
