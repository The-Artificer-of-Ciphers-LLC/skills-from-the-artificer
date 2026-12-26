#!/usr/bin/env node
'use strict';
/**
 * run-queue.cjs — walks every open PR for /review-open-prs, one fresh Claude Code session per PR.
 *
 *   node run-queue.cjs run [<PR> ...] [--dry-run] [--minutes <n>] [--fresh]
 *   node run-queue.cjs next | record <PR> <report file>   the same queue, when child sessions cannot start
 *   node run-queue.cjs base                               is the base branch red?
 *   node run-queue.cjs summary                            the last run's summary
 *   node run-queue.cjs status                             how far a run has got; safe while it is working
 *   node run-queue.cjs cleanup [--list]                   remove what a finished run left on this machine
 *
 * The loop is code so that the run cannot decide to stop early. Each PR is reviewed by
 * `claude -p "/review-open-prs <PR>"`: a main session whose prompt is the whole command, so nothing carries
 * over from the PR before it, and it can start the review subagents itself.
 *
 * This script only READS GitHub. Posting, labels, CI releases and merges happen inside the PR's session, through
 * its Bash tool, where the PreToolUse guards (evidence, merge authority) see them. Never merge from here.
 *
 * Exit codes: 0 finished, or paused by --minutes · 2 usage or setup · 3 the Claude account cannot continue ·
 * 4 child sessions cannot do the work here (use next/record). The last line of a run always starts with "RUN:", and of
 * a cleanup with "CLEANUP:" (exit 1 when something could not be removed). A cleanup that is refused ends like any other
 * refusal: "RUN: stopped" and exit 2.
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { execFileSync, spawn } = require('node:child_process');

const HOUR = 3600e3;

// -- Parameters: read from the command file, so they are set in one place ------------------------------------
const COMMAND_MD = path.join(__dirname, '..', 'review-open-prs.md');
const md = fs.readFileSync(COMMAND_MD, 'utf8');
function param(name) {
  const line = md.split('\n').find((l) => l.startsWith('- ') && l.includes(`\`${name}\` = `));
  const m = line && line.slice(line.indexOf(`\`${name}\` = `)).match(/^`[A-Z_]+` = ((?:`[^`]*`(?:, )?)+)/);
  if (!m) die(2, `parameter ${name} not found in ${COMMAND_MD}`);
  return [...m[1].matchAll(/`([^`]*)`/g)].map((x) => x[1]);
}
const REPO = param('REPO')[0];
const BASE = param('BASE')[0];
const OWNERS = param('OWNER_LOGINS').map((s) => s.toLowerCase());
const SKIP_DRAFTS = param('SKIP_DRAFTS')[0] === 'true';
const NUDGE_HOURS = param('NUDGE_HOURS').map(Number);
const CLOSE_DAYS = Number(param('CLOSE_DAYS')[0]);
const AUTONOMOUS = param('AUTONOMOUS')[0] === 'true';
const SESSION_MINUTES = Number(process.env.REVIEW_SESSION_MINUTES || param('SESSION_MINUTES')[0]);
const PERMISSION_MODE = param('PERMISSION_MODE')[0];
const [OWNER, NAME] = REPO.split('/');

const STATE_DIR = process.env.REVIEW_STATE_DIR || path.join(os.homedir(), '.claude', 'state', 'review-open-prs');

function die(code, msg) { console.log(`RUN: stopped — ${msg}`); process.exit(code); }

// -- GitHub, read only ---------------------------------------------------------------------------------------
function gh(args) {
  return execFileSync('gh', args, { encoding: 'utf8', timeout: 60e3, maxBuffer: 64e6, stdio: ['ignore', 'pipe', 'pipe'] });
}
const ghJson = (args) => JSON.parse(gh(args));
function pages(endpoint, key) {
  const all = [];
  for (let page = 1; page <= 50; page += 1) {
    const got = ghJson(['api', `${endpoint}${endpoint.includes('?') ? '&' : '?'}per_page=100&page=${page}`]);
    const rows = key ? got[key] : got;
    all.push(...rows);
    if (rows.length < 100) break;
  }
  return all;
}
const why = (err) => String((err && err.stderr) || (err && err.message) || err).trim().split('\n')[0].slice(0, 200);

function listOpen() {
  const rows = ghJson(['pr', 'list', '--repo', REPO, '--state', 'open', '--search', '-author:@me', '--limit', '1000',
    '--json', 'number,title,author,isDraft,headRefOid']);
  return rows
    .filter((p) => !(SKIP_DRAFTS && p.isDraft) && !OWNERS.includes(String(p.author && p.author.login).toLowerCase()))
    .sort((a, b) => a.number - b.number);
}

const PR_QUERY = `query($o:String!,$n:String!,$p:Int!){repository(owner:$o,name:$n){pullRequest(number:$p){
  state isDraft headRefOid title isInMergeQueue autoMergeRequest{enabledAt}
  timelineItems(last:1,itemTypes:[REMOVED_FROM_MERGE_QUEUE_EVENT]){nodes{... on RemovedFromMergeQueueEvent{reason createdAt}}}}}}`;
function live(number) {
  const pr = ghJson(['api', 'graphql', '-f', `query=${PR_QUERY}`, '-F', `o=${OWNER}`, '-F', `n=${NAME}`, '-F', `p=${number}`])
    .data.repository.pullRequest;
  if (!pr) throw new Error(`PR #${number} not found`);
  return pr;
}

const BAD = new Set(['failure', 'timed_out', 'startup_failure']);
function commitState(sha) {
  const newest = new Map();
  for (const c of pages(`repos/${REPO}/commits/${sha}/check-runs`, 'check_runs')) {
    const old = newest.get(c.name);
    if (!old || String(c.started_at || '') >= String(old.started_at || '')) newest.set(c.name, c);
  }
  const runs = [...newest.values()];
  const red = runs.filter((c) => c.status === 'completed' && BAD.has(c.conclusion)).map((c) => c.name);
  if (red.length) return { state: 'red', red };
  return { state: !runs.length ? 'none' : runs.some((c) => c.status !== 'completed') ? 'pending' : 'green', red };
}
/** Red when the newest base commit with a result is red. A commit still running does not clear an earlier red. */
function baseHealth() {
  const commits = ghJson(['api', `repos/${REPO}/commits?sha=${encodeURIComponent(BASE)}&per_page=5`]);
  for (const c of commits) {
    const s = commitState(c.sha);
    if (s.state === 'red' || s.state === 'green') return { ...s, sha: c.sha };
  }
  return { state: 'pending', red: [], sha: commits[0] && commits[0].sha };
}
/** Still running, so there is nothing to read yet. Runs held for approval need a session: §9 releases them. */
function ciRunning(sha) {
  const runs = pages(`repos/${REPO}/actions/runs?head_sha=${sha}`, 'workflow_runs');
  if (runs.some((r) => r.status === 'action_required' || r.conclusion === 'action_required')) return false;
  return runs.some((r) => r.status !== 'completed') || commitState(sha).state === 'pending';
}

