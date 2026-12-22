#!/usr/bin/env node
'use strict';
/*
 * gsd-test-merged-cleanup: remove gsd-test run data once its PR is merged.
 *
 * Owner instruction 2026-12-12: "Create a new hook that when a pr is accepted
 * all gsd-test data like we deleted is removed automatically."
 *
 * gsd-verify-and-record.cjs writes run-index/<run-id>.json for every run dir it
 * sees (run id, head, branch, repo, recorded_at, outcome, dump). This hook
 * (SessionStart and Stop, mode `trigger`) detaches a `sweep`, which asks GitHub
 * for merged PRs per repo+branch and deletes the runs, index records and
 * wrapper-failure dumps recorded at or before the last merge.
 *
 * Owner instruction 2026-12-12 (which cleanups run automatically): "Merged-PR
 * worktrees, gh run-log zips > 7 days, Failure dumps of merged PRs, Loose-object
 * git gc".
 *
 * Duties of `sweep`, in order, each isolated so one failure never stops the rest:
 *   1. merged-run cleanup (runs, index records, dumps of merged PRs)
 *   2. mergedWorktrees: remove .claude/worktrees/* of merged PRs, only when HEAD
 *      is the merged head or its ancestor, the tree is clean (node_modules aside),
 *      it is not locked, it was added before the merge and no process has its cwd
 *      inside
 *   3. ghRunLogs: delete ~/.cache/gh run-log-*.zip older than 7 days
 *   4. oldFailureDumps: delete wrapper-failures/*.log older than 7 days that no
 *      run-index record names
 *   5. gitGcAuto: `git gc --auto` when count-objects `count` exceeds 6700
 *
 * Fail closed: any gh error, non-zero status or JSON parse failure keeps
 * everything. Malformed index records are skipped and never deleted. Runs with
 * no index record (made before this hook existed) are never touched. A record
 * newer than the last merge is kept, so a reused branch name cannot lose a new
 * PR's runs.
 *
 * Scope: only a gsd-core checkout. GSD_CLEANUP_REPO_ROOT names one outright;
 * otherwise it is the main checkout behind the current directory, or behind this
 * file when it is installed in <gsd-core>/.claude/hooks/, and only if one of its
 * remotes is gsd-core. With no such checkout `sweep` deletes and writes nothing.
 *
 * Usage: gsd-test-merged-cleanup.cjs [trigger|sweep] [--force] [--dry-run]
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const BRANCH_RE = /^[A-Za-z0-9._/-]+$/;
const REPO_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const RATE_LIMIT_MS = 10 * 60 * 1000;

function stateDir() {
  return process.env.GSD_TEST_STATE_DIR || path.join(os.homedir(), '.local', 'state', 'gsd-test');
}

function log(line) {
  try {
    const dir = stateDir();
    fs.mkdirSync(dir, { recursive: true });
    fs.appendFileSync(path.join(dir, 'merged-cleanup.log'), `${new Date().toISOString()} ${line}\n`);
  } catch { /* logging is best effort */ }
}

function readRecords(dir = stateDir()) {
  const indexDir = path.join(dir, 'run-index');
  let names;
  try { names = fs.readdirSync(indexDir); } catch { return []; }
  const out = [];
  for (const name of names) {
    if (!name.endsWith('.json')) continue;
    try {
      const rec = JSON.parse(fs.readFileSync(path.join(indexDir, name), 'utf8'));
      if (!rec || typeof rec !== 'object') continue;
      const stem = name.slice(0, -'.json'.length);
      if (typeof rec.run_id !== 'string' || !UUID_RE.test(rec.run_id) || rec.run_id !== stem) continue;
      if (typeof rec.branch !== 'string' || !BRANCH_RE.test(rec.branch) || rec.branch === 'HEAD') continue;
      if (typeof rec.repo !== 'string' || !REPO_RE.test(rec.repo)) continue;
      const t = Date.parse(rec.recorded_at);
      if (typeof rec.recorded_at !== 'string' || Number.isNaN(t)) continue;
      out.push({ ...rec, _t: t });
    } catch { /* malformed: skip silently, never delete */ }
  }
  return out;
}

