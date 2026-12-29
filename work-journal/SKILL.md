---
name: work-journal
description: >-
  Record and recall per-branch session decisions across sessions and agent worktrees
  using an append-only local markdown journal. Use at the end of each short work
  cycle, after a build or test result, before handing work to another agent, or when
  resuming a branch.
---

# work-journal

This skill stores a per-branch, append-only local markdown file at `$(git rev-parse --git-common-dir)/work-journal/<branch>.md`. Every worktree in the repository shares the same git common directory, so all agents read and write the same folder without committing journal files. Slashes in branch names become `-`.

The bundled `scripts/journal.sh` script implements this convention. You can optionally add a session-start hook that runs `journal.sh tail 2` and a Stop hook that requests an entry when `HEAD` has no journal entry.

Store durable, curated lessons in your project's own notes; copy any one-line lesson from a journal entry there.

## Entry shape (under 15 lines)

```markdown
**Change:** <what changed, one sentence>
**Decision:** <what was decided and why, if the code does not say it>
**Evidence:** <file:line, test names, telemetry, build number>
**Verified:** <build, tests run and result>
**Next:** <the next highest-leverage step, or blocker>
```

## Commands

```bash
J="<path-to-this-skill>/scripts/journal.sh"
"$J" add <<'MD'
**Change:** ...
MD
"$J" tail 5
```

The script adds the header (date, branch, and short `HEAD` SHA) automatically. Add a journal entry after committing.

In Codex, the default sandbox keeps `.git` read-only, so `add` requires approval while `tail` does not.
