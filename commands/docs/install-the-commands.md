# How to install the workflow commands

This guide installs `/feature-builder`, `/bug-fixer`, `/triage-review`, and `/review-open-prs` in Claude Code. See [Requirements](reference.md#requirements) for what each command needs to run.

The commands target one project. For any other repository, [adapt them](adapt-to-your-repo.md) before the first run.

## 1. Link the commands

From the root of this repository, run these commands in zsh:

```zsh
mkdir -p ~/.claude/commands
for f in "$PWD"/commands/*.md; do [[ ${f:t} == README.md ]] || ln -sfn "$f" ~/.claude/commands/; done
```

A symbolic link keeps this checkout as the only source. Updates here take effect in the next session.

To modify the commands for yourself, fork this repository and link from the fork. Copying only the `.md` files is not sufficient because the session still reads section files and scripts from this checkout.

## 2. Point the commands at your checkout

The commands read their section files and scripts from a fixed path. List all occurrences:

```zsh
grep -rn 'projects/skills-from-the-artificer' commands --include='*.md' --exclude-dir=docs
```

Replace the path in every matching line with the path of your checkout.

## 3. Install the hooks

Hooks enforce the steps of a run. Read each script before you register it because it runs with your permissions on every matching call.

1. Register the artifact gate and the test gates from [`gsd-core-hooks/README.md`](../../gsd-core-hooks/README.md). Register at least `gsd-phase-gate.cjs` for `Bash` and for `Edit|Write|NotebookEdit`.
2. Register the Stop hook `run-incomplete-guard.cjs` and the other personal guards from [`claude-guards/README.md`](../../claude-guards/README.md).

Because `/feature-builder` and `/bug-fixer` call `gsd-verify-and-record.cjs` in the target project, copy that script into its `.claude/hooks/` directory.

`gsd-phase-gate.cjs` does nothing outside `gsd-core`. For another project, use [`artifact-gates/`](../../artifact-gates/).

## 4. Allow unattended permissions

`/review-open-prs` starts a separate session for each PR, and no user is present to answer a permission prompt. Allow its `gh`, `git`, `codegraph`, `jq`, and `npm run lint` calls in `~/.claude/settings.json`, or set `PERMISSION_MODE` to `auto` in [`review-open-prs.md`](../review-open-prs.md).

## 5. Verify the installation

Start a new Claude Code session and type `/`. Verify that the four commands appear in the list.

If the commands are missing, check for broken links:

```zsh
ls -lL ~/.claude/commands/
```

Then run a command that changes nothing on GitHub: see [Try it without changing GitHub](run-the-commands.md#try-it-without-changing-github).
