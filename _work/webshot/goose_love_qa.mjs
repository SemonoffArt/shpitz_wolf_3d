// QA: the goose chases hares ONLY while their love scene (pairT > 0) is
// visible; it sees such a scene across the whole clearing (18 m, 360°, camper
// still blocks sight). Free hares are ignored even at point-blank range.
// Bird spotting (4.7 m auto / 6.2 m manual, love scenes get priority) is kept.
// Staged deterministic checks on a held/stepped scene; --live runs the same
// behavior against GitHub Pages and compares the three code files to local.
// Run from _work/webshot (local server on :8765):
//   node goose_love_qa.mjs          local
//   node goose_love_qa.mjs --live   GitHub Pages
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
const errors = [];
function ok(name, cond, detail) {
  if (cond) passed += 1; else failed += 1;
  report.checks.push({ name, ok: !!cond, detail });
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${cond ? '' : ' ' + JSON.stringify(detail).slice(0, 2200)}`);
}

// ── static guards (local source) ────────────────────────────────────────────
const faunaSrc = fs.readFileSync(path.join(WEB, 'fauna.js'), 'utf8');
const appSrc = fs.readFileSync(path.join(WEB, 'app.js'), 'utf8');
const indexSrc = fs.readFileSync(path.join(WEB, 'index.html'), 'utf8');
ok('source_vision_constants_old_auto_47_manual_62_love_18',
  faunaSrc.includes('const GOOSE_AUTO_VISION = 4.7;')
  && faunaSrc.includes('const GOOSE_MANUAL_VISION = 6.2;')
  && faunaSrc.includes('const GOOSE_LOVE_VISION = 18.0;'), {});
ok('source_hare_targets_require_active_love_scene_and_use_long_360_vision',
  faunaSrc.includes("if (!(a.pairT > 0)) continue; // ordinary roaming hares are invisible to the goose")
  && faunaSrc.includes('if (d > GOOSE_LOVE_VISION) continue;')
  && faunaSrc.includes('if (nav.visionBlocked(g.x, g.z, a.x, a.z)) continue;')
  && faunaSrc.includes('return love || other;')
  && faunaSrc.includes('const range = wide ? GOOSE_MANUAL_VISION : GOOSE_AUTO_VISION;'), {});
ok('source_cache_versions_app_v63_fauna_v61_models_v56',
  indexSrc.includes('src="./app.js?v=63"') && appSrc.includes("from './fauna.js?v=61'")
  && appSrc.includes("const MODEL_ASSET_VERSION = '56';"), {});

// ── optional live code identity (Pages must serve exactly the local release) ─
if (LIVE) {
  for (const f of ['index.html', 'app.js', 'fauna.js']) {
    const loc = norm(fs.readFileSync(path.join(WEB, f), 'utf8'));
    const res = await fetch(`${BASEURL}${f}?live=${Date.now()}`, { headers: { 'cache-control': 'no-cache' } });
    const rem = norm(await res.text());
    ok(`live_${f}_matches_local_release`, res.status === 200 && rem === loc,
      { status: res.status, liveSha: sha(rem), localSha: sha(loc) });
  }
}

// ── browser stage ───────────────────────────────────────────────────────────
const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars'],
  defaultViewport: { width: 1100, height: 720, deviceScaleFactor: 1 }, protocolTimeout: 600000,
});
const page = await browser.newPage();
page.on('pageerror', (e) => errors.push('PAGE ' + String(e.message || e)));
page.on('console', (m) => { if (m.type() === 'error' && !/AudioContext|Failed to load resource|abacus/i.test(m.text())) errors.push('CONSOLE ' + m.text()); });
await page.goto(`${BASEURL}?viewsKey=qa-goose-love-${LIVE ? 'live-' : ''}${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction(() => document.getElementById('loader')?.classList.contains('hidden'), { timeout: 120000, polling: 150 });
await page.addStyleTag({ content: '*{transition:none!important;animation:none!important}' });

const stage = await page.evaluate(() => {
  const F = window.__fauna;
  const out = { errors: [] };
  const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const lineSafe = (a, b, pad = 0.30) => {
    for (let k = 0; k <= 100; k++) {
      if (!F.navSafe(a.x + (b.x - a.x) * k / 100, a.z + (b.z - a.z) * k / 100, pad)) return false;
    }
    return true;
  };
  // Same camper occluder as nav.visionBlocked (only the camper blocks sight).
  const losBlocked = (a, b) => {
    for (let i = 1; i < 12; i++) {
      const k = i / 12, x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k;
      if (x > -2.5 && x < 3.75 && z > -1.65 && z < 1.65) return true;
    }
    return false;
  };
  // Prepare: stop automatic reactions, disable Love, let any running encounter
  // and all pair cooldowns run out (up to 20 simulated seconds).
  F.hold(true); F.setAuto(false);
  const loveBtn = document.getElementById('loveToggle');
  const setLove = (on) => {
    if ((loveBtn.getAttribute('aria-pressed') === 'true') !== !!on) loveBtn.click();
    return F.loveInfo().on;
  };
  out.loveOff = setLove(false);
  const settle = { steps: 0, done: false };
  for (let i = 0; i < 1250; i++) {
    F.step(1 / 60, 1); settle.steps += 1;
    const g = F.goose(), pc = F.pairs().cooldowns;
    if (i > 20 && g.mode === 'patrol' && g.cooldown <= 0.001 && pc.every((c) => c <= 0.05)) { settle.done = true; break; }
  }
  out.settle = { ...settle, goose: F.goose(), cooldowns: F.pairs().cooldowns };
  if (!settle.done) out.errors.push('settle timeout');
  const gInfo = F.goose();
  out.vision = { auto: gInfo.autoVision, manual: gInfo.manualVision, love: gInfo.loveVision };
  if (gInfo.autoVision !== 4.7 || gInfo.manualVision !== 6.2 || gInfo.loveVision !== 18) out.errors.push('bad vision fields');

  // Safe points across the clearing used as goose positions.
  const gCands = [];
  for (let x = -8.25; x <= 8.25; x += 0.25) for (let z = -8.25; z <= 8.25; z += 0.25) {
    if (Math.hypot(x, z) > 8.35 || !F.navSafe(x, z, 0.30)) continue;
    gCands.push({ x: +x.toFixed(2), z: +z.toFixed(2) });
  }
  // Pick a straight open pair lane (A -> B(friend) -> T(goal)) behind the
  // camper and the goose position with the largest clear line-of-sight
  // distance (must beat the old 4.7 m auto and 6.2 m manual radii).
  let best = null;
  for (const z of [-6.2, -5.9, -5.6, -5.3, -5.0, -4.7, -4.4]) {
    for (let x0 = -5.0; x0 <= 2.2; x0 += 0.25) {
      const A = { x: +x0.toFixed(2), z }, B = { x: +(x0 + 0.85).toFixed(2), z }, T = { x: +(x0 + 2.6).toFixed(2), z };
      if (Math.hypot(A.x, A.z) > 8.2 || Math.hypot(T.x, T.z) > 8.2) continue;
      if (!lineSafe(A, T, 0.30)) continue;
      for (const G of gCands) {
        if (D(G, A) < 9.2 || D(G, B) < 9.2 || D(G, T) < 9.2) continue;
        if (D(G, A) > 17.4 || D(G, B) > 17.4) continue;
        if (losBlocked(G, A) || losBlocked(G, B)) continue;
        const gap = Math.min(D(G, A), D(G, B));
        if (!best || gap > best.gap) best = { A, B, T, G, gap: +gap.toFixed(2), dA: +D(G, A).toFixed(2), dB: +D(G, B).toFixed(2), dT: +D(G, T).toFixed(2) };
      }
    }
  }
  if (!best) { out.errors.push('no staged lane/goose geometry found'); return out; }
  out.staged = best;
  const { A, B, T, G } = best;
  const lanePts = [];
  for (let k = 0; k <= 20; k++) lanePts.push({ x: A.x + (T.x - A.x) * k / 20, z: A.z + (T.z - A.z) * k / 20 });
  // Reserve auxiliary spots far from the goose (outside its old 4.7 m sight
  // and away from the lane); if the clearing is too tight, finally fall back
  // to off-glade positions (still far from all other bodies).
  const LANE_CLEAR = 2.4, GOOSE_CLEAR = 5.3;
  function pickAux(avoid) {
    let choice = null;
    for (let x = -8.0; x <= 8.0; x += 0.25) for (let z = -8.0; z <= 8.0; z += 0.25) {
      if (Math.hypot(x, z) > 8.15 || !F.navSafe(x, z, 0.30)) continue;
      if (Math.hypot(x - G.x, z - G.z) < GOOSE_CLEAR) continue;
      if (lanePts.some((p) => Math.hypot(p.x - x, p.z - z) < LANE_CLEAR)) continue;
      if (avoid.some((p) => Math.hypot(p.x - x, p.z - z) < 1.25)) continue;
      if (Math.hypot(x - 2.54, z - 1.57) < 1.0 || Math.hypot(x - 3.44, z - 1.48) < 1.0) continue;
      const score = Math.abs(Math.hypot(x, z) - 6.5) + 0.2 * Math.abs(x - A.x);
      if (!choice || score < choice.score) choice = { x: +x.toFixed(2), z: +z.toFixed(2), score };
    }
    if (choice) return { x: choice.x, z: choice.z };
    // Very defensive fallback: choose any safe point outside the lane radius,
    // regardless of the distance to the pinned goose.
    for (let x = -8.0; x <= 8.0; x += 0.25) for (let z = -8.0; z <= 8.0; z += 0.25) {
      if (Math.hypot(x, z) > 8.15 || !F.navSafe(x, z, 0.30)) continue;
      if (lanePts.some((p) => Math.hypot(p.x - x, p.z - z) < LANE_CLEAR)) continue;
      if (avoid.some((p) => Math.hypot(p.x - x, p.z - z) < 1.15)) continue;
      return { x: +x.toFixed(2), z: +z.toFixed(2), fallback: true };
    }
    return null;
  }
  const avoid = [];
  const aux = [];
  for (let i = 0; i < 4; i++) {
    const p = pickAux(avoid);
    if (!p) { out.errors.push('not enough auxiliary spots: ' + i); return out; }
    aux.push(p); avoid.push(p);
  }
  out.aux = aux;
  // Near, safe free-hare positions around the goose (inside the old 4.7 m
  // auto radius and even the old 1.05 m close-range radius).
  function nearSpot(minD, maxD, avoid2) {
    let bestP = null;
    for (let k = 0; k < 96; k++) {
      const a = k * Math.PI / 48;
      for (let r = minD; r <= maxD + 1e-6; r += 0.05) {
        const x = +(G.x + Math.cos(a) * r).toFixed(2), z = +(G.z + Math.sin(a) * r).toFixed(2);
        if (!F.navSafe(x, z, 0.30)) continue;
        if (avoid2.some((p) => Math.hypot(p.x - x, p.z - z) < 0.78)) continue;
        if (lanePts.some((p) => Math.hypot(p.x - x, p.z - z) < 1.0)) continue;
        if (!bestP || r < bestP.r) bestP = { x, z, r: +r.toFixed(2) };
        break;
      }
    }
    return bestP;
  }
  const near0 = nearSpot(0.82, 0.98, [...aux, ...avoid]);
  const near1 = near0 ? nearSpot(2.0, 3.2, [...aux, ...avoid, near0]) : null;
  out.near = { near0, near1 };
  if (!near0 || !near1) { out.errors.push('no near free-hare spots around goose'); return out; }

  // Pinning helper: place every non-pair character before each step.
  function placeAll(goosePt, h1, h2, h3, b1, b2, b3) {
    F.placeAnimal('goose-1', goosePt.x, goosePt.z);
    pinOthers(h1, h2, h3, b1, b2, b3);
  }
  function pinOthers(h1, h2, h3, b1, b2, b3) {
    F.placeAnimal('hare-1', h1.x, h1.z);
    F.placeAnimal('hare-2', h2.x, h2.z);
    F.placeAnimal('hare-3', h3.x, h3.z);
    F.placeAnimal('bird-1', b1.x, b1.z);
    F.placeAnimal('bird-2', b2.x, b2.z);
    F.placeAnimal('bird-3', b3.x, b3.z);
  }
  function pinAux() {
    F.placeAnimal('hare-3', aux[0].x, aux[0].z);
    F.placeAnimal('bird-1', aux[1].x, aux[1].z);
    F.placeAnimal('bird-2', aux[2].x, aux[2].z);
    F.placeAnimal('bird-3', aux[3].x, aux[3].z);
  }

  // ── 1. Control: free hares at 0.8–0.98 m and 2–3.2 m from the goose (Love
  // off) are ignored; the goose keeps patrolling. Birds are pinned >5.3 m away.
  out.loveOff2 = setLove(false);
  placeAll(G, near0, near1, aux[0], aux[1], aux[2], aux[3]);
  const baseEv = F.events().length;
  F.setAuto(true);
  const control = { steps: 0, modes: [], alerts: [], chases: [], minHareDist: Infinity };
  for (let i = 0; i < 300; i++) {
    pinOthers(near0, near1, aux[0], aux[1], aux[2], aux[3]);
    F.step(1 / 60, 1); control.steps += 1;
    const g = F.goose();
    control.modes.push(g.mode);
    const c = F.crowd().animals, me = c.find((a) => a.id === 'goose-1');
    for (const q of c.filter((a) => a.kind === 'hare')) control.minHareDist = Math.min(control.minHareDist, Math.hypot(q.x - me.x, q.z - me.z));
  }
  const cEv = F.events().slice(baseEv);
  control.alerts = cEv.filter((e) => e.type === 'alert' && /^hare/.test(e.target || ''));
  control.chases = cEv.filter((e) => e.type === 'chase' && /^hare/.test(e.target || ''));
  control.anyAuto = cEv.filter((e) => e.auto && (e.type === 'alert' || e.type === 'chase'));
  control.endMode = F.goose().mode;
  control.events = cEv;
  control.minHareDist = +control.minHareDist.toFixed(2);
  F.setAuto(false);
  out.control = control;

  // ── 2. Mating pair far away (> 9.2 m, clear line of sight, behind the goose
  // in the old narrow-FOV sense): the goose must notice and chase it anyway.
  out.loveOn = setLove(true);
  placeAll(G, near0, near1, aux[0], aux[1], aux[2], aux[3]);
  F.placeAnimal('hare-1', A.x, A.z);
  F.placeAnimal('hare-2', B.x, B.z);
  F.setHareTarget('hare-1', T.x, T.z);
  const pair = { stepsToPair: 0, formed: false, ids: null, pairT: null, aAtPair: null, bAtPair: null, distA: null, distB: null };
  for (let i = 0; i < 600; i++) {
    F.placeAnimal('goose-1', G.x, G.z);
    F.placeAnimal('hare-3', aux[0].x, aux[0].z);
    F.placeAnimal('bird-1', aux[1].x, aux[1].z); F.placeAnimal('bird-2', aux[2].x, aux[2].z); F.placeAnimal('bird-3', aux[3].x, aux[3].z);
    F.step(1 / 60, 1); pair.stepsToPair += 1;
    const act = F.pairs().active;
    if (act.length === 2) {
      pair.formed = true; pair.ids = act.map((p) => p.id).sort(); pair.pairT = +Math.min(...act.map((p) => p.t)).toFixed(2);
      const c = F.crowd().animals; const a = c.find((q) => q.id === 'hare-1'), b = c.find((q) => q.id === 'hare-2'), g = c.find((q) => q.id === 'goose-1');
      pair.aAtPair = { x: a.x, z: a.z }; pair.bAtPair = { x: b.x, z: b.z };
      pair.distA = +Math.hypot(a.x - g.x, a.z - g.z).toFixed(2); pair.distB = +Math.hypot(b.x - g.x, b.z - g.z).toFixed(2);
      break;
    }
  }
  out.pair = pair;
  if (!pair.formed) { out.errors.push('mating pair did not form'); return out; }
  const ev0 = F.events().length;
  // Enable automatic senses only once the love scene is already in progress.
  F.setAuto(true);
  const alertStep = { steps: 0, mode: 'patrol', event: null, pairT: null, pairCount: null, gooseAtAlert: null };
  for (let i = 0; i < 90; i++) {
    pinAux();
    F.step(1 / 60, 1); alertStep.steps += 1;
    const g = F.goose();
    alertStep.gooseAtAlert = { x: g.x, z: g.z };
    alertStep.mode = g.mode;
    if (g.mode !== 'patrol') {
      const evs = F.events().slice(ev0);
      alertStep.event = evs.find((e) => e.type === 'alert' && e.auto) || null;
      alertStep.pairT = +Math.min(...F.pairs().active.map((p) => p.t)).toFixed(2) || null;
      alertStep.pairCount = F.pairs().active.length;
      break;
    }
  }
  const chaseStep = { steps: 0, found: false, target: null, targetKind: null, fleeT: 0, mode: null, pairActiveAfter: null, targetFlee: false };
  for (let i = 0; i < 90; i++) {
    pinAux();
    F.step(1 / 60, 1); chaseStep.steps += 1;
    const g = F.goose();
    if (g.mode === 'chase') {
      chaseStep.found = true; chaseStep.mode = g.mode; chaseStep.target = g.target; chaseStep.targetKind = g.targetKind;
      const hd = F.hareDebug().find((h) => h.id === g.target);
      chaseStep.fleeT = hd ? hd.fleeT : null;
      // Two more frames let the pair-interruption logic run.
      for (let k = 0; k < 2; k++) {
        pinAux();
        F.step(1 / 60, 1);
      }
      const hd2 = F.hareDebug().find((h) => h.id === g.target);
      chaseStep.targetFlee = !!(hd2 && hd2.fleeT > 0);
      chaseStep.fleeT = hd2 ? hd2.fleeT : chaseStep.fleeT;
      chaseStep.pairActiveAfter = F.pairs().active.length;
      break;
    }
  }
  const allEv = F.events().slice(ev0);
  out.alertStep = alertStep;
  out.chaseStep = chaseStep;
  out.eventsAfter = allEv.map((e) => ({ type: e.type, target: e.target, auto: !!e.auto, manual: !!e.manual, message: e.message || null }));
  out.finalGoose = F.goose();
  F.setAuto(false);
  return out;
});
report.stage = stage;
report.errors = [...errors, ...(stage.errors || [])];
if (stage.staged) {
  const st = stage.staged, ctl = stage.control, pair = stage.pair, al = stage.alertStep, ch = stage.chaseStep;
  ok('stage_vision_and_geometry_found',
    stage.vision && stage.vision.auto === 4.7 && stage.vision.manual === 6.2 && stage.vision.love === 18
    && st.gap >= 9.2 && st.dA >= 9.2 && st.dB >= 9.2 && st.dA <= 17.5 && st.dB <= 17.5
    && stage.loveOff === false && stage.loveOn === true && stage.loveOff2 === false,
    { vision: stage.vision, staged: st, loveOff: stage.loveOff, loveOn: stage.loveOn, errors: stage.errors });
  ok('control_free_hares_at_098m_and_2_3m_are_ignored_goose_stays_patrol',
    ctl && ctl.steps === 300 && ctl.modes.every((m) => m === 'patrol')
      && ctl.alerts.length === 0 && ctl.chases.length === 0
      && ctl.minHareDist <= 1.0 && ctl.endMode === 'patrol',
    { control: ctl && { steps: ctl.steps, minHareDist: ctl.minHareDist, endMode: ctl.endMode, alerts: ctl.alerts.length, chases: ctl.chases.length, modes: [...new Set(ctl.modes)] } });
  ok('staged_pair_is_far_from_goose_beyond_old_47m_and_62m_vision',
    !!pair && pair.formed && pair.stepsToPair < 600 && pair.ids && pair.ids.join(',') === 'hare-1,hare-2'
    && Math.min(pair.distA, pair.distB) >= 9.2 && pair.pairT > 0.8,
    pair);
  ok('goose_notices_far_love_scene_alerts_and_targets_one_of_the_pair',
    !!al && (al.mode === 'alert' || al.mode === 'chase') && al.event
      && al.event.auto === true && /^hare-/.test(al.event.target || '') && pair.ids.includes(al.event.target)
      && al.pairCount === 2 && al.pairT > 0 && al.steps <= 30,
    { alertStep: al, pairIds: pair && pair.ids });
  ok('goose_launches_chase_on_love_pair_and_interrupts_pair',
    !!ch && ch.found && ch.mode === 'chase' && /^hare/.test(ch.target || '') && pair.ids.includes(ch.target)
      && ch.targetKind === 'hare' && ch.fleeT > 0 && ch.targetFlee === true && ch.pairActiveAfter === 0
      && stage.eventsAfter.some((e) => e.type === 'alert' && e.auto && /^hare-/.test(e.target || ''))
      && stage.eventsAfter.some((e) => e.type === 'chase' && e.auto && /^hare-/.test(e.target || '')),
    { chaseStep: ch, events: stage.eventsAfter });
} else {
  for (const n of ['stage_vision_and_geometry_found', 'control_free_hares_at_098m_and_2_3m_are_ignored_goose_stays_patrol',
    'staged_pair_is_far_from_goose_beyond_old_47m_and_62m_vision', 'goose_notices_far_love_scene_alerts_and_targets_one_of_the_pair',
    'goose_launches_chase_on_love_pair_and_interrupts_pair']) {
    ok(n, false, { errors: report.errors, stageError: stage.errors || report.errors });
  }
}
ok('goose_love_qa_no_page_or_console_errors', errors.length === 0, errors.slice(0, 10));
report.passed = passed; report.failed = failed; report.total = passed + failed;
const outFile = LIVE ? 'goose_love_live_report.json' : 'goose_love_qa.json';
fs.writeFileSync(path.join(OUT, outFile), JSON.stringify(report, null, 1));
console.log(`GOOSE_LOVE_QA${LIVE ? '_LIVE' : ''} ${passed}/${passed + failed} passed; errors=${failed}`);
await browser.close();
process.exit(failed ? 1 : 0);
