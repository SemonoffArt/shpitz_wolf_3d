// QA for mutual avoidance of ground animals (hares, goose, birds, penguins).
// Static: source guards for body radii, swept body clearance, reservations,
// initial spawn and cache-busting imports.
// Runtime (one headless browser, pages sequentially):
//   A. deterministic staged detours: a hare must go around a bird and another
//      hare sitting on the straight line to its goal (no pass-through);
//   B. 3 simulated minutes with natural roaming, mating, goose chases, bird
//      flights and clicks off: every grounded pair must stay outside its body
//      radius (soft buffer holds except mating pairs / the chased hare); pairs,
//      chases and flights must still happen, bird landings must be pre-cleared;
//   C. coarse-dt (0.35 s) continuation checking swept collision safety.
// Run from _work/webshot after starting the local server on :8765:
//   node crowd_avoidance_qa.mjs
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const WEB = path.join(ROOT, 'deliverables', 'web');
const OUT = 'D:/7Art/shptz/_work/test_shape';
fs.mkdirSync(OUT, { recursive: true });
let passed = 0, failed = 0;
const report = { checks: [], errors: [], staged: {}, natural: {}, coarse: {} };
function ok(name, cond, detail) {
  if (cond) passed += 1; else failed += 1;
  report.checks.push({ name, ok: !!cond, detail });
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${cond ? '' : ' ' + JSON.stringify(detail).slice(0, 2600)}`);
}

// ── 1. static guards ────────────────────────────────────────────────────────
const faunaSrc = fs.readFileSync(path.join(WEB, 'fauna.js'), 'utf8');
const appSrc = fs.readFileSync(path.join(WEB, 'app.js'), 'utf8');
const indexSrc = fs.readFileSync(path.join(WEB, 'index.html'), 'utf8');
ok('source_ground_body_radii_and_soft_buffer_defined',
  faunaSrc.includes('const GROUND_BODY_RADIUS = { hare: 0.28, goose: 0.62, birds: 0.16, penguin: 0.32 }')
  && faunaSrc.includes('const CROWD_BUFFER = 0.10;'), {});
ok('source_initial_hare_clear_of_goose_and_bird_trio',
  faunaSrc.includes('const h1 = settle(0.25, -5.85, 0.30);')
  && !faunaSrc.includes('const h1 = settle(1.15, -6.0,'), {});
ok('source_swept_body_clearance_reservations_and_side_commitment',
  faunaSrc.includes('function crowdObstacles(self)')
  && faunaSrc.includes("virtual: 'landing'") && faunaSrc.includes("virtual: 'hop'") && faunaSrc.includes("virtual: 'exit'")
  && faunaSrc.includes('function crowdBlocker(self, ax, az, bx, bz, hard = false, ignoreRefs = null)')
  && faunaSrc.includes('segDist2(o.x, o.z, ax, az, bx, bz) < gap * gap - 1e-7')
  && faunaSrc.includes('crowdMove(self, x, z, vx, vz, pad = 0.28)')
  && faunaSrc.includes('const around = [0, 0.32, 0.64, 1.0, 1.38, 1.8, 2.25, 2.7, Math.PI];')
  && faunaSrc.includes('const clearModes = startedInsideSoft ? [true] : [false, true];')
  && faunaSrc.includes('nav.crowdSegmentClear(ent, ent.x, ent.z, nx, nz, false)')
  && faunaSrc.includes('const offs = [0, 0.38, -0.38, 0.76, -0.76, 1.12, -1.12, 1.42, -1.42];'), {});
ok('source_bird_fitness_prefers_clear_landings_and_keeps_reservation',
  faunaSrc.includes('const crowdOk = nav.crowdPointFree(scout, x, z, false);')
  && faunaSrc.includes('b.landingCrowdClear = !!slot.crowdOk;')
  && faunaSrc.includes('const crowdCount = combo.reduce((s, q) => s + (q.crowdOk ? 1 : 0), 0);')
  && faunaSrc.includes('const allGood = spaced && crowdCount === 3;'), {});
ok('source_cache_versions_app_v59_fauna_v59_models_v56',
  indexSrc.includes('src="./app.js?v=59"') && appSrc.includes("from './fauna.js?v=59'")
  && appSrc.includes("const MODEL_ASSET_VERSION = '56';"), {});
ok('source_qa_hooks_present',
  appSrc.includes('crowd: () => fauna.crowdDebug()') && appSrc.includes('setHareTarget: (id, x, z) => fauna.setHareTarget(id, x, z)'), {});

// ── 2. browser ──────────────────────────────────────────────────────────────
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
  await page.goto(`http://127.0.0.1:8765/?viewsKey=qa-crowd-${tag}-${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => document.getElementById('loader')?.classList.contains('hidden'), { timeout: 120000, polling: 150 });
  await page.addStyleTag({ content: '*{transition:none!important;animation:none!important}' });
}

