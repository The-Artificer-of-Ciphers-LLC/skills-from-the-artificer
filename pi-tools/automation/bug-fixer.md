---
description: Pi Automation — Bug Remediation Sweep. Process each open confirmed-bug issue in the assigned repository from diagnosis through merge until the queue is empty. Use CodeGraph for code discovery and blast radius, and use the local model via codemode for review.
argument-hint: "[--repo owner/repo] [--base main|master|next] [--issue N] [--dry-run]"
allowed-tools: Bash, Read, Write, Edit, Grep, Glob, codemode, AskUserQuestion, mcp__codegraph__codegraph_explore
---

# Pi Automation: Bug Remediation Sweep

> **RUNTIME PARAMETERS (tune before running):**
> - `REPO` = `gh repo view --json nameWithOwner -q .nameWithOwner` (default: current repository)
> - `BASE_BRANCH` = `main` or `next` (default: auto-detect from repository)
> - `LIMIT` = `100` (maximum issues to process per run)
> - `ISSUE` = single issue number (optional, for targeted fix)
> - `DRY_RUN` = `true` (preview only, no code changes)

## Objective

Process confirmed-bug issues from the tracker one at a time. Run each issue through this loop: **diagnose → reproduce → test-driven fix → review → PR → merge**. Continue until the issue queue is empty or no `confirmed-bug` issues remain.

This directive adapts the Claude Code `/bug-fixer` workflow for a local model in pi. It uses CodeGraph via `mcp__codegraph__codegraph_explore` for code discovery, symbol lookups, call chains, and blast-radius evaluation instead of file-by-file grep and read. The local model via `codemode` performs diagnosis reasoning and code review.

## Workflow Overview

```
┌─────────────────────────────────────────────────────────────────┐
│  START: Enumerate confirmed-bug issues                          │
│         ↓                                                       │
│  FOR EACH issue (until queue empty or --issue N):               │
│    -1. Refresh base branch from origin                          │
│     0. Read controlling files + issue context                   │
│     1. Create branch from refreshed base                        │
│     2. Diagnose root cause (CodeGraph + local model)            │
│     3. Write reproduction test (RED)                            │
│     4. Fix root cause, verify GREEN                             │
│     5. Run orthogonal reviews (local model)                     │
│     6. Open PR, watch CI, merge                                 │
│     7. Update queue state                                       │
│         ↓                                                       │
│  END: Report summary of fixes, skips, and needs-decision items  │
└─────────────────────────────────────────────────────────────────┘
```

## Autonomous Contract

**Run the loop from start to finish.** Standing authorization covers all execution steps, including diagnosis, TDD, tests, push, PR creation, CI monitoring, and merge. Do not stop to ask for approval on mechanical steps.

**Halt conditions (report to the user in chat):**
- An open judgment call in the issue, such as a design alternative or behavior change
- A merge conflict that you cannot resolve
- A CI failure that persists after root-cause fix attempts

**Treat all other steps as execution, not judgment.** Write the artifact gate file and continue.

## Artifact Gates

Every blocking step writes an artifact file. You cannot run the next action until the required file exists:

| Artifact | Written by | Blocks until it exists |
|---|---|---|
| `.gsd/bug/queue.json` | **Phase A** | `git checkout -b` for next issue |
| `.gsd/bug/<branch-slug>/00-run.json` | **Phase A** | *(arms branch — nothing gated before)* |
| `.gsd/bug/<branch-slug>/10-diagnosis.md` | **Step 3** | any `Edit`/`Write` to `src/**` |
| `.gsd/bug/<branch-slug>/50-test-matrix.md` | **Step 4** | any `Edit`/`Write` to `tests/**` |
| `.gsd/bug/<branch-slug>/60-review.json` | **Step 5** | `git push` |
| `.gsd/bug/<branch-slug>/80-ship.json` | **Step 7** | `gh pr merge` |

> **Note:** In pi, convention and your discipline enforce these gates rather than a hook. Write each file before you proceed because these files serve as your audit trail and memory.

---

## Phase A: Build the Work Queue

**[BLOCKING]** Enumerate defects and prune work that is already in progress.

### Step A1: Discover the repository

