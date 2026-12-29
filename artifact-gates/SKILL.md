---
name: artifact-gates
description: >-
  Make workflow steps enforceable by requiring each step to produce a file. Use when an agent skips
  steps in a directive, playbook, or slash command despite MANDATORY, ABSOLUTE, or BLOCKING labels;
  when writing or reviewing a multi-step workflow that must not short-circuit; when a review,
  design, or verification step relies on self-attestation; or when a merge, label, or publish
  action needs a machine-checked precondition. Triggers on "my agent keeps skipping", "it ignored
  the directive", "how do I enforce this step", "it said it ran the review but didn't",
  "self-attestation", or "gate this action".
---

# Artifact Gates

> You cannot enforce a step that produces no artifact, so agents will skip it.

## The observation this is built on

An agent reads a long directive once before work begins. Hours of `tool-result → decide → tool-call`
cycles follow, and nothing re-presents that directive.

Rationale: an earlier run skipped 8 steps marked `[BLOCKING]` that produced no files. Every
hook-enforced gate in that same session held.

The difference was not label severity, because both used ABSOLUTE. A hook fires at the instant of
the action, whereas prose instructions fired hours earlier.

The skipped steps were precisely those with unobservable outputs:

- TDD partly survived because it leaves a failing test that the next step needs.
- Rubber-ducking failed because it leaves no file, making doing it and claiming it identical.

An unobservable step makes compliance optional and non-compliance undetectable.

## The fix

Require every blocking step to produce a **file**, and block the **next action** until that file
exists. Compliance then becomes a mechanical precondition rather than a matter of memory.

Avoid two common mistakes when you apply this pattern:

1. **Require the artifact, not just the skill.** Knowing what rubber-ducking is lets an agent skip
   it. Requiring a written file forces the work that an in-head check skips.
2. **Make the artifact expensive to fake and cheap to check.** "I ran the review" is easy to fake. A
   findings list with a disposition per finding is easy to verify and hard to fake.

## Designing a contract: three questions

**1. What does this workflow actually skip?** Inspect past runs rather than guessing or copying
another workflow's contract:

| Workflow shape | What it really skips | Where the gate goes |
|---|---|---|
| Build a feature | The design step — thinking leaves no trace | `src/**` edits require the design doc |
| Fix bugs unattended | Stopping at "PR opened"; dropping the rest of the queue | `gh pr merge` requires a CI record; the next `checkout -b` requires this issue's outcome |
| Triage a tracker | The outward writes — a label with no evidence behind it | the label write requires that issue's diagnosis |

**2. What is the highest-consequence action, and what must be true for it to be safe?** Gate that
high-consequence action rather than a convenient one. If a `confirmed-bug` label triggers an
unattended agent to write code without re-verifying, require the diagnosis file before allowing that
label write.

**3. Would a reasonable person disable this gate within a week?** If yes, the gate is too broad.
Scope it with an **arm file** so enforcement applies only inside a directive run and leaves ordinary
repo work untouched. A disabled gate enforces nothing.

## What makes an artifact worth demanding

The schema creates the value. A file that only needs to exist invites one line of filler, so require
shapes that force real work:

- **Enumerations.** Require "one row per input class" so the row set becomes the deliverable. Written
  rows prevent missed cases such as valid non-object JSON, empty files, CRLF variants, or duplicate
  occurrences.
- **Negative space.** Require a list of legitimate inputs that look like the target condition and
  must not trigger it. This prevents false positives such as matching Markdown horizontal rules as
  truncated frontmatter.
- **Rejected alternatives.** Require rejected alternatives in every design so the author evaluates
  options instead of recording only the first idea.
- **Dispositions with proof.** Require `fixed <sha>` or `not-a-defect: <why>` with evidence for
  every finding.
- **Observed values, not expected ones.** Record actual outputs such as `checks.green` from
  `gh pr checks`. Question any empty findings array on a non-trivial diff.

The hook checks file existence and schema fields, while only you can keep the content honest. Writing
a file from memory defeats the step, yet the gate still makes skipping deliberate and visible.

## Contract format

Place `.artifact-gate.json` at the repo root. Without that file, the hook allows all actions.

