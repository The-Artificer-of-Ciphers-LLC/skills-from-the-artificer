#!/usr/bin/env node
'use strict';
// Run with plain `node claude-guards/bin/bug-watch.test.cjs`. A fake gh on PATH; no network.
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, execFileSync } = require('node:child_process');

const SCRIPT = path.join(__dirname, 'bug-watch.cjs');
const { classify, prLine } = require(SCRIPT);

const ROOT = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bug-watch-test-')));
const BIN = path.join(ROOT, 'bin');
fs.mkdirSync(BIN);

// The fake gh reads scenario.json from $FAKE_DIR. A list means one answer per call,
// the last one repeating. A scenario always runs out after 30 graphql calls, so a
// `wait` that wrongly keeps waiting ends with CANNOT READ GITHUB instead of hanging.
fs.writeFileSync(path.join(BIN, 'fake.cjs'), `
const fs = require('fs'), path = require('path');
const dir = process.env.FAKE_DIR, a = process.argv.slice(2);
const sc = JSON.parse(fs.readFileSync(path.join(dir, 'scenario.json')));
fs.appendFileSync(path.join(dir, 'calls'), JSON.stringify(a) + '\\n');
const calls = fs.readFileSync(path.join(dir, 'calls'), 'utf8').trim().split('\\n').map((l) => JSON.parse(l));
const kind = a[0] === 'api' && a[1] === 'graphql' ? 'graphql' : a[0] === 'api' ? 'log' : a[0] + ' ' + a[1];
const nth = calls.filter((c) => (c[0] === 'api' && c[1] === 'graphql' ? 'graphql' : c[0] === 'api' ? 'log' : c[0] + ' ' + c[1]) === kind).length;
const pick = (v) => Array.isArray(v) ? v[Math.min(nth, v.length) - 1] : v;
const fail = (m) => { process.stderr.write(m + '\\n'); process.exit(1); };
if (sc.sideEffect && kind === 'graphql' && nth === sc.sideEffect.onCall) fs.writeFileSync(sc.sideEffect.file, sc.sideEffect.text);
if (kind === 'graphql') {
  if (nth > 30) fail('fake gh: scenario exhausted');
  const v = pick(sc.graphql);
  if (v === undefined || v === 'fail') fail('fake gh: HTTP 502');
  const query = a.find((x) => x.startsWith('query='));
  const repository = {};
  for (const m of query.matchAll(/p(\\d+): pullRequest/g)) repository['p' + m[1]] = v[m[1]] === undefined ? null : v[m[1]];
  const missing = Object.values(repository).includes(null);
  process.stdout.write(JSON.stringify({ data: { repository }, ...(missing ? { errors: [{ type: 'NOT_FOUND' }] } : {}) }));
  if (missing) fail('gh: Could not resolve to a PullRequest');
} else if (kind === 'log') {
  // Like the real gh: a job log holds escape sequences and is refused without this flag.
  if (a[1] !== '--allow-escape-sequences') {
    process.stderr.write('the response contains terminal escape sequences');
    process.exit(1);
  }
  const v = (sc.logs || {})[a[2]];
  if (v === undefined) fail('gh: Not Found (HTTP 404)');
  process.stdout.write(v);
} else if (kind === 'repo view') {
  process.stdout.write(JSON.stringify({ nameWithOwner: 'o/from-gh' }));
} else if (kind === 'run list') {
  const v = a.includes('merge_group') ? sc.groupRuns : pick(sc.baseRuns);
  process.stdout.write(JSON.stringify(v || []));
} else if (kind === 'run view') {
  process.stdout.write(JSON.stringify({ jobs: (sc.jobs || {})[a[2]] || [] }));
} else fail('fake gh: unexpected ' + a.join(' '));
`);
fs.writeFileSync(path.join(BIN, 'gh'), `#!/bin/sh\nexec "${process.execPath}" "${path.join(BIN, 'fake.cjs')}" "$@"\n`, { mode: 0o755 });

const ENV = {
  ...process.env,
  PATH: `${BIN}:${process.env.PATH}`,
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_SYSTEM: '/dev/null',
  GIT_CEILING_DIRECTORIES: ROOT,
};
for (const k of Object.keys(ENV)) if (/^GIT_(DIR|WORK_TREE|COMMON_DIR|INDEX_FILE)$/.test(k)) delete ENV[k];

const git = (cwd, ...args) => execFileSync('git', args, { cwd, env: ENV, stdio: ['ignore', 'pipe', 'pipe'] });

let count = 0;
function fixture(queue, scenario = {}) {
  const dir = path.join(ROOT, `f${++count}`);
  fs.mkdirSync(path.join(dir, '.gsd', 'bug'), { recursive: true });
  git(dir, 'init', '-q');
  if (queue !== undefined) {
    fs.writeFileSync(path.join(dir, '.gsd', 'bug', 'queue.json'), typeof queue === 'string' ? queue : JSON.stringify(queue));
  }
  fs.writeFileSync(path.join(dir, 'scenario.json'), JSON.stringify(scenario));
  return dir;
}

