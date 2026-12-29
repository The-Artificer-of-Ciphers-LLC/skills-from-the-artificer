---
name: trust-but-verify
description: >-
  Re-validates factual claims from a subagent or Task against a primary source before
  you act on them. Trigger automatically after any Task or subagent returns a result
  you plan to rely on, and whenever the user says "trust but verify", "verify these
  claims", "double-check what the agent found", "did it actually confirm that", or
  "where is the source for X". Primary sources include the code itself, the memory
  directory, `CONTEXT.md`, `docs/` and `docs/adr/`, context7 library docs, package or
  API references, and language specifications. A subagent report is a lead, not a fact.
---

# Trust but Verify

> A subagent's report is a **lead**, not a fact. You trust it enough to investigate — never enough to act on unread.

When you delegate work to a subagent, the returned report is a claim about reality that passed through summarization and possible hallucination. The agent can be right or confidently wrong, and wrong reports read just as fluently as accurate ones.

Before you build on, repeat, or report any claim from an agent, open the primary source and confirm the claim with a citation.

## The core rule

**No claim is verified until you open a primary source that confirms it and quote the location.**

Follow two corollaries:

- **Inference is not verification.** Guesses such as `"that is how this library usually works"` or `"the function name implies it returns null"` produce `UNVERIFIED`, never `VERIFIED`.
- **The agent's words are not a source.** `"The agent said the timeout is 30s"` verifies nothing. Open the configuration file where `30s` is defined.

If no source confirms a claim, assign `UNVERIFIED` and state it explicitly. Silently dropping an unsourced claim is worse than flagging it because an edited report implies full confirmation.

## The verification loop

Process a returned report claim by claim:

