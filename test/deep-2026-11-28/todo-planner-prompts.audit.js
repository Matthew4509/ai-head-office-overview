// Deep audit 2026-11-28: To Do, project planner, saved prompts, Not a fault and Import report-back.
// Plain node script (node:assert), not picked up by the normal runner. Starts its own test copy on port 8893 with
// throwaway folders under %LOCALAPPDATA%\Temp\aho-deep-2026-11-28\todo and kills it by PID. Prints "ok <ID>",
// "FAIL <ID>" (P0, exit code 1 at the end) or "todo <ID>" (P1/P2 that fails now).
// Run: node test/deep-2026-11-28/todo-planner-prompts.audit.js
'use strict';
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const { spawn, spawnSync, execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const T = path.join(process.env.LOCALAPPDATA, 'Temp', 'aho-deep-2026-11-28', 'todo');
const DATA = path.join(T, 'data');
const PROJ = path.join(T, 'projects');
const PORT = 8893;
const lib = n => require(path.join(ROOT, 'lib', n));

let fails = 0, todos = 0, oks = 0;
const results = [];
async function check(id, level, what, fn) {
  try { await fn(); oks++; console.log('ok ' + id + ': ' + what); results.push([id, 'ok']); }
  catch (e) {
    const msg = (e && e.message ? e.message : String(e)).split('\n')[0].slice(0, 300);
    if (level === 'P0') { fails++; console.log('FAIL ' + id + ': ' + what + ' -- ' + msg); results.push([id, 'FAIL']); }
    else { todos++; console.log('todo ' + id + ' (' + level + '): ' + what + ' -- ' + msg); results.push([id, 'todo']); }
  }
}

// ---------- the test copy ----------
const keyOf = p => path.resolve(p).replace(/[\\/]+$/, '').toLowerCase();
const localDay = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const TODAY = localDay();
const sleep = ms => new Promise(r => setTimeout(r, ms));
let server = null; // { pid, key }

function setupFolders() {
  if (!T.toLowerCase().includes('aho-deep-2026-11-28')) throw new Error('scratch path check');
  fs.rmSync(DATA, { recursive: true, force: true });
  fs.mkdirSync(DATA, { recursive: true });
  for (const d of ['projects/alpha/lib', 'projects/beta', 'projects/gamma', 'transcripts', 'app-sessions', 'shortcuts']) fs.mkdirSync(path.join(T, d), { recursive: true });
  fs.writeFileSync(path.join(PROJ, 'alpha', 'lib', 'a.js'), 'const a = 1;\neval(userInput);\neval(userInput);\n');
  fs.writeFileSync(path.join(PROJ, 'beta', 'index.php'), '<?php echo 1; ?>\n');
  fs.writeFileSync(path.join(PROJ, 'gamma', 'server.js'), 'console.log(1)\n');
  fs.writeFileSync(path.join(T, 'claude-settings.json'), '{}');
}
function portFree() {
  const out = spawnSync('netstat', ['-ano'], { encoding: 'utf8' }).stdout || '';
  return !out.split(/\r?\n/).some(l => /LISTENING/.test(l) && new RegExp('[:.]' + PORT + '\\s').test(l));
}
async function start() {
  if (!portFree()) throw new Error('port ' + PORT + ' is in use: not starting');
  try { fs.rmSync(path.join(DATA, 'run.json'), { force: true }); } catch {}
  const env = { ...process.env, AHO_DATA: DATA, AHO_ROOT: PROJ, AHO_TRANSCRIPTS: path.join(T, 'transcripts'), AHO_SETTINGS: path.join(T, 'claude-settings.json'),
    AHO_APP_SESSIONS: path.join(T, 'app-sessions'), AHO_SHORTCUT_DIR: path.join(T, 'shortcuts'), AHO_LINK_KEY: 'aho-deep-test-C' };
  const log = fs.openSync(path.join(T, 'server.log'), 'a');
  const child = spawn(process.execPath, ['server.js', '--dry-run', '--port=' + PORT], { cwd: ROOT, env, stdio: ['ignore', log, log], windowsHide: true });
  for (let i = 0; i < 100; i++) {
    await sleep(200);
    try {
      const run = JSON.parse(fs.readFileSync(path.join(DATA, 'run.json'), 'utf8'));
      if (run.port === PORT && run.key) {
        server = { pid: child.pid, key: run.key };
        console.log('# test copy started, PID ' + child.pid);
        // wait for the project list
        for (let j = 0; j < 50; j++) { const r = await req('GET', '/api/projects').catch(() => null); if (r && r.json && r.json.projects && r.json.projects.length >= 3) return r.json.projects; await sleep(200); }
        throw new Error('no projects listed');
      }
    } catch (e) { if (e.message === 'no projects listed') throw e; }
  }
  throw new Error('test copy did not start');
}
function stop() {
  if (!server) return;
  try { execFileSync('taskkill', ['/PID', String(server.pid), '/T', '/F'], { stdio: 'ignore' }); } catch {}
  console.log('# test copy stopped, PID ' + server.pid);
  server = null;
}
function req(method, p, body, raw) {
  return new Promise((resolve, reject) => {
    const data = raw !== undefined ? raw : body === undefined ? null : JSON.stringify(body);
    const r = http.request({ host: '127.0.0.1', port: PORT, path: p, method, headers: { Host: '127.0.0.1:' + PORT, 'X-AHO-Key': server.key, 'Content-Type': 'application/json', ...(data != null ? { 'Content-Length': Buffer.byteLength(data) } : {}) }, timeout: 60000 }, res => {
      let s = ''; res.setEncoding('utf8'); res.on('data', c => s += c); res.on('end', () => { let j = null; try { j = JSON.parse(s); } catch {} resolve({ status: res.statusCode, json: j, text: s }); });
    });
    r.on('error', reject); r.on('timeout', () => { r.destroy(new Error('timeout')); });
    if (data != null) r.write(data);
    r.end();
  });
}
const post = (p, b) => req('POST', p, b);
const get = p => req('GET', p);
const F = n => path.join(DATA, n);
const readJ = n => JSON.parse(fs.readFileSync(F(n), 'utf8').replace(/^\uFEFF/, ''));
const write = (n, v) => { fs.mkdirSync(path.dirname(F(n)), { recursive: true }); fs.writeFileSync(F(n), typeof v === 'string' ? v : JSON.stringify(v, null, 2)); };
const cutHalf = s => s.slice(0, Math.floor(s.length / 2));
const asideOf = base => fs.readdirSync(DATA).filter(n => n.startsWith(base + '.damaged-'));
const snapshot = () => { const o = {}; const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (!/run\.json$|\.log$|[\\/]logs[\\/]|[\\/]office[\\/]/.test(p)) o[path.relative(DATA, p)] = crypto.createHash('sha1').update(fs.readFileSync(p)).digest('hex'); } }; walk(DATA); return o; };