function start(dir, args, cwd = dir) {
  const child = spawn(process.execPath, [SCRIPT, ...args], { cwd, env: { ...ENV, FAKE_DIR: dir }, stdio: ['ignore', 'pipe', 'pipe'] });
  const out = { stdout: '', stderr: '' };
  child.stdout.on('data', (d) => { out.stdout += d; });
  child.stderr.on('data', (d) => { out.stderr += d; });
  const done = new Promise((resolve) => child.on('close', (code) => resolve({ code, ...out })));
  return { child, done };
}
const bw = (dir, args, cwd) => start(dir, args, cwd).done;
const calls = (dir) => {
  try { return fs.readFileSync(path.join(dir, 'calls'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)); } catch { return []; }
};
const graphqlCalls = (dir) => calls(dir).filter((c) => c[1] === 'graphql');
const lines = (r) => r.stdout.trim().split('\n');

// ---- builders
const run = (name, conclusion, extra = {}) => ({ name, status: conclusion ? 'COMPLETED' : 'IN_PROGRESS', conclusion, startedAt: '2026-01-01T00:00:00Z', isRequired: true, ...extra });
const ctx = (context, state, extra = {}) => ({ context, state, createdAt: '2026-01-01T00:00:00Z', isRequired: true, ...extra });
function pr(over = {}, checks = [], hasNextPage = false) {
  return {
    state: 'OPEN', isDraft: false, mergeable: 'MERGEABLE', headRefOid: 'abcdef0123456789', isInMergeQueue: false,
    mergeQueueEntry: null, autoMergeRequest: null, timelineItems: { nodes: [] },
    commits: { nodes: [{ commit: { statusCheckRollup: { contexts: { pageInfo: { hasNextPage }, nodes: checks } } } }] },
    ...over,
  };
}
const armed = { autoMergeRequest: { enabledAt: '2026-01-01T00:00:00Z' } };
const queued = { isInMergeQueue: true, mergeQueueEntry: { position: 2, state: 'AWAITING_CHECKS' } };
const push = (id, conclusion, status = 'completed') => ({ databaseId: id, status, conclusion, headSha: '1234567890abcdef' });
const q = (issues, extra = {}) => ({ repo: 'o/r', issues, ...extra });
const parked = (issue, n) => ({ issue, state: 'parked', pr: n });

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// ---- classifier
test('classify: every state, in order of precedence', () => {
  const s = (p) => { const c = classify(p); return `${c.state}${c.attention ? ' [!]' : ''}`; };
  const red = [run('t', 'FAILURE')];
  assert.strictEqual(s(null), 'UNKNOWN [!]');
  assert.strictEqual(s(pr({ state: 'MERGED', isDraft: true }, red)), 'MERGED [!]');
  assert.strictEqual(s(pr({ state: 'CLOSED', isDraft: true }, red)), 'CLOSED [!]');
  assert.strictEqual(s(pr({ isDraft: true, mergeable: 'CONFLICTING' })), 'DRAFT [!]');
  assert.strictEqual(s(pr({ mergeable: 'CONFLICTING', ...queued }, red)), 'CONFLICT [!]');
  assert.strictEqual(s(pr(queued, red)), 'IN QUEUE');
  assert.strictEqual(classify(pr(queued)).details, '2/AWAITING_CHECKS');
  assert.strictEqual(s(pr(armed, red)), 'RED [!]');
  assert.strictEqual(s(pr(armed, [run('t', null)])), 'ARMED');
  assert.strictEqual(s(pr(armed, [run('t', 'SUCCESS')])), 'GREEN BUT NOT QUEUED [!]');
  assert.strictEqual(s(pr({}, [run('t', 'SUCCESS')])), 'NOT QUEUED [!]');
  assert.strictEqual(s(pr({ ...armed, mergeable: 'UNKNOWN' }, [run('t', null)])), 'ARMED');
  assert.strictEqual(classify(pr()).head, 'abcdef012');
});

test('classify: every failing conclusion and status state is RED, pending counts are exact', () => {
  for (const c of ['FAILURE', 'TIMED_OUT', 'CANCELLED', 'ACTION_REQUIRED', 'STARTUP_FAILURE']) {
    assert.strictEqual(classify(pr({}, [run('t', c)])).state, 'RED', c);
  }
  for (const c of ['FAILURE', 'ERROR']) assert.strictEqual(classify(pr({}, [ctx('s', c)])).state, 'RED', c);
  for (const c of ['SUCCESS', 'SKIPPED', 'NEUTRAL']) assert.strictEqual(classify(pr(armed, [run('t', c)])).state, 'GREEN BUT NOT QUEUED', c);
  const c = classify(pr(armed, [run('a', null), ctx('b', 'PENDING'), ctx('c', 'EXPECTED'), run('d', null, { isRequired: false })]));
  assert.strictEqual(c.details, '3 required checks pending');
});

