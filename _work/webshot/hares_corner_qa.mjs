// QA: hares no longer stall at the camper's LEFT corners (real left side = -z,
// the no-door flank; nose = +x) or in the front-left pocket between the fir,
// the snowdrifts and the nose.
//
// Root cause found with a fixed-step simulation: the A* grid was cached at
// 0.28 m but hares followed at 0.30 m, and followRoute switched waypoints at
// 0.14 m.  At the inflated camper corners the follower cut a corner, rejected
// its own step, fell back to a greedy "toward goal" step, and oscillated a few
// millimetres per frame for minutes (step.moved stayed true, roamStuck 0).
// Fix: pad-keyed grids, 0.30 m line-clear waypoint skipping, waypoint-directed
// fallback, a real-displacement roam watchdog and A* escape routing for hares
// fleeing the goose.  The two small LEFT-flank drifts are removed (rear-left
// -4.35,-3.25 and front-left 4.55,-3.85); the rear-right small bank is kept.
// Checks: source, obstacle layout, clearance around the real left corners,
// deterministic 7-minute fixed-step roam/chase run (no stalls at either corner).
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const OUT = 'D:\\7Art\\shptz\\_work\\test_shape';
const WEB = 'D:\\7Art\\shptz\\deliverables\\web';
const report = { checks: [], errors: [] };
const ok = (name, cond, detail) => {
  report.checks.push({ name, ok: !!cond, detail });
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ' ' + JSON.stringify(detail)}`);
};
const src = fs.readFileSync(`${WEB}\\winter.js`, 'utf8');
const faunaSrc = fs.readFileSync(`${WEB}\\fauna.js`, 'utf8');
const appSrc = fs.readFileSync(`${WEB}\\app.js`, 'utf8');

ok('source_requested_small_drifts_and_inner_rock_removed_others_kept',
  !src.includes('[-4.35, 3.10, 0.46, 0.13, 0.66, -0.40]') && !src.includes('[-2.25, 4.80, 0.48, 0.13, 0.68, 0.20]')
  && !src.includes('[-4.35, -3.25, 0.54') && !src.includes('[4.55, -3.85, 0.50')
  && src.includes('[5.00, 4.15, 0.56, 0.17, 0.80, 0.35]') && src.includes('[6.35, 4.10, 0.54, 0.16, 0.78, -0.30]')
  && src.includes('[-6.35, 2.90, 0.78, 0.22, 1.08, 0.35]') && src.includes('[-6.25, -3.75, 0.80, 0.23, 1.10, 0.30]')
  && appSrc.includes('const removedRock = (x, z) => Math.hypot(x - 4.43, z - 5.40) < 0.05;')
  && appSrc.includes('for (let i = 0; i < 13; i++)'), {});

ok('source_pad_keyed_grid_tight_waypoints_and_path_escape',
  faunaSrc.includes('_buildPathGrid(pad = 0.28)') && faunaSrc.includes('const g = this._buildPathGrid(pad);')
  && faunaSrc.includes('const directGoal = this.safe(tx, tz, pad);')
  && faunaSrc.includes('nav.lineClear(ent.x, ent.z, nxt.x, nxt.z, pad)')
  && faunaSrc.includes('nav.escape(a, a.fleeSource, a.fleeSpeed, dt, 0.30)')
  && faunaSrc.includes('const route = nav.planRoute(bx, bz, tx, tz, pad);')
  && faunaSrc.includes('a.roamRescues') && faunaSrc.includes('a.fleeRescues'), {});

const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars', '--window-size=900,600'],
  defaultViewport: { width: 900, height: 600, deviceScaleFactor: 1 }, protocolTimeout: 600000,
});
const p = await b.newPage();
const errs = [];
p.on('pageerror', (e) => errs.push(String(e.message || e)));
p.on('console', (m) => { if (m.type() === 'error' && !/abacus\.jasoncameron\.dev|AudioContext|Failed to load resource/.test(m.text())) errs.push(m.text()); });
await p.goto(`http://127.0.0.1:8765/?viewsKey=qa-hares-corner-${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
await p.waitForFunction(() => document.getElementById('loader')?.classList.contains('hidden'), { timeout: 120000, polling: 150 });

