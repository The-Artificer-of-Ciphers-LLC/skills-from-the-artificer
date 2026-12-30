#!/usr/bin/env node
'use strict';
/*
 * bug-watch: one answer to "what needs the agent now?" for /bug-fixer and /feature-builder runs.
 * Read-only: it never writes to GitHub or git.
 *
 *   bug-watch.cjs status            every parked PR and the base branch, then exit 0
 *   bug-watch.cjs wait [<log> ...]  return as soon as something needs the agent
 *   bug-watch.cjs why <pr>          why a PR left the merge queue
 *
 * The run file is .gsd/bug/queue.json; with --feature <N> it is .gsd/phase/run-<N>.json.
 * For a feature run `status` also says which queued entries are READY and which WAIT.
 */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const USAGE = `usage: bug-watch.cjs status | wait [<log> ...] | why <pr>
options: --repo owner/name  --base <branch>  --interval <seconds>  --quiet-minutes <n>
         --feature <N>  (the run file of feature run N instead of the bug queue)
`;

const REPO_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const BASE_RE = /^[A-Za-z0-9._/-]+$/;
const BATCH = 40;
const FAILED = new Set(['FAILURE', 'TIMED_OUT', 'CANCELLED', 'ACTION_REQUIRED', 'STARTUP_FAILURE', 'ERROR']);
const LOG_DONE = /"type":"verdict"|recorded pass|NOT recording/;
const MAX_FAILED_ROUNDS = 5;

