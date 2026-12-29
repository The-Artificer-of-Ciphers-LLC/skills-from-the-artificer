# Take a part and design it

## 1. Take it
1. **Re-check current state now**: inspect issue state and labels, `gh pr list --repo <repo> --state open --search "<part>"`, and recent merges (`git log --oneline <planned base>..origin/next -- <its files>`). Earlier parts often change the baseline.
2. If no approval label exists, write no code (hard rule 2).
3. **Create and record the worktree** in one command:
   ```bash
   git fetch origin next && git worktree add <MAIN>/.claude/worktrees/<part>-<slug> -b feat/<part>-<slug> origin/next
   ```
   Reuse an existing branch or worktree for this part instead of recreating it. Use one of the prefixes `feat fix chore docs refactor test perf ci revert`; `claude/` is rejected. Record `branch`, `worktree`, and `in_progress` in the run file, and write `00-run.json` in the worktree.
4. **Initialize the worktree** in the background while designing: run `npm ci` (a linked `node_modules` fails lint), `npm run build:lib`, and `codegraph init -y`.
5. If Memtrace is available, publish the intent (`memtrace.md`, with `{"add_feature": {"surface": "function"}}`). Name shared files too, such as `docs/README.md`, because symbol lists alone do not warn peers editing the same page.

## 2. Design
Invoke these three skills with the `Skill` tool so they co-author the design. Designing from memory misses edge cases.

1. **`rubber-duck`** (autonomous): trace the logic across every input class, caller, runtime, and platform to fill the behavior table.
2. **`grilling`**: challenge your own design for unverified assumptions and regressions for users who do not use the feature.
3. **`skills-from-the-artificer`** with a one-sentence design summary, the target files, and `preset: design-review`. For a feature, Hyrum, Gall, and Zawinski are the primary laws.

Then compute the blast radius for the exact symbols this part modifies. If the risk is `critical`, find a smaller cut. If the result is `UNKNOWN` or shows zero callers, verify with the other tool.

**Common repository gotchas.** Record each applicable row as an explicit task:

| You add | It also needs |
|---|---|
| a config key | the allowlist in `loadConfig` (otherwise silently dropped), docs, default |
| an environment variable | every place that resolves it, not just one |
| a `.cts` module, command, workflow, or agent file | inventory and manifest (after `build:lib`), glossary in `CONTEXT.md`, `.gitignore` and lint lists, size baseline, help and command docs |
| a constant or parser read by two places | a drift-detection test that fails when they diverge |
| a call to an external program | handling for hangs and missing binaries; long argument lists on Windows |
| paths | both separators on every platform |
| a hook or installed artifact | every target runtime, upgrade from an old install, uninstall |
| text read by a model | injection-scan compliance and size limits |

`CLAUDE.md` (*Gotchas*), `TESTING-STANDARDS.md`, and a `grep` in `CONTEXT.md` for the module name hold the authoritative rules and override this table.

## 3. Write `40-design.md`
Write `<worktree>/.gsd/phase/<branch-slug>/40-design.md` with every section complete:

```markdown
## Promises                 the ones this part owns, word for word, numbered as in the plan
## Behavior table           | # | Input or state | Today | Afterwards |   every class and every path, combinations included
## Must not trigger         what looks like this and has to keep working as it does
## Interface                what a caller or user has to know: names, defaults, errors, order
## Blast radius             per symbol: risk, callers, tool used
## Drags along              the rows of the table above that apply
## Laws that apply          the block from the skill
## Rejected                 at least one other design, and why it loses
## Limits                   what it does not do; this goes into the PR
```

The behavior table is the primary deliverable: any path omitted from it is neither built nor tested. Rationale: an earlier success path ignored a caught fault because the behavior table lacked a mixed-state row ("file A faulty while file B is fine").

**If the issue leaves a row's "Afterwards" cell open** and a user would notice, treat it as an owner question. Record the question now before implementing one answer.

Proceed to `04-build.md`.