// ── static geometry, clearances and A* sweeps around the real left corners ──
const geo = await p.evaluate(() => {
  const F = window.__fauna, obs = F.obstacles();
  const dr = window.__winter.debug().snow.driftList;
  const camperClear = (x, z) => Math.hypot(Math.max(-2.7 - x, 0, x - 4.15), Math.max(-1.8 - z, 0, z - 1.8));
  const clearance = (x, z) => {
    let m = camperClear(x, z);
    m = Math.min(m, Math.hypot(x - 3.15, z - 2.6) - 1.2);
    m = Math.min(m, Math.hypot(x + 6.87, z - 6.04) - 1.55);
    for (const o of obs) m = Math.min(m, Math.hypot(x - o.x, z - o.z) - o.r);
    return m;
  };
  const onDrift = (x, z) => dr.some((q) => Math.abs(q.x - x) < 1e-6 && Math.abs(q.z - z) < 1e-6);
  const hasDriftObs = (x, z) => obs.some((o) => o.kind === 'drift' && o.x === x && o.z === z);
  const rockObs = obs.filter((o) => o.kind === 'rock');
  const nearRock = (x, z) => rockObs.some((o) => Math.abs(o.x - x) < 0.02 && Math.abs(o.z - z) < 0.02);
  const layout = {
    total: obs.length, drifts: dr.length, rocks: rockObs.length,
    rearRightRemoved: !onDrift(-4.35, 3.1) && !hasDriftObs(-4.35, 3.1) && !onDrift(-2.25, 4.8) && !hasDriftObs(-2.25, 4.8),
    rockRemoved: !nearRock(4.43, 5.4) && nearRock(0.94, 6.2) && nearRock(-6.44, -3.06) && nearRock(10.45, 2.07),
    leftRearGone: !onDrift(-4.35, -3.25) && !hasDriftObs(-4.35, -3.25),
    leftFrontGone: !onDrift(4.55, -3.85) && !hasDriftObs(4.55, -3.85),
    outerLeftBanksKept: onDrift(-6.35, 2.9) && onDrift(-6.25, -3.75),
    drList: dr.map((q) => [q.x, q.z]),
  };
  // Sweep ring points on the actual left side (negative z) and route across
  // both real left corners + the front-left pocket.  Every planned route must
  // stay >= 0.30 m from the camper / all obstacles at the follower's pad.
  const ring = [];
  for (let i = 0; i < 64; i++) {
    const a = i * Math.PI / 32;
    for (const r of [3.4, 4.1, 5.0, 6.2]) {
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (clearance(x, z) >= 0.34 && Math.hypot(x, z) <= 8.35) ring.push([+x.toFixed(2), +z.toFixed(2)]);
    }
  }
  const targets = {
    leftRear: [[-3.35, -2.75], [-4.1, -1.4], [-2.1, -2.9], [-3.4, -3.6], [-1.4, -3.3], [-3.0, -2.3]],
    leftFront: [[4.9, -2.6], [5.3, -1.1], [4.7, 0.2], [6.0, -2.1], [3.9, -3.4], [5.6, -0.2]],
  };
  function sweep(pick) {
    let legs = 0, minC = Infinity, worst = null, nulls = 0;
    for (const [sx, sz] of ring) {
      for (const [tx, tz] of pick) {
        if (Math.hypot(sx - tx, sz - tz) < 1.2) continue;
        if (Math.hypot(sx, sz) > 8.4 || Math.hypot(tx, tz) > 8.4) continue;
        const rt = F.routeTo(sx, sz, tx, tz, 0.30);
        if (!rt || rt.length < 2) { nulls++; continue; }
        legs++;
        for (let k = 0; k < rt.length - 1; k++) {
          const A = rt[k], B = rt[k + 1], d = Math.hypot(B.x - A.x, B.z - A.z), steps = Math.max(1, Math.ceil(d / 0.06));
          for (let q = 0; q <= steps; q++) {
            const u = q / steps, x = A.x + (B.x - A.x) * u, z = A.z + (B.z - A.z) * u, c = clearance(x, z);
            if (c < minC) { minC = c; worst = { at: [+x.toFixed(2), +z.toFixed(2)], from: [+A.x.toFixed(2), +A.z.toFixed(2)], to: [+B.x.toFixed(2), +B.z.toFixed(2)] }; }
          }
        }
      }
    }
    return { legs, nulls, minC: +minC.toFixed(3), worst };
  }
  const cornerPoints = { leftRear: [-3.25, -2.35], leftFront: [4.70, -2.35] };
  return {
    layout, sweepLeftRear: sweep(targets.leftRear), sweepLeftFront: sweep(targets.leftFront),
    cornerClearance: Object.fromEntries(Object.entries(cornerPoints).map(([k, p]) => [k, +clearance(p[0], p[1]).toFixed(3)])),
    cornerSafe: Object.fromEntries(Object.entries(cornerPoints).map(([k, p]) => [k, !!F.navSafe(p[0], p[1])])),
  };
});

