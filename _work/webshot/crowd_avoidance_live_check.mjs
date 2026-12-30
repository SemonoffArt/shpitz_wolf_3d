// Live verification of the mutual animal avoidance release on GitHub Pages.
// Checks that index.html / app.js / fauna.js match the local release, then
// exercises the deployed code: staged hare-around-bird and hare-around-hare
// detours, a 60 s natural simulation without body overlap, and coarse-dt
// swept safety. One browser, pages opened sequentially.
// Run from _work/webshot after the Pages workflow for the code commit is green:
//   node crowd_avoidance_live_check.mjs
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const WEB = path.join(ROOT, 'deliverables', 'web');
const BASE = 'https://semonoffart.github.io/shpitz_wolf_3d/';
const OUT = 'D:/7Art/shptz/_work/theme52/live';
fs.mkdirSync(OUT, { recursive: true });
let passed = 0, failed = 0;
const report = { checks: [], errors: [], files: {} };
function ok(name, cond, detail) {
  if (cond) passed += 1; else failed += 1;
  report.checks.push({ name, ok: !!cond, detail });
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${cond ? '' : ' ' + JSON.stringify(detail).slice(0, 1800)}`);
}
const norm = (s) => s.replace(/\r\n/g, '\n');
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').toUpperCase();
async function remote(name) {
  const url = `${BASE}${name}?live=${Date.now()}`;
  const res = await fetch(url, { headers: { 'cache-control': 'no-cache' } });
  return { url, status: res.status, text: norm(await res.text()) };
}
for (const f of ['index.html', 'app.js', 'fauna.js']) {
  const loc = norm(fs.readFileSync(path.join(WEB, f), 'utf8'));
  const rem = await remote(f);
  report.files[f] = { localBytes: Buffer.byteLength(loc), liveBytes: Buffer.byteLength(rem.text), liveSha: sha(rem.text), localSha: sha(loc), status: rem.status };
  ok(`live_${f}_matches_local_release`, rem.status === 200 && rem.text === loc, { status: rem.status, liveSha: sha(rem.text), localSha: sha(loc) });
}
const idx = fs.readFileSync(path.join(WEB, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(WEB, 'app.js'), 'utf8');
ok('live_versions_app_v62_fauna_v60_models_v56',
  idx.includes('src="./app.js?v=62"') && app.includes("from './fauna.js?v=60'") && app.includes("const MODEL_ASSET_VERSION = '56';"), {});

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars'],
  defaultViewport: { width: 1100, height: 720, deviceScaleFactor: 1 }, protocolTimeout: 600000,
});
const page = await browser.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push('PAGE ' + String(e.message || e)));
page.on('console', (m) => {
  if (m.type() === 'error' && !/AudioContext|Failed to load resource|abacus/i.test(m.text())) errs.push('CONSOLE ' + m.text());
});
async function boot(tag) {
  await page.goto(`${BASE}?viewsKey=qa-crowd-live-${tag}-${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => document.getElementById('loader')?.classList.contains('hidden'), { timeout: 120000, polling: 150 });
  await page.addStyleTag({ content: '*{transition:none!important;animation:none!important}' });
}