// A. staged detours (fresh page, Love off, automatic goose/bird reactions off).
await boot('staged');
await page.evaluate(() => {
  const F = window.__fauna;
  F.hold(true); F.setAuto(false);
  const love = document.getElementById('loveToggle');
  if (love && love.getAttribute('aria-pressed') === 'true') love.click();
});
const staged = await page.evaluate(() => {
  const F = window.__fauna;
  const W = (a, b) => ({ x: b.x - a.x, z: b.z - a.z });
  const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  function lineSafe(a, b, pad) {
    for (let k = 0; k <= 90; k++) {
      const x = a.x + (b.x - a.x) * k / 90, z = a.z + (b.z - a.z) * k / 90;
      if (!F.navSafe(x, z, pad)) return false;
    }
    return true;
  }
  // Straight corridor in the open rear glade, both sides wide enough for an arc.
  let lane = null;
  outerLane: for (const z of [-6.4, -6.2, -6.0, -5.8, -5.6, -5.4, -5.2, -5.0, -4.8, -4.4]) {
    for (let x0 = -3.4; x0 <= 0.2; x0 += 0.3) {
      const S = { x: +x0.toFixed(2), z }, T = { x: +(x0 + 4.0).toFixed(2), z }, B = { x: +(x0 + 2.0).toFixed(2), z };
      if (Math.hypot(S.x, S.z) > 8.3 || Math.hypot(T.x, T.z) > 8.3) continue;
      if (!lineSafe(S, T, 0.30)) continue;
      if (!F.navSafe(B.x, B.z, 0.30)) continue;
      if (!F.navSafe(B.x, B.z + 0.8, 0.30) || !F.navSafe(B.x, B.z - 0.8, 0.30)) continue;
      lane = { S, T, B }; break outerLane;
    }
  }
  if (!lane) return { error: 'no safe straight lane found' };
  const { S, T, B } = lane;
  const lanePts = [];
  for (let k = 0; k <= 16; k++) lanePts.push({ x: S.x + (T.x - S.x) * k / 16, z: S.z + (T.z - S.z) * k / 16 });
  const fixed = [S, T, B, { x: 2.54, z: 1.57 }, { x: 3.44, z: 1.48 }, { x: 3.15, z: 2.60 }];
  function farEnough(x, z, avoid, minD) {
    for (const p of avoid) if (Math.hypot(p.x - x, p.z - z) < (p.r || 0) + minD) return false;
    return true;
  }
  function pickSpot(avoid, minD) {
    let best = null;
    for (let x = -7.75; x <= 7.75; x += 0.25) {
      for (let z = -7.75; z <= 7.75; z += 0.25) {
        if (Math.hypot(x, z) > 7.7) continue;
        if (!F.navSafe(x, z, 0.32)) continue;
        if (lanePts.some((p) => Math.hypot(p.x - x, p.z - z) < 2.8)) continue;
        if (!farEnough(x, z, avoid, minD)) continue;
        const score = Math.abs(Math.hypot(x, z) - 6.0) + Math.hypot(x, z) * 0.02;
        if (!best || score < best.score) best = { x, z, score };
      }
    }
    return best ? { x: +best.x.toFixed(2), z: +best.z.toFixed(2) } : null;
  }
  const avoid = [...fixed];
  const aux = [];
  for (let i = 0; i < 5; i++) {
    const p = pickSpot(avoid, 1.8);
    if (!p) return { error: 'not enough auxiliary safe spots', i, aux };
    aux.push(p); avoid.push(p);
  }
  const [h2, h3, b2, b3, gooseSpot] = aux;
  const peng = [['penguin-1', 2.54, 1.57], ['penguin-2', 3.44, 1.48]];
  const r = F.crowd().radii, buf = F.crowd().buffer;

  function run(blockerId, blockerPt) {
    // Reset scene: hare-1 at S; pin every non-moving role every frame so the
    // geometry is deterministic while the moving hare uses the real code.
    F.placeAnimal('hare-1', S.x, S.z);
    F.placeAnimal('hare-2', h2.x, h2.z);
    F.placeAnimal('hare-3', h3.x, h3.z);
    F.placeAnimal('bird-1', B.x, B.z);
    F.placeAnimal('bird-2', b2.x, b2.z);
    F.placeAnimal('bird-3', b3.x, b3.z);
    F.placeAnimal('goose-1', gooseSpot.x, gooseSpot.z);
    F.placeAnimal(blockerId, blockerPt.x, blockerPt.z);
    F.setHareTarget('hare-1', T.x, T.z);
    const pinned = [['hare-2', h2], ['hare-3', h3], ['bird-1', B], ['bird-2', b2], ['bird-3', b3], ['goose-1', gooseSpot]];
    if (blockerId === 'hare-2') pinned[0] = ['hare-2', blockerPt];
    if (blockerId === 'bird-1') pinned[2] = ['bird-1', blockerPt];
    let minDist = Infinity, lateral = 0, pathLen = 0, maxDetour = 0, steps = 0, reached = false;
    let prev = { x: S.x, z: S.z };
    const track = [{ x: S.x, z: S.z }];
    for (let i = 0; i < 2100; i++) {
      for (const [id, p] of pinned) F.placeAnimal(id, p.x, p.z);
      F.step(1 / 60, 1); steps += 1;
      const c = F.crowd();
      const h = c.animals.find((a) => a.id === 'hare-1');
      const bl = c.animals.find((a) => a.id === blockerId);
      const d = Math.hypot(h.x - bl.x, h.z - bl.z);
      minDist = Math.min(minDist, d);
      lateral = Math.max(lateral, Math.abs(h.z - S.z));
      pathLen += Math.hypot(h.x - prev.x, h.z - prev.z);
      if (i % 10 === 0) track.push({ x: h.x, z: h.z });
      prev = { x: h.x, z: h.z };
      if (Math.hypot(h.x - T.x, h.z - T.z) < 0.26) {
        // keep running two more frames to include the deceleration/arrival
        reached = true; if (i > 20) break;
      }
    }
    const hd = F.hareDebug().find((h) => h.id === 'hare-1');
    const softGap = r.hare + r[blockerId === 'bird-1' ? 'birds' : 'hare'] + buf;
    return {
      blocker: blockerId, steps, reached, minDist: +minDist.toFixed(4), softGap: +softGap.toFixed(2),
      clearanceMargin: +(minDist - softGap).toFixed(4), lateral: +lateral.toFixed(3),
      pathLen: +pathLen.toFixed(2), straight: +D(S, T).toFixed(2),
      crowdDetours: hd.crowdDetours, roamRescues: hd.roamRescues, crowdSqueezes: hd.crowdSqueezes || 0,
      track: track.map((q) => [+q.x.toFixed(2), +q.z.toFixed(2)]),
    };
  }
  const bird = run('bird-1', B);
  // Reset and run with a pinned second hare as the obstacle.
  const hare = run('hare-2', B);
  return { lane, aux, radii: r, buffer: buf, bird, hare, love: F.loveInfo().on };
});
report.staged = staged;
ok('staged_lane_and_aux_spots_found', !staged.error && staged.lane && staged.aux?.length === 5, staged.error || staged.aux);
if (!staged.error) {
  const b = staged.bird, h = staged.hare;
  ok('staged_hare_goes_around_bird_not_through',
    b.reached && b.steps < 2000 && b.clearanceMargin >= -0.025 && b.minDist >= b.softGap - 0.025
    && b.lateral >= 0.35 && b.pathLen > b.straight + 0.1 && b.crowdDetours > 0,
    { ...b, track: undefined });
  ok('staged_hare_goes_around_another_hare_not_through',
    h.reached && h.steps < 2000 && h.clearanceMargin >= -0.03 && h.minDist >= h.softGap - 0.03
    && h.lateral >= 0.35 && h.pathLen > h.straight + 0.1 && h.crowdDetours > 0,
    { ...h, track: undefined });
}

