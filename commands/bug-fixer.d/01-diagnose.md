# Claim an issue and find its root cause

## 1. Claim the issue
1. **Verify current status:** Run `gh issue view <N> --repo <repo> --json state,stateReason,labels,comments` and `gh pr list --repo <repo> --state open --search "<N>"`. The queue can be hours old. If the issue is closed or has an open PR, record that and claim the next issue. (Rationale: an earlier run spent a full cycle on an issue that another agent was already merging.)
2. **Read the entire issue:** Read every comment and every linked PR with its reviews.
3. **Create and record the worktree:** Run one command to create the worktree. If the issue has a bot-created branch, use that branch, and move it to the current base first.
   ```bash
   git fetch origin next && git worktree add <MAIN>/.claude/worktrees/<N>-<slug> -b fix/<N>-<slug> origin/next
   ```
   Use one of these prefixes: `fix`, `feat`, `chore`, `docs`, `refactor`, `test`, `perf`, `ci`, or `revert`. The `claude/` prefix is rejected. Set `branch`, `worktree`, and `in_progress` in `queue.json`, and write `00-run.json` in the worktree.
4. **Prepare the worktree in the background while reading:** Run `npm ci` (a linked `node_modules` fails a lint), `npm run build:lib`, and `codegraph init -y`.
5. **Publish fleet intent:** If Memtrace is available, publish the fleet intent (`memtrace.md`).

## 2. Reproduce
Run the failing case and save the exact command and output. Work in `SCRATCH/<N>/`, and never work in the owner's real configuration folders.

If the issue does not reproduce, check the reporter version and platform, then run `git log -S` for an existing fix. If it still does not reproduce, set the state to `needs-decision` with your attempts. Never apply a blind fix.

## 3. Root cause
If the cause is not obvious from the reproduction, use the `diagnosing-bugs` skill. The root cause is a statement about the code at `file:line` that explains **every** symptom in the issue. Test the cause by checking what you would observe if it were false.

- **When did it start?** Run `get_timeline` or `git log -L`. For a regression, name the commit that introduced it.
- **Is it intentional?** Query `recall_decision` and `governing_rules`, or grep `docs/adr/`, `CONTEXT.md`, and `.out-of-scope/`. If a recorded decision requires the current behavior, ask the owner. Responses of "unavailable" or "cannot prove" mean unknown, not undecided.
- **Is external software involved?** Check its documentation in Context7 for the pinned version, not the reporter claim.
- **Does it occur elsewhere?** Search sibling code for the same mistake. Fix all occurrences of the same cause in this PR.

Rationale: untested causes are guesses, not diagnostics.

## 4. Choose the fix
1. Query the **blast radius** of every symbol you plan to change. If the risk is `critical`, look for a smaller fix. If the result is `UNKNOWN` or zero callers, verify with the fallback tool.
2. Trace the fix with the `rubber-duck` skill in autonomous mode across each input class, caller, and platform.
3. Name at least one alternative fix and explain why it is inferior. Usually the choice is between the call site and the shared seam. Prefer the seam that owns the rule.
4. Call the `skills-from-the-artificer` skill with the root cause, the files, and `preset: bugfix-review`. The gate verifies that you called this skill. Copy its output block.

**If the issue leaves a behavior choice open, ask the owner**, even when you take over someone else's PR. Record the question before you implement one of the answers.

## 5. Write `10-diagnosis.md`
Write this file in `<worktree>/.gsd/bug/<branch-slug>/` with every section filled:

```markdown
## Reproduction                    command and output
## Root cause                      file:line, and why it explains every symptom
## Introduced by                   commit and date, or "since the start"
## Blast radius                    per symbol: risk, callers, tool used
## Recorded decisions              what was asked, what came back
## Must-Have Acceptance Checklist  word for word from the issue and its brief; none given → "the reproduction no longer fails"
## Laws that apply                 the block from the skill, or "None fire"
## Not the bug                     what looks like this and must keep working
## Rejected fixes                  each with its reason
```

*Not the bug* prevents overly broad fixes. (Rationale: an earlier check rejected Markdown horizontal rules `---` because legitimate cases were not documented.)

Next: `03-test-and-fix.md`.