function removeRun(dir, rec) {
  const id = rec.run_id;
  if (typeof id !== 'string' || !UUID_RE.test(id)) return;
  fs.rmSync(path.join(dir, 'runs', id), { recursive: true, force: true });
  fs.rmSync(path.join(dir, 'run-index', `${id}.json`), { force: true });
  if (typeof rec.dump === 'string' && rec.dump.endsWith('.log')) {
    const failuresDir = path.resolve(dir, 'wrapper-failures');
    if (path.dirname(path.resolve(rec.dump)) === failuresDir) {
      fs.rmSync(path.resolve(rec.dump), { force: true });
    }
  }
}

function mergedPrs(repo, branch) {
  const r = spawnSync(
    'gh',
    ['pr', 'list', '--repo', repo, '--head', branch, '--state', 'merged', '--json', 'number,mergedAt,headRefOid', '--limit', '20'],
    {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, GH_PROMPT_DISABLED: '1', GIT_TERMINAL_PROMPT: '0', NO_COLOR: '1' },
    },
  );
  if (r.error || r.status !== 0) {
    throw new Error(`gh failed status=${r.status} ${r.error ? r.error.message : String(r.stderr || '').trim()}`);
  }
  const arr = JSON.parse(r.stdout);
  if (!Array.isArray(arr)) throw new Error('gh output is not an array');
  return arr
    .map((p) => ({ number: p.number, t: Date.parse(p.mergedAt), oid: typeof p.headRefOid === 'string' ? p.headRefOid : '' }))
    .filter((p) => !Number.isNaN(p.t));
}

const DAY_MS = 24 * 60 * 60 * 1000;
const OID_RE = /^[0-9a-f]{40}$/;
const GC_AUTO_THRESHOLD = 6700;

// Same test as the sibling guards: is one of the remotes [owner]/gsd-core?
const GSD_CORE_REMOTE_RE = /[:/]gsd-core(\.git)?\/?\s/i;

// The main checkout that `dir` belongs to (also from inside a linked worktree), or null.
function mainCheckout(dir) {
  const r = git(dir, ['rev-parse', '--git-common-dir']);
  if (!r.ok) return null;
  const common = path.resolve(dir, r.out.trim());
  return path.basename(common) === '.git' ? path.dirname(common) : null;
}

// The gsd-core checkout to clean, or null when there is none: then nothing is touched.
function repoRootDir() {
  if (process.env.GSD_CLEANUP_REPO_ROOT) return process.env.GSD_CLEANUP_REPO_ROOT;
  for (const dir of [process.cwd(), __dirname]) {
    const root = mainCheckout(dir);
    if (root && GSD_CORE_REMOTE_RE.test(git(root, ['remote', '-v']).out)) return root;
  }
  return null;
}

function ghRepoName() {
  return process.env.GSD_CLEANUP_GH_REPO || 'open-gsd/gsd-core';
}

// Report one action: logged always, echoed to stdout under --dry-run.
function note(dryRun, line) {
  log(line);
  if (dryRun) process.stdout.write(`${line}\n`);
}

function git(root, args) {
  const r = spawnSync('git', ['-C', root, '-c', 'credential.interactive=false', ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  });
  return { ok: !r.error && r.status === 0, status: r.status, out: String(r.stdout || ''), err: r.error ? r.error.message : String(r.stderr || '').trim() };
}

function parseWorktrees(porcelain) {
  const out = [];
  for (const block of porcelain.split('\n\n')) {
    const wt = {};
    for (const line of block.split('\n')) {
      if (line.startsWith('worktree ')) wt.path = line.slice('worktree '.length);
      else if (line.startsWith('HEAD ')) wt.head = line.slice('HEAD '.length);
      else if (line.startsWith('branch refs/heads/')) wt.branch = line.slice('branch refs/heads/'.length);
      else if (line === 'detached') wt.detached = true;
      else if (line === 'locked' || line.startsWith('locked ')) wt.locked = true;
    }
    if (wt.path) out.push(wt);
  }
  return out;
}

// Returns an array of cwd paths of visible processes, or null when lsof cannot run.
function processCwds() {
  const r = spawnSync('lsof', ['-d', 'cwd', '-Fn'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 });
  if (r.error || !r.stdout) return null;
  return r.stdout.split('\n').filter((l) => l.startsWith('n')).map((l) => l.slice(1));
}