const validRepo = (r) => typeof r === 'string' && REPO_RE.test(r) && !r.split('/').some((s) => s === '.' || s === '..');
const validBase = (b) => typeof b === 'string' && BASE_RE.test(b);
const prNumber = (v) => {
  const n = typeof v === 'string' && /^[1-9]\d*$/.test(v) ? Number(v) : v;
  return Number.isSafeInteger(n) && n > 0 ? n : null;
};
// Text from GitHub or a log: drop ANSI sequences and control characters.
const clean = (s) => String(s)
  .replace(/\x1b\[[0-9;?]*[ -\/]*[@-~]/g, '')
  .replace(/[\x00-\x1f\x7f-\x9f]/g, ' ');

// ---------------------------------------------------------------- classifier

/**
 * Newest entry per check name, each reduced to { name, required, pending, failed, cancelled, lostRun }.
 * lostRun: another run of the same name was cancelled.
 */
function checksOf(nodes) {
  const newest = new Map();
  const withCancelled = new Set(); // names with a cancelled run
  for (const c of nodes) {
    if (!c) continue;
    const isStatus = c.context !== undefined;
    const name = isStatus ? c.context : c.name;
    // A check run without a start time has not started yet, so it is the newest.
    const at = (isStatus ? c.createdAt : c.startedAt) || '9999';
    const cancelled = !isStatus && c.conclusion === 'CANCELLED';
    if (cancelled) withCancelled.add(name);
    const prev = newest.get(name);
    if (prev && prev.at > at) continue;
    newest.set(name, {
      at,
      name: clean(name),
      required: c.isRequired === true,
      pending: isStatus ? c.state === 'PENDING' || c.state === 'EXPECTED' : c.status !== 'COMPLETED',
      failed: FAILED.has(isStatus ? c.state : c.conclusion),
      cancelled,
    });
  }
  return [...newest].map(([key, c]) => ({ ...c, lostRun: withCancelled.has(key) && !c.cancelled }));
}

/** Newest comment or review by a person (not a bot) later than `seen`, or null. Text is never read. */
function newestByPerson(pr, seen) {
  let newest = null;
  for (const [nodes, key] of [[pr.comments?.nodes, 'createdAt'], [pr.reviews?.nodes, 'submittedAt']]) {
    for (const c of nodes || []) {
      if (c?.author?.__typename !== 'User') continue;
      const at = Date.parse(c[key]); // NaN for a review that is not submitted yet
      if (at > seen && !(newest && newest.at >= at)) newest = { at, login: c.author.login, time: c[key] };
    }
  }
  return newest;
}

/**
 * Pure: a GraphQL pullRequest object (or null) to { state, attention, details, head }.
 * `seen`: time (ms) up to which comments are known; `held`: it waits for a red base.
 */
function classify(pr, { seen = -Infinity, held = false } = {}) {
  const normal = prState(pr);
  if (normal.state === 'MERGED' || normal.state === 'CLOSED') return normal;
  const rest = [normal.state, normal.details].filter(Boolean).join(' ');
  const said = pr && newestByPerson(pr, seen);
  if (said) {
    return { state: 'COMMENT', attention: true, details: clean(`by ${said.login} at ${said.time} (${rest})`), head: normal.head };
  }
  if (held) return { state: 'HELD', attention: false, details: `(base is red) ${rest}`, head: normal.head };
  return normal;
}

/** The state of the PR itself, before comments and holds. */
function prState(pr) {
  if (!pr) return { state: 'UNKNOWN', attention: true, details: 'GitHub returned nothing for this PR', head: '?' };
  const head = String(pr.headRefOid || '?').slice(0, 9);
  const contexts = pr.commits?.nodes?.[0]?.commit?.statusCheckRollup?.contexts;
  const checks = checksOf(contexts?.nodes || []);
  const failed = checks.filter((c) => c.failed);
  const redRequired = failed.filter((c) => c.required).map((c) => c.name);
  const redOther = failed.filter((c) => !c.required).map((c) => c.name);
  const pending = checks.filter((c) => c.required && c.pending).length;
  const removal = pr.timelineItems?.nodes?.[0];

  const done = (state, attention, ...parts) => {
    if (redOther.length) parts.push(`(failed, not required: ${redOther.join(', ')})`);
    if (contexts?.pageInfo?.hasNextPage) parts.push('(more than 100 checks, not all read)');
    return { state, attention, details: parts.filter(Boolean).join(' '), head };
  };

  if (pr.state === 'MERGED') return done('MERGED', true);
  if (pr.state === 'CLOSED') return done('CLOSED', true);
  if (pr.isDraft) return done('DRAFT', true);
  if (pr.mergeable === 'CONFLICTING') return done('CONFLICT', true);
  if (pr.isInMergeQueue) {
    const e = pr.mergeQueueEntry;
    return done('IN QUEUE', false, e ? `${e.position}/${e.state}` : '',
      redRequired.length ? `(red on the PR: ${redRequired.join(', ')})` : '');
  }
  const running = checks.filter((c) => c.pending).length;
  // While something runs, a newer run can still replace a cancelled one.
  const maybeReplaced = Boolean(pr.autoMergeRequest) && running > 0 &&
    failed.every((c) => !c.required || c.cancelled);
  if (redRequired.length && !maybeReplaced) return done('RED', true, redRequired.join(', '));
  if (pr.autoMergeRequest) {
    const replaced = redRequired.length ? `(cancelled, maybe replaced: ${redRequired.join(', ')})` : '';
    if (pending) return done('ARMED', false, `${pending} required check${pending === 1 ? '' : 's'} pending`, replaced);
    // GitHub does not list a required check that waits for other jobs before those jobs end.
    if (running && (replaced || failed.every((c) => c.required || c.cancelled))) {
      return done('ARMED', false, `no required check pending, ${running} other check${running === 1 ? '' : 's'} running`, replaced);
    }
    // GitHub can count the cancelled run of another workflow run although a newer one passed.
    const lost = checks.filter((c) => c.required && c.lostRun).map((c) => c.name);
    return done('GREEN BUT NOT QUEUED', true,
      lost.length ? `(a cancelled run can block the queue: ${lost.join(', ')})` : '');
  }
  return done('NOT QUEUED', true,
    removal ? clean(`last removal: ${removal.reason || 'no reason given'} at ${removal.createdAt}`) : '');
}

function prLine(number, issues, c) {
  const who = issues.map((i) => `#${i}`).join(', ');
  return `PR ${number} (${who}) ${c.head} ${c.state}${c.attention ? ' [!]' : ''}${c.details ? ` ${c.details}` : ''}`;
}

// ---------------------------------------------------------------- git and gh

function run(cmd, args) {
  return execFileSync(cmd, args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 256 * 1024 * 1024,
    env: { ...process.env, GH_PROMPT_DISABLED: '1', GIT_TERMINAL_PROMPT: '0' },
  });
}
const gh = (...args) => run('gh', args);

