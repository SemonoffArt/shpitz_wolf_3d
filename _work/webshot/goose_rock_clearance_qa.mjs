// QA for "the goose sometimes backs its rear against the big rock opposite
// the camper door".  The rock is the big seeded rock at (0.94; 6.20), nav
// radius 0.79 m (visual radius ~0.62 m).  The goose's body radius is 0.62 m,
// but its static routing used the hare pad 0.28 m, so the patrol route squeezed
// past that rock with only ~0.27 m clearance.  The fix uses GOOSE_STATIC_PAD
// (0.62 m) for waypoint settling, patrol and chase routing.
//
// Run from _work/webshot:
//   node goose_rock_clearance_qa.mjs           (local server on :8765)
//   node goose_rock_clearance_qa.mjs --live    (GitHub Pages)
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const WEB = path.join(ROOT, 'deliverables', 'web');
const OUT = 'D:/7Art/shptz/_work/test_shape';
fs.mkdirSync(OUT, { recursive: true });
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
ok('source_goose_static_pad_matches_body_radius',
  faunaSrc.includes('const GOOSE_STATIC_PAD = 0.62;')
  && faunaSrc.includes('const GROUND_BODY_RADIUS = { hare: 0.28, goose: 0.62, birds: 0.16, penguin: 0.32 }')
  && faunaSrc.includes('leaving its\n// rear/tail visually pressed against the rock'), {});
ok('source_goose_pad_used_for_waypoint_settling_and_start',
  faunaSrc.includes('const g0 = settle(1.55, -5.45, GOOSE_STATIC_PAD);')
  && faunaSrc.includes('if (!nav.safe(lx, lz, GOOSE_STATIC_PAD)) {')
  && faunaSrc.includes('const s = settle(lx, lz, GOOSE_STATIC_PAD);'), {});