/** Hold a file from a second process (no sharing at all, as a virus scanner can), for ms. Resolves once it is held. */
function hold(file, ms) {
  const ps = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
    `$f=[System.IO.File]::Open('${file.replace(/'/g, "''")}','Open','ReadWrite','None'); Write-Output held; Start-Sleep -Milliseconds ${ms}; $f.Close()`], { windowsHide: true });
  const done = new Promise(r => ps.on('exit', r));
  return new Promise((resolve, reject) => {
    let out = '';
    ps.stdout.on('data', d => { out += d; if (/held/.test(out)) resolve({ done, pid: ps.pid }); });
    ps.on('exit', c => reject(new Error('hold ended early (' + c + ')')));
  });
}

// ---------- made-up data ----------
const id8 = () => crypto.randomBytes(5).toString('hex');
const todoFile = (projects) => ({ version: 1, items: [
  { id: id8(), project: projects[0].id, name: projects[0].name, size: 60, note: 'first row', zone: 'today', kind: 'task', added: TODAY, today: TODAY, done: false, doneAt: null },
  { id: id8(), project: projects[1].id, name: projects[1].name, size: 120, note: 'second row', zone: 'week', kind: 'task', added: TODAY, today: null, done: false, doneAt: null },
  { id: id8(), project: projects[2].id, name: projects[2].name, size: 15, note: 'third row', zone: 'month', kind: 'task', added: TODAY, today: null, done: false, doneAt: null },
], checks: {}, settings: { dayHours: 8, checksPerDay: 1, doneShow: 'week' } });
const promptsFile = () => ({ categories: [{ id: 'mine', name: 'My prompts', created: '2026-11-01T00:00:00.000Z' }],
  prompts: [{ id: 'aaaaaaaaaaaa', category: 'mine', title: 'Kept prompt one', text: 'My own words, one.', created: '2026-11-01T00:00:00.000Z', updated: '2026-11-01T00:00:00.000Z' },
    { id: 'bbbbbbbbbbbb', category: 'mine', title: 'Kept prompt two', text: 'My own words, two.', created: '2026-11-01T00:00:00.000Z', updated: '2026-11-01T00:00:00.000Z' }],
  added: ['office', 'comingsoon', 'safety'] });
const catsFile = () => ({ categories: [{ id: 'client-a', name: 'Client A', owner: 'client', care: { handoverDays: 60, handoverMin: 30, checkEvery: 'day', checkMin: 20, paid: true }, rescan: true, order: 1 }] });
const prioFile = (projects) => ({ settings: { hoursPerDay: 8, handoverDays: 'calendar', ownHandover: true, rescanSold: false, paidLiftsScore: false },
  projects: { [keyOf(projects[0].dir)]: { scores: { p: 9, d: 8, m: 7, c: 6, k: 5 }, categories: ['client-a'] }, [keyOf(projects[1].dir)]: { scores: { p: 2, d: 2, m: 2, c: 2, k: 2 }, categories: ['client-a'] } },
  day: { date: TODAY, made: Date.now(), focus: [], medium: null, low: null, answers: {} } });
const judgedFile = (projects) => ({ projects: { [keyOf(projects[0].dir)]: [
  { id: 'j1j1j1j1j1', rule: 'INJ-003', file: 'lib/a.js', verdict: 'false', why: 'made-up reason one', by: 'tester', on: TODAY, fp: '111111111111' },
  { id: 'j2j2j2j2j2', rule: 'INJ-004', file: 'lib/a.js', verdict: 'false', why: 'made-up reason two', by: 'tester', on: TODAY, fp: '222222222222' }] } });
const faultFileName = dir => path.join('faults', crypto.createHash('sha1').update(keyOf(dir).toLowerCase()).digest('hex').slice(0, 16) + '.json');
const faultsFile = () => ({ faults: [
  { id: 'F11111111', ref: 'AI-1', sev: 'High', category: '1', where: 'lib/a.js:2', evidence: 'made-up evidence one', fix: 'x', status: 'open', by: 't', on: TODAY },
  { id: 'F22222222', ref: 'AI-2', sev: 'Low', category: '2', where: 'lib/a.js:3', evidence: 'made-up evidence two', fix: 'y', status: 'false', by: 't', on: TODAY }] });
// A reply that tells the page why: a damaged count, or a note, warning, held or damaged text at its top level (never the list itself).
const saysWhy = v => { const o = v && typeof v === 'object' ? v : {}; return Object.entries(o).some(([k, x]) => (/^(damaged|held|warning|note|notes|kept)$/.test(k) && (typeof x === 'number' ? x > 0 : typeof x === 'string' ? /damaged|could not be read|kept|held/i.test(x) : Array.isArray(x) && x.some(y => /damaged|could not be read|kept|held/i.test(String(y)))))); };

