# Xcode Workflows

## When to use this reference

Use this file to debug failures quickly in Xcode, configure focused test plans, and extract insights from large test reports.

## Test Navigator usage

- Run tests at the function, suite, tag, and argument levels.
- In parameterized tests, rerun only failing arguments for fast iteration.
- Use "Group by Tag" to inspect cross-suite behavior quickly.
- Test repetition (Xcode 27) repeats only the test cases that meet the condition, not the whole plan. A serialized suite that relies on execution order can fail under repetition.

### Example flow

1. Run the suite.
2. Open the failing parameterized argument.
3. Rerun only that argument to iterate quickly.

## Filtering and grouping

- Use tag filters in the navigator for focused development loops.
- Keep tag naming stable so teams can reuse filters and plans.
- Prefer tag-based include and exclude rules over fragile test-name patterns.

### Suggested tag conventions

- `core`: always-on fast checks
- `integration`: external dependency coverage
- `regression`: bug-fix lock-in tests
- `flaky`: temporary quarantine while fixing

## Test plans

- Configure include and exclude tags per target in test plans.
- Use "any tags" or "all tags" intentionally when combining filters.
- Maintain separate plans for these categories:
  - Fast core checks
  - Integration checks
  - Slower or optional scenarios

### Example plan strategy

- `Core` plan: include `core`, exclude `integration`.
- `Integration` plan: include `integration`, exclude `flaky`.
- `ReleaseGate` plan: include `core` and `regression`.

## Report triage

- Review distribution insights for failure clustering by tags, bugs, or destinations.
- Investigate grouped failures first because they often indicate systemic regressions.
- Ensure that disabled and known-issue reasons are visible and actionable in reports.

### Triage sequence

1. Check if failures cluster by a shared tag.
2. Open one representative failure.
3. Confirm whether the root cause is common (dependency, outage, or config) or test-local.
4. Fix the root cause, then remove temporary known-issue annotations.

## Diagnostic quality

- Keep expectations expressive and narrow.
- Improve argument and type descriptions for faster root-cause identification.
- Ensure that bug traits link to trackable issues.

## Checklist

- Tag naming is consistent across suites.
- Test plans reflect team workflow (local development, CI, and release).
- You rerun parameterized failures at the argument level before broad reruns.
