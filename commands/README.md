# commands

Workflow directives as Claude Code **slash commands**. They are for Claude Code only: they rely on its agents and hooks, and
Codex has retired custom prompts in favour of skills. These replace the former `directives/`
folder — same procedures, but invocable (`/bug-fixer`) instead of pasted. All carry
frontmatter. `review-open-prs.md` declares only a description and argument hint, so it runs with
whatever your session already grants. Its per-PR sessions run with `claude -p`, where nobody can answer a
permission prompt, so allow its `gh`, `git`, `codegraph`, `jq` and `npm run lint` calls in your settings first.

| Command | Replaces | What it does |
|---|---|---|
| [`feature-builder.md`](feature-builder.md) | `Feature Implementation.md` | Takes one approved feature or epic from its issue **through merge**. Research and recorded decisions → one plan the owner approves once → for each part: design → failing tests → code → docs → two fresh reviews → PR → merge queue. Checks at the end that every promise was delivered, then removes its worktrees, branches and files. The steps are in [`feature-builder.d/`](feature-builder.d/); testing, review, shipping and the queue are shared with `/bug-fixer`. |
| [`bug-fixer.md`](bug-fixer.md) | `Bug Remediation and Diag.md` | Sweeps confirmed defects unattended and runs each **through merge** — diagnosis → failing test first → two fresh reviewers → PR → merge queue. Works several issues at once; only real decisions are asked. The steps are in [`bug-fixer.d/`](bug-fixer.d/), read as each one is reached. Ends by removing its worktrees, branches and files. |
| [`triage-review.md`](triage-review.md) | `Feature Review Directive.md` | Batch-triages untriaged issues. Defects get a diagnosis + agent brief + `confirmed-bug`; enhancements and features get a maintainer decision recorded on the tracker. Agents only investigate: the session checks each cause itself before it sets the label. It ends by removing its scratch, worktrees and `.gsd/triage/`. Its steps live in [`triage-review.d/`](triage-review.d/) and are read from `ARTIFICER_DIR` when reached, as for `review-open-prs`. |
| [`review-open-prs.md`](review-open-prs.md) | `PR Review.md` | Reviews **every** open PR you did not author, on its own: one fresh Claude Code session per PR, started by [`run-queue.cjs`](review-open-prs.d/run-queue.cjs), so nothing wears out over a long queue. A ledger comment tied to the head commit skips what has nothing new. It posts one AI-assisted review per PR, merges (enqueues) what it approves once CI is green, never waits or pauses, carries on past a failed PR, resumes after an interruption, and ends with one summary. After the last PR it regenerates conflicted generated files on contributors' branches, and pushes them once `gsd-test` passes. Then it asks its open questions one at a time, and removes every worktree, ref and scratch folder it made. Pass a PR number or `next` for just one. Its per-PR sections live in [`review-open-prs.d/`](review-open-prs.d/) and are read from `ARTIFICER_DIR` as each section is reached; the symlink install keeps them in place, a copy install must keep this repo checked out at the same path. |
| [`test.md`](test.md) | — | Runs the test suite on Mac, Linux Docker, and Windows Docker in parallel, then categorizes failures by which platforms they hit (all-fail = real bug; single-platform = environment-specific). |

## Install

Symlink them so this repo stays the single source of truth — edits here take effect without a
re-copy, and edits made while using a command land back in version control:

```bash
for f in "$PWD"/commands/*.md; do [ "$(basename "$f")" = README.md ] || ln -sfn "$f" ~/.claude/commands/; done
```

Or copy them, if you would rather fork and diverge:

```bash
cp commands/*.md ~/.claude/commands/
```

Restart Claude Code. They appear as `/feature-builder`, `/bug-fixer`, `/triage-review`,
`/review-open-prs`, `/test`.

## Read this before running them

**These are not generic.** They are written against one project's toolchain and encode its rules
verbatim. Treat them as a strong starting shape, not a drop-in — running them unedited against a
different repo will produce confident references to things you do not have. Adapt at minimum:

- **The test runner.** In `feature-builder.md` and `bug-fixer.md` — the two that write code — every
  gate keys on a remote dockerized runner (`gsd-test`) and its
  `{"type":"verdict","outcome":"passed"}` line, including the rule that a passing verdict is bound to
  an exact commit sha. Substitute your own runner *and* its equivalent "this pass belongs to this
  sha" evidence — that binding is the part that matters, not the tool. `triage-review.md` never
  invokes it. `review-open-prs.md` runs it in one place only: before it pushes regenerated files to a
  contributor's branch ([`10-regenerate.md`](review-open-prs.d/10-regenerate.md)). Its reviews never do.
- **The controlling files.** They defer to `CLAUDE.md` / `AGENTS.md` > `CONTRIBUTING.md` >
  `docs/adr/*` > `CONTEXT.md`. Repoint at yours.
- **The list of what a feature drags along** in [`feature-builder.d/03-design.md`](feature-builder.d/03-design.md) holds *that repo's* real recorded
  failures — Windows argv limits, config-key whitelists, path-separator normalization. Yours will be
  different. Keep the mechanism, replace the entries; a list of someone else's bugs is theater.
- **Memtrace and CodeGraph.** Memtrace comes first for every graph question. When it is not installed, not
  connected, failing or out of quota, CodeGraph and git take over, also part way through a run: see
  *Tools* in `feature-builder.md`, `bug-fixer.md` and `triage-review.md`, and *Memtrace first* in `review-open-prs.md`. With neither, those steps have nothing to stand on,
  since the directives forbid grep over source as evidence.
- **Label and branch vocabulary.** `confirmed-bug`, `needs-reproduction`, `.out-of-scope/`, and the
  `<prefix>/<n>-slug` branch convention are project-specific.

## The artifact gates

`feature-builder`, `bug-fixer` and `triage-review` have an artifact contract under *The run's files*:
every blocking step writes a file, and the next action is denied until it exists. That is not
decoration — it is the mechanism that keeps the rest of the file from being skipped.

The enforcing hook is **not** in these files. It ships separately as
[`../artifact-gates/`](../artifact-gates/), which generalizes the same engine behind a JSON contract.
`artifact-gates/contracts/full-example.json` reproduces all three families used here.

**Install these commands without that hook and the artifact contracts become prose** — which is
precisely the failure mode they were written to fix. The rationale is worth reading once:
[`../artifact-gates/SKILL.md`](../artifact-gates/SKILL.md).

## Why they read the way they do

Blunt, repetitive, and heavy on "never" — deliberately. Each absolute prohibition traces to a
specific incident: a directive run that skipped eight blocking steps, a dirty working tree that
produced a confident false-green test result, a stacked PR auto-closed by a branch deletion, an
admin merge that bypassed a red check. The prose is defensive because the failures were real.

Where a rule cost a day, the file says so. Keep those notes when you adapt — the reasoning is what
survives translation to another repo, not the specific commands.