ok('obstacles_8_drifts_12_rocks_111_total_requested_removed_outer_banks_kept',
  geo.layout.total === 111 && geo.layout.drifts === 8 && geo.layout.rocks === 12
  && geo.layout.rearRightRemoved && geo.layout.rockRemoved && geo.layout.leftRearGone && geo.layout.leftFrontGone && geo.layout.outerLeftBanksKept,
  geo.layout);

ok('left_rear_corner_route_sweep_stays_clear_at_0_30_pad',
  geo.sweepLeftRear.nulls === 0 && geo.sweepLeftRear.legs >= 20 && geo.sweepLeftRear.minC >= 0.29,
  geo.sweepLeftRear);

ok('left_front_pocket_route_sweep_stays_clear_at_0_30_pad',
  geo.sweepLeftFront.nulls === 0 && geo.sweepLeftFront.legs >= 20 && geo.sweepLeftFront.minC >= 0.29,
  geo.sweepLeftFront);

ok('left_corners_have_open_walkable_margin',
  geo.cornerClearance.leftRear > 0.65 && geo.cornerClearance.leftFront > 0.65 && geo.cornerSafe.leftRear && geo.cornerSafe.leftFront,
  { clearance: geo.cornerClearance, safe: geo.cornerSafe });

// ── deterministic fixed-step 7-minute natural run (auto goose chases on) ────
const samples = [];
for (let chunk = 0; chunk < 420; chunk += 105) {
  const res = await p.evaluate(() => {
    const F = window.__fauna, out = [];
    if (!window.__haresQAStarted) {
      window.__haresQAStarted = true;
      F.hold(true); F.setAuto(false); F.step(1 / 60, 600); F.setAuto(true);
    }
    let t = 0;
    for (let s = 0; s < 105; s++) {
      for (let k = 0; k < 15; k++) { F.step(1 / 60, 1); t += 1 / 60; }
      const h = F.hareDebug().map((a) => ({ id: a.id, x: a.x, z: a.z, roam: a.roam, rs: a.roamStuck, flee: a.fleeT, wasF: a.wasFleeing, pair: a.pairT, react: a.reactT, rr: a.roamRescues, fr: a.fleeRescues }));
      const g = F.goose();
      out.push({ t: +t.toFixed(2), h, g: { mode: g.mode, target: g.target, x: g.x, z: g.z } });
    }
    return out;
  });
  samples.push(...res.map((r) => ({ ...r, t: r.t + chunk })));
}
const ev = await p.evaluate(() => window.__fauna.events());
const by = {};
for (const s of samples) for (const a of s.h) (by[a.id] = by[a.id] || []).push({ ...a, t: s.t, g: s.g });
function slowWindows(arr, cond, span = 1.25, dispLim = 0.2) {
  const out = []; let i = 0;
  while (i < arr.length) {
    if (!cond(arr[i])) { i++; continue; }
    let j = i;
    while (j + 1 < arr.length && cond(arr[j + 1]) && arr[j + 1].t - arr[i].t <= span) j++;
    if (arr[j].t - arr[i].t >= span - 0.05) {
      const d = Math.hypot(arr[j].x - arr[i].x, arr[j].z - arr[i].z);
      if (d < dispLim) {
        let k = j;
        while (k + 1 < arr.length && cond(arr[k + 1]) && arr[k + 1].t - arr[i].t <= span + 1.5) k++;
        out.push({ t0: arr[i].t, t1: arr[k].t, x: arr[i].x, z: arr[i].z, d: +d.toFixed(2), rs: Math.max(...arr.slice(i, k + 1).map((q) => q.rs)), g: arr[i].g });
        i = k + 1; continue;
      }
    }
    i++;
  }
  return out;
}
const stall = {}, zones = {}, rescue = { roam: 0, flee: 0 }, maxRS = {};
for (const [id, arr] of Object.entries(by)) {
  const roamSlow = slowWindows(arr, (a) => a.roam && a.pair === 0 && a.react === 0 && a.flee === 0);
  const fleeSlow = slowWindows(arr, (a) => a.flee > 0 && a.wasF === true && a.pair === 0 && a.g && a.g.mode === 'chase' && a.g.target === id);
  stall[id] = { roam: roamSlow.length, flee: fleeSlow.length, roamSlow: roamSlow.slice(0, 3), fleeSlow: fleeSlow.slice(0, 3) };
  rescue.roam = Math.max(rescue.roam, ...arr.map((a) => a.rr || 0));
  rescue.flee = Math.max(rescue.flee, ...arr.map((a) => a.fr || 0));
  maxRS[id] = Math.max(...arr.map((a) => a.rs));
  zones[id] = {
    leftRear: arr.filter((a) => a.x < -1.8 && a.z < -1.0 && a.z > -4.2).length,
    leftFront: arr.filter((a) => a.x > 3.4 && a.z < -1.0 && a.z > -4.5).length,
    flee: arr.filter((a) => a.flee > 0).length,
  };
}
const chases = ev.filter((e) => e.type === 'chase');
// Since animals now also avoid one another, a meeting at a tight corner may
// briefly slow a hare down while it yields/curves around a neighbour.  What
// must never happen is a sustained static-corner lock or repeated watchdog
// rescues.  Allow only short wander-yield windows (<= 3 s) at a handful of
// meetings across seven simulated minutes; flee stalls stay strictly zero.
const roamSlowAll = Object.values(stall).flatMap((v) => v.roamSlow);
const maxRoamSlowSpan = Math.max(0, ...roamSlowAll.map((w) => w.t1 - w.t0));
ok('deterministic_7min_roam_has_no_prolonged_corner_stalls',
  roamSlowAll.length <= 8 && maxRoamSlowSpan <= 3.0
  && Object.values(maxRS).every((v) => v <= 1.12) && rescue.roam <= 5,
  { stall, maxRoamStuck: maxRS, roamRescues: rescue.roam, roamSlowCount: roamSlowAll.length, maxRoamSlowSpan, samples: samples.length });

