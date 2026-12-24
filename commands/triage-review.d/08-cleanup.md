# Step 8: clean up

Everything durable is on the tracker, in `.out-of-scope/` or in the chat summary. All that is left locally goes, including the folders.

1. **Stop what this run started**: background watches and agents, by their task id. Nothing else.
2. **Make sure `90-summary.md` exists.** A run that ends early gets one too: it names every row without a disposition and why. Those issues keep
   `needs-triage`, so the next run finds them.
3. **Dry run, then apply**, in two calls from the worktree that holds `.gsd/triage/`. Run the second in the background; it can take minutes.
   ```zsh
   zsh /Users/trekkie/projects/skills-from-the-artificer/claude-guards/bin/triage-cleanup.zsh
   ```
   ```zsh
   zsh /Users/trekkie/projects/skills-from-the-artificer/claude-guards/bin/triage-cleanup.zsh --apply
   ```
4. **Report its last line, `CLEANUP: …`, word for word**, with any `FAILED:` and `kept:` lines of this run.

The script removes:
- this run's scratch folder `<scratchpad>/triage/`, with every reproduction and draft in it;
- the source worktree and the out-of-scope worktree and branch that the run recorded;
- the whole `.gsd/triage/` folder, whatever is in it;
- dead worktree registrations, and scratch that belongs to sessions that have ended.

It keeps, and says so:

| It says | Then |
|---|---|
| `out-of-scope PR not merged` | Finish step 6 and run it again. If the PR cannot be merged now, the run ends as `partial` and the next one picks it up. |
| `run is not finished` | `90-summary.md` is missing. Go back to 2. `--abandon` is for step 0 only. |
| a worktree with uncommitted or unpushed work, or a file in use | Look at it. Yours and not needed → finish or remove it, run again. Not yours → leave it and name it. |

`CLEANUP: partial` is reported as partial. If the script is missing or stops with an error, say so; never replace it with an `rm`.