test('classify: only required checks decide; others and a second page are mentioned', () => {
  const c = classify(pr(armed, [run('opt', 'FAILURE', { isRequired: false }), ctx('opt2', 'ERROR', { isRequired: false }), run('t', null)], true));
  assert.strictEqual(c.state, 'ARMED');
  assert.strictEqual(c.details, '1 required check pending (failed, not required: opt, opt2) (more than 100 checks, not all read)');
});

test('classify: the newest entry of a name counts', () => {
  const later = { startedAt: '2026-01-02T00:00:00Z' };
  assert.strictEqual(classify(pr(armed, [run('t', 'SUCCESS', later), run('t', 'FAILURE')])).state, 'GREEN BUT NOT QUEUED');
  assert.strictEqual(classify(pr(armed, [run('t', 'SUCCESS'), run('t', 'FAILURE', later)])).state, 'RED');
  assert.strictEqual(classify(pr(armed, [run('t', null, { startedAt: null }), run('t', 'FAILURE', later)])).state, 'ARMED');
  assert.strictEqual(classify(pr(armed, [ctx('s', 'SUCCESS', { createdAt: '2026-01-02T00:00:00Z' }), ctx('s', 'FAILURE')])).state, 'GREEN BUT NOT QUEUED');
});

test('classify: not green while other checks run, because a required check can be listed only after them', () => {
  const shard = (name) => run(name, null, { isRequired: false });
  const c = classify(pr(armed, [run('t', 'SUCCESS'), shard('shard 1'), shard('shard 2')]));
  assert.strictEqual(c.state, 'ARMED');
  assert.strictEqual(c.attention, false);
  assert.strictEqual(c.details, 'no required check pending, 2 other checks running');
  // A check that really failed needs the agent now, also while others run.
  const red = run('lint', 'FAILURE', { isRequired: false });
  assert.strictEqual(classify(pr(armed, [run('t', 'SUCCESS'), red, shard('shard 1')])).state, 'GREEN BUT NOT QUEUED');
  // A cancelled one does not: a newer run of it can still come.
  const gone = run('lint', 'CANCELLED', { isRequired: false });
  assert.strictEqual(classify(pr(armed, [run('t', 'SUCCESS'), gone, shard('shard 1')])).state, 'ARMED');
});

test('classify: a cancelled required check of an armed PR is RED only when nothing runs any more', () => {
  const gone = run('link', 'CANCELLED');
  const c = classify(pr(armed, [gone, run('t', null)]));
  assert.strictEqual(c.state, 'ARMED');
  assert.strictEqual(c.attention, false);
  assert.strictEqual(c.details, '1 required check pending (cancelled, maybe replaced: link)');
  assert.strictEqual(classify(pr(armed, [gone, run('t', 'SUCCESS')])).state, 'RED');
  assert.strictEqual(classify(pr(armed, [gone, run('u', 'FAILURE'), run('t', null)])).details, 'link, u');
  assert.strictEqual(classify(pr({}, [gone, run('t', null)])).state, 'RED');
});

test('classify: a cancelled older run of a required check is named when the PR is not queued', () => {
  const later = { startedAt: '2026-01-02T00:00:00Z' };
  const c = classify(pr(armed, [run('link', 'SUCCESS', later), run('link', 'CANCELLED')]));
  assert.strictEqual(c.state, 'GREEN BUT NOT QUEUED');
  assert.strictEqual(c.details, '(a cancelled run can block the queue: link)');
  // Both runs can start in the same second.
  assert.strictEqual(classify(pr(armed, [run('link', 'CANCELLED'), run('link', 'SUCCESS')])).details, c.details);
  const other = { isRequired: false };
  assert.strictEqual(classify(pr(armed, [run('o', 'SUCCESS', { ...later, ...other }), run('o', 'CANCELLED', other)])).details, '');
});

test('classify: NOT QUEUED carries the removal reason; control characters are removed', () => {
  const removal = { reason: 'failed\x1b[31m checks', createdAt: '2026-01-03T00:00:00Z' };
  assert.strictEqual(classify(pr({ timelineItems: { nodes: [removal] } })).details, 'last removal: failed checks at 2026-01-03T00:00:00Z');
  assert.strictEqual(prLine(7, ['1', '2'], classify(pr())), 'PR 7 (#1, #2) abcdef012 NOT QUEUED [!]');
});

// ---- status
test('status: one line per parked PR with all its issues, and the base', async () => {
  const d = fixture(q([parked(1, 10), parked(2, 10), { issue: 3, state: 'merged', pr: 11 }, parked(4, 12), parked(5, null)], { base_branch: 'main' }),
    { graphql: [{ 10: pr(queued) }], baseRuns: [[push(5, 'success')]] });
  const r = await bw(d, ['status']);
  assert.strictEqual(r.code, 0);
  assert.deepStrictEqual(lines(r), [
    '#5 is parked without a PR number',
    'PR 10 (#1, #2) abcdef012 IN QUEUE 2/AWAITING_CHECKS',
    'PR 12 (#4) ? UNKNOWN [!] GitHub returned nothing for this PR',
    'BASE green',
  ]);
  assert.strictEqual(graphqlCalls(d).length, 1);
  assert.ok(calls(d).find((c) => c[0] === 'run').join(' ').includes('--workflow test.yml --branch main --event push --limit 5'));
  assert.ok(graphqlCalls(d)[0].includes('owner=o'));
});