async function main() {
  setupFolders();
  // A first start only to learn the made-up projects' ids.
  let projects = await start();
  stop();
  projects = projects.sort((a, b) => a.name.localeCompare(b.name));
  const [alpha, beta] = projects;

  // ===== Scenario 1: each data file cut short (a save cut in half), then the everyday action =====
  setupFolders();
  write('todo.json', cutHalf(JSON.stringify(todoFile(projects), null, 2)));
  write('prompts.json', cutHalf(JSON.stringify(promptsFile(), null, 2)));
  write('categories.json', JSON.stringify(catsFile(), null, 2));
  write('priorities.json', cutHalf(JSON.stringify(prioFile(projects), null, 2)));
  write('judged.json', cutHalf(JSON.stringify(judgedFile(projects), null, 2)));
  write(faultFileName(alpha.dir), cutHalf(JSON.stringify(faultsFile(), null, 2)));
  await start();
  try {
    const td = await get('/api/todo');
    await check('TDP-01', 'P1', 'a cut-short todo.json is not shown as an empty To Do with no word: the page is told it was damaged', async () => {
      assert.equal(td.status, 200);
      assert.ok(asideOf('todo').length >= 1, 'no todo.damaged copy');
      const rows = td.json.zones.reduce((t, z) => t + z.items.length, 0);
      assert.ok(rows > 0 || td.json.damaged > 0, 'To Do shows ' + rows + ' rows and damaged=' + td.json.damaged + ' (the page says nothing)');
    });
    const pr = await get('/api/prompts');
    await check('TDP-04', 'P1', 'a cut-short prompts.json is never replaced by the starter set unseen: the page is told why', async () => {
      assert.ok(asideOf('prompts').length >= 1, 'no prompts.damaged copy');
      const own = (pr.json.prompts || []).some(p => /^Kept prompt/.test(p.title));
      assert.ok(own || saysWhy(pr.json), 'the list is the ' + (pr.json.prompts || []).length + ' starters, the reply says nothing; prompts.json now holds ' + readJ('prompts.json').prompts.length + ' starter prompts');
    });
    const pl = await get('/api/priorities');
    await check('TDP-06', 'P1', 'a cut-short priorities.json is not written over with an empty planner (scores and memberships) with no word on the page', async () => {
      assert.ok(asideOf('priorities').length >= 1, 'no priorities.damaged copy');
      const now = readJ('priorities.json');
      const kept = Object.keys(now.projects || {}).length;
      assert.ok(kept > 0 || saysWhy(pl.json), 'after one GET, priorities.json holds ' + kept + ' projects (was 2, scores and categories) and the reply says nothing');
    });
    const imp = await post('/api/audit/import', { id: alpha.id, by: 'tester', text: '## Findings\n| Id | Severity | Category | Where | Evidence | Fix |\n|---|---|---|---|---|---|\n| AI-9 | Medium | 3 | lib/a.js:1 | a new made-up finding | fix it |\n\n## False flags\n| Rule | Where | Verdict | Why | What the rule should do |\n|---|---|---|---|---|\n| INJ-005 | lib/a.js:1 | false | made-up reason three | nothing |\n' });
    await check('TDP-09', 'P1', 'a cut-short judged.json is not replaced by a list of one new entry with no word: earlier Not a fault judgements stay or the reply says why', async () => {
      assert.equal(imp.status, 200, imp.text.slice(0, 200));
      assert.ok(asideOf('judged').length >= 1, 'no judged.damaged copy');
      const n = (readJ('judged.json').projects[keyOf(alpha.dir)] || []).length;
      assert.ok(n >= 3 || saysWhy(imp.json) || saysWhy(imp.json.audit), 'judged.json now holds ' + n + ' entry (was 2 + 1 new), reply says nothing');
    });
    await check('TDP-10', 'P1', 'a cut-short fault list is not replaced by the new rows with no word', async () => {
      const n = readJ(faultFileName(alpha.dir)).faults.length;
      const aside = fs.readdirSync(path.join(DATA, 'faults')).filter(x => /damaged/.test(x)).length;
      assert.ok(aside >= 1, 'no damaged copy of the fault list');
      assert.ok(n >= 3 || saysWhy(imp.json) || saysWhy(imp.json.findings), 'fault list now holds ' + n + ' (was 2 + 1 new), reply says nothing');
    });
  } finally { stop(); }

  // ===== Scenario 2: wrongly-shaped files (valid JSON, wrong shape), then one everyday save =====
  setupFolders();
  const tf = todoFile(projects); write('todo.json', { ...tf, items: Object.fromEntries(tf.items.map((x, i) => [i, x])) });
  const pf = promptsFile(); write('prompts.json', { ...pf, prompts: Object.fromEntries(pf.prompts.map(x => [x.id, x])) });
  write('categories.json', { categories: { 'client-a': catsFile().categories[0] } });
  write('priorities.json', prioFile(projects));
  const jf = judgedFile(projects); write('judged.json', { projects: { [keyOf(alpha.dir)]: Object.fromEntries(jf.projects[keyOf(alpha.dir)].map((x, i) => [i, x])) } });
  await start();
  try {
    const td = await get('/api/todo');
    await post('/api/todo/add', { project: beta.id, zone: 'today', size: 60 });
    await check('TDP-02', 'P1', 'a todo.json whose items are an object (not a list) is copied aside and the page says so, not emptied by the next save', async () => {
      const n = readJ('todo.json').items.length;
      assert.ok(asideOf('todo').length >= 1 || td.json.damaged > 0, 'no copy, damaged=' + td.json.damaged + '; todo.json now holds ' + n + ' row (was 3)');
    });
    await post('/api/prompts/save', { category: 'mine', title: 'New one', text: 'new words' });
    await check('TDP-07', 'P1', 'a prompts.json whose prompts are an object is copied aside, not emptied by the next save', async () => {
      const own = readJ('prompts.json').prompts.filter(p => /^Kept prompt/.test(p.title)).length;
      assert.ok(own === 2 || asideOf('prompts').length >= 1, 'no copy; prompts.json keeps ' + own + ' of the 2 own prompts');
    });
    const pl = await get('/api/priorities');
    await post('/api/priorities/settings', { hoursPerDay: 7 });
    await check('TDP-08', 'P0', 'a categories.json whose list is an object never loses the planner memberships on the next save (0.1.20 fix, wrong shape)', async () => {
      const e = readJ('priorities.json').projects[keyOf(alpha.dir)] || {};
      assert.ok((e.categories || []).includes('client-a') || asideOf('categories').length >= 1, 'alpha categories now ' + JSON.stringify(e.categories || []) + ', no categories.damaged copy, categories.json = ' + JSON.stringify(readJ('categories.json')).slice(0, 80));
      void pl;
    });
    await post('/api/audit/import', { id: alpha.id, by: 'tester', text: '## False flags\n| Rule | Where | Verdict | Why | What the rule should do |\n|---|---|---|---|---|\n| INJ-005 | lib/a.js:1 | false | made-up reason three | nothing |\n' });
    await check('TDP-11', 'P1', 'a judged.json whose project list is an object is copied aside, not emptied by the next judgement', async () => {
      const n = (readJ('judged.json').projects[keyOf(alpha.dir)] || []).length;
      assert.ok(n >= 3 || asideOf('judged').length >= 1, 'judged.json keeps ' + n + ' entry (was 2 + 1), no copy');
    });
  } finally { stop(); }

  // ===== Scenario 3: BOM, categories cut short (0.1.20 fix), files held by a second process =====
  setupFolders();
  const bom = '\uFEFF';
  write('todo.json', bom + JSON.stringify(todoFile(projects)));
  write('prompts.json', bom + JSON.stringify(promptsFile()));
  write('priorities.json', bom + JSON.stringify(prioFile(projects)));
  write('categories.json', cutHalf(JSON.stringify(catsFile(), null, 2)));
  write('judged.json', bom + JSON.stringify(judgedFile(projects)));
  await start();
  try {
    await check('TDP-12', 'P0', 'BOM-prefixed todo, prompts, priorities and judged files read as they are', async () => {
      const td = await get('/api/todo'); assert.equal(td.json.zones.reduce((t, z) => t + z.items.length, 0), 3, 'todo rows');
      const pr = await get('/api/prompts'); assert.ok(pr.json.prompts.some(p => p.title === 'Kept prompt one'), 'prompts');
      const pl = await get('/api/priorities'); assert.equal(pl.json.rows[alpha.id].score, 9 * 3 + 8 * 2.5 + 7 * 2 + 6 * 1.5 + 5, 'score');
    });
    await check('TDP-13', 'P0', 'a cut-short categories.json keeps every membership through a save (0.1.20 fix)', async () => {
      await post('/api/priorities/settings', { hoursPerDay: 8 });
      const e = readJ('priorities.json').projects[keyOf(alpha.dir)];
      assert.deepEqual(e.categories, ['client-a']);
    });
    await check('TDP-14', 'P1', 'a cut-short categories.json keeps the category name, owner and care plan, or the page says they were reset', async () => {
      const c = readJ('categories.json').categories.find(x => x.id === 'client-a');
      const pl = await get('/api/priorities');
      assert.ok((c && c.owner === 'client' && c.care && c.care.paid) || saysWhy(pl.json), 'now ' + JSON.stringify(c) + ' (was Client A, client, paid care 60 days); reply says nothing');
    });
    // prompts held: the list read while held must not be the starters written over the file
    let before = fs.readFileSync(F('prompts.json'));
    let h = await hold(F('prompts.json'), 2500);
    const prHeld = await get('/api/prompts');
    await h.done;
    await check('TDP-15', 'P0', 'prompts.json held by another program is never written over (byte-compare after the hold)', async () => {
      assert.ok(fs.readFileSync(F('prompts.json')).equals(before), 'prompts.json changed');
    });
    await check('TDP-16', 'P1', 'prompts.json held: the page is told the list could not be read, not shown the starter set as if it were the list', async () => {
      const own = (prHeld.json.prompts || []).some(p => /^Kept prompt/.test(p.title));
      assert.ok(own || prHeld.status !== 200 || saysWhy(prHeld.json), 'reply ' + prHeld.status + ' with ' + (prHeld.json.prompts || []).length + ' starter prompts and no word');
    });
    // planner file held during a save
    const snap = snapshot();
    h = await hold(F('priorities.json'), 2500);
    const plHeld = await post('/api/priorities/settings', { hoursPerDay: 6 });
    await h.done;
    await check('TDP-17', 'P0', 'priorities.json held during a save: refused with a reason, and no data file changes', async () => {
      assert.ok(plHeld.status >= 400 || (plHeld.json && plHeld.json.ok === false), 'status ' + plHeld.status);
      const now = snapshot();
      for (const k of Object.keys(snap)) if (!/damaged/.test(k)) assert.equal(now[k], snap[k], k + ' changed');
    });
    // judged held during an import
    const snap2 = snapshot();
    h = await hold(F('judged.json'), 2500);
    const jHeld = await post('/api/audit/import', { id: alpha.id, text: '| INJ-005 | lib/a.js:1 | false | made-up reason | x |' });
    await h.done;
    await check('TDP-18', 'P0', 'judged.json held during an import: refused, and no data file changes', async () => {
      assert.ok(jHeld.status >= 400 || (jHeld.json && jHeld.json.ok === false), 'status ' + jHeld.status);
      const now = snapshot();
      for (const k of Object.keys(snap2)) if (!/damaged/.test(k)) assert.equal(now[k], snap2[k], k + ' changed');
    });
  } finally { stop(); }

  // ===== Scenario 3b: todo.json held when the office first reads it (a virus scanner at start) =====
  setupFolders();
  write('todo.json', todoFile(projects));
  await start();
  try {
    const h = await hold(F('todo.json'), 3000);
    const tdHeld = await get('/api/todo');
    await h.done;
    await check('TDP-03a', 'P1', 'todo.json held at the first read: the page is told, not shown an empty To Do', async () => {
      const rows = tdHeld.json && tdHeld.json.zones ? tdHeld.json.zones.reduce((t, z) => t + z.items.length, 0) : -1;
      assert.ok(rows === 3 || tdHeld.status !== 200 || saysWhy(tdHeld.json) || tdHeld.json.damaged > 0, 'reply ' + tdHeld.status + ', ' + rows + ' rows, damaged=' + (tdHeld.json && tdHeld.json.damaged));
    });
    const td2 = await get('/api/todo');
    await post('/api/todo/add', { project: beta.id, zone: 'today', size: 60, note: 'added after the hold' });
    await check('TDP-03', 'P0', 'todo.json held at the first read: once the hold ends, the next save does not replace the three rows with one', async () => {
      const n = readJ('todo.json').items.length;
      assert.ok(n >= 4, 'after the hold: GET showed ' + td2.json.zones.reduce((t, z) => t + z.items.length, 0) + ' rows; one Add left todo.json with ' + n + ' row (was 3); copies aside: ' + asideOf('todo').length);
    });
  } finally { stop(); }

  // ===== Scenario 4: two tabs, bursts, bad bodies, hostile input, import, starters, score window =====
  setupFolders();
  write('categories.json', catsFile());
  write('prompts.json', { categories: [{ id: 'mine', name: 'My prompts', created: 'x' }], prompts: [], added: ['office', 'comingsoon'] });
  await start();
  try {
    // --- two tabs: prompts ---
    const a = await post('/api/prompts/save', { category: 'mine', title: 'Two tabs', text: 'version one' });
    const tabA = { ...a.json.prompt };
    await post('/api/prompts/save', { id: tabA.id, category: 'mine', title: 'Two tabs', text: 'version two, typed in tab B' });
    await post('/api/prompts/save', { id: tabA.id, category: 'mine', title: 'Two tabs renamed', text: tabA.text });
    await check('TDP-20', 'P1', 'two tabs: an older tab\'s prompt save never silently overwrites the newer text saved in another tab', async () => {
      const p = readJ('prompts.json').prompts.find(x => x.id === tabA.id);
      assert.ok(/tab B/.test(p.text), 'the text tab B saved is gone: the older tab\'s copy was saved over it with no word');
    });
    const cat = await post('/api/prompts/category/save', { name: 'Shared' });
    await post('/api/prompts/save', { category: cat.json.category.id, title: 'Seen by tab A', text: 'x' });
    const countSeenByA = 1;
    for (let i = 0; i < 3; i++) await post('/api/prompts/save', { category: cat.json.category.id, title: 'Added in tab B ' + i, text: 'y' });
    const del = await post('/api/prompts/category/remove', { id: cat.json.category.id });
    await check('TDP-21', 'P1', 'two tabs: deleting a category from an older tab never deletes prompts that tab did not count when it asked', async () => {
      assert.ok(del.json.prompts <= countSeenByA, 'tab A asked about ' + countSeenByA + ' prompt; ' + del.json.prompts + ' were deleted');
    });
    // --- two tabs: planner score window (it sends every mark, the deadline, the flag and the categories) ---
    await post('/api/priorities/set', { id: alpha.id, scores: { p: 5, d: 5, m: 5, c: 5, k: 5 }, deadline: '', flag: false, categories: [] });
    const staleA = { id: alpha.id, scores: { p: 5, d: 5, m: 5, c: 5, k: 5 }, deadline: '', flag: false, categories: [] };
    await post('/api/priorities/set', { ...staleA, scores: { p: 10, d: 10, m: 5, c: 5, k: 5 }, flag: true });
    await post('/api/priorities/set', { ...staleA, categories: ['client-a'] });
    await check('TDP-22', 'P1', 'two tabs: a score window opened earlier never silently puts back the marks and Needs work saved in another tab', async () => {
      const e = readJ('priorities.json').projects[keyOf(alpha.dir)];
      assert.ok(e.scores.p === 10 && e.flag === 'needs', 'marks now ' + JSON.stringify(e.scores) + ', flag ' + e.flag + ' (tab B set p=10, d=10, Needs work)');
    });
    // --- two tabs: To Do (each request names one row) ---
    await check('TDP-23', 'P0', 'two tabs: ticking or moving a row another tab removed says so and changes nothing else', async () => {
      const r = await post('/api/todo/add', { project: alpha.id, zone: 'today', size: 60 });
      const id = r.json.item.id;
      await post('/api/todo/remove', { item: id });
      const before = fs.readFileSync(F('todo.json'));
      const t = await post('/api/todo/done', { item: id, done: true });
      const m = await post('/api/todo/move', { item: id, zone: 'week' });
      assert.ok(t.json.ok === false && /not on the To Do/.test(t.json.fault), 'tick');
      assert.ok(m.json.ok === false, 'move');
      assert.ok(fs.readFileSync(F('todo.json')).equals(before), 'todo.json changed');
    });
    // --- bursts of 20 at once ---
    await check('TDP-24', 'P0', 'a burst of 20 To Do adds, 20 prompt saves and 20 planner categories at once: every one is on disk', async () => {
      const n0 = readJ('todo.json').items.length, p0 = readJ('prompts.json').prompts.length, c0 = readJ('categories.json').categories.length;
      const rs = await Promise.all([
        ...Array.from({ length: 20 }, (_, i) => post('/api/todo/add', { project: projects[i % 3].id, zone: ['today', 'week', 'month'][i % 3], size: 15, note: 'burst ' + i })),
        ...Array.from({ length: 20 }, (_, i) => post('/api/prompts/save', { category: 'mine', title: 'Burst ' + i, text: 'b' + i })),
        ...Array.from({ length: 20 }, (_, i) => post('/api/priorities/category/save', { name: 'Burst cat ' + i })),
      ]);
      assert.ok(rs.every(r => r.status === 200 && r.json.ok !== false), 'a burst request failed');
      assert.equal(readJ('todo.json').items.length, n0 + 20);
      assert.equal(readJ('prompts.json').prompts.length, p0 + 20);
      assert.equal(readJ('categories.json').categories.length, c0 + 20);
    });
    // --- bad bodies to every write route, then a normal request ---
    const routes = ['/api/todo/add', '/api/todo/set', '/api/todo/move', '/api/todo/done', '/api/todo/remove', '/api/todo/check', '/api/todo/settings',
      '/api/priorities/set', '/api/priorities/answer', '/api/priorities/replan', '/api/priorities/settings', '/api/priorities/category/save', '/api/priorities/category/remove', '/api/priorities/category/care',
      '/api/prompts/save', '/api/prompts/remove', '/api/prompts/star', '/api/prompts/category/save', '/api/prompts/category/remove',
      '/api/audit/judge', '/api/audit/unjudge', '/api/audit/import', '/api/faults/set'];
    const bodies = ['null', '[]', '"x"', '{"__proto__":{"ok":true}}', '{"id":{"a":1},"project":["x"],"item":{"x":1},"zone":{},"size":{},"note":{},"name":{},"title":{},"text":{},"category":{},"every":{},"scores":{"p":{}},"care":"x","mode":"all","categories":"x","stage":{},"what":{},"hoursPerDay":{},"dayHours":{},"rule":{},"where":{},"why":{},"fault":{},"status":{}}',
      JSON.stringify({ id: alpha.id, project: alpha.id, item: 'ffffffffff', size: 1e308, note: 'x'.repeat(5000), zone: 'today', every: 'week', scores: { p: 1e309 }, hoursPerDay: -1, dayHours: 1e9, categories: Array(50).fill('client-a'), care: { handoverDays: 1e9 }, name: '\u202e'.repeat(70), text: 5, title: true, status: 'open', fault: 'F1' }),
      '{"id":"' + alpha.id + '","text":"' + '|'.repeat(5000) + '"}', '{bad json'];
    const fiveHundreds = [];
    for (const r of routes) for (const b of bodies) {
      const x = await req('POST', r, undefined, b);
      if (x.status >= 500) fiveHundreds.push(r + ' ' + x.status + ' ' + (x.json && x.json.error || '').slice(0, 80));
    }
    await check('TDP-25', 'P0', 'bad bodies to every write route of this part: never a 500, and a normal request works after', async () => {
      const ok = await get('/api/todo');
      assert.equal(ok.status, 200);
      for (const n of ['todo.json', 'prompts.json', 'categories.json', 'priorities.json']) readJ(n);
      assert.equal(fiveHundreds.length, 0, fiveHundreds.slice(0, 4).join(' ; '));
    });
    // --- hostile text in names, notes, prompts ---
    await check('TDP-26', 'P0', 'hostile text (controls, direction marks, lone surrogates, markup, emoji) in prompts, notes and category names is cleaned and the files still parse', async () => {
      const nasty = 'A\u0000\u0007\u202eB\u2066<img src=x onerror=1>\ud800\u{E0041}C\r\nD\u200b\u{1F468}\u200d\u{1F469}';
      const r1 = await post('/api/prompts/save', { category: 'mine', title: nasty, text: nasty, credit: nasty });
      const r2 = await post('/api/todo/add', { project: alpha.id, zone: 'week', size: 60, note: nasty });
      const r3 = await post('/api/priorities/category/save', { name: nasty });
      const r4 = await post('/api/prompts/category/save', { name: nasty });
      for (const r of [r1, r2, r3, r4]) assert.ok(r.status === 200 && r.json.ok !== false, 'status ' + r.status + ' ' + r.text.slice(0, 120));
      for (const n of ['todo.json', 'prompts.json', 'categories.json']) {
        const t = fs.readFileSync(F(n), 'utf8');
        JSON.parse(t);
        assert.ok(!/[\u0000-\u0008\u202e\u2066\ud800]|\u{E0041}/u.test(t.replace(/\\[nrt]/g, '')), n + ' holds a hidden or control character');
      }
      assert.ok(!/\\u0000|\\ud800/i.test(fs.readFileSync(F('prompts.json'), 'utf8')), 'escaped control kept');
    });
    // --- Import report-back, hostile ---
    const before = new Set(fs.readdirSync(T, { recursive: true }).map(String));
    let big = '## Findings\n| Id | Severity | Category | Where | Evidence | Fix |\n|---|---|---|---|---|---|\n';
    const kinds = ['../outside.js:1', 'C:/Windows/win.ini:1', '/etc/passwd:1', '\\\\server\\share\\x.js:1', 'a'.repeat(320) + '.js:1', 'lib/a.js:1 | extra | pipes', '<script>x</script>:1', 'lib/a.js', '*:1', 'lib/a.js:1\u0007'];
    let n = 0;
    while (big.length < 190000) { big += '| AI-' + n + ' | High | 1 | ' + kinds[n % kinds.length] + ' | ev <b>' + n + '</b> \u0001 | fix |\n'; n++; }
    const t0 = Date.now();
    const imp = await post('/api/audit/import', { id: alpha.id, text: big, by: 'tester' });
    const ms = Date.now() - t0;
    await check('TDP-27', 'P0', 'a 190,000-character hostile report-back (' + n + ' rows) answers in under 10 s without a 500, and every refused row has a reason', async () => {
      assert.ok(ms < 10000, ms + ' ms');
      assert.ok(imp.status < 500, 'status ' + imp.status);
      if (imp.json && imp.json.findings) for (const r of imp.json.findings.refused) assert.ok(r.error && r.error.length > 5, 'a refused row has no reason');
    });
    await check('TDP-28', 'P0', 'no import writes outside data (and the fault list lands in data/faults)', async () => {
      const after = fs.readdirSync(T, { recursive: true }).map(String).filter(x => !before.has(x));
      const out = after.filter(x => !/^data[\\/]/.test(x) && !/server\.log$/.test(x));
      assert.deepEqual(out, []);
    });
    const small = '## Findings\n| Id | Severity | Category | Where | Evidence | Fix |\n|---|---|---|---|---|---|\n' +
      ['../outside.js:1', 'C:/Windows/win.ini:1', '/etc/passwd:1', '\\\\server\\share\\x.js:1', 'a'.repeat(301) + ':1'].map((w, i) => '| AI-' + i + ' | High | 1 | ' + w + ' | made-up evidence ' + i + ' | fix |').join('\n') + '\n';
    const imp2 = await post('/api/audit/import', { id: alpha.id, text: small, by: 'tester' });
    await check('TDP-29', 'P2', 'a Findings row naming a place outside the project (.., a drive, a leading slash, a share) is refused with a reason', async () => {
      const refused = imp2.json.findings.refused.length;
      assert.equal(refused, 5, refused + ' of 5 refused; accepted onto the fault list: ' + (imp2.json.faults || []).filter(f => /^\/|^\\/.test(f.where)).map(f => f.where.slice(0, 20)).join(', '));
    });
    const ff = '## False flags\n| Rule | Where | Verdict | Why | What the rule should do |\n|---|---|---|---|---|\n| INJ-003 | lib/a.js:2 | false |\n| INJ-003 | lib/a.js:2 | real fault | x | y |\n| INJ-003 | ../../outside.js:1 | false | made-up | x |\n';
    const imp3 = await post('/api/audit/import', { id: alpha.id, text: ff, by: 'tester' });
    await check('TDP-30', 'P1', 'every refused False flags row says why (a row with too few columns is not dropped without a word)', async () => {
      const res = imp3.json.results || [];
      assert.equal(res.length, 3, 'rows answered: ' + res.length + ' of 3 (the short row is skipped silently)');
      assert.ok(res.every(r => r.ok || r.error));
    });
    await check('TDP-31', 'P1', 'the page shows why each refused False flags row was refused, not only a count', async () => {
      const src = fs.readFileSync(path.join(ROOT, 'office', 'public', 'checks.js'), 'utf8');
      const block = src.slice(src.indexOf("'/api/audit/import'"), src.indexOf("'/api/audit/import'") + 1200);
      assert.ok(/d\.results[^;\n]*\.error/.test(block),'checks.js counts d.results ok rows but never shows their .error');
    });
    // --- starters added in a new version come once; a deleted one does not come back ---
    await check('TDP-32', 'P0', 'a starter group added in a new version comes once, and once deleted it does not come back', async () => {
      const r1 = await get('/api/prompts');
      const c1 = r1.json.categories.filter(c => c.id === 'starter-safety').length;
      const r2 = await get('/api/prompts');
      assert.equal(c1, 1); assert.equal(r2.json.categories.filter(c => c.id === 'starter-safety').length, 1);
      await post('/api/prompts/category/remove', { id: 'starter-safety' });
      const r3 = await get('/api/prompts');
      assert.equal(r3.json.categories.filter(c => c.id === 'starter-safety').length, 0);
      assert.equal(r3.json.prompts.filter(p => p.category === 'starter-safety').length, 0);
    });
    // --- the score window and hours reject bad values; nothing changes ---
    await check('TDP-33', 'P0', 'the score window, hours a day and My day refuse bad values and change nothing', async () => {
      const snap = fs.readFileSync(F('priorities.json'));
      for (const scores of [{ p: 11 }, { p: -1 }, { p: 5.5 }, { p: '5' }, { p: null }, { d: 1e400 }]) { const r = await post('/api/priorities/set', { id: alpha.id, scores }); assert.equal(r.json.ok, false, JSON.stringify(scores)); }
      for (const deadline of ['2026-02-30', '2026-13-01', '2026-02-29', '0000-01-01', 'tomorrow', 20261201]) { const r = await post('/api/priorities/set', { id: alpha.id, deadline }); assert.equal(r.json.ok, false, String(deadline)); }
      for (const h of [0, 17, 7.3, 'x', -8, '1e3', null]) { const r = await post('/api/priorities/settings', { hoursPerDay: h }); assert.equal(r.json.ok, false, String(h)); }
      assert.ok(fs.readFileSync(F('priorities.json')).equals(snap), 'priorities.json changed');
      const ts = fs.readFileSync(F('todo.json'));
      for (const h of [0, 17, 'x', null, '', -1, 1e9]) { const r = await post('/api/todo/settings', { dayHours: h }); assert.equal(r.json.ok, false, String(h)); }
      for (const s of [7, 59, '15x', -60, 1e9]) { const r = await post('/api/todo/add', { project: alpha.id, size: s }); assert.equal(r.json.ok, false, 'size ' + s); }
      assert.ok(fs.readFileSync(F('todo.json')).equals(ts), 'todo.json changed');
    });
    await check('TDP-34', 'P2', 'My day refuses a value that is not a number (true is not 1 hour)', async () => {
      const r = await post('/api/todo/settings', { dayHours: true });
      assert.equal(r.json.ok, false, 'dayHours true was taken as ' + (r.json.settings && r.json.settings.dayHours) + ' h');
    });
    // --- a care-plan change names every project before changing them; the look alone changes nothing ---
    await check('TDP-35', 'P0', 'a care-plan look (no mode) names every project that follows the category and changes nothing', async () => {
      await post('/api/priorities/set', { id: alpha.id, categories: ['client-a'] });
      await post('/api/priorities/set', { id: beta.id, categories: ['client-a'] });
      const s1 = snapshot();
      const look = await post('/api/priorities/category/care', { id: 'client-a', care: { handoverDays: 10, handoverMin: 10, checkEvery: 'week', checkMin: 10, paid: false } });
      assert.deepEqual(look.json.follows.sort(), ['alpha', 'beta']);
      const s2 = snapshot();
      for (const k of Object.keys(s1)) assert.equal(s2[k], s1[k], k + ' changed by the look');
    });
    await check('TDP-36', 'P1', 'the category window: Cancel in the care-change window leaves the name and owner as they were', async () => {
      const src = fs.readFileSync(path.join(ROOT, 'office', 'public', 'planner.js'), 'utf8');
      const fn = src.slice(src.indexOf('async function save() {', src.indexOf('function categoryWindow')), src.indexOf('careConfirm(id, name.value.trim(), look);'));
      assert.ok(fn.indexOf('/api/priorities/category/save') < 0 || fn.indexOf('/api/priorities/category/save') > fn.indexOf("'/api/priorities/category/care'"),
        'planner.js saves the name and owner (/category/save) before the care-change window opens, so its Cancel cannot undo them');
    });
  } finally { stop(); }

  // ===== Pure parts: dates, sums, judgements =====
  const Todo = lib('todo.js');
  const P = lib('priorities.js');
  const J = lib('judged.js');
  const R = lib('review.js');
  await check('TDP-40', 'P0', 'impossible dates are not dates (31 Apr, 29 Feb 2026, month 13, day 0, year 0)', async () => {
    const st = Todo.normalize({ items: [], checks: { alpha: { every: 'week', next: '2026-02-29' }, beta: { every: 'week', next: '2026-04-31' }, gamma: { every: 'week', next: '2026-13-01' } } }, '2026-11-28');
    assert.equal(st.checks.alpha.next, '2026-02-28'); assert.equal(st.checks.beta.next, '2026-04-30'); assert.equal(st.checks.gamma.next, '2026-11-28');
    for (const d of ['2026-02-29', '2026-04-31', '2026-13-01', '2026-01-00', '0000-01-01', '2026-1-1']) assert.equal(P.isDate(d), false, d);
    assert.equal(P.isDate('2028-02-29'), true);
  });
  await check('TDP-41', 'P0', 'next check dates: month ends, 29 Feb, year end', async () => {
    assert.equal(Todo.nextDate('2026-01-31', 'month'), '2026-02-28');
    assert.equal(Todo.nextDate('2028-01-31', 'month'), '2028-02-29');
    assert.equal(Todo.nextDate('2028-02-29', 'month'), '2028-03-29');
    assert.equal(Todo.nextDate('2026-12-31', 'month'), '2027-01-31');
    assert.equal(Todo.nextDate('2026-12-29', 'week'), '2027-01-05');
    assert.equal(Todo.nextDate('2026-03-31', 'month'), '2026-04-30');
  });
  // Time zones and clock changes: run the same day sums in a child per zone.
  const zoneScript = `
    const Todo = require(${JSON.stringify(path.join(ROOT, 'lib', 'todo.js'))});
    const P = require(${JSON.stringify(path.join(ROOT, 'lib', 'priorities.js'))});
    const out = [];
    const days = []; for (let d = new Date(2026, 0, 1, 12); d.getFullYear() < 2028; d.setDate(d.getDate() + 1)) days.push(Todo.dayOf(d));
    for (let i = 0; i + 7 < days.length; i++) {
      if (Todo.nextDate(days[i], 'week') !== days[i + 7]) out.push('week ' + days[i]);
      const ws = Todo.weekStart(days[i]); const wd = new Date(ws + 'T12:00:00').getDay(); if (wd !== 1) out.push('weekStart ' + days[i]);
      if (P.dayNumber(days[i], days[i + 7]) !== 8) out.push('calendar dayNumber ' + days[i]);
      // working days: count by hand
      let n = 0; for (let k = i; k <= i + 7; k++) { const g = new Date(days[k] + 'T12:00:00').getDay(); if (g !== 0 && g !== 6) n++; }
      if (P.dayNumber(days[i], days[i + 7], true) !== n) out.push('working dayNumber from ' + days[i] + ' got ' + P.dayNumber(days[i], days[i + 7], true) + ' want ' + n);
      if (P.isDate(days[i]) !== true) out.push('isDate ' + days[i]);
    }
    // the To Do's "from Mon 26" label
    const v = Todo.view({ items: [{ id: 'aaaaaaaaaa', project: 'x', name: 'x', size: 60, note: '', zone: 'today', kind: 'task', added: '2026-10-26', today: '2026-10-26', done: false, doneAt: null }], checks: {}, settings: { dayHours: 8, checksPerDay: 1, doneShow: 'week' } }, '2026-10-27', { x: 'x' });
    if (v.zones[0].items[0].from !== 'Mon 26') out.push('from label ' + v.zones[0].items[0].from);
    console.log(JSON.stringify(out.slice(0, 5).concat(out.length > 5 ? ['... ' + out.length + ' in all'] : [])));
  `;
  for (const [zone, level] of [['Europe/London', 'P0'], ['America/New_York', 'P0'], ['Australia/Lord_Howe', 'P0'], ['Pacific/Auckland', 'P0'], ['America/Santiago', 'P1'], ['America/Havana', 'P1']]) {
    await check('TDP-42-' + zone.replace(/\W/g, ''), level, 'day sums in ' + zone + ': next week, Monday of the week, stage days (calendar and working), from labels, over 2026-2027', async () => {
      const r = spawnSync(process.execPath, ['-e', zoneScript], { env: { ...process.env, TZ: zone }, encoding: 'utf8' });
      const out = JSON.parse(r.stdout.trim() || '["no output: ' + (r.stderr || '').slice(0, 100) + '"]');
      assert.deepEqual(out, []);
    });
  }
  await check('TDP-43', 'P0', 'quick checks with records a year ahead and a year back: the right ones come in, oldest first, one a day, and a tick sets the next from today', async () => {
    const s = Todo.normalize({ items: [], checks: { alpha: { every: 'week', next: '2027-11-28' }, beta: { every: 'month', next: '2025-11-28' }, gamma: { every: 'week', next: '2026-11-01' } }, settings: { checksPerDay: 1 } }, '2026-11-28');
    assert.equal(Todo.pullChecks(s, '2026-11-28'), 1);
    assert.equal(s.items[0].project, 'beta');
    assert.equal(Todo.pullChecks(s, '2026-11-28'), 0);
    Todo.done(s, s.items[0].id, true, '2026-11-28');
    assert.equal(s.checks.beta.next, '2026-12-28');
    assert.equal(Todo.pullChecks(s, '2026-11-29'), 1);
    assert.equal(s.items[1].project, 'gamma');
    assert.equal(Todo.tidy(s, '2026-11-29'), 0);
  });
  await check('TDP-44', 'P1', 'the clock run a year fast for a moment: ticking a quick check then does not hide it for a year once the clock is right', async () => {
    const s = Todo.normalize({ items: [], checks: { alpha: { every: 'week', next: '2026-11-28' } } }, '2026-11-28');
    Todo.pullChecks(s, '2027-11-28'); // the page opened while the clock was a year fast
    Todo.done(s, s.items[0].id, true, '2027-11-28');
    // clock put right: within a week the check is due again
    const due = s.checks.alpha.next <= '2026-12-05';
    assert.ok(due,'next check is ' + s.checks.alpha.next + ': it will not come up for a year');
  });
  await check('TDP-45', 'P1', 'the clock run fast: done rows are not all tidied away for good by one look', async () => {
    const s = Todo.normalize({ items: [{ id: 'aaaaaaaaaa', project: 'alpha', size: 60, zone: 'today', kind: 'task', added: '2026-11-27', today: '2026-11-27', done: true, doneAt: '2026-11-27' }] }, '2026-11-28');
    Todo.tidy(s, '2027-11-28');
    assert.equal(s.items.length, 1, 'yesterday\'s done row is gone after one look with the clock a year fast');
  });
  await check('TDP-46', 'P1', 'planner: a check-in date ahead of today (the clock was fast) does not keep a project at 0 days waiting, out of the last-hour pick, for a year', async () => {
    const w = P.waitingDays({ lastChecked: '2027-11-28' }, Date.UTC(2026, 9, 1), '2026-11-28');
    const w2 = P.waitingDays({ lastChecked: '2027-11-28' }, Date.UTC(2026, 9, 1), '2026-12-28');
    assert.ok(w2 > w, 'waiting stays ' + w + ' then ' + w2 + ': it never grows until 2027-11-28');
  });
  await check('TDP-47', 'P1', 'planner: a handover dated ahead of today (Shipped pressed with the clock fast) does not sit at "day 0 of 30" for a year', async () => {
    const s = P.standing({ stage: 'handover', stageSince: '2027-11-28' }, [], '2026-11-28');
    assert.ok(s.day >= 1, 'stage ' + s.stage + ', day ' + s.day + ' of ' + s.of);
  });
  await check('TDP-48', 'P0', 'the Today split: focus, last hour and check-ins add up to the day when they fit; never NaN or negative (2,000 random days)', async () => {
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let t = 0; t < 2000; t++) {
      const n = Math.floor(rnd() * 12);
      const projects = Array.from({ length: n }, (_, i) => ({ key: 'k' + i, name: 'n' + i, updated: Date.UTC(2026, 10, 1 + Math.floor(rnd() * 27)) }));
      const entries = Object.fromEntries(projects.map((p, i) => [p.key, { scores: { p: Math.floor(rnd() * 11), d: Math.floor(rnd() * 11), m: 0, c: 0, k: 0 }, ...(rnd() < 0.3 ? { stage: 'handover', stageSince: '2026-11-2' + Math.floor(rnd() * 9) } : {}), ...(rnd() < 0.2 ? { flag: 'needs' } : {}) }]));
      const hours = 1 + Math.floor(rnd() * 60) / 4;
      const plan = P.planDay({ projects, entries, cats: [], settings: { hoursPerDay: hours }, today: '2026-11-28' });
      const parts = [...plan.paid.map(x => x.min), ...plan.focus.map(x => x.min), plan.medium ? plan.medium.min : 0, ...plan.checkins.map(x => x.min), plan.low ? plan.low.min : 0];
      assert.ok(parts.every(m => Number.isFinite(m) && m >= 0), 'a NaN or negative minute');
      const sum = parts.reduce((a, b) => a + b, 0);
      if (plan.topMin + plan.bottomMin <= plan.totalMin && plan.focus.length) assert.equal(sum, plan.totalMin, 'sum ' + sum + ' vs day ' + plan.totalMin);
    }
  });
  await check('TDP-49', 'P2', 'the Today split never plans more than the day (care and check-ins past the hours are cut or moved, not just noted)', async () => {
    const projects = Array.from({ length: 8 }, (_, i) => ({ key: 'k' + i, name: 'n' + i, updated: 0 }));
    const entries = Object.fromEntries(projects.map(p => [p.key, { stage: 'handover', stageSince: '2026-11-27' }]));
    const plan = P.planDay({ projects, entries, cats: [], settings: { hoursPerDay: 1 }, today: '2026-11-28' });
    const sum = plan.topMin + plan.bottomMin + plan.focusMin;
    assert.ok(sum <= plan.totalMin, 'plans ' + sum + ' min on a ' + plan.totalMin + ' min day');
  });
  await check('TDP-50', 'P0', 'focus split: whole minutes, never negative, always the focus total (10,000 random splits)', async () => {
    let seed = 3; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let i = 0; i < 10000; i++) {
      const total = Math.floor(rnd() * 1000); const scores = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => Math.floor(rnd() * 120));
      const s = P.splitFocus(total, scores);
      assert.ok(s.every(x => Number.isInteger(x) && x >= 0), JSON.stringify([total, scores, s]));
      if (total > 0) assert.equal(s.reduce((a, b) => a + b, 0), total);
    }
  });
  await check('TDP-51', 'P0', 'Not a fault: a "false" that names no one place is refused, editing the line brings the finding back', async () => {
    for (const where of ['', '*', '.', '/', 'lib/*.js:2', 'lib/?.js:2']) assert.ok(J.refusal({ rule: 'INJ-003', file: J.fileOf(where), verdict: 'false', why: 'made-up', fp: 'abc' }), 'not refused: ' + JSON.stringify(where));
    const dir = path.join(PROJ, 'alpha');
    const file = path.join(T, 'judged-probe.json');
    fs.rmSync(file, { force: true });
    const r = J.addEntry(file, 'k', { rule: 'INJ-003', where: 'lib/a.js:1', verdict: 'false', why: 'made-up reason' }, dir);
    assert.ok(r.ok, r.error);
    const f1 = { rule: 'INJ-003', where: 'lib/a.js:1', fp: J.fingerprint('const a = 1;') };
    const f2 = { rule: 'INJ-003', where: 'lib/a.js:1', fp: J.fingerprint('const a = 2;') };
    const f3 = { rule: 'INJ-003', where: 'lib/b.js:1', fp: J.fingerprint('const a = 1;') };
    const f4 = { rule: 'INJ-009', where: 'lib/a.js:1', fp: J.fingerprint('const a = 1;') };
    const out = J.applyJudged([f1, f2, f3, f4], J.entriesFor(file, 'k'));
    assert.equal(out.setAside.length, 1); assert.equal(out.findings.length, 3);
    fs.rmSync(file, { force: true });
  });
  await check('TDP-52', 'P1', 'Not a fault: a hand-edited judged.json with a null entry does not stop every later judgement for that project', async () => {
    const file = path.join(T, 'judged-probe2.json');
    fs.writeFileSync(file, JSON.stringify({ projects: { k: [null] } }));
    let r; try { r = J.addEntry(file, 'k', { rule: 'INJ-003', where: 'lib/a.js:1', verdict: 'false', why: 'made-up reason' }, path.join(PROJ, 'alpha')); } catch (e) { r = { ok: false, error: 'threw ' + e.message }; }
    fs.rmSync(file, { force: true });
    assert.ok(r.ok, r.error);
  });
  await check('TDP-53', 'P0', 'review prompt and findings parser: a 300-character place is refused, markup and control characters never reach a field raw', async () => {
    const t = '## Findings\n| Id | Severity | Category | Where | Evidence | Fix |\n|---|---|---|---|---|---|\n| AI-1 | High | 1 | ' + 'b'.repeat(299) + ':1 | x | y |\n| AI-2 | High | 1 | lib/a.js:1 | <img src=x>\u0007\u202e | <b> |\n';
    const r = R.parseFindings(t);
    assert.equal(r.refused.length, 1);
    assert.ok(!/[\u0007\u202e]/.test(r.rows[0].evidence));
  });
}

main().catch(e => { fails++; console.log('FAIL TDP-00: the audit script ran to the end -- ' + (e && e.stack || e)); })
  .finally(() => {
    stop();
    for (const n of ['judged-probe.json', 'judged-probe2.json']) fs.rmSync(path.join(T, n), { force: true });
    console.log(`\n# ${oks} ok, ${fails} FAIL (P0), ${todos} todo (P1/P2)`);
    process.exitCode = fails ? 1 : 0;
  });