function errorText(e) {
  const text = String(e.stderr || '').trim() || e.message || String(e);
  return clean(text.split('\n')[0]).slice(0, 240);
}

/** The run file, relative to the main checkout: the bug queue, or feature run `feature`. */
const queueName = (feature) => (feature ? `.gsd/phase/run-${feature}.json` : '.gsd/bug/queue.json');

function queuePath(feature) {
  const common = run('git', ['rev-parse', '--path-format=absolute', '--git-common-dir']).trim();
  return path.join(path.dirname(common), queueName(feature));
}

/** An ISO 8601 time in ms; missing or invalid means "from the beginning". */
function seenTime(v) {
  const t = typeof v === 'string' && /^\d{4}-\d\d-\d\d(T|$)/.test(v) ? Date.parse(v) : NaN;
  return Number.isNaN(t) ? -Infinity : t;
}

/** { parked: Map<pr, {issues, hold, seen}>, unnumbered: issues[], entries, repo, base } or { error } */
function readQueue(feature) {
  let file = queueName(feature);
  try {
    file = queuePath(feature);
    const q = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!q || !Array.isArray(q.issues)) throw new Error('no "issues" array');
    if (q.repo != null && !validRepo(q.repo)) throw new Error('invalid "repo"');
    if (q.base_branch != null && !validBase(q.base_branch)) throw new Error('invalid "base_branch"');
    const parked = new Map();
    const unnumbered = [];
    for (const e of q.issues) {
      if (!e || e.state !== 'parked') continue;
      const n = prNumber(e.pr);
      const issue = clean(e.issue);
      if (n === null) unnumbered.push(issue);
      else {
        if (!parked.has(n)) parked.set(n, { issues: [], hold: false, seen: -Infinity });
        const p = parked.get(n);
        if (!p.issues.includes(issue)) p.issues.push(issue);
        p.hold = p.hold || e.hold === 'base';
        p.seen = Math.max(p.seen, seenTime(e.comment_seen));
      }
    }
    return { parked, unnumbered, entries: q.issues, repo: q.repo || null, base: q.base_branch || null };
  } catch (e) {
    return { error: `cannot read ${file}: ${errorText(e)}` };
  }
}

function resolveRepo(opts, queue) {
  if (opts.repo) return opts.repo;
  if (queue?.repo) return queue.repo;
  const name = JSON.parse(gh('repo', 'view', '--json', 'nameWithOwner')).nameWithOwner;
  if (!validRepo(name)) throw new Error('gh repo view gave no usable repository name');
  return name;
}

function buildQuery(numbers) {
  const pr = (n) => `p${n}: pullRequest(number: ${n}) {
    state isDraft mergeable headRefOid isInMergeQueue
    mergeQueueEntry { position state }
    autoMergeRequest { enabledAt }
    comments(last: 20) { nodes { author { login __typename } createdAt } }
    reviews(last: 20) { nodes { author { login __typename } submittedAt state } }
    timelineItems(last: 1, itemTypes: [REMOVED_FROM_MERGE_QUEUE_EVENT]) {
      nodes { ... on RemovedFromMergeQueueEvent { reason createdAt beforeCommit { oid } } }
    }
    commits(last: 1) { nodes { commit { statusCheckRollup { contexts(first: 100) {
      pageInfo { hasNextPage }
      nodes {
        ... on CheckRun { name status conclusion startedAt isRequired(pullRequestNumber: ${n}) }
        ... on StatusContext { context state createdAt isRequired(pullRequestNumber: ${n}) }
      }
    } } } } }
  }`;
  return `query($owner: String!, $name: String!) { repository(owner: $owner, name: $name) { ${numbers.map(pr).join('\n')} } }`;
}

