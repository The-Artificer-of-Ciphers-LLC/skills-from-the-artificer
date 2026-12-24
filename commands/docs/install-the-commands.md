# How to install the workflow commands

This makes `/feature-builder`, `/bug-fixer`, `/triage-review`, `/review-open-prs` and `/test` available in Claude Code. What each one needs to run is listed under [Requirements](reference.md#requirements).

The commands are written for one project. For any other repository, [adapt them](adapt-to-your-repo.md) before the first run.

## 1. Link the commands

From the root of this repository, in zsh:

```zsh
mkdir -p ~/.claude/commands
for f in "$PWD"/commands/*.md; do [[ ${f:t} == README.md ]] || ln -sfn "$f" ~/.claude/commands/; done
```

A link keeps this checkout as the only source: an update here is live in the next session.

To change them for yourself instead, fork this repository and link from the fork. Copying the `.md` files alone is not enough: the section files and scripts are still read from the checkout.

## 2. Point them at your checkout

The commands read their sections and scripts from a fixed path. List the places:

```zsh
grep -rn 'projects/skills-from-the-artificer' commands --include='*.md' --exclude-dir=docs
```

Change the path in every line of the result to that of your checkout.

## 3. Install the hooks

The hooks hold a run to its steps. Read each script before you register it: it runs with your permissions on every matching call.

1. The artifact gate and the test gates: [`gsd-core-hooks/README.md`](../../gsd-core-hooks/README.md). At least `gsd-phase-gate.cjs`, for `Bash` and for `Edit|Write|NotebookEdit`.
2. The Stop hook `run-incomplete-guard.cjs` and the other personal guards: [`claude-guards/README.md`](../../claude-guards/README.md).

`/feature-builder` and `/bug-fixer` call `gsd-verify-and-record.cjs` in the target project, so put that one into its `.claude/hooks/`.

`gsd-phase-gate.cjs` does nothing outside gsd-core. For another project, use [`artifact-gates/`](../../artifact-gates/).

## 4. Allow what nobody can confirm

`/review-open-prs` starts a separate session for each PR, and nobody is there to answer a permission prompt. Either allow its `gh`, `git`, `codegraph`, `jq` and `npm run lint` calls in `~/.claude/settings.json`, or set `PERMISSION_MODE` to
`auto` in [`review-open-prs.md`](../review-open-prs.md).

## 5. Check

Start a new Claude Code session and type `/`. The five commands are in the list.

If they are missing, look for broken links:

```zsh
ls -lL ~/.claude/commands/
```

Then try one that changes nothing on GitHub: see [Try it without changing GitHub](run-the-commands.md#try-it-without-changing-github).