```bash
# Get repo info (or use --repo flag)
REPO="${REPO:-$(gh repo view --json nameWithOwner -q .nameWithOwner 2>/dev/null)}"
BASE_BRANCH="${BASE_BRANCH:-$(gh repo view --json defaultBranchRef -q .defaultBranchRef.name 2>/dev/null)}"
```

If `gh` is not authenticated or cannot detect the repository, ask the user for:
- `owner/repo` (GitHub repository)
- `base_branch` (integration branch, usually `main`, `master`, or `next`)

### Step A2: Enumerate confirmed-bug issues

```bash
gh issue list --repo "$REPO" --label confirmed-bug --state open --json number,title,labels,assignees,url
```

Exclude issues that also have the `enhancement` or `feature` label because this sweep fixes **defects only**.

If you pass `--issue N`, put only that single issue in the queue.

### Step A3: Prune already-fixed or in-flight issues

For each candidate issue, perform these checks:

1. **Check if already closed:** `gh issue view <N> --json state,stateReason,closedAt`
   - If the state is `CLOSED`, mark the issue as `closed` in `queue.json` and skip it.

2. **Check if already fixed by a merged PR:**
   ```bash
   git fetch origin "$BASE_BRANCH"
   git log origin/"$BASE_BRANCH" --oneline --grep="#<N>"
   ```
   - If a merged fix exists, mark the issue as `closed` with the tracker reason.

3. **Check if an open PR already references it:**
   ```bash
   gh pr list --repo "$REPO" --search "is:open closes:#<N>" --json number,title
   ```
   - If an open PR exists, mark the issue as `in_progress` with the PR number.

### Step A4: Build and write queue.json

```json
{
  "repo": "owner/repo",
  "base_branch": "main",
  "started_at": "2025-01-15T10:30:00Z",
  "issues": [
    {
      "issue": 123,
      "title": "Button crashes on click",
      "branch": null,
      "state": "queued",
      "pr": null,
      "reason": null,
      "decision": null
    }
  ]
}
```

States: `queued` | `in_progress` | `merged` | `needs-decision` | `skipped` | `closed`

A `needs-decision` entry must include:
```json
{
  "question": "Should we preserve backward compatibility or break the API?",
  "tried": "Attempted fix X, but it violates documented behavior Y",
  "if_answer_a": "Preserve compat: implement workaround Z",
  "if_answer_b": "Break API: document breaking change in PR"
}
```

**Write `.gsd/bug/queue.json` now.** Do not run `git checkout -b` for the next issue until the current issue reaches a terminal state.

### Step A5: Resume logic

If `.gsd/bug/queue.json` already exists, check each `queued` or `in_progress` entry again:
- Query the tracker for the current state.
- Move any `CLOSED` issues to `closed` with the tracker reason and timestamp.
- Continue only with live issues.

---

## Phase B: Per-Issue Loop

Execute Steps -1 through 7 for each issue. If an issue reaches `needs-decision`, halt that issue, report the question, and continue with the next issue.

### Step -1: Refresh Base Branch

**[MANDATORY]** Always start from the latest origin state before any work begins.

```bash
# Fetch latest changes from all remotes
git fetch origin "$BASE_BRANCH"

# Reset local base branch to match origin (discard any stale local commits)
git checkout "$BASE_BRANCH"
git reset --hard "origin/$BASE_BRANCH"

# Verify clean state
git status --short
```

If the fetch fails due to a network or authentication problem, halt and report the error. Do not proceed with stale code.

### Step 0: Context Initialization

1. **Read the controlling files:**
   - `CONTRIBUTING.md` (read in full)
   - `.github/PULL_REQUEST_TEMPLATE/fix.md` (read and follow this PR template)
   - `CONTEXT.md` (search with grep for predicates that touch the defect seam)
   - Any relevant ADRs in `docs/adr/`

2. **Read the issue in full:**
   ```bash
   gh issue view <N> --repo "$REPO" --json title,body,labels,comments
   ```
   - Fetch all comments and review threads for follow-up details.
   - Check for inline review comments with `gh api --paginate repos/{owner}/{repo}/issues/<N>/comments`.

3. **Capture acceptance criteria** as a Must-Have checklist from the issue body. Each item is a release blocker. If the issue defines no criteria, record the reproduction condition.

