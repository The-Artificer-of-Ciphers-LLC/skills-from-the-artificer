# Claim an issue and find its root cause

## 1. Claim it
1. **Look again, now**: `gh issue view <N> --repo <repo> --json state,stateReason,labels,comments` and `gh pr list --repo <repo> --state open --search "<N>"`. The queue may be hours old. Closed, or
   a PR has appeared → record that and take the next one. (One run spent a full cycle on an issue that another agent was merging.)
2. **Read the whole issue**, every comment and every linked PR with its reviews.
3. **Make the worktree and record it**, in one command. Use the issue's bot-made branch if there is one, moved to the current base first.
   ```bash
   git fetch origin next && git worktree add <MAIN>/.claude/worktrees/<N>-<slug> -b fix/<N>-<slug> origin/next
   ```
   The prefix is one of `fix feat chore docs refactor test perf ci revert`. `claude/` is rejected. Set `branch`, `worktree` and `in_progress` in `queue.json`, and write `00-run.json` in the worktree.
4. **Set it up** in the background while you read: `npm ci` (a linked `node_modules` fails a lint), `npm run build:lib`, `codegraph init -y`.
5. Publish the fleet intent when Memtrace is available (`memtrace.md`).

## 2. Reproduce
Run the failing case and keep the exact command and its output. Work in `SCRATCH/<N>/`, never in the owner's real config folders.

It does not reproduce? Check the version and platform the reporter used, then `git log -S` for a fix that already landed. Still nothing: `needs-decision` with what you tried. Never fix blind.

## 3. Root cause
Use the `diagnosing-bugs` skill when the cause is not plain from the reproduction. The cause is a statement about the code, at `file:line`, that explains **every** symptom in the issue. Test it: if it were false, what
would you see? Look.

- **When did it start?** `get_timeline`, or `git log -L`. A regression names the commit that brought it in.
- **Is it deliberate?** `recall_decision` and `governing_rules`, or grep in `docs/adr/`, `CONTEXT.md` and `.out-of-scope/`. When a recorded decision asks for today's behavior, the fix is a question. "Unavailable" or
  "cannot prove" means unknown, not undecided.
- **Outside software involved?** Check its documentation for the version pinned here (context7), not the reporter's word.
- **Where else?** Look for the same mistake in sibling code. The same cause elsewhere belongs in this fix.

"That is not a diagnostic, that's a guess" (owner, 2026-11-16) was said about a cause that nobody had tested.

## 4. Choose the fix
1. Ask for the **blast radius** of every symbol you will change. Risk `critical` → look for a smaller fix. `UNKNOWN` or zero callers → check with the other tool.
2. Walk the fix through with the `rubber-duck` skill (autonomous mode): each input class, each caller, each platform.
3. Name at least one other fix and why it loses. Usually the choice is between the call site and the shared seam; prefer the seam that owns the rule.
4. Call the `skills-from-the-artificer` skill with the root cause, the files, and `preset: bugfix-review`. The gate checks that it was really called. Copy its block.

**A choice of behavior that the issue leaves open is a question**, also when you take over someone's PR (owner, 2026-11-25). Record it now, before you build one of the answers.

## 5. Write `10-diagnosis.md`
In `<worktree>/.gsd/bug/<branch-slug>/`. Every section filled:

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

*Not the bug* stops a fix that is too wide. A check once fired on Markdown rules (`---`) because nobody had written down that they are legitimate.

Next: `03-test-and-fix.md`.