```json
{
  "exempt": ["^\\.claude/"],
  "families": [{
    "name": "feature",
    "dir": ".gsd/phase/{slug}",
    "arm": "00-run.json",
    "disarm": "90-summary.md",
    "gates": [
      { "on": "edit", "paths": ["src/**"], "requires": "40-design.md", "message": "..." },
      { "on": "bash", "match": "git\\s+push", "requires": "60-review.json", "message": "..." }
    ]
  }]
}
```

**Family fields**

| Field | Meaning |
|---|---|
| `dir` | Where artifacts live. `{slug}` = branch name sanitized to `[A-Za-z0-9._-]`; `{branch}` = raw. A `{slug}` in the path makes the family **branch-scoped** — it cannot arm on a detached HEAD. |
| `arm` | The file that turns this family on. Nothing is enforced until it exists. |
| `disarm` | Optional; when present, enforcement stops. **Repo-scoped families need one**, or a finished run keeps gating the repo forever. |
| `gates` | Evaluated in order; first unmet requirement denies. |

**Gate fields**

| Field | Meaning |
|---|---|
| `on` | `"edit"` (Edit, Write, NotebookEdit; Codex `apply_patch`; Antigravity `edit_file`, `write_file`) or `"bash"` (Bash; Antigravity `run_command`). |
| `paths` | For `on:edit` — globs (`**` spans `/`, `*` does not). |
| `match` | For `on:bash` — regex against the command. |
| `when` / `unless` | Extra regexes the command must / must not match. |
| `capture` | `{pattern, as, hint}` — pull a value out of the command for the artifact name, e.g. the issue number. |
| `requires` / `requiresAnyOf` | Path(s) relative to `dir`; a leading `/` means repo-root-relative. `{vars}` interpolate. |
| `assert` | Content checks — see below. Implies the artifact is JSON. |
| `message` | Shown on denial. **Write it as instructions.** This is the only text the agent sees at the moment it is blocked. |

**Assertions** check JSON content when file presence alone is insufficient:

```json
{ "path": "checks.green",  "equals": true,           "else": "A red check is a defect..." }
{ "path": "checks.failing","empty": true,            "else": "..." }
{ "path": "mergeable",     "notEquals": "CONFLICTING","else": "..." }
{ "when": "--admin", "path": "merge.admin_reason",
  "equals": "missing-secondary-reviewer",            "else": "..." }
{ "path": "issues[issue={arm.issue}].state", "in": ["merged","parked"], "else": "..." }
{ "path": "findings_not_fixed",
  "every": { "path": "issue", "integer": true, "min": 1 },  "else": "..." }
```

Supported predicates are `equals`, `notEquals`, `in`, `notIn`, `empty`, `nonEmpty`, `exists`,
`integer`, `min`, and `every` (applies one assertion to every array element). Paths use dot
notation and support `list[key=value]` array lookups. Interpolation uses `{slug}`, `{branch}`, any
`capture` variable, and `{arm.<field>}` from the family's arm file.

The `every` predicate prevents agents from burying unfixed problems in a merged PR body, where
nobody queries them. Requiring a tracked issue number for each unfixed finding ensures that oversized
fixes become filed issues rather than unactionable prose.

This turns prose policies ("admin-merge may bypass a missing reviewer, never a red CI or a conflict")
into enforced checks.

## Failure posture

| Situation | Behavior | Why |
|---|---|---|
| Not a git repo, or no contract file | **allow** | Not adopted here. |
| Malformed contract | **deny, loudly** | A silently ignored contract causes the exact non-enforcement this tool prevents. The contract file stays editable so you can fix it. |
| Armed family, artifact missing | **deny** | The job. |
| Detached HEAD | branch-scoped families skip; repo-scoped still apply | There is no branch to key on. |

Human operators can bypass a gate with `ARTIFACT_GATE_OVERRIDE=1` as a command prefix or environment
variable, which logs to `.artifact-gate-override.log`. Agents must never self-issue this override.

## Anti-patterns

- **Gating everything.** Broad gates get disabled within a day. Arm gates per run.
- **Presence-only gates on high-stakes actions.** Assert `checks.green` before merge, because an
  empty file satisfies mere existence.
- **Writing the artifact after the work.** Post-hoc summaries skip the enumeration that catches edge
  cases. Design into the design document first.
- **Scolding messages.** Write denial text as clear instructions on what to produce, not complaints.
- **Treating a denial as a request for human input.** Write the missing artifact and continue,
  especially in unattended runs.

## Install

Register the hook in Claude Code, Codex, or Antigravity settings. See `README.md` in this
directory.