### Step 1: Branch Creation

```bash
# Create branch from the refreshed base (Step -1 ensured it's current)
BRANCH="fix/<N>-<slug>"  # e.g., fix/123-button-crash
git checkout -b "$BRANCH"
```

**Write `.gsd/bug/<branch-slug>/00-run.json`:**
```json
{
  "issue": 123,
  "branch": "fix/123-button-crash",
  "started": "2025-01-15T10:35:00Z"
}
```

Set the state of this issue in `queue.json` to `in_progress`.

### Step 2: Code Discovery via CodeGraph

**[BLOCKING]** Establish structural context before any code interaction.

1. **Locate the defect seam.** Use CodeGraph to find the relevant symbols:
   ```javascript
   // Find symbols related to the bug symptom
   const result = await tools.mcp__codegraph__codegraph_explore({
     query: `Find the code related to: ${issueTitle}. Show me the symbol definitions, their callers, and the execution path that leads to the reported error.`,
     projectPath: process.cwd()
   });
   ```

2. **Trace the failing path.** If the issue describes a flow where X leads to error Y:
   ```javascript
   const result = await tools.mcp__codegraph__codegraph_explore({
     query: `Trace the call path from ${entrySymbol} to ${errorSymbol}. Show me all intermediate steps, conditional branches, and where the failure occurs.`,
     projectPath: process.cwd()
   });
   ```

3. **Assess the blast radius.** Before you propose a fix, run this query:
   ```javascript
   const result = await tools.mcp__codegraph__codegraph_explore({
     query: `What is the impact of changing ${symbolName}? Show me all callers, dependents, and related symbols that would be affected.`,
     projectPath: process.cwd()
   });
   ```

4. **Read source windows.** CodeGraph returns verbatim source with line numbers. Read the full file if you need more context:
   ```bash
   # If CodeGraph points to a file but you need more context
   read path/to/file.ext  # Read the full file if needed
   ```

### Step 3: Root Cause Diagnosis (Local Model)

Use `codemode` to analyze the CodeGraph findings:

```javascript
// @options: {"max_output_tokens": 4000, "timeout_ms": 120000}
const codeGraphResults = /* results from Step 2 */;
const issueBody = /* issue title + body */;
const errorLogs = /* any stack traces or error output from reproduction */;

return `## Diagnosis for Issue #${issueNumber}

### Root Cause
Based on CodeGraph analysis:
- **Location**: ${codeGraphResults.primarySymbolPath}:${codeGraphResults.lineNumber}
- **Symbol**: ${codeGraphResults.symbolName}
- **Mechanism**: ${localModel.analyzeRootCause(codeGraphResults, errorLogs)}

### Call Path to Failure
${codeGraphResults.callPath || localModel.traceCallPath(codeGraphResults)}

### Blast Radius
${codeGraphResults.blastRadius || 'Review required'} symbols affected

### Reproduction
${localModel.extractReproductionSteps(issueBody, errorLogs)}

### Suggested Fix Approach
${localModel.proposeFix(codeGraphResults, issueBody)}
`;
```

**Write `.gsd/bug/<branch-slug>/10-diagnosis.md`:**
```markdown
## Reproduction
[exact command + observed output from Step 4]

## Root Cause
[path/file.ext:LINE (symbolName)]
[Mechanism: what is actually wrong]

## Introduced By
[commit/episode + date from `git log -L`, or "long-standing"]

## Blast Radius
[symbols affected, dependent count — from CodeGraph]

## Must-Have Acceptance Checklist
- [ ] Item 1 from issue
- [ ] Item 2 from issue

## Laws that apply
[one line per Artificer law that fires: `- **hyrums-law** — fired: ... Action: ...`, or `None fire — <reason>`]

## Not-the-Bug / Negative Space
[what must keep working after fix — from CodeGraph blast radius]

## Rejected Fixes
[alternatives considered and why not]
```

**Do not run `Edit` or `Write` on `src/**` until this file exists.**

### Step 3: Reproduce the Defect

Run the reproduction steps. Capture the exact command and observed output as RED evidence.

If reproduction fails, set the issue state to `needs-decision` with that finding.

### Step 4: Test-Driven Fix

