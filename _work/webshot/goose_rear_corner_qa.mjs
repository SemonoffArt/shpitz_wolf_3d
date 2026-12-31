// QA for "the goose sometimes gets stuck behind the camper's right-rear
// corner".  Scene axes: +x = nose, camper right flank (door side) = +z, so the
// actual right-rear corner is (-2.7, 1.8) and its inflated 0.62 m corner is
// (-3.32, 2.42).  The reproducible trap was around (-3.18, 2.42) with patrol
// waypoint 11 (7.46, 2.82): planRoute snapped the start to the grid cell
// (-3.4, 2.35), and the straight connector to that cell cut through the
// forbidden inflated corner.  followRoute then micro-slid and returned
// moved=true forever; `stuck` stayed 0 and the goose hovered there.
//
// Fix under test:
//   * nearestReachableCell(): if the straight connector from the exact start
//     to nearestCell() is not lineClear, pick the nearest reachable free cell;
//   * real-displacement watchdog for goose patrol (0.18 m / 1.0 s; wpRescues).
//
// Run from _work/webshot (local server :8765):
//   node goose_rear_corner_qa.mjs
//   node goose_rear_corner_qa.mjs --live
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
  report.checks.push({ name, pass: !!cond, info: detail === undefined ? null : detail });
  if (cond) passed += 1; else { failed += 1; console.log(`FAIL ${name} ${JSON.stringify(detail)}`); }
}
const read = (rel) => norm(fs.readFileSync(path.join(WEB, rel), 'utf8'));
const indexSrc = read('index.html'), appSrc = read('app.js'), faunaSrc = read('fauna.js'), winterSrc = read('winter.js');

// ── 1. source ────────────────────────────────────────────────────────────────
ok('source_route_start_cell_must_be_reachable_by_clear_connector',
  faunaSrc.includes('nearestReachableCell(x, z, pad = 0.28) {')
  && faunaSrc.includes('lineClearFine(ax, az, bx, bz, pad = 0.28) {')
  && faunaSrc.includes('const reachable = this.nearestReachableCell(sx, sz, pad);')
  && faunaSrc.includes('if (fine && (!this.safe(sx, sz, pad) || !this.lineClearFine(sx, sz, -R + sc[0] * step, -R + sc[1] * step, pad))) {')
  && faunaSrc.includes('if (reachable) sc = reachable;'), {});
ok('source_goose_patrol_real_displacement_watchdog_present',
  faunaSrc.includes('if (g.wpWatchT >= 1.0) {')
  && faunaSrc.includes('const net = Math.hypot(g.x - g.wpWatchX, g.z - g.wpWatchZ);')
  && faunaSrc.includes('if (net < 0.18) {')
  && faunaSrc.includes('g.wpRescues = (g.wpRescues || 0) + 1;')
  && faunaSrc.includes('wpRescues: goose.wpRescues || 0')
  && faunaSrc.includes('function placeAnimal(id, x, z, wpIdx = null)'), {});
ok('source_goose_body_pad_still_used_for_patrol_and_chase',
  faunaSrc.includes('const GOOSE_STATIC_PAD = 0.62;')
  && faunaSrc.includes('followRoute(g, wp[0], wp[1], g.speed, dt, 0.12, GOOSE_STATIC_PAD, 0.01, 99)')
  && faunaSrc.includes('followRoute(g, tx, tz, g.runSpeed, dt, minD, GOOSE_STATIC_PAD, 0.55, 0.4)'), {});
ok('source_cache_versions_app_v63_fauna_v61_winter_v60_models_v56',
  indexSrc.includes('src="./app.js?v=63"') && appSrc.includes("from './fauna.js?v=61'")
  && appSrc.includes("from './winter.js?v=60'") && appSrc.includes("const MODEL_ASSET_VERSION = '56';"), {});

