---
name: fix-regression-guard
description: >-
  Mandatory regression check before committing a bug fix. Use before any fix commit, after any change to a guard, condition, ownership check, or flow-control trigger, or after an agent proposes a fix. Prevents the fix-break-fix cycle by tracing every callsite, actor, and follow-up action that depends on the changed condition, and by escalating to a redesign after repeated review findings.
---

# Fix Regression Guard

Complete this check before committing any fix. A common source of new bugs is a fix that changes a condition or guard without tracing all dependent code paths.

## When to trigger

- Every `fix:` commit
- Every change to a guard, condition, ownership check, or permission check
- Every change to flow control (retry triggers, scheduling, reconcile paths, or refresh paths)
- After any agent proposes a fix

## The Regression Check

### Step 1: List every condition you changed

For each changed `if`, `guard`, `where`, or boolean check, record these details (illustrative example from an order service):
- **Before**: `if order.ownerID == DEFAULT_OWNER`
- **After**: `if order.ownerID == resolvedOwnerID`
- **Intent**: Match only the actual owner, not the symbolic default

### Step 2: Find ALL callsites of the changed condition

```bash
# For each changed variable/function, find every reference (names are illustrative)
grep -rn "ownerID\|refreshOrders\|reconcileItems" src/ | grep -v "test"
```

For each callsite, answer these questions:
- Does it still work for the **positive** case (condition is true)?
- Does it still work for the **negative** case (condition is false)?
- Does any code path that previously worked now fall through?

### Step 3: Enumerate every actor that runs the changed code

List every actor, role, or client that runs the changed code. Include user roles, services, client platforms, background jobs, and tenants. Verify that the condition evaluates correctly for each one.

### Step 4: Check for orphaned follow-up actions

If you changed a guard that previously allowed code to run, answer these questions:
- What code ran after the guard in the previous version?
- Does that code still run in the new version?
- If not, does an alternative path execute it?

Example: if `registerWorker()` previously triggered a polling cycle and your fix changes that method, verify that the polling cycle still runs.

### Step 5: Write a regression test for the OPPOSITE case

If one actor observed the bug, write a test for the other actor.
If the bug occurred on the producer side, write a test for the consumer side, and vice versa.
If the bug was single-actor, write a test for the multi-actor interaction.

### Step 6: Escalate after three findings

Count the adversarial-review findings (from an automated reviewer, isolated human or agent reviewer, or post-fix trace) on this feature. At 3 findings, stop patching. Write one paragraph explaining why findings recur. They usually share a design cause such as placement, lifecycle, or gate ownership. Propose a redesign to the user before writing more fix code.

## Common Patterns

Fix chains typically follow two patterns:

1. **Fix one side, break the other**: each fix tests only the broken actor. The working actor then regresses and repeats the cycle.
2. **Narrow a race, open an edge case**: each fix tightens a guard or race window. That change exposes an uncovered state.