1. **Write a failing test first:**
   ```bash
   # Create test that reproduces the bug
   echo 'test("reproduces issue #<N>", async () => { ... })' > tests/...
   ```

2. **Commit the test:**
   ```bash
   git add tests/...
   git commit -m "test: reproduce issue #<N> - <brief description>"
   ```

3. **Run tests to confirm RED:**
   ```bash
   npm test -- --grep "reproduces issue #<N>"
   # Verify failure output
   ```

4. **Fix the root cause** in `src/**`.

5. **Run tests to confirm GREEN:**
   ```bash
   npm test -- --grep "reproduces issue #<N>"
   # Verify pass output
   ```

6. **Run the full test suite:**
   ```bash
   npm test
   # Verify all tests pass
   ```

**Write `.gsd/bug/<branch-slug>/50-test-matrix.md`:**
```markdown
| # | Input class | Category | Expected | Test name | RED proven (sha) | Covered? |
|---|---|---|---|---|---|---|
| 1 | Bug reproduction | regression | fails before fix, passes after | <test-name> | <sha> | ✓ |
| 2 | Boundary case | boundary | passes | <test-name> | - | ✓ |
```

**Do not run `Edit` or `Write` on `tests/**` until this file exists.**

### Step 5: Orthogonal Reviews (CodeGraph + Local Model)

Run two review passes. First use CodeGraph to evaluate the impact of the diff, and then use the local model for review.

**Pass 1: CodeGraph Impact Evaluation**
```javascript
// Analyze what the diff touches
const changedFiles = /* files in git diff */;
const result = await tools.mcp__codegraph__codegraph_explore({
  query: `Review this diff for correctness issues. The changes are in: ${changedFiles.join(', ')}. Show me the callers and dependents of changed symbols, and identify any edge cases or breaking changes.`,
  projectPath: process.cwd()
});
```

**Pass 2: Correctness Review (Local Model)**
```javascript
// @options: {"max_output_tokens": 3000, "timeout_ms": 60000}
const diff = /* git diff output */;
const testResults = /* test output */;
const codeGraphImpact = /* results from Pass 1 */;

return `## Code Review: Issue #${issueNumber}

### Correctness
${localModel.reviewCorrectness(diff, testResults)}

### Edge Cases
${localModel.findEdgeCases(diff, codeGraphImpact)}

### Performance
${localModel.checkPerformance(diff)}

### Blast Radius Verification
Symbols affected: ${codeGraphImpact.symbolsAffected || 'See CodeGraph results'}
Callers changed: ${codeGraphImpact.callerChanges || 'None detected'}
`;
```

**Pass 3: Security Review (Local Model)**
```javascript
// @options: {"max_output_tokens": 3000, "timeout_ms": 60000}
const diff = /* git diff output */;

return `## Security Review: Issue #${issueNumber}

### Injection Vectors
${localModel.checkInjection(diff)}

### Secret Handling
${localModel.checkSecrets(diff)}

### Path Traversal
${localModel.checkPathTraversal(diff)}

### Untrusted Data Sources
${localModel.checkUntrustedInputs(diff)}
`;
```

**Write `.gsd/bug/<branch-slug>/60-review.json`:**
```json
{
  "engines": [
    {
      "name": "correctness-review",
      "isolated": false,
      "findings": [
        { "severity": "blocker|major|minor", "summary": "...", "disposition": "fixed <sha>|not-a-defect: <proof>" }
      ]
    },
    {
      "name": "security-review",
      "isolated": false,
      "findings": []
    }
  ]
}
```

**Do not run `git push` until this file exists.**

### Step 6: Acceptance Verification & Rebase

1. **Verify the Must-Have checklist.** Confirm that a passing test or recorded evidence covers every item.
2. **Rebase onto the base branch** in case `origin` advanced during your work:
   ```bash
   git fetch origin "$BASE_BRANCH"
   git rebase "origin/$BASE_BRANCH"
   ```
3. **Run the tests again after the rebase** because the new commit SHA invalidates the prior pass.
4. **Run lint:**
   ```bash
   npm run lint:ci
   # Check exit code, not output
   ```

### Step 7: PR & Merge