/** Map<number, pullRequest|null>. Throws when GitHub cannot be read. */
function fetchPrs(repo, numbers) {
  const [owner, name] = repo.split('/');
  const out = new Map();
  for (let i = 0; i < numbers.length; i += BATCH) {
    const batch = numbers.slice(i, i + BATCH);
    let body;
    try {
      body = JSON.parse(gh('api', 'graphql', '-f', `query=${buildQuery(batch)}`, '-f', `owner=${owner}`, '-f', `name=${name}`));
    } catch (e) {
      // gh exits non-zero for a PR number that does not exist, but still prints the rest.
      try { body = JSON.parse(e.stdout); } catch { throw e; }
      if (!body.errors?.every((x) => x.type === 'NOT_FOUND')) throw e;
    }
    const repository = body?.data?.repository;
    if (!repository) throw new Error(`GitHub returned no repository ${repo}`);
    for (const n of batch) out.set(n, repository[`p${n}`] ?? null);
  }
  return out;
}

/** { line, red } for the newest push runs of test.yml on the base branch. */
function fetchBase(repo, base) {
  const runs = JSON.parse(gh('run', 'list', '--repo', repo, '--workflow', 'test.yml', '--branch', base,
    '--event', 'push', '--limit', '5', '--json', 'databaseId,status,conclusion,headSha'));
  const finished = runs.find((r) => r.status === 'completed');
  const red = Boolean(finished) && finished.conclusion !== 'success';
  const verdict = !finished ? 'none' : red
    ? `RED run ${finished.databaseId} ${String(finished.headSha).slice(0, 9)}`
    : 'green';
  let line;
  if (!runs.length) line = 'BASE unknown (no push runs of test.yml)';
  else if (runs[0].status !== 'completed') line = `BASE running (last finished: ${verdict})`;
  else line = `BASE ${verdict}`;
  return { line, red };
}

// ---------------------------------------------------------------- commands

/** One line per queued entry: READY, or WAITS for the `after` entries that are not merged. */
function startLines(entries) {
  const merged = new Set(entries.filter((e) => e?.state === 'merged').map((e) => String(e.issue)));
  return entries.filter((e) => e?.state === 'queued').map((e) => {
    const open = [].concat(e.after ?? []).map(String).filter((n) => !merged.has(n));
    if (!open.length) return `READY #${clean(e.issue)} [!]`;
    return `WAITS #${clean(e.issue)} after ${open.map((n) => `#${clean(n)}`).join(', ')}`;
  });
}

function status(opts) {
  const queue = readQueue(opts.feature);
  if (queue.error) {
    console.log(queue.error);
    return 1;
  }
  for (const issue of queue.unnumbered) console.log(`#${issue} is parked without a PR number`);
  // Only `status` says these: they are not events, so `wait` never returns for them.
  if (opts.feature) for (const line of startLines(queue.entries)) console.log(line);
  try {
    const repo = resolveRepo(opts, queue);
    const base = fetchBase(repo, opts.base || queue.base || 'next');
    const prs = fetchPrs(repo, [...queue.parked.keys()]);
    for (const [n, p] of queue.parked) {
      console.log(prLine(n, p.issues, classify(prs.get(n), { seen: p.seen, held: p.hold && base.red })));
    }
    if (!queue.parked.size) console.log('no parked PR');
    console.log(base.line.replace('RED run', 'RED [!] run'));
  } catch (e) {
    console.log(`CANNOT READ GITHUB: ${errorText(e)}`);
  }
  return 0;
}