test('status: base RED and running forms; repo and base fall back to gh and next', async () => {
  let d = fixture({ issues: [] }, { baseRuns: [[push(9, 'cancelled'), push(8, 'success')]] });
  let r = await bw(d, ['status']);
  assert.deepStrictEqual(lines(r), ['no parked PR', 'BASE RED [!] run 9 123456789']);
  const list = calls(d).find((c) => c[0] === 'run');
  assert.strictEqual(list[list.indexOf('--repo') + 1], 'o/from-gh');
  assert.strictEqual(list[list.indexOf('--branch') + 1], 'next');
  d = fixture(q([]), { baseRuns: [[push(9, '', 'in_progress'), push(8, 'success')]] });
  r = await bw(d, ['status', '--repo', 'a/b', '--base=release/1.x']);
  assert.strictEqual(lines(r)[1], 'BASE running (last finished: green)');
  const l2 = calls(d).find((c) => c[0] === 'run');
  assert.strictEqual(l2[l2.indexOf('--repo') + 1], 'a/b');
  assert.strictEqual(l2[l2.indexOf('--branch') + 1], 'release/1.x');
});

test('status: more than 40 PRs take several calls', async () => {
  const issues = Array.from({ length: 41 }, (_, i) => parked(i + 1, i + 100));
  const d = fixture(q(issues), { graphql: [Object.fromEntries(issues.map((e) => [e.pr, pr(queued)]))] });
  const r = await bw(d, ['status']);
  assert.strictEqual(lines(r).filter((l) => l.includes('IN QUEUE')).length, 41);
  assert.strictEqual(graphqlCalls(d).length, 2);
});

test('status: queue is read from the main checkout, from inside a linked worktree', async () => {
  const d = fixture(q([parked(1, 10)]), { graphql: [{ 10: pr(queued) }] });
  git(d, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'x');
  const wt = path.join(ROOT, `wt${count}`);
  git(d, 'worktree', 'add', '-q', '--detach', wt);
  const r = await bw(d, ['status'], wt);
  assert.ok(r.stdout.includes('PR 10 (#1)'), r.stdout);
});

test('status and wait: missing or malformed queue.json exits 1', async () => {
  for (const queue of [undefined, '{"issues":[', '{}', '{"issues":[],"repo":"x; rm"}', '{"issues":[],"base_branch":"a b"}']) {
    for (const cmd of ['status', 'wait']) {
      const d = fixture(queue);
      const r = await bw(d, [cmd, '--interval', '0.02']);
      assert.strictEqual(r.code, 1, `${cmd} ${queue}: ${r.stdout}`);
      assert.match(r.stdout, /^cannot read .*queue\.json: /);
      assert.strictEqual(calls(d).length, 0);
    }
  }
});

test('usage: unknown options and bad values exit 2', async () => {
  const d = fixture(q([]));
  for (const args of [['status', '--nope'], ['status', '--repo', 'bad'], ['status', '--repo', '../x'], ['status', '--base', 'a b'],
    ['wait', '--interval', '0'], ['wait', '--interval'], ['wait', '--quiet-minutes', '0'], ['wait', '--quiet-minutes', 'x'], ['why'], ['why', '0'], ['why', '-1'], ['why', '1.5'], ['status', 'x'], [], ['nope']]) {
    const r = await bw(d, args);
    assert.strictEqual(r.code, 2, args.join(' '));
    assert.match(r.stderr, /^usage:/);
  }
  assert.strictEqual(calls(d).length, 0);
});

// ---- wait
const W = ['wait', '--interval', '0.02'];

test('wait: keeps waiting while queued, returns when a PR needs the agent, prints every event', async () => {
  const d = fixture(q([parked(1, 10), parked(2, 11), parked(3, 12)]), {
    graphql: [{ 10: pr(queued), 11: pr(armed, [run('t', null)]), 12: pr(queued) },
      { 10: pr({ state: 'MERGED' }), 11: pr(armed, [run('t', 'FAILURE')]), 12: pr(queued) }],
  });
  const r = await bw(d, W);
  assert.strictEqual(r.code, 0);
  assert.deepStrictEqual(lines(r), ['PR 10 (#1) abcdef012 MERGED [!]', 'PR 11 (#2) abcdef012 RED [!] t']);
  assert.strictEqual(graphqlCalls(d).length, 2);
});

test('wait: GREEN BUT NOT QUEUED needs two rounds in a row', async () => {
  const green = { 10: pr(armed, [run('t', 'SUCCESS')]) };
  const d = fixture(q([parked(1, 10)]), { graphql: [green, { 10: pr(queued) }, green, green] });
  const r = await bw(d, W);
  assert.deepStrictEqual(lines(r), ['PR 10 (#1) abcdef012 GREEN BUT NOT QUEUED [!]']);
  assert.strictEqual(graphqlCalls(d).length, 4);
});

