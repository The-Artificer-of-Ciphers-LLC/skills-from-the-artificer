<!-- Part of /review-open-prs (commands/review-open-prs.md). Read this file in full when the run reaches this section. -->

### 5. External-tool integration gate (both tracks)
**[BLOCKING]**
If the diff integrates any external tool or API:
1. Research the interface using Context7 (`mcp__context7`) for library/SDK docs. For HTTP surfaces, check the provider's API reference. Run `find_api_calls` (fallback: `codegraph callers` on the client wrapper) to locate every call site.
2. Verify that the PR follows the documented interface.
3. Reject hacks.

### 6. PR-format compliance (both tracks)
**[BLOCKING]**
Check `CONTRIBUTING.md` for branch format, Conventional Commits, Changeset format, Docs mapping, Template fields, and Scope.

### 7. Competing PRs for the same issue
**[BLOCKING]**
Run `gh pr list --search "<issue-number> in:body" --state open`. Score each PR independently and select the winner. Review only this session's PR. Other PRs run in their own queue turns. If this PR loses, recommend closing it in the report. Close it only when `AUTONOMOUS` is `true`, using a comment that opens with `AI-assisted review by @trek-e.`.

Score using comparable evidence rather than diff readability. Compare §1.11 symbol/file counts, §3D finding counts by severity, §4C gaps, and §3A.2 path proof. A narrower blast radius that reaches the root cause beats a broader one that does not. State the compared numbers in the loser's close rationale.
