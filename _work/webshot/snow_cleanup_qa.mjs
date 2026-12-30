// QA for the requested winter-scene cleanup:
//   remove the two small drifts behind/right of the camper
//   (-4.35, 3.10) and (-2.25, 4.80) and the small inner rock beside the stump
//   and the big yellow boulder (4.43, 5.40).  All other 8 drifts and 12 rocks
//   must stay exactly where they were; the removed spots must become walkable.
// Also checks the cache-busted winter.js / app.js release and, with --live,
// that GitHub Pages serves this exact release and behaves the same.
// Run from _work/webshot (local server on :8765):
//   node snow_cleanup_qa.mjs          local
//   node snow_cleanup_qa.mjs --live   GitHub Pages
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const WEB = path.join(ROOT, 'deliverables', 'web');
const OUT = 'D:/7Art/shptz/_work/test_shape'; fs.mkdirSync(OUT, { recursive: true });
const LIVE = process.argv.includes('--live');
const BASEURL = LIVE ? 'https://semonoffart.github.io/shpitz_wolf_3d/' : 'http://127.0.0.1:8765/';
const norm = (s) => s.replace(/\r\n/g, '\n');
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').toUpperCase();
let passed = 0, failed = 0;
const report = { live: LIVE, checks: [], errors: [] };
function ok(name, cond, detail) {
  if (cond) passed += 1; else failed += 1;
  report.checks.push({ name, ok: !!cond, detail });
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${cond ? '' : ' ' + JSON.stringify(detail).slice(0, 2200)}`);
}

const winterSrc = norm(fs.readFileSync(path.join(WEB, 'winter.js'), 'utf8'));
const appSrc = norm(fs.readFileSync(path.join(WEB, 'app.js'), 'utf8'));
const indexSrc = norm(fs.readFileSync(path.join(WEB, 'index.html'), 'utf8'));
const faunaSrc = norm(fs.readFileSync(path.join(WEB, 'fauna.js'), 'utf8'));

// ── static guards ───────────────────────────────────────────────────────────
const pileBlock = winterSrc.slice(winterSrc.indexOf('const piles = ['), winterSrc.indexOf('];', winterSrc.indexOf('const piles = [')) + 2);
const pileEntries = [...pileBlock.matchAll(/^\s*\[(-?[\d.]+),\s*(-?[\d.]+),\s*([\d.]+),\s*([\d.]+),\s*([\d.]+),\s*(-?[\d.]+)\]/gm)];
ok('source_two_small_rear_right_drifts_removed_from_piles_and_8_stay',
  !winterSrc.includes('[-4.35, 3.10, 0.46, 0.13, 0.66, -0.40]')
  && !winterSrc.includes('[-2.25, 4.80, 0.48, 0.13, 0.68, 0.20]')
  && pileEntries.length === 8
  && !winterSrc.includes('[-4.35, -3.25, 0.54') && !winterSrc.includes('[4.55, -3.85, 0.50')
  && winterSrc.includes('[5.00, 4.15, 0.56, 0.17, 0.80, 0.35]') && winterSrc.includes('[6.35, 4.10, 0.54, 0.16, 0.78, -0.30]')
  && winterSrc.includes('[8.10, 1.35, 0.76, 0.22, 1.05, 0.25]') && winterSrc.includes('[7.35, -2.35, 0.74, 0.21, 1.05, -0.30]')
  && winterSrc.includes('[-6.35, 2.90, 0.78, 0.22, 1.08, 0.35]') && winterSrc.includes('[-6.25, -3.75, 0.80, 0.23, 1.10, 0.30]')
  && winterSrc.includes('[0.95, -8.15, 0.86, 0.23, 1.18, 0.05]') && winterSrc.includes('[8.85, 0.15, 0.70, 0.21, 1.00, -0.15]'),
  { pileEntries: pileEntries.length });
ok('source_inner_rock_omitted_without_changing_rng_or_other_rocks',
  appSrc.includes('const removedRock = (x, z) => Math.hypot(x - 4.43, z - 5.40) < 0.05;')
  && appSrc.includes('for (let i = 0; i < 13; i++)') && appSrc.includes('const omit = removedRock(cx, cz);')
  && appSrc.includes('if (!omit) navObstacles.push({ x: cx, z: cz, r: 0.85 * s + 0.12, kind: \'rock\' });')
  && appSrc.includes('if (!omit) {\n      meadowGroup.add(rock);\n      snowRocks.push(rock);\n    }')
  && appSrc.includes("from './winter.js?v=60'") && indexSrc.includes('src="./app.js?v=62"')
  && appSrc.includes("from './fauna.js?v=60'") && appSrc.includes("const MODEL_ASSET_VERSION = '56';"), {});

// ── optional live code identity ─────────────────────────────────────────────
if (LIVE) {
  for (const [f, local] of [['index.html', indexSrc], ['app.js', appSrc], ['winter.js', winterSrc], ['fauna.js', faunaSrc]]) {
    const res = await fetch(`${BASEURL}${f}?live=${Date.now()}`, { headers: { 'cache-control': 'no-cache' } });
    const rem = norm(await res.text());
    ok(`live_${f}_matches_local_release`, res.status === 200 && rem === local, { status: res.status, liveSha: sha(rem), localSha: sha(local) });
  }
}

// ── browser runtime ─────────────────────────────────────────────────────────
const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars'],
  defaultViewport: { width: 1200, height: 760, deviceScaleFactor: 1 }, protocolTimeout: 300000,
});
const page = await browser.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push('PAGE ' + String(e.message || e)));
page.on('console', (m) => { if (m.type() === 'error' && !/AudioContext|Failed to load resource|abacus/i.test(m.text())) errs.push('CONSOLE ' + m.text()); });
await page.goto(`${BASEURL}?viewsKey=qa-snow-cleanup-${LIVE ? 'live-' : ''}${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction(() => document.getElementById('loader')?.classList.contains('hidden'), { timeout: 120000, polling: 150 });
const data = await page.evaluate(() => {
  const F = window.__fauna, I = window.__season.info(), W = window.__winter, d = W.debug(), sn = W._snow;
  const obs = F.obstacles();
  const kinds = obs.reduce((m, o) => (m[o.kind] = (m[o.kind] || 0) + 1, m), {});
  return {
    season: I.season, scripts: [...document.querySelectorAll('script[type=module]')].map((s) => s.getAttribute('src')),
    driftsDebug: d.snow.drifts, driftList: d.snow.driftList, rockCaps: d.snow.rockCaps,
    rockCapsVisible: sn.rockCaps.filter((c) => c.visible).length, pileCount: sn.pileInst.count,
    totalObs: obs.length, kinds,
    drifts: obs.filter((o) => o.kind === 'drift'),
    rocks: obs.filter((o) => o.kind === 'rock'),
    removedWalkable: {
      d2: F.navSafe(-4.35, 3.1, 0.2), d3: F.navSafe(-2.25, 4.8, 0.2), rock: F.navSafe(4.43, 5.4, 0.2),
    },
  };
});
report.runtime = data;
const EXP_DRIFTS = [[5, 4.15], [6.35, 4.1], [8.1, 1.35], [7.35, -2.35], [-6.35, 2.9], [-6.25, -3.75], [0.95, -8.15], [8.85, 0.15]];
const EXP_ROCKS = [[-6.44, -3.06], [0.94, 6.2], [10.01, 2.53], [-10.2, 0.91], [-6.4, -7.28], [0.01, 8.3], [-1.39, 9.17], [-5.71, 8.52], [-4.33, -9.01], [10.45, 2.07], [-9.59, -1.65], [0.1, -9.12]];
const REMOVED_DRIFTS = [[-4.35, 3.1], [-2.25, 4.8]];
const REMOVED_ROCK = [4.43, 5.4];
function oneSet(actual, expected, eps = 0.02) {
  if (actual.length !== expected.length) return false;
  const used = new Set();
  for (const [ex, ez] of expected) {
    const i = actual.findIndex((p, k) => !used.has(k) && Math.abs(p.x - ex) <= eps && Math.abs(p.z - ez) <= eps);
    if (i < 0) return false;
    used.add(i);
  }
  return true;
}
ok('runtime_winter_scene_has_exactly_8_drifts_and_12_rocks_111_nav_obstacles',
  data.season === 'winter' && data.driftsDebug === 8 && data.driftList.length === 8 && data.pileCount === 8
  && data.rockCaps === 12 && data.rockCapsVisible === 12 && data.totalObs === 111
  && data.kinds.tree === 65 && data.kinds.bush === 26 && data.kinds.drift === 8 && data.kinds.rock === 12,
  { season: data.season, driftsDebug: data.driftsDebug, pileCount: data.pileCount, rockCaps: data.rockCaps, rockCapsVisible: data.rockCapsVisible, totalObs: data.totalObs, kinds: data.kinds });
ok('runtime_two_marked_drifts_and_small_rock_are_absent_from_render_and_nav',
  oneSet(data.drifts, EXP_DRIFTS) && oneSet(data.rocks, EXP_ROCKS)
  && data.driftList.every((q) => !REMOVED_DRIFTS.some(([x, z]) => Math.abs(q.x - x) < 0.01 && Math.abs(q.z - z) < 0.01))
  && !data.rocks.some((o) => Math.abs(o.x - REMOVED_ROCK[0]) < 0.02 && Math.abs(o.z - REMOVED_ROCK[1]) < 0.02),
  { drifts: data.drifts.map((o) => [o.x, o.z]), rocks: data.rocks.map((o) => [o.x, o.z]) });
ok('runtime_all_8_other_drifts_and_12_other_rocks_unchanged',
  oneSet(data.drifts, EXP_DRIFTS) && oneSet(data.rocks, EXP_ROCKS)
  && data.driftList.every((q) => EXP_DRIFTS.some(([x, z]) => Math.abs(q.x - x) < 0.01 && Math.abs(q.z - z) < 0.01)),
  { driftCount: data.drifts.length, rockCount: data.rocks.length });
ok('runtime_removed_drift_and_rock_spots_are_now_walkable',
  data.removedWalkable.d2 === true && data.removedWalkable.d3 === true && data.removedWalkable.rock === true,
  data.removedWalkable);
report.errors = [...errs];
ok('snow_cleanup_no_page_or_console_errors', errs.length === 0, errs.slice(0, 10));
report.passed = passed; report.failed = failed; report.total = passed + failed;
fs.writeFileSync(path.join(OUT, LIVE ? 'snow_cleanup_live_report.json' : 'snow_cleanup_qa.json'), JSON.stringify(report, null, 1));
console.log(`SNOW_CLEANUP_QA${LIVE ? '_LIVE' : ''} ${passed}/${passed + failed} passed; errors=${failed}`);
await browser.close();
process.exit(failed ? 1 : 0);