function readLedger(comments) {
  const mine = comments.filter((c) => OWNERS.includes(String(c.user && c.user.login).toLowerCase())
    && String(c.body).includes('<!-- warden-ledger v1'));
  const m = mine.length && String(mine[mine.length - 1].body).match(/<!-- warden-ledger v1\s*([\s\S]*?)-->/);
  try { return m ? JSON.parse(m[1]) : null; } catch { return null; }
}

/**
 * Step 2 of the command, for the outcomes that need no judgement. Returns a result to record, or null when the PR
 * needs a session. Anything unexpected needs a session: this may only skip what is provably unchanged.
 */
function settled(item, startedAt) {
  const pr = live(item.number);
  item.title = pr.title;
  item.head = pr.headRefOid;
  if (pr.state === 'MERGED') return { outcome: item.outcome || 'skipped', merge: 'merged' };
  if (pr.state !== 'OPEN') return { outcome: 'skipped', note: 'closed since the run started' };
  if (pr.isDraft && SKIP_DRAFTS) return { outcome: 'skipped', note: 'draft' };

  const comments = pages(`repos/${REPO}/issues/${item.number}/comments`);
  const led = readLedger(comments);
  if (!led || led.lastReviewedSha !== pr.headRefOid || !led.reviewedAt) return null;
  const since = Date.parse(led.reviewedAt);
  const seen = Math.max(since, Date.parse(led.seenAt) || 0);
  const theirs = (rows, at) => rows.some((r) => !OWNERS.includes(String(r.user && r.user.login).toLowerCase())
    && Date.parse(at(r)) > seen);
  if (theirs(comments, (r) => r.updated_at || r.created_at)
    || theirs(pages(`repos/${REPO}/pulls/${item.number}/reviews`), (r) => r.submitted_at)
    || theirs(pages(`repos/${REPO}/pulls/${item.number}/comments`), (r) => r.updated_at || r.created_at)) return null;

  // Reviewed earlier in this same run (interrupted, or a second look): keep that verdict, not "nothing new".
  const label = since >= Date.parse(startedAt) ? led.verdict : 'nothing-new';
  const kept = { findings: item.findings || countFindings(led), ci: led.ci };
  if (led.verdict === 'waiting-on-ci') {
    return ciRunning(pr.headRefOid) ? { ...kept, outcome: 'waiting-on-ci' } : null;
  }
  if (led.verdict === 'approved') {
    const m = led.merge || {};
    if (pr.isInMergeQueue || pr.autoMergeRequest) return { ...kept, outcome: label, merge: 'queued' };
    if (m.sha === pr.headRefOid && (m.state === 'ejected' || m.state === 'refused')) {
      return { ...kept, outcome: label, merge: `${m.state}: ${m.reason || 'see the ledger'}` };
    }
    if (ciRunning(pr.headRefOid)) return { ...kept, outcome: label, merge: 'held: CI is running again' };
    const base = baseHealth();
    if (base.state === 'red') return { ...kept, outcome: label, merge: `held: ${BASE} is red (${base.red.join(', ')})` };
    return null; // merge it, or find out why the queue dropped it
  }
  if (led.verdict !== 'changes-requested') return null; // "commented" in an older ledger is not a verdict: give it one
  const clock = staleClock(since, led.nudges);
  if (clock === 'nudge' || (clock === 'close' && AUTONOMOUS)) return null;
  return { ...kept, outcome: label, questions: clock === 'close'
    ? `Close #${item.number} as stale? No author activity for ${CLOSE_DAYS} days after the first nudge. https://github.com/${REPO}/pull/${item.number}` : undefined };
}
/**
 * §1.8 for a PR awaiting its author: 'nudge', 'close' or 'wait'. The close counts from the first nudge, never from the
 * review, so nobody is closed unwarned; a late first nudge does not bring the second one forward.
 */