test('wait: queue.json is re-read every round', async () => {
  const d = fixture(q([parked(1, 10)]), { graphql: [{ 10: pr(queued), 11: pr({ state: 'CLOSED' }) }] });
  fs.writeFileSync(path.join(d, 'scenario.json'), JSON.stringify({
    graphql: [{ 10: pr(queued), 11: pr({ state: 'CLOSED' }) }],
    sideEffect: { onCall: 2, file: path.join(d, '.gsd', 'bug', 'queue.json'), text: JSON.stringify(q([parked(9, 11)])) },
  }));
  const r = await bw(d, W);
  assert.deepStrictEqual(lines(r), ['PR 11 (#9) abcdef012 CLOSED [!]']);
});

test('wait: base turning red is an event; a base already red is not', async () => {
  const graphql = [{ 10: pr(queued) }];
  let d = fixture(q([parked(1, 10)]), { graphql, baseRuns: [[push(1, 'success')], [push(2, 'success')], [push(3, 'failure')]] });
  let r = await bw(d, W);
  assert.deepStrictEqual(lines(r), ['BASE RED run 3 123456789']);
  d = fixture(q([parked(1, 10)]), { graphql, baseRuns: [[push(3, 'failure')]] });
  r = await bw(d, W);
  assert.deepStrictEqual(lines(r), ['CANNOT READ GITHUB: fake gh: scenario exhausted']);
  assert.strictEqual(graphqlCalls(d).length, 35);
});

test('wait: five unreadable rounds in a row end it; fewer do not', async () => {
  let d = fixture(q([parked(1, 10)]), { graphql: ['fail'] });
  let r = await bw(d, W);
  assert.strictEqual(r.code, 0);
  assert.deepStrictEqual(lines(r), ['CANNOT READ GITHUB: fake gh: HTTP 502']);
  assert.strictEqual(graphqlCalls(d).length, 5);
  d = fixture(q([parked(1, 10)]), { graphql: ['fail', 'fail', 'fail', 'fail', { 10: pr(queued) }, 'fail', 'fail', 'fail', 'fail', { 10: pr({ state: 'MERGED' }) }] });
  r = await bw(d, W);
  assert.deepStrictEqual(lines(r), ['PR 10 (#1) abcdef012 MERGED [!]']);
});

test('wait: nothing parked and no log returns at once', async () => {
  const d = fixture(q([{ issue: 1, state: 'queued', pr: null }]));
  const r = await bw(d, W);
  assert.strictEqual(r.code, 0);
  assert.deepStrictEqual(lines(r), ['NOTHING TO WAIT FOR']);
  assert.strictEqual(calls(d).length, 0);
});

test('wait: a finished log is an event, in each of its three forms, cut to 300 chars', async () => {
  // The queued PR makes a missed log end in CANNOT READ GITHUB instead of hanging.
  const d = fixture(q([parked(1, 10)]), { graphql: [{ 10: pr(queued) }] });
  for (const [i, line] of ['{"type":"verdict","ok":true}', 'recorded pass for abc', `NOT recording: ${'x'.repeat(400)}`].entries()) {
    const log = path.join(d, `l${i}.log`);
    fs.writeFileSync(log, `starting\n${line}\nafter\n`);
    const r = await bw(d, [...W, log]);
    assert.strictEqual(r.code, 0);
    assert.strictEqual(r.stdout, `LOG ${log} ${line.slice(0, 300)}\n`);
  }
});

test('wait: waits for a log that does not exist yet and one that is not finished', async () => {
  const d = fixture(undefined);
  const log = path.join(d, 'later.log');
  const half = path.join(d, 'half.log');
  fs.writeFileSync(half, 'still running\n');
  const { child, done } = start(d, [...W, log, half]);
  await new Promise((resolve) => setTimeout(resolve, 600));
  assert.strictEqual(child.exitCode, null, 'it must still be waiting');
  fs.writeFileSync(log, 'recorded pass\n');
  const r = await done;
  assert.strictEqual(r.code, 0);
  const out = lines(r);
  assert.match(out[0], /^cannot read .*queue\.json/);
  assert.deepStrictEqual(out.slice(1), ['waiting for the logs only', `LOG ${log} recorded pass`]);
  assert.strictEqual(calls(d).length, 0);
});

test('wait: a queue.json that goes bad mid-wait ends it with exit 1', async () => {
  const d = fixture(q([parked(1, 10)]));
  fs.writeFileSync(path.join(d, 'scenario.json'), JSON.stringify({
    graphql: [{ 10: pr(queued) }],
    sideEffect: { onCall: 2, file: path.join(d, '.gsd', 'bug', 'queue.json'), text: '{' },
  }));
  const r = await bw(d, W);
  assert.strictEqual(r.code, 1);
  assert.match(r.stdout, /^cannot read .*queue\.json/);
});