// When the worktree was added (git writes this file once, then), or 0 when unknown.
function worktreeAddedAt(wtPath) {
  const r = git(wtPath, ['rev-parse', '--git-dir']);
  try { return fs.statSync(path.join(path.resolve(wtPath, r.out.trim()), 'commondir')).mtimeMs; } catch { return 0; }
}

function mergedWorktrees(repoRoot = repoRootDir(), { dryRun = false } = {}) {
  const res = { considered: 0, removed: 0, kept: 0 };
  if (!repoRoot) return res;
  const listed = git(repoRoot, ['worktree', 'list', '--porcelain']);
  if (!listed.ok) throw new Error(`worktree list failed: ${listed.err}`);
  let realRoot;
  try { realRoot = fs.realpathSync(repoRoot); } catch { realRoot = path.resolve(repoRoot); }
  const prefix = path.join(realRoot, '.claude', 'worktrees') + path.sep;
  const wts = parseWorktrees(listed.out).filter((w) => {
    let p = w.path;
    try { p = fs.realpathSync(p); } catch { /* keep reported path */ }
    return p !== realRoot && p.startsWith(prefix) && w.branch && !w.detached && BRANCH_RE.test(w.branch);
  });
  if (wts.length === 0) return res;
  const cwds = processCwds();
  for (const w of wts) {
    res.considered++;
    const keep = (why) => { res.kept++; log(`keep worktree ${w.path} branch=${w.branch}: ${why}`); };
    // git refuses to remove a locked worktree, but only after its node_modules link is gone.
    if (w.locked) { keep('locked'); continue; }
    let prs;
    try { prs = mergedPrs(ghRepoName(), w.branch); } catch (e) { keep(e.message); continue; }
    if (prs.length === 0) { keep('no merged PR'); continue; }
    const head = git(w.path, ['rev-parse', 'HEAD']);
    if (!head.ok) { keep(`rev-parse failed: ${head.err}`); continue; }
    const headSha = head.out.trim();
    const addedAt = worktreeAddedAt(w.path);
    let proven = null;
    let unknown = null;
    for (const pr of prs) {
      // Same rule as the run records: a branch name used again after the merge is new work.
      if (addedAt > pr.t) { unknown = `added after #${pr.number} merged`; continue; }
      if (!OID_RE.test(pr.oid)) continue;
      if (headSha === pr.oid) { proven = pr; break; }
      if (!git(repoRoot, ['cat-file', '-e', `${pr.oid}^{commit}`]).ok) {
        if (dryRun) { unknown = `merged head ${pr.oid.slice(0, 12)} not local; would fetch`; continue; }
        const f = git(repoRoot, ['-c', 'http.lowSpeedLimit=1000', '-c', 'http.lowSpeedTime=30', 'fetch', '--no-tags', 'origin', pr.oid]);
        if (!f.ok) { unknown = `fetch ${pr.oid.slice(0, 12)} failed: ${f.err}`; continue; }
      }
      if (git(w.path, ['merge-base', '--is-ancestor', headSha, pr.oid]).ok) { proven = pr; break; }
    }
    if (!proven) { keep(unknown || `HEAD ${headSha.slice(0, 12)} is not the merged head or its ancestor (local commits)`); continue; }
    const st = git(w.path, ['status', '--porcelain']);
    if (!st.ok) { keep(`status failed: ${st.err}`); continue; }
    const dirty = st.out.split('\n').filter((l) => l.trim() && !/^.. node_modules(\/|$)/.test(l));
    if (dirty.length > 0) { keep(`uncommitted changes: ${dirty[0].trim()}`); continue; }
    if (cwds === null) { keep('lsof unavailable, cannot prove no process is inside'); continue; }
    let wtReal = w.path;
    try { wtReal = fs.realpathSync(w.path); } catch { /* use reported path */ }
    if (cwds.some((c) => c === wtReal || c.startsWith(wtReal + path.sep) || c === w.path || c.startsWith(w.path + path.sep))) {
      keep('a process has its cwd inside'); continue;
    }
    const line = `worktree=${w.path} branch=${w.branch} head=${headSha.slice(0, 12)} pr=#${proven.number}`;
    if (dryRun) {
      note(true, `would remove ${line}`);
      res.removed++;
      continue;
    }
    try {
      const nm = path.join(w.path, 'node_modules');
      try { if (fs.lstatSync(nm).isSymbolicLink()) fs.unlinkSync(nm); } catch { /* absent */ }
      const rm = git(repoRoot, ['worktree', 'remove', '--force', w.path]);
      if (!rm.ok) throw new Error(`worktree remove: ${rm.err}`);
      const br = git(repoRoot, ['branch', '-D', w.branch]);
      if (!br.ok) log(`branch delete failed ${w.branch}: ${br.err}`);
      git(repoRoot, ['worktree', 'prune']);
      log(`removed ${line}`);
      res.removed++;
    } catch (e) {
      keep(`removal failed: ${e.message}`);
    }
  }
  return res;
}