function staleClock(since, nudges) {
  const hoursFrom = (t) => (Date.now() - t) / HOUR;
  const sent = (nudges || []).map(Date.parse).filter((t) => t > since).sort((a, b) => a - b);
  if (sent.length && hoursFrom(sent[0]) >= CLOSE_DAYS * 24) return 'close';
  const mark = NUDGE_HOURS[sent.length];
  if (mark === undefined || hoursFrom(since) < mark) return 'wait';
  return !sent.length || hoursFrom(sent[sent.length - 1]) >= mark - NUDGE_HOURS[sent.length - 1] ? 'nudge' : 'wait';
}
function countFindings(led) {
  const open = (led.findings || []).filter((f) => f.status === 'open');
  return ['blocker', 'major', 'minor', 'nit'].map((s) => `${s} ${open.filter((f) => f.severity === s).length}`).join(' · ');
}

// -- State ---------------------------------------------------------------------------------------------------
let dry = false;
const stateFile = () => path.join(STATE_DIR, `${OWNER}-${NAME}${dry ? '.dry-run' : ''}.json`);
function load() { try { return JSON.parse(fs.readFileSync(stateFile(), 'utf8')); } catch { return null; } }
function save(st) {
  fs.mkdirSync(STATE_DIR, { recursive: true });
  const tmp = `${stateFile()}.${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(st, null, 2));
  fs.renameSync(tmp, stateFile());
}
function lock() {
  fs.mkdirSync(STATE_DIR, { recursive: true });
  const file = `${stateFile()}.lock`;
  for (let i = 0; i < 2; i += 1) {
    try { fs.writeFileSync(file, String(process.pid), { flag: 'wx' }); process.on('exit', () => fs.rmSync(file, { force: true })); return; } catch { /* held */ }
    let alive = true;
    try { process.kill(Number(fs.readFileSync(file, 'utf8')), 0); } catch (e) { alive = e.code === 'EPERM'; }
    if (alive) break;
    fs.rmSync(file, { force: true });
  }
  die(2, 'another run is already working through this queue');
}

/** Continue an unfinished run from the last 24 hours, or start one. New PRs join; a PR with a new head is done again. */
function open(only, fresh) {
  const scope = only.length ? only.join(',') : 'all';
  let prs = listOpen();
  if (only.length) {
    const missing = only.filter((n) => !prs.some((p) => p.number === n));
    if (missing.length) console.log(`not reviewable (closed, draft or your own): ${missing.map((n) => `#${n}`).join(', ')}`);
    prs = prs.filter((p) => only.includes(p.number));
  }
  let st = load();
  const resume = st && !fresh && !st.finishedAt && st.scope === scope && Date.now() - Date.parse(st.startedAt) < 24 * HOUR;
  // What an earlier run left behind stays on the list until a cleanup removes it.
  if (!resume) st = { scope, startedAt: new Date().toISOString(), finishedAt: null, secondLook: false, items: [], artifacts: artifactsOf(st) };
  for (const p of prs) {
    const it = st.items.find((x) => x.number === p.number);
    if (!it) st.items.push({ number: p.number, title: p.title, head: p.headRefOid, status: 'pending', tries: 0 });
    else if (it.head !== p.headRefOid) Object.assign(it, { status: 'pending', head: p.headRefOid, looked: false, tries: 0 });
  }
  for (const it of st.items) if (it.status === 'running') it.status = 'pending';
  if (st.items.some((x) => x.status === 'pending' && !x.looked)) st.secondLook = false;
  save(st);
  console.log(`${resume ? 'Continuing the unfinished run' : 'New run'}: ${st.items.length} open PRs, ${st.items.filter((i) => i.status === 'pending').length} to do.`);
  return st;
}

const wantsAnotherLook = (it) => it.outcome === 'waiting-on-ci' || it.outcome === 'failed' || /^(queued|held)/.test(it.merge || '');

/** The next PR that needs a session. Settled ones are recorded on the way. Null when the run is over. */
function pick(st) {
  for (;;) {
    const it = st.items.find((x) => x.status === 'pending');
    if (!it) {
      if (st.secondLook || dry) return null;
      // One more look, not a wait: CI may have finished, the queue may have merged or dropped a PR, the base may be green again.
      st.secondLook = true;
      for (const x of st.items) if (wantsAnotherLook(x)) { x.status = 'pending'; x.looked = true; x.tries = 0; }
      save(st);
      continue;
    }
    if (it.tries >= 2) { finish(st, it, { outcome: 'failed', note: 'interrupted twice while this PR was being reviewed' }); continue; }
    let res = null;
    try { res = settled(it, st.startedAt); } catch (err) { console.log(`#${it.number}: could not read its state (${why(err)}); a session will`); }
    if (res) { finish(st, it, res); continue; }
    it.status = 'running';
    it.since = new Date().toISOString();
    it.tries += 1;
    save(st);
    return it;
  }
}
function finish(st, it, res) {
  Object.assign(it, { merge: undefined, note: undefined, questions: undefined }, res, { status: 'done', doneAt: new Date().toISOString() });
  for (const a of st.artifacts || []) if (a.pr === it.number) a.outcome = it.outcome;
  save(st);
  const done = st.items.filter((x) => x.status === 'done').length;
  console.log(`[${done}/${st.items.length}] ${line(it)}`);
}
const line = (it) => `#${it.number} ${it.title} — ${it.outcome}${it.merge && it.merge !== 'none' ? ` · merge ${it.merge}` : ''}`
  + `${it.findings ? ` · ${it.findings}` : ''}${it.note ? ` · ${it.note}` : ''}`;