ok('source_goose_patrol_and_chase_routes_use_body_pad',
  faunaSrc.includes('const step = followRoute(g, wp[0], wp[1], g.speed, dt, 0.12, GOOSE_STATIC_PAD, 0.01, 99);')
  && faunaSrc.includes('const step = followRoute(g, tx, tz, g.runSpeed, dt, minD, GOOSE_STATIC_PAD, 0.55, 0.4);')
  && !/followRoute\(g,[^\n]*0\.28/.test(faunaSrc), {});
ok('source_cache_versions_app_v62_fauna_v60_winter_v60_models_v56',
  indexSrc.includes('src="./app.js?v=62"') && appSrc.includes("from './fauna.js?v=60'")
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
page.on('console', (m) => { if (m.type() === 'error' && !/AudioContext|Failed to load resource|abacus/i.test(m.text())) errs.push(m.text()); });
const load = async () => {
  await page.goto(`${BASEURL}?viewsKey=qa-goose-rock-clearance-${LIVE ? 'live' : 'local'}-${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => document.getElementById('loader')?.classList.contains('hidden'), { timeout: 120000, polling: 150 });
  await page.evaluate(() => { window.__fauna.hold(true); window.__fauna.setAuto(false); });
};
await load();

// 3a. static geometry: the big rock opposite the door and the settled loop
const layout = await page.evaluate(() => {
  const F = window.__fauna;
  const loop = F.gooseLoop();
  const obs = F.obstacles();
  const rock = obs.find((o) => o.kind === 'rock' && Math.abs(o.x - 0.94) < 0.02 && Math.abs(o.z - 6.2) < 0.02);
  const caps = window.__winter && window.__winter._snow ? window.__winter._snow.rockCaps : [];
  let meshRadius = null;
  for (const cap of caps) {
    const r = cap.parent;
    if (Math.abs(r.position.x - 0.94) < 0.03 && Math.abs(r.position.z - 6.2) < 0.03) {
      r.geometry.computeBoundingSphere();
      meshRadius = r.geometry.boundingSphere.radius * Math.max(Math.abs(r.scale.x), Math.abs(r.scale.z));
    }
  }
  const safe = loop.map(([x, z], i) => ({ i, x, z, safe: F.navSafe(x, z, 0.62) }));
  const legs = [];
  const rocks = obs.filter((o) => o.kind === 'rock');
  for (let i = 0; i < loop.length; i++) {
    const a = loop[i], b = loop[(i + 1) % loop.length];
    const route = F.routeTo(a[0], a[1], b[0], b[1], 0.62);
    let minRock = Infinity, near = null, unsafe = 0, samples = 0;
    if (route) {
      for (let k = 0; k < route.length - 1; k++) {
        const p0 = route[k], p1 = route[k + 1];
        const n = Math.max(2, Math.ceil(Math.hypot(p1.x - p0.x, p1.z - p0.z) / 0.05));
        for (let j = 0; j <= n; j++) {
          const t = j / n, x = p0.x + (p1.x - p0.x) * t, z = p0.z + (p1.z - p0.z) * t;
          samples += 1;
          if (!F.navSafe(x, z, 0.62)) unsafe += 1;
          for (const o of rocks) { const gap = Math.hypot(x - o.x, z - o.z) - o.r; if (gap < minRock) { minRock = gap; near = [o.x, o.z]; } }
        }
      }
    }
    legs.push({ i, pts: route ? route.length : 0, unsafe, samples, minRockGap: route && samples ? +minRock.toFixed(3) : null, near });
  }
  return { loop, rocks: rocks.length, rock, meshRadius: meshRadius == null ? null : +meshRadius.toFixed(3), safe, legs };
});
ok('runtime_big_rock_opposite_door_present_with_expected_size',
  layout.rocks === 12 && !!layout.rock && layout.rock.r === 0.79
  && layout.meshRadius != null && layout.meshRadius >= 0.55 && layout.meshRadius <= 0.70,
  { rock: layout.rock, meshRadius: layout.meshRadius, rocks: layout.rocks });
ok('runtime_settled_loop_waypoints_all_safe_at_goose_body_pad',
  layout.safe.every((s) => s.safe), { unsafe: layout.safe.filter((s) => !s.safe) });
ok('runtime_patrol_legs_route_around_rocks_and_stay_safe_at_goose_body_pad',
  layout.legs.every((l) => l.pts >= 2 && l.unsafe === 0) && Math.min(...layout.legs.map((l) => l.minRockGap ?? -1)) >= 0.619,
  { totalLegs: layout.legs.length, worstRockGaps: layout.legs.slice().sort((a, b) => (a.minRockGap ?? 99) - (b.minRockGap ?? 99)).slice(0, 4) });

// 3b. long deterministic patrol (auto sensing off, Love irrelevant)
const patrol = await page.evaluate(() => {
  const F = window.__fauna;
  const loop = F.gooseLoop();
  const rock = F.obstacles().find((o) => o.kind === 'rock' && Math.abs(o.x - 0.94) < 0.02 && Math.abs(o.z - 6.2) < 0.02);
  const rocks = F.obstacles().filter((o) => o.kind === 'rock');
  // 600 s (not 360 s) guarantees a full loop even when the live browser is
  // slower and the other animals make the goose take crowd detours.
  const SECONDS = 600, DT = 1 / 60, steps = Math.round(SECONDS / DT);
  const visited = new Set([F.goose().wp]);
  let prev = F.goose();
  let maxStuck = 0, still = 0, maxStill = 0, stationary = 0, minBigGap = Infinity, minBigAt = null, minAnyGap = Infinity, minAnyAt = null;
  let modes = new Set(), movedTotal = 0, samplesSafe62 = 0;
  for (let i = 0; i < steps; i++) {
    F.step(DT, 1);
    const g = F.goose();
    visited.add(g.wp); modes.add(g.mode);
    const d = Math.hypot(g.x - prev.x, g.z - prev.z); movedTotal += d;
    if (g.mode === 'patrol' && d < 0.002) { still += DT; if (still > maxStill) maxStill = still; if (still > 0.7) stationary += 1; } else still = 0;
    maxStuck = Math.max(maxStuck, g.stuck || 0);
    if (F.navSafe(g.x, g.z, 0.60)) samplesSafe62 += 1;
    const gb = Math.hypot(g.x - rock.x, g.z - rock.z) - rock.r;
    if (gb < minBigGap) { minBigGap = gb; minBigAt = { x: g.x, z: g.z, wp: g.wp, t: +(i * DT).toFixed(2) }; }
    for (const r of rocks) {
      const gap = Math.hypot(g.x - r.x, g.z - r.z) - r.r;
      if (gap < minAnyGap) { minAnyGap = gap; minAnyAt = { rock: [r.x, r.z], gap: +gap.toFixed(3), x: g.x, z: g.z, t: +(i * DT).toFixed(2) }; }
    }
    prev = g;
  }
  const centerAtClosest = minBigGap + rock.r;
  return {
    seconds: SECONDS, steps, loopLength: loop.length, visited: [...visited].sort((a, b) => a - b),
    maxStuck: +maxStuck.toFixed(3), maxStill: +maxStill.toFixed(2), stationarySamples: stationary,
    modes: [...modes], movedTotal: +movedTotal.toFixed(1), samplesSafe60: samplesSafe62,
    minBigGap: +minBigGap.toFixed(3), minBigAt, centerAtClosest: +centerAtClosest.toFixed(3),
    minAnyGap: +minAnyGap.toFixed(3), minAnyAt, final: F.goose(),
  };
});
ok('runtime_long_patrol_visits_every_waypoint_without_sticking',
  patrol.visited.length === patrol.loopLength && patrol.modes.length === 1 && patrol.modes[0] === 'patrol'
  && patrol.maxStuck === 0 && patrol.stationarySamples === 0 && patrol.maxStill <= 0.7 && patrol.movedTotal > 200,
  { visited: patrol.visited.length, total: patrol.loopLength, modes: patrol.modes, maxStuck: patrol.maxStuck, maxStill: patrol.maxStill, stationary: patrol.stationarySamples, moved: patrol.movedTotal });
ok('runtime_goose_never_gets_closer_than_body_radius_to_the_big_rock',
  patrol.minBigGap >= 0.60 && patrol.samplesSafe60 === patrol.steps,
  { minGapToRockObstacleCircle: patrol.minBigGap, at: patrol.minBigAt, samplesSafeAtPad060: `${patrol.samplesSafe60}/${patrol.steps}`, beforeFixGapWas: 0.272 });
ok('runtime_goose_rear_clears_big_rock_visual_mesh_in_patrol',
  patrol.centerAtClosest - layout.meshRadius - 0.62 > 0.10,
  { centerAtClosest: patrol.centerAtClosest, rockMeshRadius: layout.meshRadius, gooseBodyRadius: 0.62, visualMargin: +(patrol.centerAtClosest - layout.meshRadius - 0.62).toFixed(3) });
ok('runtime_all_rocks_keep_goose_body_clearance_in_patrol',
  patrol.minAnyGap >= 0.60, { minAnyGap: patrol.minAnyGap, at: patrol.minAnyAt });

// 3c. chase across the same rock from a fresh page (before any love scene)
await load();
const chase = await page.evaluate(() => {
  const F = window.__fauna;
  const start = { x: -1.35, z: 5.25 }, target = { x: 2.95, z: 6.55 };
  const rock = F.obstacles().find((o) => o.kind === 'rock' && Math.abs(o.x - 0.94) < 0.02 && Math.abs(o.z - 6.2) < 0.02);
  F.placeAnimal('goose-1', start.x, start.z);
  F.placeAnimal('bird-1', target.x, target.z);
  const baseEvents = F.events().length;
  const call = window.__fauna.interact('goose');
  const DT = 1 / 60;
  let sawChase = false, chaseEndedAt = null, maxStuck = 0, minBigGap = Infinity, minAt = null;
  const modes = new Set();
  for (let i = 0; i < 60 * 12; i++) {
    F.step(DT, 1);
    const g = F.goose(); modes.add(g.mode);
    if (g.mode === 'chase') sawChase = true;
    if (sawChase && g.mode !== 'chase' && chaseEndedAt == null) chaseEndedAt = +(i * DT).toFixed(2);
    maxStuck = Math.max(maxStuck, g.stuck || 0);
    const gap = Math.hypot(g.x - rock.x, g.z - rock.z) - rock.r;
    if (gap < minBigGap) { minBigGap = gap; minAt = { t: +(i * DT).toFixed(2), mode: g.mode, x: g.x, z: g.z, wp: g.wp }; }
  }
  const events = F.events().slice(baseEvents);
  return {
    startSafeAtGoosePad: F.navSafe(start.x, start.z, 0.62), call, sawChase, chaseEndedAt,
    chaseTargets: events.filter((e) => e.type === 'chase').map((e) => e.target),
    alertTargets: events.filter((e) => e.type === 'alert').map((e) => e.target),
    endEvents: events.filter((e) => e.type === 'end').length,
    maxStuck: +maxStuck.toFixed(3), minBigGap: +minBigGap.toFixed(3), minAt, modes: [...modes],
    final: F.goose(), events: events.map((e) => ({ type: e.type, target: e.target, auto: e.auto })),
  };
});
ok('runtime_manual_chase_across_rock_starts_ends_and_clears_rock',
  chase.startSafeAtGoosePad && chase.sawChase && chase.chaseTargets.includes('bird-1') && chase.alertTargets.includes('bird-1')
  && chase.chaseEndedAt != null && chase.endEvents >= 1 && chase.final.mode === 'patrol' && chase.final.cooldown >= 0
  && chase.maxStuck <= 1.0 && chase.minBigGap >= 0.60,
  { call: chase.call, targets: chase.chaseTargets, alerts: chase.alertTargets, chaseEndedAt: chase.chaseEndedAt, endEvents: chase.endEvents, finalMode: chase.final.mode, maxStuck: chase.maxStuck, minBigGap: chase.minBigGap, minAt: chase.minAt, modes: chase.modes });

// 3d. long auto-sensing simulation: patrol + alerts + bird/love chases and
// transitions between them must never bring the goose inside its body pad.
await load();
const auto = await page.evaluate(() => {
  const F = window.__fauna;
  F.setAuto(true);
  const rock = F.obstacles().find((o) => o.kind === 'rock' && Math.abs(o.x - 0.94) < 0.02 && Math.abs(o.z - 6.2) < 0.02);
  const DT = 1 / 60, SECONDS = 600, steps = Math.round(SECONDS / DT);
  const baseEvents = F.events().length;
  let maxStuck = 0, minBigGap = Infinity, minBigAt = null, lowClearance = 0;
  const modes = {};
  for (let i = 0; i < steps; i++) {
    F.step(DT, 1);
    const g = F.goose();
    modes[g.mode] = (modes[g.mode] || 0) + 1;
    maxStuck = Math.max(maxStuck, g.stuck || 0);
    const gap = Math.hypot(g.x - rock.x, g.z - rock.z) - rock.r;
    if (gap < 0.60) lowClearance += 1;
    if (gap < minBigGap) { minBigGap = gap; minBigAt = { t: +(i * DT).toFixed(2), x: g.x, z: g.z, mode: g.mode, wp: g.wp }; }
  }
  const ev = F.events().slice(baseEvents);
  return {
    seconds: SECONDS, steps, modes, maxStuck: +maxStuck.toFixed(3), minBigGap: +minBigGap.toFixed(3), minBigAt,
    lowClearanceSamples: lowClearance, chaseEvents: ev.filter((e) => e.type === 'chase').length,
    endEvents: ev.filter((e) => e.type === 'end').length, final: F.goose(),
  };
});
ok('runtime_auto_ai_patrol_alerts_and_chases_keep_goose_clear_of_big_rock',
  auto.chaseEvents >= 1 && auto.lowClearanceSamples === 0 && auto.minBigGap >= 0.60 && auto.maxStuck < 1.0,
  { modes: auto.modes, chaseEvents: auto.chaseEvents, endEvents: auto.endEvents, minBigGap: auto.minBigGap, minAt: auto.minBigAt, lowClearanceSamples: auto.lowClearanceSamples, maxStuck: auto.maxStuck });

await page.close();
await browser.close();

// ── 4. errors and report ─────────────────────────────────────────────────────
ok('no_page_or_console_errors', errs.length === 0, errs.slice(0, 10));
report.errors = errs;
report.passed = passed; report.failed = failed; report.total = passed + failed;
report.layout = layout; report.patrol = patrol; report.chase = chase; report.auto = auto;
fs.writeFileSync(path.join(OUT, LIVE ? 'goose_rock_clearance_live_report.json' : 'goose_rock_clearance_qa.json'), JSON.stringify(report, null, 1));
console.log(`GOOSE_ROCK_CLEARANCE_QA${LIVE ? '_LIVE' : ''} ${passed}/${passed + failed} passed; errors=${failed}`);
process.exit(failed ? 1 : 0);
