# Pi Tools — Automation

This directory contains automation directives for the local model of pi. The directives adapt the Claude Code `commands/` family for the pi toolset (`bash`, `codemode`, `read`, `write`, `edit`) and local model evaluation.

## Contents

| Directive | What it does |
|---|---|
| [`bug-fixer.md`](bug-fixer.md) | Sweeps confirmed-bug issues through diagnosis, TDD, review, PR creation, and merge |

## Design Principles

1. **Local model first.** Evaluation, diagnosis, and review run through `codemode` with the local model. Execution (git, tests, and PRs) uses the native tools of pi.

2. **Artifact gates as audit trail.** The original directives use hooks to enforce artifact files. In pi, these gates use convention: write the file before you proceed, and the file proves compliance.

3. **Graceful degradation.** If Memtrace or CodeGraph MCP servers are available, use them. Otherwise, use grep, read, and local model inspection. Never substitute silently.

4. **One issue at a time.** The sweep processes issues sequentially, not in parallel. Sequential execution prevents branch conflicts and keeps the queue state simple.

## Running a Directive

```bash
# From the repo root
/pi bug-fixer --repo owner/repo --base main

# Target a single issue
/pi bug-fixer --issue 123

# Dry run (preview only)
/pi bug-fixer --dry-run
```

## Adapting to Your Repo

Each directive encodes project-specific conventions (test runner, branch names, and label vocabulary). Before you run a directive, complete these steps:

1. Read the "Runtime Parameters" section of the directive.
2. Adjust the defaults to match your repository.
3. Replace any hardcoded commands with the equivalent commands for your project.

Keep the defensive prose (incidents and "never" rules), because it traces to real failures. Customize only the project-specific details.