function ghRunLogs({ dryRun = false, now = Date.now() } = {}) {
  const dir = process.env.GH_CACHE_DIR || path.join(os.homedir(), '.cache', 'gh');
  let names;
  try { names = fs.readdirSync(dir); } catch { return { removed: 0 }; }
  let removed = 0;
  for (const name of names) {
    if (!/^run-log-.*\.zip$/.test(name)) continue;
    const p = path.join(dir, name);
    try {
      const st = fs.lstatSync(p);
      if (!st.isFile() || now - st.mtimeMs <= 7 * DAY_MS) continue;
      if (dryRun) note(true, `would remove gh run-log ${p}`);
      else { fs.rmSync(p, { force: true }); log(`removed gh run-log ${p}`); }
      removed++;
    } catch (e) {
      log(`gh run-log failed ${p}: ${e.message}`);
    }
  }
  return { removed };
}

function oldFailureDumps({ dryRun = false, dir = stateDir(), now = Date.now() } = {}) {
  const failuresDir = path.join(dir, 'wrapper-failures');
  const indexDir = path.join(dir, 'run-index');
  let names;
  try { names = fs.readdirSync(failuresDir); } catch { return { removed: 0 }; }
  let indexTexts = [];
  try {
    indexTexts = fs.readdirSync(indexDir).filter((n) => n.endsWith('.json'))
      .map((n) => fs.readFileSync(path.join(indexDir, n), 'utf8'));
  } catch (e) {
    if (e.code !== 'ENOENT') throw new Error(`run-index unreadable, keeping dumps: ${e.message}`);
  }
  let removed = 0;
  for (const name of names) {
    if (!name.endsWith('.log')) continue;
    const p = path.join(failuresDir, name);
    try {
      const st = fs.lstatSync(p);
      if (!st.isFile() || now - st.mtimeMs <= 7 * DAY_MS) continue;
      if (indexTexts.some((t) => t.includes(p) || t.includes(name))) continue;
      if (dryRun) note(true, `would remove failure dump ${p}`);
      else { fs.rmSync(p, { force: true }); log(`removed failure dump ${p}`); }
      removed++;
    } catch (e) {
      log(`failure dump failed ${p}: ${e.message}`);
    }
  }
  return { removed };
}

function gitGcAuto(repoRoot = repoRootDir(), threshold = GC_AUTO_THRESHOLD, { dryRun = false } = {}) {
  if (!repoRoot) return { count: 0, ran: false };
  const c = git(repoRoot, ['count-objects', '-v']);
  if (!c.ok) throw new Error(`count-objects failed: ${c.err}`);
  const m = /^count:\s*(\d+)\s*$/m.exec(c.out);
  if (!m) throw new Error('count-objects output has no count');
  const count = Number.parseInt(m[1], 10);
  if (count <= threshold) return { count, ran: false };
  if (dryRun) {
    note(true, `would run git gc --auto (loose objects ${count} > ${threshold})`);
    return { count, ran: false };
  }
  const r = spawnSync('git', ['-C', repoRoot, 'gc', '--auto'], {
    stdio: 'ignore',
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  });
  const status = r.error ? `error:${r.error.message}` : r.status;
  log(`git gc --auto before=${count} threshold=${threshold} exit=${status}`);
  return { count, ran: true, exit: status };
}

function pidAlive(pid) {
  try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; }
}

function acquireLock(lockPath) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      fs.writeFileSync(lockPath, String(process.pid), { flag: 'wx' });
      return true;
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      const pid = Number.parseInt(fs.readFileSync(lockPath, 'utf8'), 10);
      if (Number.isInteger(pid) && pid > 0 && pidAlive(pid)) return false;
      fs.rmSync(lockPath, { force: true });
    }
  }
  return false;
}

