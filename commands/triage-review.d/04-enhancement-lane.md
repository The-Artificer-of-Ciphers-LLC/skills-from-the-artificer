# Step 4: enhancements

The maintainer decides; this lane makes deciding quick. Skipped under `--defects-only`.

## 1. Prepare
- **Read the ask** and every comment. Check each fact it relies on against the source, with `file:line`. A question built on a false premise gets the premise corrected.
- **Already there?** Look for the capability in the code. If it exists: comment with where, add `wontfix`, record it (`"source": "already-implemented"`, with the
  `file:line`) and close. No question, no `.out-of-scope/` entry.
- **Denied before?** Search `.out-of-scope/` and closed `wontfix` issues. Read the match and its re-open criteria.
- **Decided before?** ADRs, `CONTEXT.md`, `CONTRIBUTING.md`, `docs/`.
- **Where would it live?** Say whether it fits an existing seam (a capability, an EoS host integration, a reviewer lane) or changes core code for everyone, and whether it
  works on every runtime or only one. The maintainer has asked this repeatedly and does not want core code written for one environment.
- **Open questions in the issue.** A "question for the maintainer", an ADR decision that is still open, an unanswered ask in a comment: research each one from documents
  and code, form a recommendation, and ask it. A question for the reporter that is still waiting belongs to step 1.

## 2. The question
Ask with `AskUserQuestion`, **one question per call**. The maintainer may see only the dialog, so it has to stand alone:

- Start with the issue number, who filed it, and **what it asks in plain words**: what a user does today, what goes wrong, what would change. No unexplained
  identifiers, no quoted shell.
- Then the facts that decide it: earlier denial, where it would live, size of the change, `file:line` for the key one.
- **Recommendation first**, marked `(Recommended)`, with its reason. If the evidence is even, say so.
- Options: Approve · Approve only part (name it) · Deny · Need more info. **Never** Skip, Defer, Later or Keep waiting.
- Settle design choices and the verdict together when one answer covers both. Ask a follow-up only when the first answer makes it necessary.

**When the answer is not one of the options, it is an instruction.** "Research the right way for X" → do that research now and ask again with the result. "Explain this" → explain it inside
the next question, not in a message above it. A dismissed question → stop and wait for the maintainer's word.

**Issues filed by the owner** (`author.login` is the owner): never offer Deny (owner ruling 2026-11-11). Filing it is the wish to have it. Ask only the
design choices that are open in it; if none are, record it as approved with `"source": "owner-filed"`.

**Do not stack.** A verdict never waits for another open issue or PR. Judge it against `next`.

## 3. Record, then act
Append to `30-decisions.json` before touching the tracker:
```json
{ "decisions": [ {
  "issue": 123, "lane": "enhancement", "verdict": "approve|approve-part|deny|need-info",
  "source": "AskUserQuestion", "rationale": "<the maintainer's words>",
  "questions": [ { "question": "…", "recommendation": "…", "answer": "…", "evidence": ["docs/adr/…:12", "src/…:88"] } ],
  "prior_denial": "<file or issue, or null>", "out_of_scope_entry": "<slug>.md or null" } ] }
```
`source` says who decided. A verdict nobody gave is never recorded.

| Verdict | Tracker |
|---|---|
| Approve | Comment with the decision and each ruling. Add `approved-enhancement`, remove `needs-triage`. |
| Approve part | As above, naming what is approved and what is not. The issue stays open. Queue the denied part. |
| Deny | Queue the entry in `40-oos-queue.json`. Comment with the reason. Add `enhancement` and `wontfix`, remove `needs-triage`, close as `not planned`. |
| Need more info | Comment with the exact question for the reporter. Add `needs-reproduction`, remove `needs-triage`. |

Remove `needs-maintainer-review` if it is there.

Queue shape (step 6 fills in the rest): `{"entries":[{"issue":123,"slug":"thing.md","written":false,"pr":null}],"worktree":null,"branch":null}`