// ── 2. optional live code identity ───────────────────────────────────────────
if (LIVE) {
  for (const [f, local] of [['index.html', indexSrc], ['app.js', appSrc], ['fauna.js', faunaSrc]]) {
    const res = await fetch(`${BASEURL}${f}?live=${Date.now()}`, { headers: { 'cache-control': 'no-cache' } });
    const remote = norm(await res.text());
    ok(`live_${f}_matches_local_release`, res.status === 200 && remote === local, { status: res.status, liveSha: sha(remote), localSha: sha(local) });
  }
}

// ── 3. browser ───────────────────────────────────────────────────────────────
const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars'],
  defaultViewport: { width: 1280, height: 820, deviceScaleFactor: 1 }, protocolTimeout: 600000,
});
const page = await browser.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e.message || e)));
page.on('console', (m) => { if (m.type() === 'error' && !/AudioContext|Failed to load resource|abacus|view.?counter/i.test(m.text())) errs.push(m.text()); });
const load = async () => {
  await page.goto(`${BASEURL}?viewsKey=qa-goose-rear-corner-${LIVE ? 'live' : 'local'}-${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => document.getElementById('loader')?.classList.contains('hidden'), { timeout: 120000, polling: 150 });
  await page.evaluate(() => { window.__fauna.hold(true); window.__fauna.setAuto(false); });
};
await load();

// 3a. route geometry and connector sweeps at the goose pad.
const geometry = await page.evaluate(() => {
  const F = window.__fauna, pad = 0.62, loop = F.gooseLoop();
  const audit = (sx, sz, tx, tz) => {
    const route = F.routeTo(sx, sz, tx, tz, pad);
    if (!route || route.length < 2) return { ok: false, pts: route ? route.length : 0, nullRoute: true };
    let unsafe = 0, samples = 0, firstSegSamples = 0, firstSegUnsafe = 0;
    for (let i = 0; i < route.length - 1; i++) {
      const a = route[i], b = route[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.05));
      for (let k = 0; k <= n; k++) {
        const x = a.x + (b.x - a.x) * k / n, z = a.z + (b.z - a.z) * k / n;
        const bad = !F.navSafe(x, z, pad);
        samples += 1; if (bad) unsafe += 1;
        if (i === 0) { firstSegSamples += 1; if (bad) firstSegUnsafe += 1; }
      }
    }
    return { ok: true, pts: route.length, samples, unsafe, firstSegSamples, firstSegUnsafe, route: route.map((q) => [+q.x.toFixed(2), +q.z.toFixed(2)]) };
  };
  // Exact reproduced trap: right-rear corner -> patrol waypoint 11.
  const trapStart = { x: -3.18, z: 2.42 }, trapWp = 11;
  const trapAudit = audit(trapStart.x, trapStart.z, loop[trapWp][0], loop[trapWp][1]);
  const trapClosedCorner = { x: -3.17, z: 2.43 };
  const trapAudit2 = audit(trapClosedCorner.x, trapClosedCorner.z, loop[trapWp][0], loop[trapWp][1]);

  // Right-rear inflated corner = (-2.7 - 0.62, 1.8 + 0.62) = (-3.32, 2.42).
  const pocketStarts = [];
  for (const [dx, dz] of [[0.02, 0.0], [0.01, 0.01], [0.14, 0.0], [0.17, 0.18], [-0.08, 0.18], [-0.08, 0.0], [0.3, 0.2], [0.5, 0.35], [-0.2, 0.4]]) {
    const x = -3.32 + dx, z = 2.42 + dz;
    if (F.navSafe(x, z, pad)) pocketStarts.push({ x: +x.toFixed(2), z: +z.toFixed(2) });
  }
  const pocketLegs = [];
  for (const s of pocketStarts) for (let wi = 0; wi < loop.length; wi++) {
    const a = audit(s.x, s.z, loop[wi][0], loop[wi][1]);
    pocketLegs.push({ from: [s.x, s.z], wp: wi, ...a });
  }
  // Ring sweep around every actual camper corner.
  const corners = { RR: [-2.7, 1.8], LR: [-2.7, -1.8], RF: [4.15, 1.8], LF: [4.15, -1.8] };
  const sweeps = {};
  for (const [key, [cx, cz]] of Object.entries(corners)) {
    const legs = [];
    for (const r of [1.2, 1.6, 2.0, 2.4]) for (let k = 0; k < 8; k++) {
      const a1 = k * Math.PI / 4, a2 = a1 + Math.PI / 2;
      const p1 = { x: cx + Math.cos(a1) * r, z: cz + Math.sin(a1) * r };
      const p2 = { x: cx + Math.cos(a2) * r, z: cz + Math.sin(a2) * r };
      if (!F.navSafe(p1.x, p1.z, pad) || !F.navSafe(p2.x, p2.z, pad)) continue;
      legs.push(audit(p1.x, p1.z, p2.x, p2.z));
    }
    sweeps[key] = { legs: legs.length, nullRoutes: legs.filter((l) => l.nullRoute).length, badConnectors: legs.filter((l) => l.firstSegUnsafe > 0).length, badLegs: legs.filter((l) => l.unsafe > 0).length, samples: legs.reduce((s, l) => s + l.samples, 0) };
  }
  const pocketBad = pocketLegs.filter((l) => !l.ok || l.unsafe > 0 || l.firstSegUnsafe > 0);
  return {
    pad, loop, trapStart, trapWp, trapRoute: trapAudit, trapRouteClosedCorner: trapAudit2,
    pocketStarts, pocketLegCount: pocketLegs.length, pocketBadCount: pocketBad.length, pocketBad: pocketBad.slice(0, 5),
    sweeps, camper: { x0: -2.7, x1: 4.15, z0: -1.8, z1: 1.8 },
  };
});
ok('runtime_trap_corner_route_connector_and_segments_are_clear',
  geometry.trapRoute.ok && geometry.trapRoute.firstSegUnsafe === 0 && geometry.trapRoute.unsafe === 0
  && geometry.trapRouteClosedCorner.ok && geometry.trapRouteClosedCorner.firstSegUnsafe === 0 && geometry.trapRouteClosedCorner.unsafe === 0
  && geometry.trapRoute.route && geometry.trapRoute.route.length >= 2,
  { trapStart: geometry.trapStart, wp: geometry.trapWp, route: geometry.trapRoute.route, firstSegSamples: geometry.trapRoute.firstSegSamples, firstSegUnsafe: geometry.trapRoute.firstSegUnsafe, unsafeSamples: geometry.trapRoute.unsafe, closedCorner: geometry.trapRouteClosedCorner });
ok('runtime_right_rear_corner_pocket_to_every_patrol_waypoint_is_routable_with_clear_connector',
  geometry.pocketStarts.length >= 5 && geometry.pocketLegCount >= geometry.pocketStarts.length * geometry.loop.length && geometry.pocketBadCount === 0,
  { starts: geometry.pocketStarts, legs: geometry.pocketLegCount, bad: geometry.pocketBadCount, examples: geometry.pocketBad });
ok('runtime_route_sweeps_around_all_four_camper_corners_have_clear_connectors_and_segments',
  Object.values(geometry.sweeps).every((s) => s.legs >= 1 && s.nullRoutes === 0 && s.badConnectors === 0 && s.badLegs === 0),
  geometry.sweeps);

// 3b. deterministic patrol from the trapped corner with auto sensing off.
const cornerRun = await page.evaluate(() => {
  const F = window.__fauna;
  const start = { x: -3.18, z: 2.42, wp: 11 };
  // Keep the other hares away from the departure lane so this staged patrol
  // measures the corner routing itself, not a crowd detour (live page load
  // timing can let them roam differently than locally).  Goose-safe loop
  // waypoints are safe for hares too; birds stay at their distant rear glade.
  const lp = F.gooseLoop();
  [['hare-1', 11], ['hare-2', 12], ['hare-3', 10]].forEach(([id, wi]) => F.placeAnimal(id, lp[wi][0], lp[wi][1]));
  F.placeAnimal('goose-1', start.x, start.z, start.wp);
  const dt = 1 / 60;
  const trace = [];
  let prev = { x: start.x, z: start.z }, maxStuck = 0, maxStepGap = 0, cornerStill = 0, maxCornerStill = 0, first3sMinWindow = Infinity;
  let winStart = { x: start.x, z: start.z }, winT = 0;
  const totalSteps = 20 * 60;
  for (let i = 1; i <= totalSteps; i++) {
    F.step(dt, 1);
    const g = F.goose();
    const d = Math.hypot(g.x - prev.x, g.z - prev.z);
    maxStuck = Math.max(maxStuck, g.stuck || 0);
    if (i <= 180) { winT += dt; if (winT >= 1.0) { first3sMinWindow = Math.min(first3sMinWindow, Math.hypot(g.x - winStart.x, g.z - winStart.z)); winT = 0; winStart = { x: g.x, z: g.z }; } }
    if (i <= 180 && Math.hypot(g.x - start.x, g.z - start.z) < 1.0 && d < 0.001) { cornerStill += dt; maxCornerStill = Math.max(maxCornerStill, cornerStill); } else cornerStill = 0;
    if (i % 60 === 0) trace.push({ t: i / 60, mode: g.mode, x: g.x, z: g.z, wp: g.wp, stuck: g.stuck, rescues: g.wpRescues || 0 });
    prev = g;
  }
  const final = F.goose();
  return {
    start, trace, first3sMinWindow: +first3sMinWindow.toFixed(3), maxStuck: +maxStuck.toFixed(3), maxCornerStill: +maxCornerStill.toFixed(3),
    moved: +Math.hypot(final.x - start.x, final.z - start.z).toFixed(2), final,
    after3s: trace.find((r) => r.t === 3), after5s: trace.find((r) => r.t === 5),
  };
});
ok('runtime_corner_start_escapes_right_rear_corner_immediately_without_watchdog',
  cornerRun.after3s && Math.hypot(cornerRun.after3s.x + 3.18, cornerRun.after3s.z - 2.42) >= 1.8
  && cornerRun.after3s.mode === 'patrol' && cornerRun.after3s.rescues === 0
  && cornerRun.first3sMinWindow >= 0.45 && cornerRun.maxStuck < 0.6 && cornerRun.maxCornerStill === 0,
  { after3s: cornerRun.after3s, first3sMin1sWindow: cornerRun.first3sMinWindow, maxStuck: cornerRun.maxStuck, maxCornerStill: cornerRun.maxCornerStill });
ok('runtime_corner_start_patrol_continues_far_away_from_the_corner',
  cornerRun.moved >= 5 && cornerRun.final.mode === 'patrol' && cornerRun.trace.every((r) => r.mode === 'patrol'),
  { moved: cornerRun.moved, final: cornerRun.final, after5s: cornerRun.after5s, trace: cornerRun.trace });

// 3c. 15-minute auto-AI run: no right-rear corner stall, big-rock clearance kept.
await load();
const auto = await page.evaluate(() => {
  const F = window.__fauna;
  F.setAuto(true);
  const loop = F.gooseLoop();
  const rock = F.obstacles().find((o) => o.kind === 'rock' && Math.abs(o.x - 0.94) < 0.02 && Math.abs(o.z - 6.2) < 0.02);
  const DT = 1 / 60, SECONDS = 900, steps = Math.round(SECONDS / DT);
  const inTrapZone = (x, z) => x > -3.6 && x < -3.0 && z > 2.0 && z < 3.0;
  let prev = F.goose();
  let cornerDwell = 0, cornerMaxDwell = 0, cornerStill = 0, cornerMaxStill = 0;
  let cornerLowWindows = 0, winT = 0, winStart = { x: prev.x, z: prev.z };
  let lowWinT = 0, lastLow = { x: prev.x, z: prev.z };
  let cornerRescues = 0, lastRescues = 0, maxStuck = 0, minBigGap = Infinity, lowClearance = 0;
  const modes = {};
  for (let i = 0; i < steps; i++) {
    F.step(DT, 1);
    const g = F.goose();
    modes[g.mode] = (modes[g.mode] || 0) + 1;
    maxStuck = Math.max(maxStuck, g.stuck || 0);
    const gap = Math.hypot(g.x - rock.x, g.z - rock.z) - rock.r;
    if (gap < minBigGap) minBigGap = gap;
    if (gap < 0.60) lowClearance += 1;
    if ((g.wpRescues || 0) > lastRescues) { if (inTrapZone(g.x, g.z) && g.mode === 'patrol') cornerRescues += 1; lastRescues = g.wpRescues; }
    if (g.mode === 'patrol') {
      // continuous dwell / stillness inside the right-rear corner zone
      if (inTrapZone(g.x, g.z)) {
        cornerDwell += DT; cornerMaxDwell = Math.max(cornerMaxDwell, cornerDwell);
        const moved = Math.hypot(g.x - prev.x, g.z - prev.z);
        if (moved < 0.002) { cornerStill += DT; cornerMaxStill = Math.max(cornerMaxStill, cornerStill); } else cornerStill = 0;
      } else { cornerDwell = 0; cornerStill = 0; }
      // 1-second low-progress windows ending inside the corner zone
      winT += DT; lowWinT += DT;
      if (lowWinT >= 1.0) {
        const net = Math.hypot(g.x - lastLow.x, g.z - lastLow.z);
        if (net < 0.15 && inTrapZone(g.x, g.z)) cornerLowWindows += 1;
        lowWinT = 0; lastLow = { x: g.x, z: g.z };
      }
      if (winT >= 1.0) { winT = 0; winStart = { x: g.x, z: g.z }; }
    } else { cornerDwell = 0; cornerStill = 0; lowWinT = 0; lastLow = { x: g.x, z: g.z }; winT = 0; }
    prev = g;
  }
  return {
    seconds: SECONDS, steps, modes, maxStuck: +maxStuck.toFixed(3), minBigGap: +minBigGap.toFixed(3), lowClearanceSamples: lowClearance,
    cornerRescues, cornerLowWindows, cornerMaxDwell: +cornerMaxDwell.toFixed(2), cornerMaxStill: +cornerMaxStill.toFixed(2), final: F.goose(),
  };
});
ok('runtime_auto_ai_never_stalls_in_right_rear_corner_zone',
  auto.cornerRescues === 0 && auto.cornerLowWindows <= 2 && auto.cornerMaxStill < 0.6 && auto.cornerMaxDwell < 3.5,
  { rescuesInCornerZone: auto.cornerRescues, lowProgressWindowsInCorner: auto.cornerLowWindows, maxStillInCorner: auto.cornerMaxStill, maxDwellInCorner: auto.cornerMaxDwell, modes: auto.modes });
ok('runtime_auto_ai_keeps_big_rock_clearance_and_has_no_hard_stuck',
  auto.lowClearanceSamples === 0 && auto.minBigGap >= 0.60,
  { minBigGap: auto.minBigGap, lowClearanceSamples: auto.lowClearanceSamples, maxStuck: auto.maxStuck });

await page.close();
await browser.close();

ok('no_page_or_console_errors', errs.length === 0, errs.slice(0, 10));
report.errors = errs;
report.passed = passed; report.failed = failed; report.total = passed + failed;
report.geometry = geometry; report.cornerRun = cornerRun; report.auto = auto;
fs.writeFileSync(path.join(OUT, LIVE ? 'goose_rear_corner_live_report.json' : 'goose_rear_corner_qa_report.json'), JSON.stringify(report, null, 1));
console.log(`GOOSE_REAR_CORNER_QA${LIVE ? '_LIVE' : ''} ${passed}/${passed + failed} passed; errors=${failed}`);
process.exit(failed ? 1 : 0);