function releaseLock(lockPath) {
  try {
    if (Number.parseInt(fs.readFileSync(lockPath, 'utf8'), 10) === process.pid) fs.rmSync(lockPath, { force: true });
  } catch { /* already gone */ }
}

function sweep({ force = false, dryRun = false, dir = stateDir() } = {}) {
  const repoRoot = repoRootDir();
  if (!repoRoot) return { skipped: 'no gsd-core checkout' };
  fs.mkdirSync(dir, { recursive: true });
  const lockPath = path.join(dir, 'merged-cleanup.lock');
  if (!acquireLock(lockPath)) {
    log('skip: locked');
    return { skipped: 'locked' };
  }
  try {
    const lastPath = path.join(dir, 'merged-cleanup.last');
    if (!force) {
      try {
        if (Date.now() - fs.statSync(lastPath).mtimeMs < RATE_LIMIT_MS) {
          log('skip: recent');
          return { skipped: 'recent' };
        }
      } catch { /* no marker yet */ }
    }
    fs.writeFileSync(lastPath, `${new Date().toISOString()}\n`);

    const records = readRecords(dir);
    const groups = new Map();
    for (const rec of records) {
      const key = `${rec.repo}\n${rec.branch}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(rec);
    }
    let removed = 0;
    for (const [key, recs] of groups) {
      const [repo, branch] = key.split('\n');
      let prs;
      try {
        prs = mergedPrs(repo, branch);
      } catch (e) {
        log(`keep ${repo} ${branch}: ${e.message}`);
        continue;
      }
      if (prs.length === 0) continue;
      const lastMerge = Math.max(...prs.map((p) => p.t));
      const numbers = prs.map((p) => `#${p.number}`).join(',');
      for (const rec of recs) {
        if (rec._t > lastMerge) continue;
        const line = `run=${rec.run_id} branch=${branch} head=${String(rec.head || '').slice(0, 12)} prs=${numbers}`;
        if (dryRun) {
          log(`would remove ${line}`);
          process.stdout.write(`would remove ${line}\n`);
        } else {
          try {
            removeRun(dir, rec);
            log(`removed ${line}`);
          } catch (e) {
            log(`remove failed ${line}: ${e.message}`);
            continue;
          }
        }
        removed++;
      }
    }
    const step = (name, fn) => {
      try { return fn(); } catch (e) {
        log(`step ${name} failed: ${e && e.message}`);
        return { error: String(e && e.message) };
      }
    };
    const worktrees = step('mergedWorktrees', () => mergedWorktrees(repoRoot, { dryRun }));
    const runLogs = step('ghRunLogs', () => ghRunLogs({ dryRun }));
    const failureDumps = step('oldFailureDumps', () => oldFailureDumps({ dryRun, dir }));
    const gc = step('gitGcAuto', () => gitGcAuto(repoRoot, GC_AUTO_THRESHOLD, { dryRun }));
    const summary = { records: records.length, branches: groups.size, removed, dryRun, worktrees, runLogs, failureDumps, gc };
    log(`summary ${JSON.stringify(summary)}`);
    return summary;
  } finally {
    releaseLock(lockPath);
  }
}

function main() {
  try {
    const args = process.argv.slice(2);
    const mode = args.find((a) => !a.startsWith('--')) || 'trigger';
    if (mode === 'trigger') {
      const child = spawn(process.execPath, [__filename, 'sweep'], {
        detached: true,
        stdio: 'ignore',
        env: process.env,
      });
      child.unref();
      return;
    }
    if (mode === 'sweep') {
      const force = args.includes('--force');
      const dryRun = args.includes('--dry-run');
      const res = sweep({ force, dryRun });
      if (force || dryRun) process.stdout.write(`${JSON.stringify(res)}\n`);
    }
  } catch (e) {
    log(`error: ${e && e.message}`);
  }
  // exit code stays 0
}

module.exports = { sweep, readRecords, removeRun, mergedWorktrees, ghRunLogs, oldFailureDumps, gitGcAuto };

if (require.main === module) {
  main();
  process.exitCode = 0;
}
