# Start: earlier run, base, queue

## 1. Where the session stands
`git worktree list` gives MAIN (first line). Compare it with your own folder:

- **You are in MAIN.** Stay there for the whole run and begin every git, push, PR or enqueue command with `cd <issue worktree> && …`. The gates follow that `cd`.
- **You are in a linked worktree.** Then the session is tied to it and git in any other worktree is refused. Use `EnterWorktree({path})` once per visit, and leave with
  `ExitWorktree({action: "keep"})`. Do not move while an agent is working: agents share the tie, and their Bash stops working. Mention in the report that a run started in MAIN does not have this limit.

## 2. Clear what an earlier run left
Look at `MAIN/.gsd/bug/`.

First run `zsh $ARTIFICER_DIR/claude-guards/bin/bug-cleanup.zsh` without options. It removes nothing, and says whether the run belongs to a session that is still live.

- **`queue.json` with `queued`, `in_progress`, `parked` or `needs-decision` entries, and its session has ended** → this is your run now. Put your session id in `session` and your path in `scratch`, then check every entry against GitHub
  (issue state, PR state) and correct it. Section 4 adds to this queue; it never drops an entry. A `needs-decision` entry is still an open question: it is yours to ask.
- **Its session is still live** → another run is working. Tell the owner and stop; two runs would fight over the test machines and the queue.
- **`HALT.md`** → it silences the Stop hook for every later run. Read it. If its reason is over, delete it.
- **Nothing open** → the same command with `--apply`.

## 3. Is the base healthy?
```bash
git fetch origin next
gh run list --repo <repo> --branch next --event push --workflow test.yml --limit 3 --json conclusion,status,headSha,databaseId
gh pr list --repo <repo> --author app/dependabot --state open --json number,title,mergeStateStatus
```
- Newest finished run not `success` → the base is red. Go to `06-queue.md`, *Red base*, before anything else.
- **An advisory with no merged bump** makes `npm-integrity-gate` fail in every test run, whatever the diff. If a Dependabot PR for it is queued, let it land. Otherwise carry the
  lockfile-only bump as its own commit in your PR (owner, 2026-10-22). No question needed.

Look again before each test run: a base that turned red in between looks exactly like a regression of yours.

## 4. Build the queue
```bash
gh issue list --repo <repo> --label confirmed-bug --state open --limit 500 --json number,title,labels,createdAt,url
gh pr list --repo <repo> --state open --limit 500 --json number,title,author,body,headRefName,closingIssuesReferences
```
Leave out issues labelled `enhancement` or `feature`. For the rest, decide from the two lists:

| Found | State |
|---|---|
| An **open PR names the issue** (closing keyword, title or branch) | `skipped`, reason `open PR #N`. Look again at the end of the run. |
| An open PR only touches the same file | workable (owner, 2026-11-22: "Skip only if PR names issue") |
| A contributor's PR for it was closed as stale and none is open | workable: take it over, build on the author's commits and keep them as author |
| The fix is already in `origin/next` (`git log origin/next --oneline --grep "#<N>"`) | check that the bug is gone. Then `closed`, and closing the issue is a question. |
| It cannot be fixed without an unmerged PR | `skipped`, reason names the PR. "Easier after it" is not enough. |
| `needs-maintainer-review` next to `confirmed-bug` | workable: a bot adds that label. Only the owner's own comment can say otherwise. |
| A `Coupled:` line in the Agent Brief | look at the named issues too. Fix them together when it is one defect. |
| Several defects in one issue | the owner filed it → fix all of them in one PR. Someone else did → splitting it is a question. |

Order: priority or severity label, then oldest first. Write `queue.json`, `needs-decision` entries of an earlier run included.

With `--issue N` or a given scope, the queue holds only that.

## 5. Say what you will do
One short message: how many issues are queued, how many skipped and why, whether the base is healthy, how the session is placed. No question. Then the loop.