1. **Read the `fix.md` template** at `.github/PULL_REQUEST_TEMPLATE/fix.md`. This step is mandatory.

2. **Push the branch and create the PR:**
   ```bash
   git push origin "$BRANCH"
   gh pr create --repo "$REPO" --base "$BASE_BRANCH" --title "fix: <brief>" --body-file PR_BODY.md
   ```

3. **Format the PR body to match the `fix.md` template exactly:**
   ```markdown
   ## Fix PR

   Fixes #<N>

   ## What was broken
   [One or two sentences. What was the incorrect behavior?]

   ## What this fix does
   [One or two sentences. How does this fix the broken behavior?]

   ## Root cause
   [Brief explanation of why the bug existed. Skip for trivial typo/doc fixes.]

   ## Testing

   ### How I verified the fix
   [Describe manual steps or point to the automated test that proves this is fixed.]

   ### Regression test added?
   - [ ] Yes — added a test that would have caught this bug
   - [ ] No — explain why: <!-- e.g., environment-specific, non-deterministic -->

   ### Platforms tested
   - [ ] macOS
   - [ ] Windows (including backslash path handling)
   - [ ] Linux
   - [ ] N/A (not platform-specific)

   ### Runtimes tested
   - [ ] Claude Code
   - [ ] Antigravity
   - [ ] OpenCode
   - [ ] Other: ___
   - [ ] N/A (not runtime-specific)

   ## Checklist
   - [ ] Issue linked above with `Fixes #NNN` — **PR will be auto-closed if missing**
   - [ ] Linked issue has the `confirmed-bug` label
   - [ ] Fix is scoped to the reported bug — no unrelated changes included
   - [ ] Regression test added (or explained why not)
   - [ ] All existing tests pass (`npm test`)
   - [ ] `.changeset/` fragment added if this is a user-facing fix (`npm run changeset -- --type Fixed --pr <NNN> --body "..."`) — or `no-changelog` label applied
   - [ ] No unnecessary dependencies added

   ## Breaking changes
   None
   ```

4. **Watch CI until completion:**
   ```bash
   gh pr checks <N> --repo "$REPO" --watch
   # Poll until no check is pending
   ```

5. **Fix any CI failures.** Reproduce the failure, fix the root cause, run the tests again, and push.

6. **Write `.gsd/bug/<branch-slug>/80-ship.json`:**
   ```json
   {
     "pr": 123,
     "checks": { "green": true, "failing": [] },
     "mergeable": "MERGEABLE",
     "verdict_sha": "<40-hex sha>",
     "merge": { "method": "squash", "admin": false, "admin_reason": null }
   }
   ```

7. **Merge the PR:**
   ```bash
   gh pr merge <N> --repo "$REPO" --squash --delete-branch
   ```

8. **Confirm that the issue is closed.** It should close automatically via `Fixes #<N>`.

9. **Update `queue.json`.** Set the issue state to `merged` with the PR number.

---

## Phase C: Final Report

Report once at the end using `.gsd/bug/queue.json`:

- Per issue: `#`, terminal state, PR number, and merge state
- Every `needs-decision` entry restated as an open question for the user
- Defects fixed inline that were outside the original scope
- Any merge conflict that you could not resolve
- Any item that you deliberately excluded

---

## Guardrails

- **Never stop to ask about execution.** Standing authorization covers the mechanical loop.
- **Use graph-first discovery where available.** If CodeGraph or Memtrace are configured, use them for lookups. Otherwise, use grep, file reads, and local model review.
- **Use `gsd-test` or the project test runner.** Gate on pass or fail for the exact commit SHA.
- **Do not ignore warnings or defer defects.** Fix every defect in your fix, pre-existing tests, or CI. Do not label failures as pre-existing or out of scope, and do not defer them to a future issue. If `gsd-test` reports failures, fix them before you merge.
- **Enforce zero tolerance for unmet gates.** A red `gsd-test` verdict is a hard block. Never substitute local tests, claim a failure is unrelated, or re-run away from a failure. Find the root cause and fix it.
- **Treat acceptance criteria as must-haves.** If a criterion is unmet, set the state to `needs-decision`.
- **Enforce zero tolerance on the two orthogonal reviews.** Findings at any severity block progress.
- **Follow merge authority rules.** Use an admin merge only for a missing secondary reviewer. Never use it for red CI or conflicts.
- **Halt the issue, never the queue.** Report one `needs-decision` item and continue the sweep.
- **Never write to a GitHub issue.** Do not change issue comments, labels, or state. Only the PR flow is authorized.
- **Branch naming:** Use `<prefix>/<n>-<slug>`, such as `fix/5497-pathspec-seed-flake`; `claude/` is rejected.
- **Commit message:** Follow Conventional Commits with an issue reference: `fix(#N): description`, such as `fix(#5497): distinguish quoted messages from synopsis notation`.
- **PR title:** Match the commit message format `fix(#N): description` exactly.
- **Keep one concern per PR.** Give each issue its own branch and PR.