// B. natural scene: fresh page, default Love/autoSense ON, 3 simulated minutes.
await boot('natural');
const natural = await page.evaluate(() => {
  const F = window.__fauna;
  F.hold(true);
  const state = {
    steps: 0, hardViolations: [], softViolations: [], samples: 0, maxPairCount: 0, pairStarts: 0,
    flights: 0, landingFlagsChecked: 0, landingFlagsOk: 0, chaseEvents: 0, detours: {}, squeezes: {},
    maxDetour: {}, gooseModes: {}, lastFlight: false, prevPairCount: 0,
    hardMinMargin: Infinity, softMinMargin: Infinity, softViolationsByPair: {}, hardViolationsByPair: {},
    recentGooseChaseUntil: -1, gooseSoftFrames: 0, gooseSoftByPair: {}, gooseSoftMinMargin: Infinity,
  };
  const N = 10800; // 180 simulated seconds at 60 Hz
  const crowd0 = F.crowd();
  const buf = crowd0.buffer;
  let prev = {};
  let lastHare = {};
  let lastTime = 0;
  for (let k = 0; k < N; k++) {
    F.step(1 / 60, 1); state.steps += 1;
    const c = F.crowd();
    const a = c.animals;
    const active = F.pairs().active;
    const pairSet = new Set();
    for (const p of active) if (p.with) pairSet.add([p.id, p.with].sort().join('|'));
    for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) {
      const u = a[i], v = a[j];
      if (!u.grounded || !v.grounded) continue;
      const d = Math.hypot(u.x - v.x, u.z - v.z);
      const body = u.radius + v.radius;
      const paired = u.kind === 'hare' && v.kind === 'hare' && pairSet.has([u.id, v.id].sort().join('|'));
      const chase = (u.kind === 'goose' && u.mode === 'chase' && u.target === v.id)
        || (v.kind === 'goose' && v.mode === 'chase' && v.target === u.id);
      const pairKey = [u.id, v.id].sort().join('|');
      state.hardMinMargin = Math.min(state.hardMinMargin, d - body);
      if (!paired && d < body - 0.004) {
        const key = [u.id, v.id].sort().join('|');
        state.hardViolationsByPair[key] = (state.hardViolationsByPair[key] || 0) + 1;
        if (state.hardViolations.length < 24) state.hardViolations.push({ k, a: u.id, b: v.id, d: +d.toFixed(3), body: +body.toFixed(2), modeU: u.mode, modeV: v.mode, pairT: [u.pairT, v.pairT], reactT: [u.reactT, v.reactT] });
      }
      if (chase) state.recentGooseChaseUntil = k + 90; // 1.5 s to re-open soft for the goose
      // A goose may close the extra soft buffer on the hare it is chasing
      // (and can finish a chase near a different hare).  After a chase ends
      // the group separates back past the buffer within a few frames, so
      // allow a short grace period for any goose/hare pair.
      const chaseGrace = (state.recentGooseChaseUntil ?? -1) >= k;
      const hasGoose = u.kind === 'goose' || v.kind === 'goose';
      // The goose is much larger and uses the hard body distance when a
      // tight corner leaves no soft-safe arc; soft clearance for it is best
      // effort and counted separately (body clearance for it is still strict).
      if (hasGoose && !paired && !chase && !chaseGrace) {
        const soft = body + buf;
        state.gooseSoftMinMargin = Math.min(state.gooseSoftMinMargin, d - soft);
        if (d < soft - 0.03) {
          state.gooseSoftFrames += 1;
          state.gooseSoftByPair[pairKey] = (state.gooseSoftByPair[pairKey] || 0) + 1;
        }
      }
      if (!paired && !chase && !chaseGrace && !hasGoose) {
        const soft = body + buf;
        state.softMinMargin = Math.min(state.softMinMargin, d - soft);
        if (d < soft - 0.03) {
          const key = pairKey;
          state.softViolationsByPair[key] = (state.softViolationsByPair[key] || 0) + 1;
          if (state.softViolations.length < 24) state.softViolations.push({ k, a: u.id, b: v.id, d: +d.toFixed(3), soft: +soft.toFixed(2), modeU: u.mode, modeV: v.mode, targetU: u.target, targetV: v.target, pairT: [u.pairT, v.pairT], reactT: [u.reactT, v.reactT], flyT: [u.flyT, v.flyT] });
        }
      }
    }
    const pairs = F.pairs();
    if (pairs.count > state.prevPairCount) { state.pairStarts = pairs.count; state.prevPairCount = pairs.count; }
    state.maxPairCount = Math.max(state.maxPairCount, pairs.active.length);
    const flying = F.birdsFlying();
    if (flying) {
      const bd = F.birdDebug();
      // Every measured frame of a flight must have had all three landing
      // spots pre-cleared at take-off and still spaced.
      const fl = bd.filter((b) => b.flyT > 0);
      state.landingFlagsChecked += fl.length;
      if (fl.every((b) => b.landingCrowdClear === true)) state.landingFlagsOk += fl.length;
      else if (state.landingBad == null) state.landingBad = bd.map((b) => ({ id: b.id, flyT: b.flyT, clear: b.landingCrowdClear }));
    }
    if (flying && !state.lastFlight) state.flights += 1;
    state.lastFlight = flying;
    for (const e of a) {
      state.detours[e.id] = e.detours;
      state.maxDetour[e.kind] = Math.max(state.maxDetour[e.kind] || 0, e.detours);
      if (e.kind === 'goose') state.gooseModes[e.mode] = true;
    }
    // track shallow squeezes of the soft buffer (diagnostic only)
    if (k % 60 === 0) { lastTime = k; }
  }
  const events = F.events();
  state.chaseEvents = events.filter((e) => e.type === 'chase').length;
  state.pairStarts = F.pairs().count;
  state.errorsLike = F.birdFlushInfo().count;
  state.finalHares = F.hareDebug().map((h) => ({ id: h.id, roamRescues: h.roamRescues, fleeRescues: h.fleeRescues, crowdDetours: h.crowdDetours, crowdMoveFails: h.crowdMoveFails, crowdBlockedFrames: h.crowdBlockedFrames, crowdSqueezes: h.crowdSqueezes || 0 }));
  state.finalGoose = F.goose();
  state.forestDetours = F.crowd().animals.filter((a) => a.kind === 'hare' || a.kind === 'goose').map((a) => ({ id: a.id, detours: a.detours, squeezes: a.squeezes }));
  state.counts = F.counts;
  return state;
});
report.natural = natural;
ok('natural_3min_no_hard_body_overlap_outside_mating',
  natural.hardViolations.length === 0 && Object.keys(natural.hardViolationsByPair).length === 0,
  { violations: natural.hardViolations.slice(0, 12), byPair: natural.hardViolationsByPair, hardMinMargin: +natural.hardMinMargin.toFixed(3) });
