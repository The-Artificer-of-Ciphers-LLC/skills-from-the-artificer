# Take a part and design it

## 1. Take it
1. **Look again, now**: issue state and labels, `gh pr list --repo <repo> --state open --search "<part>"`, and what merged since the plan (`git log --oneline <planned base>..origin/next -- <its files>`). An earlier part often changed the ground.
2. No approval label → no code (hard rule 2).
3. **Make the worktree and record it**, in one command:
   ```bash
   git fetch origin next && git worktree add <MAIN>/.claude/worktrees/<part>-<slug> -b feat/<part>-<slug> origin/next
   ```
   A branch or worktree of this part that exists already is used, not made again. The prefix is one of `feat fix chore docs refactor test perf ci revert`. `claude/` is rejected. Set `branch`, `worktree` and `in_progress` in the run file, and write `00-run.json` in the worktree.
4. **Set it up** in the background while you design: `npm ci` (a linked `node_modules` fails a lint), `npm run build:lib`, `codegraph init -y`.
5. Memtrace available → publish the intent (`memtrace.md`, with `{"add_feature": {"surface": "function"}}`). Name the shared files too, such as `docs/README.md`: a list of symbols alone does not show a peer that you both edit the same page.

## 2. Design
Three skills, each called for real with the `Skill` tool. They write the file with you; a design from memory skips exactly the cases that later came back as review findings.

1. **`rubber-duck`**, autonomous: walk the logic with every input class, caller, runtime and platform. It fills the behavior table.
2. **`grilling`**, against your own design: what is assumed, what breaks for someone who does not use the feature?
3. **`skills-from-the-artificer`** with the design in one sentence, the files, and `preset: design-review`. For a feature, Hyrum (who relies on what we change), Gall (does it grow from something that works) and Zawinski (is it growing too much)
   are the usual ones.

Then ask for the blast radius of exactly the symbols this part changes. `critical` → look for a smaller cut. `UNKNOWN` or zero callers → check with the other tool.

**What this repo's features trip over.** Write down which ones apply, each as a task:

| You add | It also needs |
|---|---|
| a config key | the whitelist in `loadConfig`, or it is dropped without a word; docs; default |
| an environment variable | every place that resolves it, not one |
| a `.cts` module, a command, a workflow, an agent file | inventory and its manifest (after `build:lib`), glossary in `CONTEXT.md`, `.gitignore` and lint lists, size baseline, help and command docs |
| a constant or parser that two places read | a test that fails when they drift apart |
| a call to another program | what happens when it hangs or is missing; long argument lists on Windows |
| paths | both separators, on every platform |
| a hook or something installed | every runtime it is installed for, upgrade of an old install, uninstall |
| text that a model reads | what the injection scan flags; size limits |

`CLAUDE.md` (*Gotchas*), `TESTING-STANDARDS.md` and a `grep` in `CONTEXT.md` for the module's name have the current rules; they win over this table.

## 3. Write `40-design.md`
In `<worktree>/.gsd/phase/<branch-slug>/`. Every section filled:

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

The behavior table is the deliverable. A path that is not in it is not built and not tested. A success path once ignored a fault that had already been caught, because "file A faulty while file B is fine" was a row that nobody had written.

**A row whose "Afterwards" the issue leaves open is a question**, when a user would notice. Record it now, before you build one of the answers.

Next: `04-build.md`.
