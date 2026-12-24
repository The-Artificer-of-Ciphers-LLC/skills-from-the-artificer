# Research: should this be built, and what is true about it

Everything here is read-only. Write what you find into `SCRATCH/research.md` as you go: claim, source, date. The plan and every design are built on it, and it survives a compaction.

## 1. The ask
1. Read the issue, **every comment**, every issue and PR it names, and the ADR or PRD it cites. For an epic: every sub-issue too.
2. Read `CONTRIBUTING.md` on enhancements, features and ADRs, and `CLAUDE.md`. Yourself, not through an agent.
3. Copy the acceptance criteria and every other promise **word for word** into `promises` in the run file, each with its source. Include promises from the owner's approval comment and its conditions. This list is what "done" means at the end.
4. None given → write the observable result that would show it is done, and put it into the plan for the owner to confirm.

## 2. Reasons to stop
Check these before anything else is spent. Each is a question to the owner, with what you found. When the answer ends the run: `skipped` with the reason, then `05-finish.md`.

| Check | If so |
|---|---|
| **Approved?** `approved-feature`, `approved-enhancement`, or a confirmed chore | Missing → research goes on, no code. The plan proposes the label. An approval "with conditions": the conditions are promises too. |
| **Already there?** Search the code for the ability, not for the issue's words | Show where, and propose closing the issue |
| **Really a bug?** It should already work, or it worked before | Propose `confirmed-bug` and `/bug-fixer` |
| **Turned down before?** `grep -rli "<key terms>" .out-of-scope/` | Read its *Revisit if*. Not come true → a question |
| **Decided otherwise?** `recall_decision`, `governing_rules` for each file, `docs/adr/`, `CONTEXT.md` | A question. Never argue with an accepted ADR in code. "Unavailable" and "cannot prove" mean unknown, not free. |
| **A peer is on it?** `memtrace.md`, *Fleet* | Tell the owner |

## 3. The code
Ask the graph before you open files. For each symbol the feature touches: callers, blast radius, the files that usually change with it. Then:

- **Count the sites.** How many places really have to change, in how many files? Take the number from the graph or a syntax-tree count, not from the issue. In several epics the issue said "five files" and the count said sixty; that
  belongs in the plan, not in the third PR.
- **Is the issue's premise true today?** Issues get old, and parts of it may have shipped. Check each statement about current behavior by running it.
- Where does the feature belong? Find the module that owns the rule. `codebase-design` has the vocabulary: small interface, much behavior behind it.

## 4. The outside world
Only when the feature touches a tool, library, runtime or service.

- **Learn it from its own documentation, for the version in use** (context7, `--help`, changelog, source). The request's description is a lead, not a fact. Several major versions in use → check each one that is supported (owner,
  2026-11-27: "make sure you're researching against opencode 2.x as well").
- Try it once for real when that is cheap, and keep the output.
- **A new dependency stays forever.** Note license, age, releases, maintainers, stability of its interface, and what the same thing costs without it (`choose-boring-technology`). Adding one is a question.

## 5. Open behavior
List what a user will notice and the issue does not say: defaults, what happens in the empty and the failing case, old installs, other runtimes, names. For each: today's behavior, the choices, your recommendation. These go into the plan
question, so the owner answers them while present.

An answer that only trying can give → the `prototype` skill, in `SCRATCH`.

Then `02-plan.md`.