/**
 * The "LOG ..." event for a log that is finished or has gone quiet, else null.
 * A log that does not exist yet is waited for, from `since`.
 */
function logEvent(file, since, quietMinutes) {
  let text = '';
  let grown = since;
  try {
    grown = Math.max(since, fs.statSync(file).mtimeMs);
    text = fs.readFileSync(file, 'utf8');
  } catch (e) {
    if (e.code !== 'ENOENT') return `LOG ${file} unreadable: ${e.code}`;
  }
  const line = text.split('\n').find((l) => LOG_DONE.test(l));
  if (line !== undefined) return `LOG ${file} ${clean(line).slice(0, 300)}`;
  if (Date.now() - grown < quietMinutes * 60000) return null;
  return `LOG ${file} quiet for ${quietMinutes} minutes: is the run still alive?`;
}

async function wait(opts, logs) {
  let queue = readQueue(opts.feature);
  let watching = !queue.error;
  if (queue.error) {
    console.log(queue.error);
    if (!logs.length) return 1;
    console.log('waiting for the logs only');
  }

  const started = Date.now();
  const interval = opts.interval * 1000;
  const tick = Math.min(5000, interval);
  let nextRound = 0;
  let badQueue = 0;
  let failedRounds = 0;
  let repo = null;
  let baseWasRed = null; // null until the base was read once
  let greenBefore = new Set(); // PR@head seen green-but-not-queued in the last round

  for (;;) {
    const events = logs.map((f) => logEvent(f, started, opts.quietMinutes)).filter(Boolean);

    if (watching && Date.now() >= nextRound) {
      nextRound = Date.now() + interval;
      const fresh = readQueue(opts.feature);
      if (!fresh.error) {
        queue = fresh;
        badQueue = 0;
      } else if (++badQueue >= 2) { // one bad read can be a half-written file
        console.log(fresh.error);
        if (!logs.length) return 1;
        console.log('waiting for the logs only');
        watching = false;
        continue;
      }
      if (!queue.parked.size && !logs.length) {
        console.log('NOTHING TO WAIT FOR');
        return 0;
      }
      const greenNow = new Set();
      try {
        repo = repo || resolveRepo(opts, queue);
        const base = fetchBase(repo, opts.base || queue.base || 'next');
        const prs = fetchPrs(repo, [...queue.parked.keys()]);
        for (const [n, p] of queue.parked) {
          const c = classify(prs.get(n), { seen: p.seen, held: p.hold && base.red });
          if (c.state === 'GREEN BUT NOT QUEUED') {
            const key = `${n}@${c.head}`;
            greenNow.add(key);
            if (!greenBefore.has(key)) continue;
          }
          if (c.attention) events.push(prLine(n, p.issues, c));
        }
        if (base.red && baseWasRed === false) events.push(base.line);
        baseWasRed = base.red;
        failedRounds = 0;
      } catch (e) {
        if (++failedRounds >= MAX_FAILED_ROUNDS) events.push(`CANNOT READ GITHUB: ${errorText(e)}`);
      }
      greenBefore = greenNow;
    }

    if (events.length) {
      for (const line of events) console.log(line);
      return 0;
    }
    await new Promise((resolve) => setTimeout(resolve, tick));
  }
}

function logLines(text) {
  return text.split('\n')
    .filter((l) => l.includes('not ok ') || l.includes('##[error]'))
    .slice(0, 12)
    .map((l) => clean(l.replace(/\r$/, '').replace(/^\uFEFF?\d{4}-\d\d-\d\dT[\d:.]+Z /, '')).slice(0, 240));
}