// ---- hold, comments, quiet logs
const person = (at, login = 'ann', type = 'User') => ({ author: { login, __typename: type }, createdAt: at, body: 'SECRET' });
const review = (at, login = 'rev') => ({ author: { login, __typename: 'User' }, submittedAt: at, state: 'COMMENTED' });
const said = (comments = [], reviews = []) => ({ comments: { nodes: comments }, reviews: { nodes: reviews } });
const T1 = '2026-01-05T00:00:00Z';
const T2 = '2026-01-06T00:00:00Z';

test('status: a red base is marked [!], also while a newer run is going', async () => {
  let d = fixture(q([]), { baseRuns: [[push(9, 'failure')]] });
  assert.strictEqual(lines(await bw(d, ['status']))[1], 'BASE RED [!] run 9 123456789');
  d = fixture(q([]), { baseRuns: [[push(9, '', 'in_progress'), push(8, 'failure')]] });
  assert.strictEqual(lines(await bw(d, ['status']))[1], 'BASE running (last finished: RED [!] run 8 123456789)');
});

test('hold: a held PR is HELD while the base is red, except MERGED, CLOSED and COMMENT', async () => {
  const hold = (issue, n, h = 'base') => ({ ...parked(issue, n), hold: h });
  const d = fixture(q([hold(1, 10), hold(2, 11), parked(3, 11), hold(4, 12), hold(5, 13), hold(6, 14, 'other')]), {
    graphql: [{ 10: pr(), 11: pr(armed, [run('t', 'FAILURE')]), 12: pr({ state: 'MERGED' }), 13: pr(said([person(T1)])), 14: pr() }],
    baseRuns: [[push(9, 'failure')]],
  });
  const r = await bw(d, ['status']);
  assert.deepStrictEqual(lines(r).slice(0, 5), [
    'PR 10 (#1) abcdef012 HELD (base is red) NOT QUEUED',
    'PR 11 (#2, #3) abcdef012 HELD (base is red) RED t',
    'PR 12 (#4) abcdef012 MERGED [!]',
    `PR 13 (#5) abcdef012 COMMENT [!] by ann at ${T1} (NOT QUEUED)`,
    'PR 14 (#6) abcdef012 NOT QUEUED [!]',
  ]);
});

test('hold: wait sleeps through a held PR and wakes when the base is green', async () => {
  const d = fixture(q([{ ...parked(1, 10), hold: 'base' }]), {
    graphql: [{ 10: pr() }],
    baseRuns: [[push(1, 'failure')], [push(1, 'failure')], [push(2, 'success')]],
  });
  const r = await bw(d, W);
  assert.deepStrictEqual(lines(r), ['PR 10 (#1) abcdef012 NOT QUEUED [!]']);
  assert.strictEqual(graphqlCalls(d).length, 3);
});

test('comment: ranks after MERGED and CLOSED, before everything else', () => {
  const c = said([person(T1)]);
  assert.strictEqual(classify(pr({ state: 'MERGED', ...c })).state, 'MERGED');
  assert.strictEqual(classify(pr({ state: 'CLOSED', ...c })).state, 'CLOSED');
  for (const over of [{ isDraft: true }, { mergeable: 'CONFLICTING' }, queued, armed, {}]) {
    assert.strictEqual(classify(pr({ ...over, ...c })).state, 'COMMENT', JSON.stringify(over));
  }
  assert.strictEqual(classify(pr({ ...queued, ...c })).details, `by ann at ${T1} (IN QUEUE 2/AWAITING_CHECKS)`);
});

test('comment: people only, the newest of comments and reviews, later than seen', () => {
  const state = (s, seen) => classify(pr(s), seen === undefined ? {} : { seen: Date.parse(seen) });
  assert.strictEqual(state(said([person(T2, 'ci', 'Bot'), { author: null, createdAt: T2 }])).state, 'NOT QUEUED');
  assert.ok(state(said([person(T2, 'ci', 'Bot'), person(T1)])).details.startsWith(`by ann at ${T1}`));
  assert.ok(state(said([person(T1)], [review(T2)])).details.startsWith(`by rev at ${T2}`));
  assert.ok(state(said([person(T2), person(T1, 'bob')])).details.startsWith(`by ann at ${T2}`));
  assert.strictEqual(state(said([], [review(null)])).state, 'NOT QUEUED');
  assert.strictEqual(state(said([person(T1)]), T1).state, 'NOT QUEUED');
  assert.strictEqual(state(said([person(T2)]), T1).state, 'COMMENT');
});