1. **Atomize.** Split bundled assertions into single, checkable claims. For example, `"The retry logic is in cleanup.ts, runs 3 times, and was added in #493"` is three claims (location, count, provenance), each needing its own source and verdict.
2. **Classify and select the source.** Match each claim type to its authoritative source from the ladder below. Code settles code claims; library docs or source settle library claims.
3. **Open the source and check specifics.** Read, search, or query the source directly. If a claim cites line 42 but the symbol lives at line 88, mark the location claim `CONTRADICTED`. Do this even when the underlying fact is true.
4. **Re-dispatch once on a miss.** If the first source does not settle the claim, run one targeted lookup. See [Re-dispatch: do not stop at the first miss](#re-dispatch-do-not-stop-at-the-first-miss). Only mark `UNVERIFIED` after that lookup returns empty.
5. **Record a verdict with a citation.** Name the exact source you opened in every row.
6. **Act only on verified facts.** Build on `VERIFIED` claims and use corrected facts from `CONTRADICTED` claims. Surface `UNVERIFIED` claims without relying on them.

## The source ladder

Match each claim type to the authoritative source that defines the fact, not a secondary summary.

| Claim topic | Primary source | How to verify |
|---|---|---|
| **Code structure / location** — `"X is defined in Y at line N"`, `"A calls B"`, `"this file exports Z"` | The code itself | Read the cited file and search for the symbol. Confirm file, symbol, and line. |
| **Code behavior** — `"returns null on error"`, `"throws on empty input"`, `"the test passes"` | The code, and for runtime claims, execute it | Read the implementation or test. For pass/works claims, run the test or command yourself. |
| **Config / constants / flags** — `"timeout is 30s"`, `"the env var is GSD_NOW_MS"`, `"default is true"` | The file where the value is defined | Search for the literal and read the definition site, not a doc mention. |
| **Project decisions / conventions** — `"we decided to use X"`, `"the convention is Y"`, `"this was deprecated"` | `CONTEXT.md`, `docs/adr/`, `AGENTS.md`, `docs/research/` | Read the ADR or CONTEXT section. An unrecorded decision is `UNVERIFIED`. |
| **User preferences / prior context** — `"the user prefers Z"`, `"we agreed last session"` | Project memory (`memory/*.md`, `AGENTS.md`, `GEMINI.md`, or repo notes) | Read the file, then confirm that any named file or symbol still exists today. |
| **Library / framework / API behavior** — `"React cleanup runs before the next effect"`, `"fast-check runs 100 cases by default"` | `context7` docs (or `node_modules` source) plus repo config | Run `resolve-library-id` and `query-docs`. Also check repo setup files for local overrides. |
| **Language semantics** — `"in JS == coerces like this"`, `"Python dicts preserve insertion order since 3.7"` | The language reference or spec (via `context7` or MDN) | Cite the spec or MDN passage; do not rely on training memory. |
| **External facts / versions / live state** — `"the latest version is N"`, `"the API now returns 429"` | The live web page, registry, or API endpoint | Query the live endpoint or registry and cite the URL and response. |

When a claim spans two categories (such as a code fact and a library fact), verify each part against its own source.

## The three verdicts

- **`VERIFIED`:** you opened a primary source, confirmed all specifics, and cited the location. Only `VERIFIED` claims may be used as fact.
- **`CONTRADICTED`:** you opened a primary source and found different facts. Record the actual value and carry that corrected fact forward.
- **`UNVERIFIED`:** no source settled the claim, even after one re-dispatch. Surface the claim as unestablished rather than false or confirmed.

There is no `"probably true"` verdict. Every claim must resolve to one of these three verdicts.

## Re-dispatch: do not stop at the first miss

Reach `UNVERIFIED` only after one targeted follow-up check fails, because the subagent may have pointed to the wrong file:

- **Wrong location for a code fact:** search the repo for the symbol or run a focused search agent.
- **Missing library or API behavior:** run `resolve-library-id` and `query-docs` on `context7` for that library.
- **Missing project decision:** search `docs/adr/` and `CONTEXT.md` for the topic.

If the follow-up finds the source, record `VERIFIED` or `CONTRADICTED` accordingly. If it returns empty, mark the claim `UNVERIFIED`.

## Output: the verdict table

Lead with a scannable table that lists one row per atomized claim:

```
## Verification — <what the agent was asked to find>

| # | Claim | Verdict | Source (opened) | Note |
|---|-------|---------|-----------------|------|
| 1 | retry logic lives in `cleanup.ts:88` | VERIFIED | tests/.../cleanup.ts:88 | matches exactly |
| 2 | it retries 3 times | CONTRADICTED | tests/.../cleanup.ts:91 — `maxRetries = 5` | agent said 3, source says 5 |
| 3 | added in PR #493 | UNVERIFIED | `git log`/blame inconclusive; re-dispatch found no link | provenance unconfirmed |

**Safe to act on:** claims 1. **Corrected:** claim 2 → retries 5×. **Open:** claim 3 — provenance unverified.
```

Always include the closing summary line so the reader sees which claims are verified, corrected, or open.

## Anti-patterns to avoid

- **Laundering plausibility into a verdict:** pattern-matching (`"this matches how the codebase usually works"`) is inference. Mark it `UNVERIFIED`.
- **Citing the agent as the source:** the agent is the subject under audit, not primary evidence.
- **Passing the gist while failing specifics:** if the line number, count, or flag name is wrong, mark `CONTRADICTED`.
- **Trusting stale memory:** memory files and old `CONTEXT.md` entries can name deleted or renamed symbols. Confirm against current code.
- **Silently dropping claims:** never remove an unsourced claim to make a report look clean. Flag it as `UNVERIFIED`.
- **Stopping at docs for code behavior:** code overrides docs whenever they disagree.
- **Verifying only upstream defaults:** check repo setup files and wrappers before assuming an upstream library default applies locally.

## Effort calibration

Verify claims in proportion to the cost of being wrong. Claims that drive an edit, deletion, API call, or user-facing statement require a fully opened primary source. When you are unsure whether a claim is load-bearing, open the source and verify it.