// Staged detours on the live code.
await boot('staged');
const staged = await page.evaluate(() => {
  const F = window.__fauna;
  F.hold(true); F.setAuto(false);
  const love = document.getElementById('loveToggle');
  if (love && love.getAttribute('aria-pressed') === 'true') love.click();
  const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  function lineSafe(a, b, pad) {
    for (let k = 0; k <= 90; k++) if (!F.navSafe(a.x + (b.x - a.x) * k / 90, a.z + (b.z - a.z) * k / 90, pad)) return false;
    return true;
  }
  let lane = null;
  outer: for (const z of [-6.4, -6.2, -6.0, -5.8, -5.6, -5.4, -5.2, -5.0, -4.8, -4.4]) {
    for (let x0 = -3.4; x0 <= 0.2; x0 += 0.3) {
      const S = { x: +x0.toFixed(2), z }, T = { x: +(x0 + 4.0).toFixed(2), z }, B = { x: +(x0 + 2.0).toFixed(2), z };
      if (Math.hypot(S.x, S.z) > 8.3 || Math.hypot(T.x, T.z) > 8.3 || !lineSafe(S, T, 0.30)) continue;
      if (!F.navSafe(B.x, B.z, 0.30) || !F.navSafe(B.x, B.z + 0.8, 0.30) || !F.navSafe(B.x, B.z - 0.8, 0.30)) continue;
      lane = { S, T, B }; break outer;
    }
  }
  if (!lane) return { error: 'no safe lane' };
  const { S, T, B } = lane;
  const lanePts = [];
  for (let k = 0; k <= 16; k++) lanePts.push({ x: S.x + (T.x - S.x) * k / 16, z: S.z + (T.z - S.z) * k / 16 });
  function pickSpot(avoid) {
    let best = null;
    for (let x = -7.75; x <= 7.75; x += 0.25) for (let z = -7.75; z <= 7.75; z += 0.25) {
      if (Math.hypot(x, z) > 7.7 || !F.navSafe(x, z, 0.32)) continue;
      if (lanePts.some((p) => Math.hypot(p.x - x, p.z - z) < 2.8)) continue;
      if (avoid.some((p) => Math.hypot(p.x - x, p.z - z) < (p.r || 0) + 1.8)) continue;
      const score = Math.abs(Math.hypot(x, z) - 6) + Math.hypot(x, z) * 0.02;
      if (!best || score < best.score) best = { x, z, score };
    }
    return best ? { x: +best.x.toFixed(2), z: +best.z.toFixed(2) } : null;
  }
  const avoid = [S, T, B, { x: 2.54, z: 1.57 }, { x: 3.44, z: 1.48 }, { x: 3.15, z: 2.6 }];
  const aux = [];
  for (let i = 0; i < 5; i++) { const p = pickSpot(avoid); if (!p) return { error: 'no aux spot' }; aux.push(p); avoid.push(p); }
  const [h2, h3, b2, b3, gooseSpot] = aux;
  const c0 = F.crowd();
  function run(blockerId, blockerPt) {
    F.placeAnimal('hare-1', S.x, S.z); F.placeAnimal('hare-2', h2.x, h2.z); F.placeAnimal('hare-3', h3.x, h3.z);
    F.placeAnimal('bird-1', B.x, B.z); F.placeAnimal('bird-2', b2.x, b2.z); F.placeAnimal('bird-3', b3.x, b3.z);
    F.placeAnimal('goose-1', gooseSpot.x, gooseSpot.z); F.placeAnimal(blockerId, blockerPt.x, blockerPt.z);
    F.setHareTarget('hare-1', T.x, T.z);
    const pinned = [['hare-2', h2], ['hare-3', h3], ['bird-1', B], ['bird-2', b2], ['bird-3', b3], ['goose-1', gooseSpot]];
    if (blockerId === 'hare-2') pinned[0] = ['hare-2', blockerPt];
    if (blockerId === 'bird-1') pinned[2] = ['bird-1', blockerPt];
    let minDist = Infinity, lateral = 0, pathLen = 0, steps = 0, reached = false, prev = { x: S.x, z: S.z };
    for (let i = 0; i < 2100; i++) {
      for (const [id, p] of pinned) F.placeAnimal(id, p.x, p.z);
      F.step(1 / 60, 1); steps += 1;
      const c = F.crowd(), h = c.animals.find((a) => a.id === 'hare-1'), bl = c.animals.find((a) => a.id === blockerId);
      minDist = Math.min(minDist, Math.hypot(h.x - bl.x, h.z - bl.z));
      lateral = Math.max(lateral, Math.abs(h.z - S.z));
      pathLen += Math.hypot(h.x - prev.x, h.z - prev.z);
      prev = { x: h.x, z: h.z };
      if (Math.hypot(h.x - T.x, h.z - T.z) < 0.26) { reached = true; if (i > 20) break; }
    }
    const softGap = c0.radii.hare + c0.radii[blockerId === 'bird-1' ? 'birds' : 'hare'] + c0.buffer;
    const hd = F.hareDebug().find((h) => h.id === 'hare-1');
    return { blocker: blockerId, steps, reached, minDist: +minDist.toFixed(4), softGap: +softGap.toFixed(2), lateral: +lateral.toFixed(3), pathLen: +pathLen.toFixed(2), straight: +D(S, T).toFixed(2), crowdDetours: hd.crowdDetours, roamRescues: hd.roamRescues };
  }
  const bird = run('bird-1', B), hare = run('hare-2', B);
  return { lane, bird, hare, radii: c0.radii, buffer: c0.buffer };
});
report.staged = staged;
const goodDetour = (x, tolerant) => x && x.reached && x.steps < 2000 && x.minDist >= x.softGap - tolerant
  && x.lateral >= 0.35 && x.pathLen > x.straight + 0.1 && x.crowdDetours > 0;
ok('live_staged_hare_goes_around_bird', goodDetour(staged.bird, 0.025), staged.error || staged.bird);
ok('live_staged_hare_goes_around_hare', goodDetour(staged.hare, 0.03), staged.error || staged.hare);