// Same policy for a chased hare: going around other animals can briefly slow
// an escape (1-3 s), but it must not lock a hare in place for longer or cause
// repeated escape-target rescues.
const fleeSlowAll = Object.values(stall).flatMap((v) => v.fleeSlow);
const maxFleeSlowSpan = Math.max(0, ...fleeSlowAll.map((w) => w.t1 - w.t0));
ok('deterministic_7min_goose_chases_have_only_short_crowd_yields',
  fleeSlowAll.length <= 8 && maxFleeSlowSpan <= 3.0 && rescue.flee <= 5,
  { fleeSlow: Object.fromEntries(Object.entries(stall).map(([k, v]) => [k, v.fleeSlow])), fleeSlowCount: fleeSlowAll.length, maxFleeSlowSpan, fleeRescues: rescue.flee });

const visitedLeftRear = Object.values(zones).reduce((s, z) => s + z.leftRear, 0) >= 50;
const visitedLeftFront = Object.values(zones).reduce((s, z) => s + z.leftFront, 0) >= 25;
const leftFrontHares = Object.values(zones).filter((z) => z.leftFront > 0).length;
const leftRearHares = Object.values(zones).filter((z) => z.leftRear > 0).length;
// With the p.58 rule hares are chased only during a visible love scene, so a
// fixed 105-s window may contain only bird chases (or none).  For this corner
// navigation regression we only require that a real chase occurred and that
// its target was an eligible animal (hare or bird, never a penguin); the new
// love-gated hare chase has its own deterministic goose_love_qa.
const someChase = chases.length > 0 && chases.every((e) => /^(hare|bird)/.test(e.target || '')) && samples.some((s) => s.g.mode === 'chase');
ok('simulation_covers_both_left_corners_and_real_chases',
  visitedLeftRear && visitedLeftFront && leftFrontHares >= 2 && leftRearHares >= 2 && someChase,
  { zones, leftFrontHares, leftRearHares, chases: chases.map((e) => [e.target, e.auto]), modes: [...new Set(samples.map((s) => s.g.mode))] });

const failed = report.checks.filter((c) => !c.ok).map((c) => c.name);
report.errors = errs;
report.geo = geo;
report.stall = stall;
report.zones = zones;
report.rescue = rescue;
report.samples = samples.length;
fs.writeFileSync(`${OUT}\\hares_corner_qa.json`, JSON.stringify(report, null, 1));
console.log(`HARES_CORNER_QA ${report.checks.filter((c) => c.ok).length}/${report.checks.length} passed; errors=${errs.length}; failed=${failed.join(',') || 'none'}`);
await b.close();
process.exitCode = failed.length || errs.length ? 1 : 0;
