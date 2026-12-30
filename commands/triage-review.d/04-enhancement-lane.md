# Step 4: enhancements

The maintainer decides on enhancements. This lane prepares the facts for a quick decision. Skip this step under `--defects-only`.

## 1. Prepare
- **Read the request** and every comment. Verify each stated fact against the source with `file:line`, and correct any false premise.
- **Check whether the capability already exists** in the code. If it exists, comment with the location, add `wontfix`, record `"source": "already-implemented"` with `file:line`, and close the issue without asking or creating an `.out-of-scope/` entry.
- **Search for prior denials** in `.out-of-scope/` and closed `wontfix` issues. Read any matching entry and its reopen criteria.
- **Search for prior decisions** in ADRs, `CONTEXT.md`, `CONTRIBUTING.md`, and `docs/`.
- **Determine where the change would live:** an existing seam (a capability, an EoS host integration, or a reviewer lane) or shared core code. State whether it works on all runtimes or only one. The maintainer rejects core code written for a single environment.
- **Research open questions** in the issue or comments using documents and code, form a recommendation, and ask the maintainer. If a question is still waiting on the reporter, process it in step 1.

## 2. The question
Ask using `AskUserQuestion` with **one question per call**. Because the maintainer may see only the dialog, make each question self-contained:

- Start with the issue number, author, and **a plain summary**. Describe what users do today, what fails, and what changes. Avoid unexplained identifiers and quoted shell commands.
- Include the deciding facts: prior denials, target location, change size, and the primary `file:line`.
- **Place the recommendation first**, marked `(Recommended)`, with its reason. If the evidence is balanced, state that explicitly.
- Offer these options: Approve, Approve only part (name it), Deny, or Need more info. Never offer Skip, Defer, Later, or Keep waiting.
- Settle design choices and the verdict together when one answer covers both. Ask a follow-up only when the first answer requires it.

**An answer that is not one of the options is an instruction.** Follow it. For "Research the right way for X", research it and ask again. For "Explain this", include the explanation inside the next question rather than above it. If the maintainer dismisses a question, stop and wait for instructions.

**For issues filed by the owner** (`author.login` matches the owner), never offer Deny. Rationale: filing the issue expresses the owner's intent to have it. Ask only about open design choices. If none are open, record it as approved with `"source": "owner-filed"`.

**Do not wait on another open issue or PR.** Evaluate each issue against `next`.

## 3. Record, then act
Append the decision to `30-decisions.json` before modifying the tracker:
```json
{ "decisions": [ {
  "issue": 123, "lane": "enhancement", "verdict": "approve|approve-part|deny|need-info",
  "source": "AskUserQuestion", "rationale": "<the maintainer's words>",
  "questions": [ { "question": "…", "recommendation": "…", "answer": "…", "evidence": ["docs/adr/…:12", "src/…:88"] } ],
  "prior_denial": "<file or issue, or null>", "out_of_scope_entry": "<slug>.md or null" } ] }
```
The `source` field identifies who made the decision. Never record a verdict that no one gave.

| Verdict | Tracker |
|---|---|
| Approve | Comment with the decision and each ruling. Add `approved-enhancement` and remove `needs-triage`. |
| Approve part | Comment with each ruling, naming what is approved and what is denied. Add `approved-enhancement` and remove `needs-triage`. Keep the issue open and queue the denied part. |
| Deny | Queue the entry in `40-oos-queue.json`. Comment with the reason, add `enhancement` and `wontfix`, remove `needs-triage`, and close as `not planned`. |
| Need more info | Comment with the exact question for the reporter. Add `needs-reproduction` and remove `needs-triage`. |

Remove `needs-maintainer-review` if it is present.

Queue format (step 6 fills in the remaining fields): `{"entries":[{"issue":123,"slug":"thing.md","written":false,"pr":null}],"worktree":null,"branch":null}`
