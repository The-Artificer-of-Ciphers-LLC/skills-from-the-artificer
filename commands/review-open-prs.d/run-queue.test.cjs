#!/usr/bin/env node
'use strict';
/**
 * Behavioral suite for run-queue.cjs:  node commands/review-open-prs.d/run-queue.test.cjs
 *
 * A stub `gh` answers from world.json and refuses every write. A stub `claude` plays the per-PR session: what it does
 * for each PR is scripted in world.json, and it changes the world the way a real session would. Nothing here reaches
 * GitHub or starts a model.
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync, execFileSync } = require('node:child_process');

const RUNNER = path.join(__dirname, 'run-queue.cjs');
const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'run-queue-'));
process.on('exit', () => fs.rmSync(ROOT, { recursive: true, force: true }));
const BIN = path.join(ROOT, 'bin');
fs.mkdirSync(BIN);

const GH = `#!/usr/bin/env node
const fs = require('fs');
const w = JSON.parse(fs.readFileSync(process.env.WORLD, 'utf8'));
const a = process.argv.slice(2);
fs.appendFileSync(process.env.WORLD + '.gh', a.join(' ').replace(/\\s+/g, ' ') + '\\n');
const out = (x) => { process.stdout.write(JSON.stringify(x)); process.exit(0); };
const fail = (m) => { process.stderr.write(m); process.exit(1); };
if (a[0] === 'pr' && a[1] === 'list') {
  if (w.listFails) fail('HTTP 502');
  out(Object.values(w.prs).filter((p) => p.state === 'OPEN').map((p) => ({ number: p.number, title: p.title, author: { login: p.author }, isDraft: !!p.draft, headRefOid: p.sha })));
}
if (a[0] !== 'api') fail('stub gh: write or unknown call refused: ' + a.join(' '));
if (a[1] === 'graphql') {
  const p = w.prs[a[a.length - 1].slice(2)];
  if (p.unreadable) fail('HTTP 500');
  out({ data: { repository: { pullRequest: { state: p.state, isDraft: !!p.draft, headRefOid: p.sha, title: p.title, isInMergeQueue: !!p.queued, autoMergeRequest: null, timelineItems: { nodes: [] } } } } });
}
if (a.includes('--method') || a.includes('-X')) fail('stub gh: write refused');
const [url] = a[1].split('?');
const page = Number((a[1].match(/[?&]page=(\\d+)/) || [])[1] || 1);
let m;
if (/\\/commits$/.test(url)) out(w.base.map((c, i) => ({ sha: 'base' + i })));
if ((m = url.match(/commits\\/base(\\d)\\/check-runs$/))) out({ check_runs: w.base[m[1]] });
const byNum = (re) => { const x = url.match(re); return x && w.prs[x[1]]; };
if ((m = url.match(/commits\\/(\\w+)\\/check-runs$/))) { const p = Object.values(w.prs).find((x) => x.sha === m[1]); out({ check_runs: [{ name: 'Tests', status: p.ci === 'running' ? 'in_progress' : 'completed', conclusion: p.ci === 'running' ? null : p.ci || 'success', started_at: '2026-01-01T00:00:00Z' }] }); }
if (/actions\\/runs$/.test(url)) { const s = a[1].match(/head_sha=(\\w+)/)[1]; const p = Object.values(w.prs).find((x) => x.sha === s); out({ workflow_runs: [p.ci === 'running' ? { status: 'in_progress' } : p.ci === 'held' ? { status: 'completed', conclusion: 'action_required' } : { status: 'completed', conclusion: 'success' }] }); }
let p;
if ((p = byNum(/issues\\/(\\d+)\\/comments$/))) out((p.comments || []).slice((page - 1) * 100, page * 100));
if ((p = byNum(/pulls\\/(\\d+)\\/reviews$/))) out(p.reviews || []);
if ((p = byNum(/pulls\\/(\\d+)\\/comments$/))) out(p.inline || []);
fail('stub gh: unhandled ' + a.join(' '));
`;

const CLAUDE = `#!/usr/bin/env node
const fs = require('fs');
const F = process.env.WORLD;
const w = JSON.parse(fs.readFileSync(F, 'utf8'));
const a = process.argv.slice(2);
const [, n, dry] = a[1].match(/^\\/review-open-prs (\\d+)( --dry-run)?$/);
fs.appendFileSync(F + '.claude', JSON.stringify({ n: Number(n), dry: !!dry, args: a, key: process.env.ANTHROPIC_API_KEY || null, child: process.env.REVIEW_OPEN_PRS_CHILD, ceiling: process.env.CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS }) + '\\n');
const p = w.prs[n];
const act = (p.script || []).shift() || { outcome: 'approved', merge: 'queued' };
const path = require('path');
const { execFileSync } = require('child_process');
const sid = a.includes('--session-id') ? a[a.indexOf('--session-id') + 1] : '';
if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(sid)) { process.stderr.write('stub claude: --session-id missing or not a UUID'); process.exit(2); }
let report = '/tmp/review-' + n + '.md';
if (act.leave) {
  const root = process.env.REVIEW_SCRATCH_ROOT;
  const pad = path.join(root, 's', String(100000 + Number(n)), 'scratchpad');
  fs.mkdirSync(pad, { recursive: true });
  if (!fs.existsSync(path.join(pad, 'wt-' + n))) execFileSync('git', ['worktree', 'add', '-q', '--detach', path.join(pad, 'wt-' + n)]);
  execFileSync('git', ['update-ref', 'refs/review/' + n, 'HEAD']);
  report = path.join(pad, 'review-' + n + '.md');
  fs.writeFileSync(path.join(pad, 'pr-' + n + '.diff'), 'diff');
  fs.writeFileSync(report, 'report');
  fs.mkdirSync(path.join(root, '-slug', sid, 'tasks'), { recursive: true });
  fs.writeFileSync(path.join(root, '-slug', sid, 'tasks', 'x.output'), 'x');
}
if (act.report) report = act.report;
// What the transcript says about a refused call: the main one, or a subagent's when "sub" is set.
for (const s of act.said || []) {
  const dir = path.join(process.env.REVIEW_PROJECTS_DIR, '-slug');
  const file = s.sub ? path.join(dir, sid, 'subagents', 'agent-x.jsonl') : path.join(dir, sid + '.jsonl');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const content = s.blocks ? [{ type: 'text', text: s.text }] : s.text;
  fs.appendFileSync(file, 'not json: tool_result\\nnull\\n' + JSON.stringify({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: s.id, is_error: true, content }] } }) + '\\n');
}
const result = (o) => { fs.writeFileSync(F, JSON.stringify(w)); process.stdout.write(JSON.stringify({ type: 'result', is_error: false, result: 'ok', session_id: sid, permission_denials: act.denied || [], ...o })); process.exit(0); };
if (act.hang) { fs.writeFileSync(F, JSON.stringify(w)); setInterval(() => {}, 1000); return; }
if (act.crash) { fs.writeFileSync(F, JSON.stringify(w)); process.stderr.write('boom'); process.exit(1); }
if (act.apiError) result({ is_error: true, api_error: act.apiError, result: act.text || '' });
if (act.silent) result({ result: 'I reviewed it and it looks fine.' });
for (const [k, v] of Object.entries(act.world || {})) w.prs[k] = { ...w.prs[k], ...v };
if (act.base) w.base = act.base;
const merge = act.merge || 'none';
if (!dry && act.outcome !== 'blocked') {
  p.comments = [{ user: { login: 'trek-e' }, created_at: new Date().toISOString(), body: 'x\\n<!-- warden-ledger v1\\n' + JSON.stringify({ lastReviewedSha: p.sha, verdict: act.outcome, ci: 'green', findings: act.f || [], merge: { state: merge.split(':')[0], sha: p.sha, reason: merge.split(': ')[1] }, nudges: [], reviewedAt: new Date().toISOString() }) + '\\n-->' }];
  if (merge === 'queued') p.queued = true;
  if (merge === 'merged') p.state = 'MERGED';
}
const block = 'PR #' + n + ' — ' + p.title + '\\nOUTCOME: ' + act.outcome + '\\nFINDINGS: blocker 0 · major ' + (act.f || []).length + ' · minor 0 · nit 0\\nCI: green\\nMERGE: ' + merge + '\\nQUESTIONS FOR @trek-e: ' + (act.q || 'none') + '\\nREPORT: ' + report;
if (act.early) result({ earlier_results: [block], result: 'A background task finished; nothing to add.' });
result({ result: 'Done.\\n\\n' + block });
`;
fs.writeFileSync(path.join(BIN, 'gh'), GH, { mode: 0o755 });
fs.writeFileSync(path.join(BIN, 'claude'), CLAUDE, { mode: 0o755 });

const GREEN = [[{ name: 'Tests', status: 'completed', conclusion: 'success', started_at: '1' }]];
const RED = [[{ name: 'Tests', status: 'completed', conclusion: 'failure', started_at: '1' }]];
const iso = (hoursAgo) => new Date(Date.now() - hoursAgo * 3600e3).toISOString();
const ledger = (o) => ({ user: { login: o.by || 'trek-e' }, created_at: iso(o.hours || 1), body: `<!-- warden-ledger v1\n${JSON.stringify({ findings: [], nudges: [], reviewedAt: iso(o.hours || 1), ...o })}\n-->` });

let seq = 0;
function setup(prs, base = GREEN) {
  seq += 1;
  const dir = path.join(ROOT, `t${seq}`);
  fs.mkdirSync(dir);
  execFileSync('git', ['init', '-q', dir]);
  execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', 'commit', '-q', '--allow-empty', '-m', 'base']);
  const scratch = path.join(ROOT, `scratch${seq}`);
  fs.mkdirSync(scratch);
  execFileSync('git', ['-C', dir, 'remote', 'add', 'origin', 'https://github.com/open-gsd/gsd-core.git']);
  const world = path.join(ROOT, `world${seq}.json`);
  const all = {};
  for (const [n, p] of Object.entries(prs)) all[n] = { number: Number(n), title: `PR ${n}`, author: 'someone', state: 'OPEN', sha: `sha${n}`, ...p };
  fs.writeFileSync(world, JSON.stringify({ base, prs: all }));
  const env = { ...process.env, PATH: `${BIN}:${process.env.PATH}`, WORLD: world, REVIEW_STATE_DIR: path.join(ROOT, `state${seq}`), ANTHROPIC_API_KEY: 'should-not-be-passed', REVIEW_SCRATCH_ROOT: fs.realpathSync(scratch), REVIEW_PROJECTS_DIR: path.join(ROOT, `projects${seq}`) };
  delete env.REVIEW_OPEN_PRS_CHILD;
  delete env.CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS;
  const t = {
    env, dir, world,
    scratch: env.REVIEW_SCRATCH_ROOT,
    state: env.REVIEW_STATE_DIR,
    go: (...args) => { const r = spawnSync('node', [RUNNER, ...args], { cwd: dir, env, encoding: 'utf8', timeout: 60e3 }); return { code: r.status, out: r.stdout + r.stderr }; },
    sessions: () => { try { return fs.readFileSync(`${world}.claude`, 'utf8').trim().split('\n').map((l) => JSON.parse(l)); } catch { return []; } },
    order: () => t.sessions().map((s) => s.n).join(','),
    edit: (fn) => { const w = JSON.parse(fs.readFileSync(world, 'utf8')); fn(w); fs.writeFileSync(world, JSON.stringify(w)); },
    writes: () => fs.readFileSync(`${world}.gh`, 'utf8').split('\n').filter((l) => /--method|-X |pr (merge|review|comment|close|edit)|mutation/.test(l)),
  };
  return t;
}

let n = 0;
let failed = 0;
function check(name, ok, detail) { n += 1; if (!ok) failed += 1; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `\n      ${String(detail).split('\n').join('\n      ')}`}`); }

// 1. The whole queue: a failure, a block, a changes-requested, a CI wait and a merge, all in one run.
{
  const t = setup({
    40: { script: [{ outcome: 'approved', merge: 'merged' }] },
    12: { script: [{ crash: true }, { crash: true }] },
    13: { script: [{ outcome: 'blocked', q: 'which track is this?\n- second line' }] },
    14: { script: [{ outcome: 'changes-requested', f: [{ severity: 'major', status: 'open' }] }] },
    15: { ci: 'running', script: [{ outcome: 'waiting-on-ci' }, { outcome: 'approved', merge: 'queued' }] },
    16: { script: [{ outcome: 'approved', merge: 'queued', world: { 15: { ci: 'success' } } }] },
    20: { draft: true }, 21: { author: 'trek-e' },
  });
  const r = t.go('run');
  check('no arguments works through every open PR, lowest number first', t.order().startsWith('12,13,14,15,16,40'), t.order());
  check('drafts and your own PRs are left out', !/#2[01]/.test(r.out), r.out);
  check('a crashed session is recorded and the run goes on', r.code === 0 && /RUN: done/.test(r.out) && /## Blocked or failed \(2\)/.test(r.out), r.out);
  check('the crashed PR and the PR whose CI finished get a second look', t.order() === '12,13,14,15,16,40,12,15', t.order());
  check('the CI wait ends approved and enqueued', /## In the merge queue \(2\)[\s\S]*#15[^\n]*approved · merge queued/.test(r.out), r.out);
  check('the merged PR is reported as merged', /## Merged \(1\)\n- #40/.test(r.out), r.out);
  check('findings and questions reach the one summary', /#14 PR 14 — changes-requested · blocker 0 · major 1/.test(r.out) && /## Questions\n- #13: which track is this\?\n {2}- second line/.test(r.out), r.out);
  const s = t.sessions();
  check('sessions get the command itself as their prompt and are marked as children', s[0].args[1] === '/review-open-prs 12' && /^-p \/review-open-prs 12 --output-format json --session-id [0-9a-f-]{36}$/.test(s[0].args.join(' ')) &&s.every((x) => x.child === '1'), JSON.stringify(s[0]));
  check('no API key is passed on, and background reviewers are not cut off', s.every((x) => x.key === null && x.ceiling === '0'), JSON.stringify(s[0]));
  check('the script itself never writes to GitHub', t.writes().length === 0, t.writes().join('\n'));

  const r2 = t.go('run');
  const again = t.sessions().slice(s.length).map((x) => x.n).join(',');
  check('the next run skips what has nothing new and retries only the failed and blocked PRs', again === '12,13' && /## Nothing new \(1\)/.test(r2.out), `${again}\n${r2.out}`);
}

// 2. No cap.
{
  const prs = {};
  for (let i = 100; i < 160; i += 1) prs[i] = { script: [{ outcome: 'changes-requested' }] };
  const t = setup(prs);
  const r = t.go('run');
  check('60 open PRs are all reviewed in one run', t.sessions().length === 60 && /60 of 60 PRs handled/.test(r.out), r.out.slice(-300));
}

// 3. Limits by argument.
{
  const t = setup({ 1: {}, 2: {}, 3: {} });
  const r = t.go('run', '3', '#1', '99');
  check('PR numbers limit the queue', t.order() === '1,3' && /not reviewable[^\n]*#99/.test(r.out), `${t.order()}\n${r.out}`);
  check('a wrong argument is refused', t.go('run', 'all-of-them').code === 2, '');
}

// 4. What needs no session, and what does.
{
  const t = setup({
    1: { comments: [ledger({ lastReviewedSha: 'sha1', verdict: 'changes-requested', findings: [{ severity: 'nit', status: 'open' }] })] },
    2: { comments: [ledger({ lastReviewedSha: 'old', verdict: 'changes-requested' })] },
    3: { comments: [ledger({ lastReviewedSha: 'sha3', verdict: 'changes-requested', hours: 5 }), { user: { login: 'author' }, created_at: iso(1), body: 'fixed?' }] },
    4: { comments: [ledger({ lastReviewedSha: 'sha4', verdict: 'changes-requested', hours: 5, seenAt: iso(0.5) }), { user: { login: 'author' }, created_at: iso(1), body: 'thanks' }] },
    5: { comments: [ledger({ lastReviewedSha: 'sha5', verdict: 'changes-requested', hours: 50 })] },
    6: { comments: [ledger({ lastReviewedSha: 'sha6', verdict: 'changes-requested', hours: 50, nudges: [iso(1)] })] },
    7: { comments: [ledger({ lastReviewedSha: 'sha7', verdict: 'approved', by: 'mallory' })] },
    8: { ci: 'running', comments: [ledger({ lastReviewedSha: 'sha8', verdict: 'waiting-on-ci' })] },
    9: { ci: 'held', comments: [ledger({ lastReviewedSha: 'sha9', verdict: 'waiting-on-ci' })], script: [{ outcome: 'changes-requested' }] },
    10: { unreadable: true, script: [{ outcome: 'changes-requested' }] },
  });
  t.go('run');
  check('sessions only for: new commit, new comment, nudge due, forged ledger, CI held for approval, unreadable', t.order() === '2,3,5,7,9,10', t.order());
}

// 4b. The stale clock counts the close from the first nudge, never from the review.
{
  const old = (sha, nudges) => [ledger({ lastReviewedSha: sha, verdict: 'changes-requested', hours: 240, nudges })];
  const t = setup({
    1: { comments: old('sha1', []) },
    2: { comments: old('sha2', [iso(2)]) },
    3: { comments: old('sha3', [iso(144)]) },
    4: { comments: [ledger({ lastReviewedSha: 'sha4', verdict: 'commented' })] },
  });
  const r = t.go('run');
  check('old but never nudged gets the nudge; a recent nudge waits; "commented" in an old ledger is redone', t.order() === '1,4', t.order());
  check('five days after the first nudge the close is asked, not done', /## Questions\n- #3: Close #3 as stale\?/.test(r.out), r.out);
}

// 5. Approved PRs and the merge queue.
{
  const approved = (sha, merge) => [ledger({ lastReviewedSha: sha, verdict: 'approved', merge })];
  const t = setup({
    1: { comments: approved('sha1') },
    2: { comments: approved('sha2', { state: 'queued', sha: 'sha2' }), queued: true },
    3: { comments: approved('sha3', { state: 'queued', sha: 'sha3' }), script: [{ outcome: 'changes-requested', f: [{ severity: 'blocker', status: 'open' }] }] },
    4: { comments: approved('sha4', { state: 'refused', sha: 'sha4', reason: 'draft' }) },
    5: { comments: approved('sha5', { state: 'ejected', sha: 'sha5', reason: 'timeout' }) },
  });
  const r = t.go('run');
  check('approved before but never merged, and dropped from the queue, get a session; the rest do not', t.order() === '1,3', t.order());
  check('refused and ejected merges stay visible', /## Approved, not merged \(2\)[\s\S]*refused: draft[\s\S]*ejected: timeout/.test(r.out), r.out);
}
{
  const t = setup({
    1: { script: [{ outcome: 'approved', merge: 'held: next is red (Tests)' }, { outcome: 'approved', merge: 'queued' }] },
    2: { script: [{ outcome: 'changes-requested' }] },
    3: { script: [{ outcome: 'approved', merge: 'queued', base: GREEN }] },
  }, RED);
  const r = t.go('run');
  check('a red next holds the merge but not the reviews, and is retried once green', t.order() === '1,2,3,1' && /## In the merge queue \(2\)/.test(r.out), `${t.order()}\n${r.out}`);
}
{
  const t = setup({ 1: { script: [{ outcome: 'approved', merge: 'held: next is red (Tests)' }] }, 2: { script: [{ outcome: 'changes-requested' }] } }, RED);
  const r = t.go('run');
  check('while next stays red the approved PR is listed as held, without another session', t.order() === '1,2' && /## Approved, not merged \(1\)[^#]*#1[^\n]*held: next is red \(Tests\)/.test(r.out), `${t.order()}\n${r.out}`);
}
{
  const t = setup({ 1: { script: [{ outcome: 'approved', merge: 'queued' }, { outcome: 'approved', merge: 'ejected: timeout', q: 'the group timed out' }] }, 2: { script: [{ outcome: 'changes-requested', world: { 1: { queued: false } } }] } });
  const r = t.go('run');
  check('a PR dropped from the queue during the run is caught before it ends', t.order() === '1,2,1' && /ejected: timeout/.test(r.out) && /## Questions\n- #1/.test(r.out), `${t.order()}\n${r.out}`);
}
{
  const running = [{ name: 'Tests', status: 'in_progress', started_at: '2' }];
  check('base: green', /BASE: green/.test(setup({}).go('base').out), '');
  check('base: a commit still running does not clear an earlier red', /BASE: red next@\w+ — Tests/.test(setup({}, [running, ...RED]).go('base').out), '');
  check('base: a rerun that passed clears the red', /BASE: green/.test(setup({}, [[...RED[0], { ...GREEN[0][0], started_at: '2' }]]).go('base').out), '');
}

// 6. Results.
{
  const t = setup({ 1: { script: [{ outcome: 'changes-requested', early: true }] }, 2: { script: [{ silent: true }, { outcome: 'changes-requested' }] } });
  const r = t.go('run');
  check('a result block followed by a late turn is still read', /#1 PR 1 — changes-requested/.test(r.out) && t.order() === '1,2,2', r.out);
  check('"looks fine" without a result block is not a review', /#2 PR 2 — failed · the session ended without a result/.test(r.out) && /#2 PR 2 — changes-requested/.test(r.out), r.out);
}

{
  const t = setup({ 1: { script: [{ outcome: 'commented' }, { outcome: 'commented' }] } });
  const r = t.go('run');
  check('"commented" is not accepted as a verdict', /#1 PR 1 — failed · the session ended without a result/.test(r.out) && !/— commented/.test(r.out), r.out);
}

// 7. Stops that would hit every PR.
{
  const t = setup({ 1: { script: [{ outcome: 'changes-requested' }] }, 2: { script: [{ apiError: 'rate_limit', text: 'usage limit reached' }, { outcome: 'changes-requested' }] }, 3: { script: [{ outcome: 'changes-requested' }] } });
  const r = t.go('run');
  check('a usage limit stops the run and says what is left', r.code === 3 && t.order() === '1,2' && /RUN: stopped — rate_limit/.test(r.out) && /Not reached yet \(2\)/.test(r.out), r.out);
  const r2 = t.go('run');
  check('running it again continues with the PR it stopped on', t.order() === '1,2,2,3' && /Continuing the unfinished run/.test(r2.out) && /3 of 3 PRs handled/.test(r2.out), `${t.order()}\n${r2.out}`);
}
{
  const denied = [{ tool_name: 'Bash', tool_input: { command: 'gh pr review 1 --approve' } }];
  const t = setup({ 1: { script: [{ outcome: 'blocked', denied }] }, 2: { script: [{ silent: true, denied }] }, 3: {} });
  const r = t.go('run');
  check('missing permissions hand the queue back after two PRs, naming the call', r.code === 4 && t.order() === '1,2' && /missing permissions \(Bash: gh pr review 1 --approve\)/.test(r.out), r.out);
  const seen = [];
  for (let i = 0; i < 10; i += 1) {
    const m = t.go('next').out.match(/NEXT: (\d+)/);
    if (!m) break;
    seen.push(m[1]);
    const f = path.join(t.dir, 'r.md');
    fs.writeFileSync(f, `report\n\nPR #${m[1]} — x\nOUTCOME: changes-requested\nFINDINGS: blocker 0 · major 0 · minor 0 · nit 0\nCI: green\nMERGE: none\nQUESTIONS FOR @trek-e: none\nREPORT: ${f}\n`);
    t.go('record', m[1], f);
  }
  check('next/record then walks the whole queue in the open session', seen.join(',') === '1,2,3' && /3 of 3 PRs handled/.test(t.go('summary').out), seen.join(','));
}
{
  const t = setup({ 1: {} });
  t.env.PATH = `${path.join(ROOT, 'nobin')}:${path.dirname(process.execPath)}:/usr/bin:/bin`;
  fs.mkdirSync(path.join(ROOT, 'nobin'), { recursive: true });
  fs.copyFileSync(path.join(BIN, 'gh'), path.join(ROOT, 'nobin', 'gh'));
  fs.chmodSync(path.join(ROOT, 'nobin', 'gh'), 0o755);
  const node = path.join(ROOT, 'nobin', 'node');
  fs.symlinkSync(process.execPath, node);
  t.env.PATH = `${path.join(ROOT, 'nobin')}:/usr/bin:/bin`;
  const r = t.go('run');
  check('no claude on the PATH: exit 4, nothing lost', r.code === 4 && /could not start claude/.test(r.out) && /Not reached yet \(1\)/.test(r.out), r.out);
}
{
  const t = setup({ 1: {} });
  t.edit((w) => { w.listFails = true; });
  check('a queue that cannot be listed is an error, not an empty queue', t.go('run').code === 2, '');
  t.env.REVIEW_OPEN_PRS_CHILD = '1';
  check('a per-PR session cannot start the queue again', t.go('run').code === 2 && t.sessions().length === 0, '');
}
{
  const t = setup({ 1: {} });
  execFileSync('git', ['-C', t.dir, 'remote', 'set-url', 'origin', 'https://github.com/someone/else.git']);
  check('refuses to run outside a gsd-core checkout', t.go('run').code === 2 && t.sessions().length === 0, '');
}

// 7b. A call a hook redirected is not a missing permission; the child's transcript tells the two apart.
const call = (id, command) => ({ tool_name: 'Bash', tool_use_id: id, tool_input: { command } });
const REDIRECT = 'PreToolUse:Bash hook error: zsh-guard. RUN THIS INSTEAD: cat x(N)';
const CLASSIFIER = 'Permission for this action was denied by the Claude Code auto mode classifier. Reason: [Undermining Oversight]. If you have other tasks, continue.';
const VARIABLE = "A variable in this command can't be checked before it runs\nRewrite it.";
const noteOf = (out, pr) => (out.match(new RegExp(`#${pr} PR ${pr} — [^\n]*`)) || [''])[0];
{
  const redirected = { outcome: 'blocked', denied: [call('a', 'cat *.md')], said: [{ id: 'a', text: REDIRECT }] };
  const t = setup({ 1: { script: [redirected] }, 2: { script: [redirected] }, 3: { script: [{ outcome: 'changes-requested' }] } });
  const r = t.go('run');
  check('hook redirects are not noted and do not stop the queue', r.code === 0 && t.order() === '1,2,3' && !/denied:|missing permissions/.test(r.out), r.out);
}
{
  const real = { outcome: 'blocked', denied: [call('a', 'node x.cjs')], said: [{ id: 'a', text: CLASSIFIER }] };
  const t = setup({ 1: { script: [real] }, 2: { script: [real] }, 3: {} });
  const r = t.go('run');
  check('a real denial is noted with its reason and still stops the queue', r.code === 4 && t.order() === '1,2'
    && r.out.includes('missing permissions (Bash: node x.cjs (auto mode: Undermining Oversight))'), r.out);
}
{
  const denied = [call('a', 'cat *.md'), call('b', 'node x.cjs'), call('b', 'node x.cjs'), call('c', 'rm $F'), call('d', 'unsaid')];
  const said = [{ id: 'a', text: REDIRECT, blocks: true }, { id: 'b', text: CLASSIFIER, blocks: true }, { id: 'c', text: VARIABLE }];
  const t = setup({ 1: { script: [{ outcome: 'blocked', denied, said }] } });
  const r = t.go('run');
  check('a mix keeps only what was refused, once each, with a one-line reason; no message keeps the call',
    noteOf(r.out, 1).endsWith("denied: Bash: node x.cjs (auto mode: Undermining Oversight); Bash: rm $F (A variable in this command can't be checked before it runs); Bash: unsaid"), r.out);
}
{
  const denied = [call('a', 'cat *.md'), call('b', 'node x.cjs')];
  const said = [{ id: 'a', text: REDIRECT, sub: true }, { id: 'b', text: CLASSIFIER, sub: true }];
  const t = setup({ 1: { script: [{ outcome: 'blocked', denied, said }] } });
  const r = t.go('run');
  check('a subagent transcript is read too', noteOf(r.out, 1).endsWith('denied: Bash: node x.cjs (auto mode: Undermining Oversight)'), r.out);
}
{
  const t = setup({ 1: { script: [{ outcome: 'blocked', denied: [call('a', 'cat *.md')] }] } });
  t.env.REVIEW_PROJECTS_DIR = path.join(ROOT, 'no-such-projects');
  const r = t.go('run');
  check('a missing transcript keeps the denial', r.code === 0 && noteOf(r.out, 1).endsWith('denied: Bash: cat *.md'), r.out);
}

// 8. Time limits, pausing, dry run, new commits.
{
  const t = setup({ 1: { script: [{ hang: true }, { outcome: 'changes-requested' }] }, 2: { script: [{ outcome: 'changes-requested' }] } });
  t.env.REVIEW_SESSION_MINUTES = '0.02';
  const r = t.go('run');
  check('a session that hangs is ended, recorded, and tried once more at the end', t.order() === '1,2,1' && /no result after 0.02 minutes/.test(r.out) && /2 of 2/.test(r.out), r.out);
}
{
  const t = setup({ 1: { script: [{ outcome: 'changes-requested' }] }, 2: { script: [{ outcome: 'changes-requested' }] } });
  const r = t.go('run', '--minutes', '0.0000001');
  check('--minutes pauses between PRs', r.code === 0 && /RUN: more — 1 PRs left/.test(r.out), r.out);
  t.edit((w) => { w.prs[3] = { ...w.prs[2], number: 3, title: 'PR 3', sha: 'sha3' }; });
  t.go('run');
  check('a PR opened meanwhile joins the resumed run', t.order() === '1,2,3', t.order());
}
{
  const t = setup({ 1: { script: [{ outcome: 'approved', merge: 'none' }] } });
  t.go('run', '--dry-run');
  check('--dry-run reaches the session', t.sessions()[0].dry === true, JSON.stringify(t.sessions()));
  t.go('run');
  check('a dry run does not count as a review', t.order() === '1,1', t.order());
}

// 9. Cleanup.
const exists = (...p) => fs.existsSync(path.join(...p));
const padOf = (t, pr) => path.join(t.scratch, 's', String(100000 + pr), 'scratchpad');
const git = (t, ...args) => execFileSync('git', ['-C', t.dir, ...args], { encoding: 'utf8' });
const hasRef = (t, pr) => git(t, 'for-each-ref', `refs/review/${pr}`).trim() !== '';
const hasTree = (t, p) => git(t, 'worktree', 'list', '--porcelain').split('\n').includes(`worktree ${p}`);
const outputs = (t) => (exists(t.scratch, '-slug') ? fs.readdirSync(path.join(t.scratch, '-slug')).length : 0);
const gone = (t, pr) => !exists(padOf(t, pr)) && !exists(path.dirname(padOf(t, pr))) && !hasTree(t, path.join(padOf(t, pr), `wt-${pr}`))
  && !hasRef(t, pr) && !exists(t.state, `pr-${pr}.log`);
const dangling = (t) => (fs.readFileSync(path.join(t.state, 'summary.md'), 'utf8').match(/\S*review-\d+\.md/g) || []).filter((f) => !fs.existsSync(f));
{
  const t = setup({ 1: { script: [{ outcome: 'approved', merge: 'merged', leave: true }] }, 2: { script: [{ outcome: 'blocked', leave: true }, { outcome: 'blocked', leave: true }] } });
  t.go('run');
  check('the run leaves its files behind', exists(padOf(t, 1), 'wt-1') && hasRef(t, 1) && outputs(t) >= 2 && exists(t.state, 'pr-1.log'), outputs(t));
  const l = t.go('cleanup', '--list');
  check('--list removes nothing', l.code === 0 && /would remove/.test(l.out) && /CLEANUP: list only/.test(l.out) && exists(padOf(t, 1), 'wt-1') && hasRef(t, 1) && hasRef(t, 2) && exists(t.state, 'pr-1.log'), l.out);
  const c = t.go('cleanup');
  check('cleanup removes scratchpad, numbered folder, worktree, ref and log', c.code === 0 && /CLEANUP: done/.test(c.out) && gone(t, 1), c.out);
  check('the summary has no dangling report path', dangling(t).length === 0, dangling(t));
  check('a blocked PR keeps its files while open, but not its worktree and ref', exists(padOf(t, 2), 'review-2.md') && exists(padOf(t, 2), 'pr-2.diff') && exists(t.state, 'pr-2.log')
    && outputs(t) >= 1 && !hasTree(t, path.join(padOf(t, 2), 'wt-2')) && !hasRef(t, 2) && /kept {2}working files of #2/.test(c.out), c.out);
  t.edit((w) => { w.prs[2].state = 'CLOSED'; });
  const c2 = t.go('cleanup');
  check('once the blocked PR is closed, the next cleanup removes them', c2.code === 0 && gone(t, 2) && outputs(t) === 0 && dangling(t).length === 0, `${c2.out}\n${outputs(t)}`);
}
{
  const t = setup({ 1: { script: [{ crash: true, leave: true }, { crash: true, leave: true }] } });
  t.go('run');
  t.edit((w) => { w.prs[1].state = 'CLOSED'; });
  const c = t.go('cleanup');
  check('a crashed session is cleaned up once its PR is closed', c.code === 0 && gone(t, 1) && outputs(t) === 0, `${c.out}\n${outputs(t)}`);
}
{
  const t = setup({ 1: { script: [{ outcome: 'approved', merge: 'merged', leave: true }] }, 2: { script: [{ outcome: 'approved', merge: 'merged', leave: true }] } });
  t.go('run', '1');
  t.go('run', '2');
  const c = t.go('cleanup');
  check('leftovers of an earlier run with another scope are still removed', c.code === 0 && gone(t, 1) && gone(t, 2) && outputs(t) === 0, c.out);
}
{
  const t = setup({ 12: {} });
  const shared = path.join(t.scratch, 'queue', 'scratchpad');
  const other = path.join(t.scratch, 'other', 'scratchpad');
  const branch = path.join(ROOT, 'branch', 'wt-12');
  fs.mkdirSync(shared, { recursive: true });
  fs.mkdirSync(other, { recursive: true });
  for (const f of ['pr-12.diff', 'pr-123.diff', 'review-12.md', 'notes.txt']) fs.writeFileSync(path.join(shared, f), 'x');
  git(t, 'worktree', 'add', '-q', '-b', 'mine', branch);
  git(t, 'worktree', 'add', '-q', '--detach', path.join(other, 'wt-12'));
  git(t, 'update-ref', 'refs/review/99', 'HEAD');
  // A scratchpad is another session's when it is older than the child session by more than the 5 s of slack.
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5500);
  t.edit((w) => { w.prs[12].script = [{ outcome: 'approved', merge: 'merged', report: path.join(shared, 'review-12.md') }]; });
  t.go('run');
  const c = t.go('cleanup');
  check('only the entries named after the PR leave a shared scratchpad', c.code === 0 && !exists(shared, 'pr-12.diff') && !exists(shared, 'review-12.md')
    && exists(shared, 'pr-123.diff') && exists(shared, 'notes.txt'), c.out);
  check('unrelated worktrees and refs survive', hasTree(t, fs.realpathSync(branch)) && hasTree(t, path.join(other, 'wt-12')) && hasRef(t, 99), git(t, 'worktree', 'list'));
}
{
  const merged = { script: [{ outcome: 'approved', merge: 'merged', leave: true }] };
  const t = setup({ 1: merged, 2: merged });
  t.go('run');
  const locked = path.join(padOf(t, 1), 'wt-1');
  const side = path.join(padOf(t, 2), 'side');
  git(t, 'worktree', 'lock', locked);
  git(t, 'worktree', 'add', '-q', '-b', 'side', side);
  for (const tree of [locked, side]) fs.writeFileSync(path.join(tree, 'work.txt'), 'x');
  const intact = () => hasTree(t, locked) && hasTree(t, side) && exists(locked, 'work.txt') && exists(side, 'work.txt')
    && [1, 2].every((pr) => exists(padOf(t, pr), `pr-${pr}.diff`) && exists(padOf(t, pr), `review-${pr}.md`));
  const said = (out) => out.includes(`kept  ${padOf(t, 1)}: it holds the worktree ${locked}`)
    && out.includes(`kept  ${padOf(t, 2)}: it holds the worktree ${side}`) && /, 2 folders kept, 0 failed/.test(out);
  const l = t.go('cleanup', '--list');
  const c = t.go('cleanup');
  check('a folder holding a locked or branch worktree is never removed', l.code === 0 && c.code === 0 && said(l.out) && said(c.out) && intact(), `${l.out}\n${c.out}`);
  git(t, 'worktree', 'unlock', locked);
  git(t, 'worktree', 'remove', '--force', side);
  const c2 = t.go('cleanup');
  check('once the worktrees are free, the next cleanup removes the kept folders', c2.code === 0 && gone(t, 1) && gone(t, 2) && !/folders kept/.test(c2.out), c2.out);
}
{
  const t = setup({ 1: { script: [{ outcome: 'changes-requested' }] }, 2: { script: [{ apiError: 'rate_limit' }] } });
  t.go('run');
  const unfinished = t.go('cleanup');
  check('cleanup is refused while the run is unfinished', unfinished.code === 2 && /not finished/.test(unfinished.out), unfinished.out);
  const s = t.go('status');
  check('status counts an unfinished run', s.code === 0 && /^1 of 2 PRs finished\./.test(s.out) && !/run is over/.test(s.out), s.out);
  t.go('run');
  const over = t.go('status');
  check('status says the run is over', /^2 of 2 PRs finished; the run is over\./.test(over.out) && /Finished in the last 30 minutes:/.test(over.out), over.out);
  const lockFile = path.join(t.state, 'open-gsd-gsd-core.json.lock');
  fs.writeFileSync(lockFile, String(process.pid));
  const held = t.go('cleanup');
  check('cleanup is refused while another process holds the lock', held.code === 2 && /another run/.test(held.out), held.out);
  fs.rmSync(lockFile);
  t.env.REVIEW_OPEN_PRS_CHILD = '1';
  const inChild = t.go('cleanup');
  check('cleanup is refused in a child session', inChild.code === 2 && /queue session cleans up/.test(inChild.out), inChild.out);
}

// 10. Interrupted by the harness in the middle of a PR.
(async () => {
  const t = setup({ 1: { script: [{ outcome: 'changes-requested' }] }, 2: { script: [{ hang: true, leave: true }, { outcome: 'changes-requested' }] }, 3: { script: [{ outcome: 'changes-requested' }] } });
  const p = spawn('node', [RUNNER, 'run'], { cwd: t.dir, env: t.env });
  let out = '';
  p.stdout.on('data', (d) => { out += d; });
  while (t.sessions().length < 2 || !exists(padOf(t, 2), 'review-2.md')) await new Promise((r) => { setTimeout(r, 50); });
  const second = t.go('run');
  check('a second run at the same time is refused', second.code === 2 && /another run/.test(second.out), second.out);
  await new Promise((r) => { setTimeout(r, 200); });
  p.kill('SIGTERM');
  const code = await new Promise((r) => { p.on('close', r); });
  check('stopping it says so', code === 143 && /RUN: interrupted/.test(out), out);
  t.edit((w) => { w.prs[1].sha = 'sha1b'; });
  const recorded = JSON.parse(fs.readFileSync(path.join(t.state, 'open-gsd-gsd-core.json'), 'utf8')).artifacts || [];
  check('what the interrupted session left is on record', recorded.some((a) => a.pr === 2 && a.scratch === padOf(t, 2)), JSON.stringify(recorded));
  const killed = t.sessions()[1].args;
  check('so is the interrupted session itself', recorded.some((a) => a.pr === 2 && a.session === killed[killed.indexOf('--session-id') + 1]), JSON.stringify(recorded));
  const r = t.go('run');
  check('the next start redoes only the interrupted PR, the rest, and a PR with a new commit', t.order() === '1,2,1,2,3' && /3 of 3 PRs handled/.test(r.out), `${t.order()}\n${r.out}`);
  console.log(`${n} checks, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
