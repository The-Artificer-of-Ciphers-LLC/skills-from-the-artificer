# Research: should this be built, and what is true about it

Everything in this phase is read-only. Record findings in `SCRATCH/research.md` as you go: claim, source, and date. The plan and every design depend on it, and it survives compaction.

## 1. The ask
1. Read the issue, **every comment**, every issue and PR it names, and the ADR or PRD it cites. For an epic, read every sub-issue too.
2. Read `CONTRIBUTING.md` on enhancements, features, and ADRs, and read `CLAUDE.md`. Read them yourself, not through an agent.
3. Copy the acceptance criteria and every promise **word for word** into `promises` in the run file. Record each source. Include promises from the owner's approval comment and its conditions. This list defines "done" at the end.
4. If no criteria exist, write the observable completion result. Add it to the plan for the owner to confirm.

## 2. Reasons to stop
Check these conditions before spending further effort. Each positive check is a question to the owner with your findings. If the answer ends the run, mark it `skipped` with the reason and proceed to `05-finish.md`.

| Check | If so |
|---|---|
| **Approved?** `approved-feature`, `approved-enhancement`, or a confirmed chore | If missing, continue research with no code; the plan proposes the label. If approved "with conditions", the conditions are promises too. |
| **Already there?** Search the code for the capability, not for the issue's words | Show where it exists, and propose closing the issue |
| **Really a bug?** It should already work, or it worked before | Propose `confirmed-bug` and `/bug-fixer` |
| **Turned down before?** `grep -rli "<key terms>" .out-of-scope/` | Read its *Revisit if* section. If not satisfied, ask the owner. |
| **Decided otherwise?** `recall_decision`, `governing_rules` for each file, `docs/adr/`, `CONTEXT.md` | Ask the owner. Never contradict an accepted ADR in code. "Unavailable" and "cannot prove" mean unknown, not free. |
| **A peer is on it?** `memtrace.md`, *Fleet* | Inform the owner |

## 3. The code
Query the graph before opening files. For each symbol the feature touches, inspect callers, blast radius, and co-changing files. Then verify these points:

- **Count the sites.** Determine how many places must change and in how many files. Take the count from the graph or a syntax-tree count, not from the issue. Rationale: earlier epics listed five files while the real count was sixty, causing late surprises.
- **Verify the issue's premise.** Issues become outdated, and parts may have already shipped. Test each statement about current behavior by running it.
- **Locate the owning module.** Find the module that owns the rule. Use `codebase-design` vocabulary: small interface, deep behavior behind it.

## 4. The outside world
Perform these steps only when the feature touches a tool, library, runtime, or service.

- **Read primary documentation for the version in use** (`context7`, `--help`, changelog, source). Treat the request's description as a lead, not a fact. If multiple major versions are supported, check each one. Rationale: an earlier run missed `opencode 2.x` requirements by researching only one major version.
- Run a quick real test when cheap, and save the output.
- **Evaluate any new dependency.** A new dependency stays forever. Record its license, age, releases, maintainers, interface stability, and the cost without it (`choose-boring-technology`). Adding a dependency requires an owner question.

## 5. Open behavior
List every user-visible behavior that the issue leaves unspecified: defaults, empty cases, failing cases, old installs, other runtimes, and names. For each item, record current behavior, options, and your recommendation. Present these in the plan question while the owner is available.

If an answer requires testing, use the `prototype` skill in `SCRATCH`.

Proceed to `02-plan.md`.
