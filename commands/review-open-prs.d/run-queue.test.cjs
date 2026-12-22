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
const result = (o) => { fs.writeFileSync(F, JSON.stringify(w)); process.stdout.write(JSON.stringify({ type: 'result', is_error: false, result: 'ok', permission_denials: act.denied || [], ...o })); process.exit(0); };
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
const block = 'PR #' + n + ' — ' + p.title + '\\nOUTCOME: ' + act.outcome + '\\nFINDINGS: blocker 0 · major ' + (act.f || []).length + ' · minor 0 · nit 0\\nCI: green\\nMERGE: ' + merge + '\\nQUESTIONS FOR @trek-e: ' + (act.q || 'none') + '\\nREPORT: /tmp/review-' + n + '.md';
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
  execFileSync('git', ['-C', dir, 'remote', 'add', 'origin', 'https://github.com/open-gsd/gsd-core.git']);
  const world = path.join(ROOT, `world${seq}.json`);
  const all = {};
  for (const [n, p] of Object.entries(prs)) all[n] = { number: Number(n), title: `PR ${n}`, author: 'someone', state: 'OPEN', sha: `sha${n}`, ...p };
  fs.writeFileSync(world, JSON.stringify({ base, prs: all }));
  const env = { ...process.env, PATH: `${BIN}:${process.env.PATH}`, WORLD: world, REVIEW_STATE_DIR: path.join(ROOT, `state${seq}`), ANTHROPIC_API_KEY: 'should-not-be-passed' };
  delete env.REVIEW_OPEN_PRS_CHILD;
  delete env.CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS;
  const t = {
    env, dir, world,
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
  check('sessions get the command itself as their prompt and are marked as children', s[0].args.join(' ') === '-p /review-open-prs 12 --output-format json' && s.every((x) => x.child === '1'), JSON.stringify(s[0]));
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
    9: { ci: 'held', comments: [ledger({ lastReviewedSha: 'sha9', verdict: 'waiting-on-ci' })], script: [{ outcome: 'commented' }] },
    10: { unreadable: true, script: [{ outcome: 'commented' }] },
  });
  t.go('run');
  check('sessions only for: new commit, new comment, nudge due, forged ledger, CI held for approval, unreadable', t.order() === '2,3,5,7,9,10', t.order());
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
  const t = setup({ 1: { script: [{ outcome: 'approved', merge: 'queued' }, { outcome: 'approved', merge: 'ejected: timeout', q: 'the group timed out' }] }, 2: { script: [{ outcome: 'commented', world: { 1: { queued: false } } }] } });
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
  const t = setup({ 1: { script: [{ outcome: 'commented', early: true }] }, 2: { script: [{ silent: true }, { outcome: 'commented' }] } });
  const r = t.go('run');
  check('a result block followed by a late turn is still read', /#1 PR 1 — commented/.test(r.out) && t.order() === '1,2,2', r.out);
  check('"looks fine" without a result block is not a review', /#2 PR 2 — failed · the session ended without a result/.test(r.out) && /#2 PR 2 — commented/.test(r.out), r.out);
}

// 7. Stops that would hit every PR.
{
  const t = setup({ 1: { script: [{ outcome: 'commented' }] }, 2: { script: [{ apiError: 'rate_limit', text: 'usage limit reached' }, { outcome: 'commented' }] }, 3: { script: [{ outcome: 'commented' }] } });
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
    fs.writeFileSync(f, `report\n\nPR #${m[1]} — x\nOUTCOME: commented\nFINDINGS: blocker 0 · major 0 · minor 0 · nit 0\nCI: green\nMERGE: none\nQUESTIONS FOR @trek-e: none\nREPORT: ${f}\n`);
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

// 8. Time limits, pausing, dry run, new commits.
{
  const t = setup({ 1: { script: [{ hang: true }, { outcome: 'commented' }] }, 2: { script: [{ outcome: 'commented' }] } });
  t.env.REVIEW_SESSION_MINUTES = '0.02';
  const r = t.go('run');
  check('a session that hangs is ended, recorded, and tried once more at the end', t.order() === '1,2,1' && /no result after 0.02 minutes/.test(r.out) && /2 of 2/.test(r.out), r.out);
}
{
  const t = setup({ 1: { script: [{ outcome: 'commented' }] }, 2: { script: [{ outcome: 'commented' }] } });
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

// 9. Interrupted by the harness in the middle of a PR.
(async () => {
  const t = setup({ 1: { script: [{ outcome: 'commented' }] }, 2: { script: [{ hang: true }, { outcome: 'commented' }] }, 3: { script: [{ outcome: 'commented' }] } });
  const p = spawn('node', [RUNNER, 'run'], { cwd: t.dir, env: t.env });
  let out = '';
  p.stdout.on('data', (d) => { out += d; });
  while (t.sessions().length < 2) await new Promise((r) => { setTimeout(r, 50); });
  const second = t.go('run');
  check('a second run at the same time is refused', second.code === 2 && /another run/.test(second.out), second.out);
  await new Promise((r) => { setTimeout(r, 200); });
  p.kill('SIGTERM');
  const code = await new Promise((r) => { p.on('close', r); });
  check('stopping it says so', code === 143 && /RUN: interrupted/.test(out), out);
  t.edit((w) => { w.prs[1].sha = 'sha1b'; });
  const r = t.go('run');
  check('the next start redoes only the interrupted PR, the rest, and a PR with a new commit', t.order() === '1,2,1,2,3' && /3 of 3 PRs handled/.test(r.out), `${t.order()}\n${r.out}`);
  console.log(`${n} checks, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
