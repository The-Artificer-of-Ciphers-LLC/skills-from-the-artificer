<!-- Part of /review-open-prs (commands/review-open-prs.md). Read this file in full when the run reaches this section. -->

### 2. Classify via linked-issue labels
**[BLOCKING]**
Cite verbatim:
- `RULESET.CONTRIB.CLASSIFY.fix=requires confirmed/confirmed-bug before implementation`
- `RULESET.CONTRIB.CLASSIFY.enhancement=requires approved-enhancement before implementation`
- `RULESET.CONTRIB.CLASSIFY.feature=requires approved-feature before implementation`

Classify `confirmed-bug` as **Bug-Fix Track**, and `approved-feature` or `approved-enhancement` as **Feature Track**. A missing label is a gate violation. If classification is ambiguous, add the question under `QUESTIONS FOR @trek-e` in the report, post no dependent review, and HALT.

**Recorded-decision check (both tracks):** Grep `docs/adr/` and `CONTEXT.md` (`DEFECT.*`, `RULESET.*`) for decisions, bans, and conventions governing the changed files. Next, run **one** `mcp__memtrace__recall_decision({query})` call naming the changed area and linked issue. Always use parameter `query`, never `question`. No fallback fully replaces this check. If the change violates a recorded ban, convention, or decision, report a **Blocker** finding regardless of label.

> **Read the returned payload, not just the absence of an error.** An empty `recall_decision` result, a quota-error payload, or an unavailable Memtrace means the check found nothing or did not run. Never write "no recorded decision governs this change" from any of these three. State what the call returned, or state that Memtrace was unavailable and only repository documents were checked.

> The §8 posting hook does not require `recall_decision`. Do not call the other Cortex verdict tools (`governing_rules`, `verify_intent`, `get_arc`, `why_is_this_here`, `governing_contracts`).