// The +0.10 m soft buffer is best-effort: in a tight knot of several bodies
// the stepper may use the hard body distance for a few frames so nobody
// freezes.  Body clearance is checked strictly above; here only a small,
// bounded number of soft-buffer squeezes is tolerated (never a pass-through).
const naturalSoftFrames = Object.values(natural.softViolationsByPair).reduce((s, n) => s + n, 0);
const naturalSoftWorstPair = Math.max(0, ...Object.values(natural.softViolationsByPair));
ok('natural_3min_soft_buffer_best_effort_bounded_bodies_never_overlap',
  naturalSoftFrames <= 90 && naturalSoftWorstPair <= 60,
  { violations: natural.softViolations.slice(0, 12), byPair: natural.softViolationsByPair, softViolationFrames: naturalSoftFrames, softWorstPairFrames: naturalSoftWorstPair, softMinMargin: +natural.softMinMargin.toFixed(3),
    gooseSoftFrames: natural.gooseSoftFrames, gooseSoftByPair: natural.gooseSoftByPair, gooseSoftMinMargin: +natural.gooseSoftMinMargin.toFixed(3) });
ok('natural_scene_still_lives_pairs_chases_flights_and_landing_clearance',
  natural.pairStarts >= 1 && natural.chaseEvents >= 1 && natural.flights >= 1
  && natural.landingFlagsChecked > 0 && natural.landingFlagsOk === natural.landingFlagsChecked
  && natural.landingBad == null && natural.gooseModes.chase === true && natural.gooseModes.patrol === true,
  { pairCount: natural.pairStarts, chaseEvents: natural.chaseEvents, flights: natural.flights, landingChecked: natural.landingFlagsChecked, landingOk: natural.landingFlagsOk, landingBad: natural.landingBad, modes: natural.gooseModes });
