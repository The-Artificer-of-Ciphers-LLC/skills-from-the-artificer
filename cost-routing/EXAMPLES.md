# Worked Classifications

This document shows request-to-tier mappings, including boundary cases that trip up the classifier. "Architect" means the main conversation when it runs on Opus or Fable, and an Opus dispatch otherwise.

## Contents

- [Clear scout](#clear-scout)
- [Do it directly](#do-it-directly)
- [Clear coder](#clear-coder)
- [Clear architect](#clear-architect)
- [Boundary cases](#boundary-cases-the-ones-that-get-misclassified)
- [Installing the hook](#installing-the-hook)
- [Tuning the hook](#tuning-the-hook)

## Clear scout

| Request | Tier | Why |
| --- | --- | --- |
| "List every caller of `ParseRequest` and what it passes." | scout | Many matches, each needing a look. Returns paths and excerpts. |
| "Which config files override the default timeout?" | scout | Takes several searches; the answer is short. |
| "Run the full test suite and tell me which tests fail." | scout | Long output, short answer. |
| "Rename `getUserId` → `getActorId` repo-wide." | scout | Exact rule, proved by typecheck. Use `haiku-importer`. Escalate to coder if check fails. |
| "Convert this CSV to the JSON schema we use for fixtures." | scout | Mechanical transform. Use `haiku-importer`. |

## Do it directly

| Request | Why |
| --- | --- |
| "Where is `ParseRequest` defined?" | One search. |
| "How many lines is `STATE.md`?" | One command, one number. |
| "Read `package.json` and tell me the test script." | One short file, one field. Dispatch costs more than the read. |
| "Change that timeout to 30 seconds." (file already open) | A few visible lines. A coder would read the file again. |

## Clear coder

| Request | Tier | Why |
| --- | --- | --- |
| "Add a test for `formatDate` covering DST transitions." | coder | Known file, known function, known behavior. Sonnet writes the test. |
| "Fix the off-by-one at `page.ts:42`; the failing test is `page.test.ts`." | coder | Cause known, location known, check named. |
| "Extract the retry logic in `client.ts` into its own helper." | coder | Bounded change, settled design, Sonnet executes. |

## Clear architect

| Request | Tier | Why |
| --- | --- | --- |
| "Should we use Redux or Zustand for the new dashboard?" | architect | Tradeoff evaluation. No single file gives the answer. |
| "Draft an ADR for moving auth into a separate service." | architect | Synthesis and recommendation. |
| "Why does our test suite take 12 minutes? Investigate." | architect | Unknown root cause; needs hypothesis and plan. (Full timing run goes to scout.) |
| "Build this settings screen from the attached mockup." | architect | Visual and layout reasoning, where Opus 5.6 excels. |
| "Review this auth diff for security holes." | architect | A miss is expensive and no test catches it. |

## Boundary cases (the ones that get misclassified)

### "Find all callers of `legacyAuth` and report which ones still need migration."

**Scout.** It is a multi-file search with a fixed report shape. If you can describe the marker for "still need migration", include that marker in the scout brief. One scout is enough even in a large repository, because one search finds the callers.

### "Refactor `auth.ts` to drop the legacy fallback."

This looks like **coder**, but check first whether you know what "the legacy fallback" is. If yes, route to coder. If you are guessing, route to architect first for one sentence on the fallback and replacement, then send a precise brief to coder.

### "Something's wrong with checkout. Customers are getting double-charged."

**Architect first.** The cause is unknown, so a coder would patch a symptom. Opus reads the decisive evidence itself (deploy diff and payment path) and sends bulky log searches to a scout. Once the cause fits in one sentence, Opus sends the fix to a coder. Do not start by reading 20 files into the main conversation.

### "Add error handling to the upload endpoint."

**Architect, briefly.** "Add error handling" is under-specified regarding which errors to handle, which responses to return, and whether to retry. If the codebase or user prompt does not settle it, ask the user one question. Then route to coder.

### "The coder came back and the test still fails."

Read why it failed. If the coder skipped a step, send the same brief once more at `effort: high` and name what was missed. If the approach was wrong, or if this was the second attempt, escalate to architect with the failing output. Do not try a third time on Sonnet, and do not use Sonnet at `xhigh`.

### "Trace this request through the five services and fix the header that gets dropped."

This is one dependent chain: each hop decides where to look next, and the fix depends on all hops. Keep it in one model. Splitting it forces you to re-explain the trail at every handoff.

---

## Installing the hook

The PreToolUse hook lives at `~/.claude/skills/cost-routing/hooks/pre-tool-use-cost-check.sh`. Register it by merging this block into `~/.claude/settings.json` without overwriting existing hooks:

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Read|Grep|Glob|Bash",
        "hooks": [
          {
            "type": "command",
            "command": "$HOME/.claude/skills/cost-routing/hooks/pre-tool-use-cost-check.sh"
          }
        ]
      }
    ]
  }
}
```

Make the hook executable:

```bash
chmod +x ~/.claude/skills/cost-routing/hooks/pre-tool-use-cost-check.sh
```

`Bash` is in the matcher because Claude Code on macOS and Linux has no `Grep` or `Glob` tool by default. Claude searches with `grep` and `find` through Bash. The hook ignores every other Bash command.

Verify the hook with the test suite, which needs no session:

```bash
bash ~/.claude/skills/cost-routing/hooks/pre-tool-use-cost-check.test.sh
```

## Tuning the hook

| Goal | How |
| --- | --- |
| Change how many lookups are free per prompt | `COST_ROUTING_FREE_LOOKUPS=5` (default 3) |
| Deny every lookup in the main conversation | `COST_ROUTING_BLOCK=1` (also stops the read before an edit) |
| Silence the hook | `COST_ROUTING_BYPASS=1` for that session |
| Disable entirely | Remove the matcher entry from `~/.claude/settings.json` |