test('comment: comment_seen from the queue; shared PR takes the latest; invalid is missing; no text', async () => {
  const seen = (issue, n, comment_seen) => ({ ...parked(issue, n), comment_seen });
  const d = fixture(q([seen(1, 10, T2), seen(2, 10, undefined), seen(3, 11, 'soon'), seen(4, 12, '2026-01-04T00:00:00Z')]), {
    graphql: [{ 10: pr(said([person(T1)])), 11: pr(said([person(T1)])), 12: pr(said([], [review(T1)])) }],
  });
  const r = await bw(d, ['status']);
  assert.deepStrictEqual(lines(r).slice(0, 3), [
    'PR 10 (#1, #2) abcdef012 NOT QUEUED [!]',
    `PR 11 (#3) abcdef012 COMMENT [!] by ann at ${T1} (NOT QUEUED)`,
    `PR 12 (#4) abcdef012 COMMENT [!] by rev at ${T1} (NOT QUEUED)`,
  ]);
  assert.ok(!r.stdout.includes('SECRET'));
  const query = graphqlCalls(d)[0].join(' ');
  assert.ok(query.includes('comments(last: 20)') && query.includes('reviews(last: 20)') && !/body/i.test(query));
});

test('quiet: a log that never appears, or stops growing, is reported', async () => {
  const d = fixture(q([parked(1, 10)]), { graphql: [{ 10: pr(queued) }] });
  const never = path.join(d, 'never.log');
  const stuck = path.join(d, 'stuck.log');
  fs.writeFileSync(stuck, 'running\n');
  const r = await bw(d, [...W, '--quiet-minutes', '0.001', never, stuck]);
  assert.deepStrictEqual(lines(r), [
    `LOG ${never} quiet for 0.001 minutes: is the run still alive?`,
    `LOG ${stuck} quiet for 0.001 minutes: is the run still alive?`,
  ]);
});

test('quiet: counted from the later of the mtime and the start of the wait; 60 by default', async () => {
  const at = (file, ms) => { fs.writeFileSync(file, 'running\n'); fs.utimesSync(file, new Date(ms), new Date(ms)); };
  const scenario = { graphql: [{ 10: pr(queued) }] };
  let d = fixture(q([parked(1, 10)]), scenario);
  at(path.join(d, 'old.log'), Date.now() - 7200000); // older than the wait: counts from its start
  let r = await bw(d, [...W, path.join(d, 'old.log'), path.join(d, 'none.log')]);
  assert.deepStrictEqual(lines(r), ['CANNOT READ GITHUB: fake gh: scenario exhausted']);
  d = fixture(q([parked(1, 10)]), scenario);
  at(path.join(d, 'new.log'), Date.now() + 3600000); // written after the start: counts from the mtime
  r = await bw(d, [...W, '--quiet-minutes', '0.001', path.join(d, 'new.log')]);
  assert.deepStrictEqual(lines(r), ['CANNOT READ GITHUB: fake gh: scenario exhausted']);
});

// ---- why
const removed = { timelineItems: { nodes: [{ reason: 'FAILED_CHECKS', createdAt: '2026-01-03T00:00:00Z', beforeCommit: { oid: 'feed' } }] } };
const job = (id, name, conclusion) => ({ databaseId: id, name, conclusion });
const why = (scenario) => {
  const d = fixture(q([]), scenario);
  return bw(d, ['why', '10']);
};

test('why: removal, failed runs of the group commit, failed jobs and their lines', async () => {
  const log = ['2026-01-03T00:00:00.1234567Z noise', '2026-01-03T00:00:01.0000000Z not ok 3 - \x1b[31mboom\x1b[0m\r',
    `2026-01-03T00:00:02Z ##[error]${'y'.repeat(400)}`,
    ...Array.from({ length: 20 }, (_, i) => `2026-01-03T00:00:03Z not ok ${i + 10}`)].join('\n');
  const r = await why({
    graphql: [{ 10: pr(removed) }],
    groupRuns: [{ databaseId: 1, headSha: 'feed', conclusion: 'failure', name: 'Tests' },
      { databaseId: 2, headSha: 'feed', conclusion: 'success', name: 'Lint' },
      { databaseId: 3, headSha: 'other', conclusion: 'failure', name: 'Other' }],
    jobs: { 1: [job(100, 'unit', 'failure'), job(101, 'ok', 'success'), job(102, 'gone', 'failure'), job(103, 'fallout', 'cancelled')] },
    logs: { 'repos/o/r/actions/jobs/100/logs': log },
  });
  assert.strictEqual(r.code, 0);
  const out = lines(r);
  assert.deepStrictEqual(out.slice(0, 4), [
    'PR 10 removed from the merge queue: FAILED_CHECKS at 2026-01-03T00:00:00Z, group commit feed',
    'run 1 Tests: failure',
    '  job 100 unit: failure',
    '    not ok 3 - boom',
  ]);
  assert.strictEqual(out[4], `    ##[error]${'y'.repeat(231)}`);
  assert.strictEqual(out.filter((l) => l.startsWith('    ')).length, 12 + 1);
  assert.deepStrictEqual(out.slice(-2), ['  job 102 gone: failure', '    no readable log: gh: Not Found (HTTP 404)']);
  assert.ok(!r.stdout.includes('Lint') && !r.stdout.includes('Other') && !r.stdout.includes('fallout'));
});

test('why: asks GitHub for the group commit, not only the newest runs', async () => {
  const d = fixture(q([]), { graphql: [{ 10: pr(removed) }] });
  await bw(d, ['why', '10']);
  const list = calls(d).find((c) => c[0] === 'run');
  assert.strictEqual(list[list.indexOf('--commit') + 1], 'feed');
});