// -- One PR's result block (step 7 of the command) -----------------------------------------------------------
const OUTCOMES = new Set(['approved', 'changes-requested', 'waiting-on-ci', 'blocked', 'nothing-new', 'closed', 'skipped']);
function parseResult(text, number) {
  const at = text.lastIndexOf('\nOUTCOME:') + 1 || (text.startsWith('OUTCOME:') ? 0 : -1);
  if (at < 0) return null;
  const heads = [...text.slice(0, at).matchAll(/^\W*PR #(\d+)/gm)];
  if (heads.length && Number(heads[heads.length - 1][1]) !== number) return null;
  const block = text.slice(at);
  const field = (k) => (block.match(new RegExp(`^${k}:[ \\t]*(.*)$`, 'm')) || [])[1];
  const outcome = (field('OUTCOME') || '').trim().split(/\s/)[0];
  if (!OUTCOMES.has(outcome)) return null;
  const q = (block.match(/^QUESTIONS FOR @[\w-]+:[ \t]*([\s\S]*?)(?=^REPORT:|(?![\s\S]))/m) || [])[1];
  return {
    outcome,
    findings: field('FINDINGS'),
    ci: field('CI'),
    merge: field('MERGE') || 'none',
    questions: q && !/^none\b/i.test(q.trim()) ? q.trim() : undefined,
    report: field('REPORT'),
  };
}

// -- Child sessions ------------------------------------------------------------------------------------------
const ACCOUNT = /no_credential|authentication|oauth|account_on_hold|billing|rate_limit|not logged in|\/login|usage limit|limit reached/i;
let child = null;
function session(number, id) {
  const args = ['-p', `/review-open-prs ${number}${dry ? ' --dry-run' : ''}`, '--output-format', 'json'];
  if (PERMISSION_MODE !== 'settings') args.push('--permission-mode', PERMISSION_MODE);
  args.push('--session-id', id); // chosen here, so a session that crashes or is killed is still on record
  const env = { ...process.env, REVIEW_OPEN_PRS_CHILD: '1' };
  delete env.ANTHROPIC_API_KEY; // hard rule 7: the maintainer's own login, never a key
  // By default `claude -p` drops background subagents after 10 idle minutes and still exits 0. SESSION_MINUTES is the limit here.
  env.CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS = env.CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS || '0';
  return new Promise((resolve) => {
    let out = '';
    let err = '';
    let timedOut = false;
    child = spawn('claude', args, { env, stdio: ['ignore', 'pipe', 'pipe'] });
    const timer = setTimeout(() => {
      timedOut = true;
      const dying = child;
      dying.kill('SIGTERM');
      setTimeout(() => dying.kill('SIGKILL'), 15e3).unref();
    }, SESSION_MINUTES * 60e3);
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    const end = (extra) => { clearTimeout(timer); child = null; resolve({ out, err, timedOut, ...extra }); };
    child.on('error', (e) => end({ startError: e.message }));
    child.on('close', (code) => end({ code }));
  });
}

const PROJECTS_DIR = process.env.REVIEW_PROJECTS_DIR || path.join(os.homedir(), '.claude', 'projects');
/** What the session's transcripts, its subagents' too, say came back from each refused call. Unreadable means unknown. */
function refusals(id, ids) {
  const said = new Map();
  const list = (dir) => { try { return fs.readdirSync(dir); } catch { return []; } };
  const read = (file) => {
    let body = '';
    try { body = fs.readFileSync(file, 'utf8'); } catch { return; }
    for (const line of body.split('\n')) {
      if (!line.includes('tool_result')) continue;
      try {
        for (const b of JSON.parse(line).message.content) {
          if (b.type !== 'tool_result' || !ids.has(b.tool_use_id)) continue;
          said.set(b.tool_use_id, Array.isArray(b.content) ? b.content.map((c) => c.text || '').join('\n') : String(b.content));
        }
      } catch { /* half-written, or not a message */ }
    }
  };
  // The project folder is named after the session's cwd: look in each for this session rather than guess the name.
  for (const project of list(PROJECTS_DIR)) {
    const base = path.join(PROJECTS_DIR, project, id);
    read(`${base}.jsonl`);
    for (const f of list(path.join(base, 'subagents'))) if (f.endsWith('.jsonl')) read(path.join(base, 'subagents', f));
  }
  return said;
}
/** Why a call was refused, short enough for the note. */
function shortReason(message) {
  const auto = message.match(/denied by the Claude Code auto mode classifier\. Reason: \[([^\]\n]+)\]/);
  return (auto ? `auto mode: ${auto[1]}` : message.trim().split('\n')[0]).slice(0, 80);
}

/** { result } to record, or { stop: exit code, reason } when the next PR would fail the same way. */
function judge(ran, number, id) {
  if (ran.startError) return { stop: 4, reason: `could not start claude: ${ran.startError}` };
  let json = null;
  try { json = JSON.parse(ran.out); } catch { /* crashed or killed */ }
  const text = json ? [...(json.earlier_results || []), json.result || ''].join('\n') : '';
  fs.writeFileSync(path.join(STATE_DIR, `pr-${number}.log`), `${text || ran.out}\n${ran.err}`);
  // permission_denials also lists calls a PreToolUse hook redirected. Those are not missing permissions.
  const entries = (json && json.permission_denials) || [];
  const said = entries.length ? refusals(id, new Set(entries.map((d) => d.tool_use_id))) : new Map();
  const denied = [...new Set(entries.flatMap((d) => {
    const message = said.get(d.tool_use_id) || '';
    if (message.startsWith('PreToolUse:') && message.includes('hook error:')) return [];
    const cmd = d.tool_input && d.tool_input.command;
    const call = cmd ? `${d.tool_name}: ${String(cmd).split('\n')[0].slice(0, 80)}` : d.tool_name;
    return [message.trim() ? `${call} (${shortReason(message)})` : call];
  }))];
  const result = parseResult(text, number);
  if (result) return { result, denied };
  const apiError = json && json.is_error && `${json.api_error || ''} ${json.result || ''}`.trim();
  if (apiError && ACCOUNT.test(apiError)) return { stop: 3, reason: apiError.slice(0, 200) };
  const note = ran.timedOut ? `no result after ${SESSION_MINUTES} minutes`
    : apiError || `the session ended without a result (exit ${ran.code})`;
  return { result: { outcome: 'failed', note: `${note}; log: ${path.join(STATE_DIR, `pr-${number}.log`)}` }, denied };
}

// -- What a run leaves on this machine -----------------------------------------------------------------------
// Each thing is written down when it appears, so cleanup removes what this script's sessions made and never has to guess
// from a name or an age. An artifact is { pr, outcome } plus one of:
//   scratch  a child session's own scratchpad: all of it goes
//   files    a scratchpad that also holds other work: only the entries named after the PR go
//   session  a child session's id: its task-output folder goes. Its transcript is the audit trail and stays.
const SCRATCH_ROOT = process.env.REVIEW_SCRATCH_ROOT || path.join(real('/tmp'), `claude-${process.getuid ? process.getuid() : ''}`);
const UNFINISHED = /^(blocked|failed)$/;
function real(p) { try { return fs.realpathSync(p); } catch { return path.resolve(p); } }
const isScratch = (dir) => path.basename(dir) === 'scratchpad' && real(dir).startsWith(`${real(SCRATCH_ROOT)}${path.sep}`);
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
function worktrees() {
  return git('worktree', 'list', '--porcelain').split('\n\n').filter((b) => b.trim()).map((b) => ({
    path: b.match(/^worktree (.*)$/m)[1], detached: /^detached$/m.test(b), locked: /^locked/m.test(b),
  }));
}
/** The recorded artifacts, plus the reports of items that an older version of this script recorded without any. */
function artifactsOf(st) {
  if (!st) return [];
  const known = st.artifacts || [];
  return [...known, ...st.items.filter((i) => i.report && !known.some((a) => a.pr === i.number))
    .map((i) => ({ pr: i.number, outcome: i.outcome, files: path.dirname(i.report) }))];
}
function remember(st, it, artifact) {
  st.artifacts = st.artifacts || [];
  const same = (a) => a.pr === it.number && ['scratch', 'files', 'session'].every((k) => a[k] === artifact[k]);
  if (!st.artifacts.some(same)) st.artifacts.push({ pr: it.number, outcome: it.outcome, ...artifact });
}
/** Call before a child session starts, and call what it returns when the session is over, however it ended. */
function watchLeftovers(st, it, id) {
  const started = Date.now();
  const before = new Set(worktrees().map((w) => w.path));
  remember(st, it, { session: id });
  save(st);
  return (result) => {
    const dirs = worktrees().filter((w) => !before.has(w.path) && path.basename(w.path) === `wt-${it.number}`).map((w) => path.dirname(w.path));
    if (result && result.report) dirs.push(path.dirname(result.report));
    for (const dir of new Set(dirs.filter((d) => isScratch(d) && fs.existsSync(d)).map(real))) {
      // Older than the session means it belongs to another one, which may still be using it.
      remember(st, it, fs.statSync(dir).birthtimeMs >= started - 5e3 ? { scratch: dir } : { files: dir });
    }
    save(st);
  };
}
/** Removes everything a finished run left, except the working files of PRs that still need them. */
function cleanup(st, list) {
  if (process.env.REVIEW_OPEN_PRS_CHILD) die(2, 'this session reviews one PR; the queue session cleans up');
  requireCheckout();
  lock();
  if (!st) { console.log('CLEANUP: done — no run recorded, nothing to remove'); return; }
  if (!st.finishedAt) die(2, 'the run is not finished, so its files are still needed; finish it first');
  const artifacts = artifactsOf(st);
  const prs = [...new Set([...st.items.map((i) => i.number), ...artifacts.map((a) => a.pr)])].sort((a, b) => a - b);
  const removed = [];
  const failures = [];
  const drop = (label, fn) => {
    if (!list) { try { fn(); } catch (err) { failures.push(`${label} (${why(err)})`); return; } }
    removed.push(label);
    console.log(`${list ? 'would remove' : 'removed'}  ${label}`);
  };
  const going = new Set(); // worktrees --list would remove
  const held = new Set();
  /** False when the folder stays because a registered worktree is still in it. Call only once `remaining` is read. */
  const dropPath = (p) => {
    if (!fs.existsSync(p)) return true;
    const dir = real(p);
    const w = remaining.find((x) => real(x.path) === dir || real(x.path).startsWith(`${dir}${path.sep}`));
    if (w) {
      held.add(p);
      console.log(`kept  ${p}: it holds the worktree ${w.path}`);
      return false;
    }
    drop(p, () => fs.rmSync(p, { recursive: true, force: true }));
    return true;
  };
  const dropEmpty = (dir) => { if (!list) { try { fs.rmdirSync(dir); } catch { /* not empty, or already gone */ } } };

  const kept = new Map();
  for (const pr of prs) {
    const it = st.items.find((i) => i.number === pr);
    const outcome = it ? it.outcome : (artifacts.find((a) => a.pr === pr) || {}).outcome;
    if (!UNFINISHED.test(outcome || '')) continue;
    let open = true; // unreadable: keep
    try { open = live(pr).state === 'OPEN'; } catch { /* keep */ }
    if (open) kept.set(pr, outcome);
  }

  // Worktrees and refs go for every PR: they hold a contributor's commit, which GitHub has.
  const dirs = new Set(artifacts.map((a) => a.scratch || a.files).filter(Boolean).map(real));
  for (const w of worktrees()) {
    const [, kind, n] = path.basename(w.path).match(/^(wt|regen)-(\d+)$/) || [];
    if (!kind || !prs.includes(Number(n)) || !w.detached || w.locked) continue;
    const parent = real(path.dirname(w.path));
    if (kind === 'wt' ? !dirs.has(parent) : !parent.endsWith(path.join('.claude', 'worktrees'))) continue;
    if (list) going.add(w.path);
    drop(`worktree ${w.path}`, () => git('worktree', 'remove', '--force', w.path));
  }
  if (!list) git('worktree', 'prune');
  const remaining = worktrees().filter((w) => !going.has(w.path));
  const refs = new Set(git('for-each-ref', '--format=%(refname)', 'refs/review').split('\n'));
  for (const pr of prs) if (refs.has(`refs/review/${pr}`)) drop(`refs/review/${pr}`, () => git('update-ref', '-d', `refs/review/${pr}`));

  const unfinished = new Set(); // artifacts with a folder that stayed, for the next cleanup
  for (const a of artifacts) {
    if (kept.has(a.pr)) continue;
    const take = (p) => { if (!dropPath(p)) unfinished.add(a); };
    if (a.scratch && isScratch(a.scratch)) { take(a.scratch); dropEmpty(path.dirname(a.scratch)); }
    if (a.files && isScratch(a.files) && fs.existsSync(a.files)) {
      const mine = new RegExp(`^(wt|pr|review)-${a.pr}(\\D.*)?$`);
      for (const f of fs.readdirSync(a.files)) if (mine.test(f)) take(path.join(a.files, f));
    }
    if (a.session && fs.existsSync(SCRATCH_ROOT)) {
      for (const slug of fs.readdirSync(SCRATCH_ROOT)) if (slug.startsWith('-')) take(path.join(SCRATCH_ROOT, slug, a.session));
    }
  }
  for (const pr of prs) if (!kept.has(pr)) dropPath(path.join(STATE_DIR, `pr-${pr}.log`));
  for (const [pr, outcome] of kept) console.log(`kept  working files of #${pr}: ${outcome}, still open`);

  if (!list) {
    // The summary must not point at reports that are gone. After a failed removal everything stays on the list for next time.
    st.artifacts = failures.length ? artifacts : artifacts.filter((a) => kept.has(a.pr) || unfinished.has(a));
    for (const it of st.items) if (it.report && !kept.has(it.number) && !fs.existsSync(it.report)) it.report = undefined;
    save(st);
    writeSummary(st);
  }
  for (const f of failures) console.log(`FAILED  ${f}`);
  console.log(`CLEANUP: ${list ? 'list only' : failures.length ? 'partial' : 'done'} — ${removed.length} ${list ? 'to remove' : 'removed'}, `
    + `${kept.size} PRs kept${held.size ? `, ${held.size} folders kept` : ''}, ${failures.length} failed`);
  if (failures.length) process.exitCode = 1;
}

// -- Summary -------------------------------------------------------------------------------------------------
const GROUPS = [
  ['Merged', (i) => i.merge === 'merged'],
  ['In the merge queue', (i) => /^queued/.test(i.merge || '')],
  ['Approved, not merged', (i) => /^(held|refused|ejected)/.test(i.merge || '')],
  ['Changes requested', (i) => i.outcome === 'changes-requested'],
  ['Waiting on CI', (i) => i.outcome === 'waiting-on-ci'],
  ['Blocked or failed', (i) => i.outcome === 'blocked' || i.outcome === 'failed'],
  ['Nothing new', (i) => i.outcome === 'nothing-new'],
  ['Other', () => true],
];
/** [name, items] for each group that has any; a finished item is in the first group that matches it. */
function grouped(st) {
  let rest = st.items.filter((i) => i.status === 'done');
  return GROUPS.map(([name, test]) => {
    const rows = rest.filter(test);
    rest = rest.filter((i) => !test(i));
    return [name, rows];
  }).filter(([, rows]) => rows.length);
}
function summary(st) {
  const out = [`# Review run ${st.startedAt}`, '', `${st.items.filter((i) => i.status === 'done').length} of ${st.items.length} PRs handled.`];
  for (const [name, rows] of grouped(st)) {
    out.push('', `## ${name} (${rows.length})`, ...rows.map((i) => `- ${line(i)}${i.report ? ` · ${i.report}` : ''}`));
  }
  const left = st.items.filter((i) => i.status !== 'done');
  if (left.length) out.push('', `## Not reached yet (${left.length})`, ...left.map((i) => `- #${i.number} ${i.title}`));
  const asks = st.items.filter((i) => i.questions);
  if (asks.length) out.push('', '## Questions', ...asks.map((i) => `- #${i.number}: ${i.questions.replace(/\n+/g, '\n  ')}`));
  return `${out.join('\n')}\n`;
}
function status(st) {
  const minutes = (t) => Math.round((Date.now() - Date.parse(t)) / 60e3);
  const done = st.items.filter((i) => i.status === 'done');
  const now = st.items.find((i) => i.status === 'running');
  const last = done.filter((i) => i.doneAt && minutes(i.doneAt) <= 30);
  return [
    `${done.length} of ${st.items.length} PRs finished${st.finishedAt ? '; the run is over' : ''}.`,
    grouped(st).map(([name, rows]) => `${name}: ${rows.length}`).join(' · '),
    now ? `Reviewing #${now.number} ${now.title}${now.since ? `, for ${minutes(now.since)} minutes` : ''}.` : '',
    last.length ? `Finished in the last 30 minutes:\n${last.map((i) => `- ${line(i)}`).join('\n')}` : '',
  ].filter(Boolean).join('\n');
}
function writeSummary(st) {
  const file = path.join(STATE_DIR, `summary${dry ? '-dry-run' : ''}.md`);
  fs.writeFileSync(file, summary(st));
  return file;
}
function close(st, code, verdict) {
  const file = writeSummary(st);
  console.log(`\n${summary(st)}\nSUMMARY: ${file}\nRUN: ${verdict}`);
  process.exitCode = code;
}

function requireCheckout() {
  let remotes = '';
  try { remotes = execFileSync('git', ['remote', '-v'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { /* not a repo */ }
  if (!new RegExp(`[:/]${OWNER}/${NAME}(\\.git)?/?\\s`, 'i').test(remotes)) {
    die(2, `start this from a checkout of ${REPO}: its hooks and its merge guard only work there`);
  }
}

async function run(only, { minutes, fresh }) {
  if (process.env.REVIEW_OPEN_PRS_CHILD) die(2, 'this session reviews one PR; it does not run the queue');
  requireCheckout();
  lock();
  let st;
  try { st = open(only, fresh); } catch (err) { die(2, `could not list the open PRs: ${why(err)}`); }
  let current = null;
  let leftovers = null;
  for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) {
    process.on(sig, () => {
      if (child) child.kill('SIGTERM');
      if (current) { current.status = 'pending'; save(st); }
      if (leftovers) { try { leftovers(); } catch { /* the run matters more */ } }
      console.log('RUN: interrupted — run it again to carry on');
      process.exit(143);
    });
  }
  const until = minutes ? Date.now() + minutes * 60e3 : Infinity;
  let deniedInARow = [];
  let reviewed = 0; // always at least one, so a pause can never stall the queue
  for (;;) {
    if (reviewed && Date.now() >= until && st.items.some((i) => i.status === 'pending')) {
      return close(st, 0, `more — ${st.items.filter((i) => i.status === 'pending').length} PRs left, run it again now`);
    }
    current = pick(st);
    if (!current) break;
    console.log(`#${current.number} ${current.title}: reviewing`);
    const id = randomUUID();
    leftovers = watchLeftovers(st, current, id);
    const ran = await session(current.number, id);
    const { result, stop, reason, denied = [] } = judge(ran, current.number, id);
    leftovers(result);
    leftovers = null;
    if (stop) {
      Object.assign(current, { status: 'pending', tries: current.tries - 1 });
      save(st);
      return close(st, stop, `stopped — ${reason}. ${stop === 4 ? 'Carry on with next/record.' : 'Run it again once that is fixed; finished PRs are kept.'}`);
    }
    finish(st, current, denied.length && /blocked|failed/.test(result.outcome)
      ? { ...result, note: [result.note, `denied: ${denied.join('; ')}`].filter(Boolean).join(' · ') } : result);
    reviewed += 1;
    // The same missing permission would block every PR after this one too.
    deniedInARow = denied.length && /blocked|failed/.test(result.outcome) ? [...deniedInARow, current] : [];
    if (deniedInARow.length === 2) {
      for (const it of deniedInARow) Object.assign(it, { status: 'pending', outcome: undefined, tries: 0 });
      save(st);
      return close(st, 4, `stopped — child sessions are missing permissions (${denied.join('; ')}). Carry on with next/record.`);
    }
    current = null;
  }
  st.finishedAt = new Date().toISOString();
  save(st);
  return close(st, 0, 'done');
}

// -- Entry ---------------------------------------------------------------------------------------------------
async function main() {
  const argv = process.argv.slice(2);
  const cmd = argv.shift() || 'run';
  const take = (flag) => { const i = argv.indexOf(flag); if (i < 0) return false; argv.splice(i, 1); return true; };
  dry = take('--dry-run');
  const fresh = take('--fresh');
  let minutes = 0;
  const m = argv.indexOf('--minutes');
  if (m >= 0) { minutes = Number(argv[m + 1]); argv.splice(m, 2); if (!(minutes > 0)) die(2, '--minutes needs a number'); }
  const isPr = (a) => /^#?\d+$/.test(a);

  if (cmd === 'run') {
    if (!argv.every(isPr)) die(2, `not a PR number: ${argv.filter((a) => !isPr(a)).join(' ')}`);
    return run([...new Set(argv.map((a) => Number(a.replace('#', ''))))].sort((a, b) => a - b), { minutes, fresh });
  }
  if (cmd === 'base') {
    const b = baseHealth();
    console.log(`BASE: ${b.state} ${BASE}@${String(b.sha).slice(0, 10)}${b.red.length ? ` — ${b.red.join(', ')}` : ''}`);
    return undefined;
  }
  const st = load();
  if (cmd === 'summary') { console.log(st ? summary(st) : 'no run recorded'); return undefined; }
  if (cmd === 'status') { console.log(st ? status(st) : 'no run recorded'); return undefined; }
  if (cmd === 'cleanup') return cleanup(st, take('--list'));
  if (cmd === 'next') {
    requireCheckout();
    const cur = st && !st.finishedAt ? st : open([], false);
    for (const it of cur.items) if (it.status === 'running') it.status = 'pending';
    const it = pick(cur);
    if (it) { console.log(`NEXT: ${it.number}`); return undefined; }
    cur.finishedAt = new Date().toISOString();
    save(cur);
    return close(cur, 0, 'done');
  }
  if (cmd === 'record') {
    const it = st && st.items.find((x) => x.number === Number(argv[0]));
    if (!it) die(2, `PR ${argv[0]} is not in the current run`);
    const res = parseResult(fs.readFileSync(argv[1], 'utf8'), it.number);
    if (!res) die(2, `${argv[1]} has no result block for #${it.number} (step 7)`);
    if (res.report && isScratch(path.dirname(res.report))) remember(st, it, { files: path.dirname(res.report) });
    finish(st, it, res);
    if (st.finishedAt) writeSummary(st); // a blocked PR finished by hand after the run
    return undefined;
  }
  return die(2, `unknown command ${cmd}`);
}
main().catch((err) => die(2, why(err)));