function why(opts, number) {
  const queue = readQueue(opts.feature);
  try {
    const repo = resolveRepo(opts, queue.error ? null : queue);
    const pr = fetchPrs(repo, [number]).get(number);
    if (!pr) {
      console.log(`PR ${number}: GitHub returned nothing for this PR`);
      return 0;
    }
    const removal = pr.timelineItems?.nodes?.[0];
    if (!removal) {
      console.log(`PR ${number}: no removal from the merge queue on record`);
      return 0;
    }
    const sha = removal.beforeCommit?.oid;
    console.log(clean(`PR ${number} removed from the merge queue: ${removal.reason || 'no reason given'} at ${removal.createdAt}, group commit ${sha || 'not recorded'}`));
    if (!sha) return 0;
    // --commit filters on GitHub: the newest 100 merge_group runs can span only a few hours.
    const runs = JSON.parse(gh('run', 'list', '--repo', repo, '--event', 'merge_group', '--commit', sha, '--limit', '100',
      '--json', 'databaseId,headSha,conclusion,name')).filter((r) => r.headSha === sha);
    if (!runs.length) {
      console.log('no merge_group run found for that commit');
      return 0;
    }
    const isFailed = (x) => FAILED.has(String(x.conclusion || '').toUpperCase());
    const failedRuns = runs.filter(isFailed);
    if (!failedRuns.length) console.log(`${runs.length} merge_group run(s) for that commit, none failed`);
    for (const r of failedRuns) {
      console.log(clean(`run ${r.databaseId} ${r.name}: ${r.conclusion}`));
      const jobs = (JSON.parse(gh('run', 'view', String(r.databaseId), '--repo', repo, '--json', 'jobs')).jobs || [])
        .filter(isFailed);
      // Cancelled jobs are usually fallout of another failure; show them only if nothing else failed.
      const real = jobs.filter((j) => j.conclusion !== 'cancelled');
      if (!jobs.length) console.log('  no failed job listed');
      for (const j of real.length ? real : jobs) {
        console.log(clean(`  job ${j.databaseId} ${j.name}: ${j.conclusion}`));
        const id = prNumber(j.databaseId);
        if (id === null) {
          console.log('    no readable log: no job id');
          continue;
        }
        try {
          const lines = logLines(gh('api', '--allow-escape-sequences', `repos/${repo}/actions/jobs/${id}/logs`));
          if (!lines.length) console.log('    no "not ok" or "##[error]" line in the log');
          for (const line of lines) console.log(`    ${line}`);
        } catch (e) {
          console.log(`    no readable log: ${errorText(e)}`);
        }
      }
    }
    return 0;
  } catch (e) {
    console.log(`CANNOT READ GITHUB: ${errorText(e)}`);
    return 1;
  }
}

// ---------------------------------------------------------------- arguments

const positive = (v) => /^\d*\.?\d+$/.test(v) && Number(v) > 0;

function parseArgs(argv) {
  const opts = { repo: null, base: null, feature: null, interval: 60, quietMinutes: 60 };
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('-')) {
      rest.push(a);
      continue;
    }
    const eq = a.indexOf('=');
    const name = eq < 0 ? a : a.slice(0, eq);
    const value = eq < 0 ? argv[++i] : a.slice(eq + 1);
    if (name === '--repo' && validRepo(value)) opts.repo = value;
    else if (name === '--base' && validBase(value)) opts.base = value;
    else if (name === '--feature' && prNumber(value)) opts.feature = prNumber(value);
    else if (name === '--interval' && positive(value)) opts.interval = Number(value);
    else if (name === '--quiet-minutes' && positive(value)) opts.quietMinutes = Number(value);
    else return null;
  }
  return { opts, command: rest[0], args: rest.slice(1) };
}

async function main(argv) {
  const p = parseArgs(argv);
  if (p) {
    if (p.command === 'status' && !p.args.length) return status(p.opts);
    if (p.command === 'wait') return wait(p.opts, p.args);
    const n = p.args.length === 1 ? prNumber(p.args[0]) : null;
    if (p.command === 'why' && n !== null) return why(p.opts, n);
  }
  process.stderr.write(USAGE);
  return 2;
}

module.exports = { classify, prLine };

if (require.main === module) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; });
}