test('why: says plainly when there is no event, no run, no failed run, or no PR', async () => {
  let r = await why({ graphql: [{ 10: pr() }] });
  assert.strictEqual(r.stdout, 'PR 10: no removal from the merge queue on record\n');
  r = await why({ graphql: [{ 10: pr(removed) }], groupRuns: [{ databaseId: 3, headSha: 'other', conclusion: 'failure', name: 'x' }] });
  assert.strictEqual(lines(r)[1], 'no merge_group run found for that commit');
  r = await why({ graphql: [{ 10: pr(removed) }], groupRuns: [{ databaseId: 3, headSha: 'feed', conclusion: 'success', name: 'x' }] });
  assert.strictEqual(lines(r)[1], '1 merge_group run(s) for that commit, none failed');
  r = await why({ graphql: [{}] });
  assert.strictEqual(r.stdout, 'PR 10: GitHub returned nothing for this PR\n');
  r = await why({ graphql: ['fail'] });
  assert.strictEqual(r.code, 1);
  assert.strictEqual(r.stdout, 'CANNOT READ GITHUB: fake gh: HTTP 502\n');
});

// ---- feature runs
const runFile = (d, n, content) => {
  fs.mkdirSync(path.join(d, '.gsd', 'phase'), { recursive: true });
  fs.writeFileSync(path.join(d, '.gsd', 'phase', `run-${n}.json`), typeof content === 'string' ? content : JSON.stringify(content));
};
const entry = (issue, state, after) => ({ issue, state, pr: null, ...(after === undefined ? {} : { after }) });

test('feature: status reads run-N.json, not the bug queue, and says READY or WAITS', async () => {
  const d = fixture(q([parked(1, 99)]), { graphql: [{ 10: pr(queued) }] });
  runFile(d, 49, q([parked(2, 10), entry(3, 'merged'), entry(4, 'queued'), entry(5, 'queued', []), entry(6, 'queued', [3]),
    entry(7, 'queued', [3, 2, 8]), entry(9, 'queued', [1234]), entry(11, 'in_progress')]));
  const r = await bw(d, ['status', '--feature', '49']);
  assert.strictEqual(r.code, 0);
  assert.deepStrictEqual(lines(r), [
    'READY #4 [!]',
    'READY #5 [!]',
    'READY #6 [!]',
    'WAITS #7 after #2, #8',
    'WAITS #9 after #1234',
    'PR 10 (#2) abcdef012 IN QUEUE 2/AWAITING_CHECKS',
    'BASE unknown (no push runs of test.yml)',
  ]);
});

test('feature: without --feature there is no READY line', async () => {
  const d = fixture(q([entry(4, 'queued')]));
  assert.ok(!(await bw(d, ['status'])).stdout.includes('READY'));
});

test('feature: wait reads run-N.json and does not return for READY entries', async () => {
  const d = fixture(q([]), { graphql: [{ 10: pr(queued) }, { 10: pr({ state: 'MERGED' }) }] });
  runFile(d, 49, q([parked(2, 10), entry(4, 'queued')]));
  const r = await bw(d, [...W, '--feature=49']);
  assert.deepStrictEqual(lines(r), ['PR 10 (#2) abcdef012 MERGED [!]']);
  assert.strictEqual(graphqlCalls(d).length, 2);
});

test('feature: the error names the run file; why takes the repo from it', async () => {
  for (const cmd of ['status', 'wait']) {
    const r = await bw(fixture(q([])), [cmd, '--feature', '50']);
    assert.strictEqual(r.code, 1);
    assert.match(r.stdout, /^cannot read .*\/\.gsd\/phase\/run-50\.json: /);
  }
  const d = fixture(q([]), { graphql: [{ 10: pr() }] });
  runFile(d, 49, q([], { repo: 'x/feature' }));
  await bw(d, ['why', '10', '--feature', '49']);
  assert.ok(graphqlCalls(d)[0].includes('owner=x'));
});

test('feature: anything but a positive integer is a usage error', async () => {
  const d = fixture(q([]));
  for (const v of ['0', '-1', '1.5', 'x', '../1', '']) {
    const r = await bw(d, ['status', `--feature=${v}`]);
    assert.strictEqual(r.code, 2, v);
    assert.match(r.stderr, /^usage:/);
  }
  assert.strictEqual((await bw(d, ['status', '--feature'])).code, 2);
  assert.strictEqual(calls(d).length, 0);
});

(async () => {
  let failed = 0;
  try {
    for (const t of tests) {
      try {
        await t.fn();
        console.log(`ok - ${t.name}`);
      } catch (e) {
        failed++;
        console.log(`not ok - ${t.name}\n${e.stack}`);
      }
    }
  } finally {
    fs.rmSync(ROOT, { recursive: true, force: true });
  }
  console.log(`${tests.length - failed} passed, ${failed} failed`);
  process.exitCode = failed ? 1 : 0;
})();