// Natural 60 s on the live code.
await boot('natural');
const natural = await page.evaluate(() => {
  const F = window.__fauna;
  F.hold(true);
  const buf = F.crowd().buffer;
  const s = { steps: 0, hard: [], soft: [], softCount: 0, softByPair: {}, pairs: 0, prevPairs: 0, flights: 0, lastFlight: false, landingChecked: 0, landingOk: 0, chase: false };
  for (let k = 0; k < 3600; k++) {
    F.step(1 / 60, 1); s.steps += 1;
    const c = F.crowd(), a = c.animals, active = F.pairs().active;
    const pairSet = new Set();
    for (const p of active) if (p.with) pairSet.add([p.id, p.with].sort().join('|'));
    for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) {
      const u = a[i], v = a[j];
      if (!u.grounded || !v.grounded) continue;
      const d = Math.hypot(u.x - v.x, u.z - v.z), body = u.radius + v.radius;
      const paired = u.kind === 'hare' && v.kind === 'hare' && pairSet.has([u.id, v.id].sort().join('|'));
      const chase = (u.kind === 'goose' && u.mode === 'chase' && u.target === v.id) || (v.kind === 'goose' && v.mode === 'chase' && v.target === u.id);
      if (chase) s.chase = true;
      if (!paired && d < body - 0.004 && s.hard.length < 12) s.hard.push({ k, a: u.id, b: v.id, d: +d.toFixed(3), body: +body.toFixed(2) });
      if (!paired && !chase && u.kind !== 'goose' && v.kind !== 'goose' && d < body + buf - 0.03) {
        s.softCount += 1;
        const key = [u.id, v.id].sort().join('|');
        s.softByPair[key] = (s.softByPair[key] || 0) + 1;
        if (s.soft.length < 12) s.soft.push({ k, a: u.id, b: v.id, d: +d.toFixed(3), soft: +(body + buf).toFixed(2) });
      }
    }
    s.pairs = F.pairs().count;
    const flying = F.birdsFlying();
    if (flying) {
      for (const b of F.birdDebug().filter((b) => b.flyT > 0)) { s.landingChecked += 1; if (b.landingCrowdClear === true) s.landingOk += 1; }
    }
    if (flying && !s.lastFlight) s.flights += 1;
    s.lastFlight = flying;
  }
  s.finalHares = F.hareDebug().map((h) => ({ id: h.id, crowdDetours: h.crowdDetours, roamRescues: h.roamRescues, fleeRescues: h.fleeRescues }));
  s.gooseDetours = F.crowd().animals.find((a) => a.id === 'goose-1').detours;
  return s;
});
report.natural = natural;
// Hard body clearance is absolute; the extra 0.10 m soft buffer may yield for
// a few frames in a tight cluster (hard fallback in crowdMove), never longer.
ok('live_natural_60s_no_body_overlap_and_soft_squeezes_bounded', natural.hard.length === 0 && natural.softCount <= 45,
  { hard: natural.hard, softCount: natural.softCount, softByPair: natural.softByPair, softExamples: natural.soft.slice(0, 6) });
ok('live_natural_scene_still_pairs_chases_and_flies_with_clear_landing', natural.pairs >= 1 && natural.chase && natural.flights >= 1 && natural.landingChecked > 0 && natural.landingOk === natural.landingChecked,
  { pairs: natural.pairs, chase: natural.chase, flights: natural.flights, landingChecked: natural.landingChecked, landingOk: natural.landingOk });
ok('live_hares_and_goose_use_avoidance_detours', natural.gooseDetours > 0 && natural.finalHares.some((h) => h.crowdDetours > 0), { gooseDetours: natural.gooseDetours, hares: natural.finalHares });

const coarse = await page.evaluate(() => {
  const F = window.__fauna;
  const s = { steps: 0, hard: [] };
  for (let k = 0; k < 240; k++) {
    F.step(0.35, 1); s.steps += 1;
    const a = F.crowd().animals, active = F.pairs().active;
    const pairSet = new Set();
    for (const p of active) if (p.with) pairSet.add([p.id, p.with].sort().join('|'));
    for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) {
      const u = a[i], v = a[j];
      if (!u.grounded || !v.grounded) continue;
      const d = Math.hypot(u.x - v.x, u.z - v.z), body = u.radius + v.radius;
      if (u.kind === 'hare' && v.kind === 'hare' && pairSet.has([u.id, v.id].sort().join('|'))) continue;
      if (d < body - 0.006 && s.hard.length < 12) s.hard.push({ k, a: u.id, b: v.id, d: +d.toFixed(3), body: +body.toFixed(2) });
    }
  }
  return s;
});
report.coarse = coarse;
ok('live_coarse_dt_swept_no_overlap', coarse.hard.length === 0, coarse.hard);

report.errors = errs;
ok('live_crowd_check_no_page_or_console_errors', errs.length === 0, errs.slice(0, 10));
report.passed = passed; report.failed = failed; report.total = passed + failed;
fs.writeFileSync(path.join(OUT, 'crowd_avoidance_live_report.json'), JSON.stringify(report, null, 1));
console.log(`CROWD_AVOIDANCE_LIVE_CHECK ${passed}/${passed + failed} passed; errors=${failed}`);
await browser.close();
process.exit(failed ? 1 : 0);