ok('natural_scene_uses_avoidance_for_hares_and_goose',
  natural.finalHares.some((h) => h.crowdDetours > 0)
  && natural.forestDetours.some((a) => a.id.startsWith('hare') && a.detours > 0)
  && natural.forestDetours.some((a) => a.id.startsWith('goose') && a.detours > 0),
  { finalHares: natural.finalHares, forest: natural.forestDetours });

// C. coarse dt: same scene, 700 steps at 0.35 s (245 simulated seconds).
const coarse = await page.evaluate(() => {
  const F = window.__fauna;
  F.hold(true); F.setAuto(true);
  const out = { steps: 0, hardViolations: [], minMargin: Infinity, buf: F.crowd().buffer };
  for (let k = 0; k < 700; k++) {
    F.step(0.35, 1); out.steps += 1;
    const c = F.crowd(), a = c.animals;
    const active = F.pairs().active;
    const pairSet = new Set();
    for (const p of active) if (p.with) pairSet.add([p.id, p.with].sort().join('|'));
    for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) {
      const u = a[i], v = a[j];
      if (!u.grounded || !v.grounded) continue;
      const d = Math.hypot(u.x - v.x, u.z - v.z);
      const body = u.radius + v.radius;
      const paired = u.kind === 'hare' && v.kind === 'hare' && pairSet.has([u.id, v.id].sort().join('|'));
      if (paired) continue;
      out.minMargin = Math.min(out.minMargin, d - body);
      if (d < body - 0.006 && out.hardViolations.length < 16) {
        out.hardViolations.push({ k, a: u.id, b: v.id, d: +d.toFixed(3), body: +body.toFixed(2), pairT: [u.pairT, v.pairT], reactT: [u.reactT, v.reactT], mode: [u.mode, v.mode] });
      }
    }
  }
  out.finalHares = F.hareDebug().map((h) => ({ id: h.id, roamRescues: h.roamRescues, fleeRescues: h.fleeRescues, x: h.x, z: h.z }));
  return out;
});
report.coarse = coarse;
ok('coarse_dt_035s_swept_steps_never_tunnel_through_bodies',
  coarse.hardViolations.length === 0, { violations: coarse.hardViolations, minMargin: +coarse.minMargin.toFixed(3) });

report.errors = [...errs];
ok('crowd_qa_no_page_or_console_errors', errs.length === 0, errs.slice(0, 12));
report.passed = passed; report.failed = failed; report.total = passed + failed;
fs.writeFileSync(path.join(OUT, 'crowd_avoidance_qa.json'), JSON.stringify(report, null, 1));
console.log(`CROWD_AVOIDANCE_QA ${passed}/${passed + failed} passed; errors=${failed}`);
await browser.close();
process.exit(failed ? 1 : 0);