---

## Pi-Specific Notes

### CodeGraph Integration
CodeGraph is the primary code discovery engine. Use `mcp__codegraph__codegraph_explore` for these tasks:
- **Symbol lookup**: Find the implementation of `validateInput`
- **Call chains**: Trace how `handleSubmit` reaches the API call
- **Blast radius**: Determine what breaks if you change `UserModel`
- **Source windows**: Retrieve verbatim source with line numbers for any symbol

The tool returns entry points, related symbols, code snippets grouped by file, call paths between symbols including dynamic-dispatch hops, and a blast-radius summary.

### Local Model Usage
This directive uses `codemode` to invoke the local model for these tasks:
- Root cause diagnosis reasoning (Step 2)
- Test matrix design (Step 4)
- Orthogonal code review passes (Step 5)

The local model handles reasoning and decision logic, while CodeGraph and pi tools handle code discovery and execution.

### Tool Split
| Need | Tool |
|---|---|
| Symbol lookup, callers/callees, blast radius | `mcp__codegraph__codegraph_explore` |
| Source code reading | `Read` (for files not covered by CodeGraph) |
| Root cause diagnosis, review reasoning | `codemode` + local model |
| Test execution | Project's native test runner (`npm test`, etc.) |
| Git operations, PR management | `Bash` (git, gh commands) |

### When CodeGraph Is Unavailable
If the MCP server is disconnected or returns an error:
1. Report the error explicitly and do not fall back silently.
2. Use `Bash` (`git log`, `grep`) and `Read` as a fallback.
3. Record the degradation in the run log.

---

## Install

To use this directive in pi, run these commands:

```bash
# Symlink to pi's commands directory (if supported)
ln -sfn "$PWD/pi-tools/automation/bug-fixer.md" ~/.pi/commands/

# Or copy for local fork
cp pi-tools/automation/bug-fixer.md ~/.pi/commands/
```

Restart pi. The command appears as `/bug-fixer`.

---

## Adaptation Notes

This directive is a pi-local-model adaptation. It differs from the Claude Code original in these ways:

1. **CodeGraph for code discovery**: Uses `mcp__codegraph__codegraph_explore` for symbol lookup, call chains, and blast radius instead of Memtrace graph tools.
2. **codemode for review**: Runs diagnosis and review with the local model via JavaScript scripts.
3. **Native test runner**: Uses the existing project test infrastructure instead of `gsd-test`.
4. **Convention-based gates**: Uses artifact files as an audit trail without hook enforcement.
5. **Single-agent sweep**: Processes issues sequentially without multi-agent fleet coordination.

Keep the defensive rules because they trace to real failures. Replace project-specific details such as test runner commands, branch names, and label vocabulary with your repository conventions.

### CodeGraph vs Memtrace Mapping

| Memtrace Tool | CodeGraph Equivalent |
|---|---|
| `find_code` / `find_symbol` | `codegraph_explore` with symbol name in query |
| `get_symbol_context` | `codegraph_explore` with "show callers and callees" |
| `get_impact` / `preflight_check` | `codegraph_explore` with "impact of changing X" |
| `get_timeline` / `get_evolution` | `git log -L` + `git blame` (CodeGraph does not track history) |
| `recall_decision` / Cortex | Not available — use grep for ADRs, docs |
| `find_dead_code` | `codegraph_explore` with "find symbols with no callers" |
| `find_cross_module_issues` | `codegraph_explore` with "find stale references" |
