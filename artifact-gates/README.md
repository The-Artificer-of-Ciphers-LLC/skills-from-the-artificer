# artifact-gates

> You cannot enforce a step that produces no artifact, so agents will skip it.

This tool turns blocking workflow steps into **preconditions**. Each step writes a file, and the
hook denies the next action until that file exists. The package includes a config-driven `PreToolUse`
hook, two example contracts, and an 81-case behavioral test suite. It runs in Claude Code, Codex,
and Antigravity.

See [`SKILL.md`](SKILL.md) for the full rationale, contract schema, and design guidance.

## What you get

```
artifact-gates/
├── SKILL.md                      the pattern — when to reach for it, how to design a contract
├── hooks/artifact-gate.cjs       the engine (Node, no dependencies)
├── contracts/minimal.json        starter: one family, design → tests → review
├── contracts/full-example.json   three families, incl. contents-checked merge policy
└── test/gate-test.sh             81 behavioral cases against the real hook
```

## Install

Complete these three steps. The skill file alone does not enforce anything; the hook enforces the
rules.

### 1. Install the skill

Run the installer command:

```bash
npx skills add The-Artificer-of-Ciphers-LLC/skills-from-the-artificer -g --skill artifact-gates \
  -a claude-code -a codex -a antigravity
```

Or copy the skill file manually:

```bash
mkdir -p ~/.claude/skills/artifact-gates
cp SKILL.md ~/.claude/skills/artifact-gates/
```

### 2. Install the hook

Copy `hooks/artifact-gate.cjs` into your hooks directory:

```bash
mkdir -p ~/.claude/hooks
cp hooks/artifact-gate.cjs ~/.claude/hooks/
```

### 3. Register it

#### Claude Code: `settings.json`

Add both matchers to `~/.claude/settings.json` for all projects, or to `<repo>/.claude/settings.json`
for one project. One matcher gates file edits, and the other gates commands.

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Edit|Write|NotebookEdit",
        "hooks": [{ "type": "command", "command": "node ~/.claude/hooks/artifact-gate.cjs" }]
      },
      {
        "matcher": "Bash",
        "hooks": [{ "type": "command", "command": "node ~/.claude/hooks/artifact-gate.cjs" }]
      }
    ]
  }
}
```

> Some Claude Code versions do not expand `~` in hook commands. If the gate does nothing, use the
> absolute path (`/Users/you/.claude/hooks/artifact-gate.cjs`) and run the *Verify the install*
> steps below.

Restart Claude Code.

#### Codex: `~/.codex/hooks.json`, or `.codex/hooks.json` in one repo

Add this configuration to `~/.codex/hooks.json` or `.codex/hooks.json`:

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "^(apply_patch|Bash)$",
        "hooks": [{ "type": "command", "command": "node \"$HOME/.claude/hooks/artifact-gate.cjs\"" }]
      }
    ]
  }
}
```

Open `/hooks` in Codex and trust the hook. Codex skips new or edited hooks until you trust them.
Codex sends edits as patches that can touch multiple files, and the gate checks every file.

#### Antigravity: `~/.gemini/config/hooks.json`, or `.agents/hooks.json` in one repo

Add this configuration to `~/.gemini/config/hooks.json` or `.agents/hooks.json`:

```json
{
  "artifact-gate": {
    "PreToolUse": [
      {
        "matcher": "edit_file|write_file|run_command",
        "hooks": [{ "command": "node \"$HOME/.claude/hooks/artifact-gate.cjs\"" }]
      }
    ]
  }
}
```

We tested the Codex and Antigravity formats against documented payloads rather than live sessions.
Trigger a gate intentionally once before you rely on it.

### 4. Adopt it in a repo

Copy `contracts/minimal.json` to your repository root as `.artifact-gate.json`:

```bash
cp contracts/minimal.json /path/to/repo/.artifact-gate.json
```

Nothing is enforced yet because a family activates only when its **arm file** exists. Ordinary work
in the repo stays untouched until a directive run creates the arm file:

```bash
mkdir -p .workflow/$(git rev-parse --abbrev-ref HEAD | tr -c 'A-Za-z0-9._-' '-')
echo '{"started":"'"$(date -u +%FT%TZ)"'"}' > .workflow/<slug>/00-run.json
```

After you create the arm file, editing `src/**` requires `10-design.md`, editing tests requires
`20-test-matrix.md`, and `git push` requires `30-review.json`.

Add `.workflow/` (or your chosen `dir`) to `.gitignore` if you treat artifacts as local working
records. You can also commit them so reviewers can audit a pull request's reasoning.

## Verify the install

Run the test suite against the engine (it uses a temporary git repo and changes nothing else):

```bash
bash test/gate-test.sh
```

Verify that the output reports `PASS=81 FAIL=0`. Then arm a family in your session and attempt a
gated edit to confirm that the hook works. A hook with a wrong path fails open silently and looks
like a passing hook.

## Writing your own contract

Read [`SKILL.md`](SKILL.md), especially the three design questions that place gates correctly:

1. **What does this workflow actually skip?** Inspect a real run instead of copying another
   workflow's artifacts.
2. **What is the highest-consequence action?** Gate that action rather than a convenient one.
3. **Would someone disable this gate within a week?** If yes, narrow its scope, because a disabled
   gate enforces nothing.

`contracts/full-example.json` shows advanced patterns. It includes per-issue artifacts keyed from
commands, a repo-scoped family with a disarm, and merge-policy content assertions.

## Uninstall

Remove the skill and hook files, then delete the two `PreToolUse` entries from `settings.json`:

```bash
rm -rf ~/.claude/skills/artifact-gates ~/.claude/hooks/artifact-gate.cjs
# then remove the two PreToolUse entries from settings.json
```

To disable enforcement in one repository, delete `.artifact-gate.json`. Without a contract file, the
hook allows every action.

## License

MIT, same as the rest of the repo.
