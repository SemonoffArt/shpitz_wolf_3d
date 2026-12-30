// Dedicated goose/rover navigation QA: A* routes around rocks, bushes, the camper
// and the fire pit; a long patrol; an automatic chase.  Saves fauna_goose_rocks.json.
import puppeteer from 'puppeteer-core';
import fs from 'fs';
const OUT = 'D:/7Art/shptz/_work/test_shape';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errs = [];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars', '--window-size=1440,900'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 }, protocolTimeout: 300000 });
const p = await b.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto('http://127.0.0.1:8765/', { waitUntil: 'load', timeout: 120000 });
await p.waitForFunction(() => document.getElementById('loader')?.classList.contains('hidden'), { timeout: 120000, polling: 150 });
await p.addStyleTag({ content: '*{transition:none!important;animation:none!important}' });
await p.evaluate(() => { window.__fauna.setAuto(false); document.getElementById('spinToggle').click(); });
await sleep(600);
for (let i = 0; i < 100; i++) { if (!(await p.evaluate(() => window.__fauna.active().length))) break; await sleep(200); }
// Let the 15-livery background prefetch finish before the real-time patrol
// sample: under software rendering an in-flight catalogue would otherwise
// lower frame rate and slow the goose's simulated clock inside the 30 s window.
await p.waitForFunction(() => [...document.querySelectorAll('.livery-btn')].every((b) => b.dataset.loaded === 'true'), { timeout: 240000, polling: 250 }).catch(() => {});
await sleep(500);

// 1. routing unit checks
const routes = await p.evaluate(() => {
  const obs = window.__fauna.obstacles(), loop = window.__fauna.gooseLoop();
  const safePoint = (x, z) => { for (let rad = 0; rad < 2.5; rad += 0.2) { for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6 + rad * 2.1; const nx = x + Math.cos(a) * rad, nz = z + Math.sin(a) * rad; if (window.__fauna.navSafe(nx, nz)) return { x: +nx.toFixed(2), z: +nz.toFixed(2) }; } } return null; };
  const innerRocks = [
    [-6.44, -3.06, 0.4], [0.94, 6.2, 0.79], [10.01, 2.53, 0.4],
    [-10.2, 0.91, 0.67], [-6.4, -7.28, 0.84], [0.01, 8.3, 0.73], [-1.39, 9.17, 0.46],
    [-5.71, 8.52, 0.41], [-4.33, -9.01, 0.63], [10.45, 2.07, 0.59], [-9.59, -1.65, 0.52], [0.1, -9.12, 0.78],
  ];
  const rockRoutes = [];
  for (const [rx, rz, rr] of innerRocks) {
    if (Math.hypot(rx, rz) > 8.8) continue; // outside the walkable clearing
    let best = null;
    for (const off of [0, Math.PI / 2, Math.PI / 4]) {
      const ang = Math.atan2(rz, rx) + off;
      const p1 = safePoint(rx + Math.cos(ang) * 1.6, rz + Math.sin(ang) * 1.6);
      const p2 = safePoint(rx - Math.cos(ang) * 1.6, rz - Math.sin(ang) * 1.6);
      if (!p1 || !p2) continue;
      const route = window.__fauna.routeTo(p1.x, p1.z, p2.x, p2.z, 0.28);
      if (!route) { best = { rock: [rx, rz], p1, p2, route: null }; continue; }
      let unsafe = 0, samples = 0, len = 0;
      for (let i = 1; i < route.length; i++) {
        const a = route[i - 1], c = route[i]; len += Math.hypot(c.x - a.x, c.z - a.z);
        const m = Math.max(1, Math.ceil(Math.hypot(c.x - a.x, c.z - a.z) / 0.06));
        for (let k = 0; k <= m; k++) { samples++; if (!window.__fauna.navSafe(a.x + (c.x - a.x) * k / m, a.z + (c.z - a.z) * k / m)) unsafe++; }
      }
      best = { rock: [rx, rz], p1, p2, pts: route.length, len: +len.toFixed(2), straight: +Math.hypot(p2.x - p1.x, p2.z - p1.z).toFixed(2), samples, unsafe, route: route.map((q) => [+q.x.toFixed(2), +q.z.toFixed(2)]) };
      break;
    }
    if (best) rockRoutes.push(best);
  }
  const loopChecks = loop.map((wp, i) => { const q = loop[(i + 1) % loop.length]; const rt = window.__fauna.routeTo(wp[0], wp[1], q[0], q[1], 0.28); return { i, from: wp, to: q, safe: window.__fauna.navSafe(wp[0], wp[1]), pts: rt ? rt.length : 0 }; });
  const obsCount = { total: obs.length, etc: obs.filter((o) => o.kind !== 'rock').length };
  return { obsCount, rockRoutes, loopChecks, camperBlocked: !window.__fauna.navSafe(0, 0), fireBlocked: !window.__fauna.navSafe(3.15, 2.6) };
});
const routesOk = routes.rockRoutes.length >= 2 && routes.rockRoutes.every((r) => r.unsafe === 0 && r.pts >= 2) && routes.loopChecks.every((l) => l.safe && l.pts >= 2) && routes.camperBlocked && routes.fireBlocked;

// 2. long patrol sample (goose only; auto disabled)
const patrol = []; const wpVisited = new Set(); let maxStuck = 0; const pt0 = Date.now();
while (Date.now() - pt0 < 30000) {
  const s = await p.evaluate(() => { const g = window.__fauna.goose(); return { ...g, safe: window.__fauna.navSafe(g.x, g.z, 0.22) }; });
  patrol.push({ t: Date.now() - pt0, ...s }); wpVisited.add(s.wp); maxStuck = Math.max(maxStuck, s.stuck || 0);
  await sleep(420);
}
let dist = 0, unsafePatrol = 0;
for (let i = 1; i < patrol.length; i++) dist += Math.hypot(patrol[i].x - patrol[i - 1].x, patrol[i].z - patrol[i - 1].z);
for (const s of patrol) if (!s.safe) unsafePatrol++;
const patrolReport = { samples: patrol.length, realMs: Date.now() - pt0, wpVisited: [...wpVisited].sort((a, b) => a - b), maxStuck, dist: +dist.toFixed(2), unsafe: unsafePatrol, modes: [...new Set(patrol.map((s) => s.mode))], first: patrol[0], last: patrol[patrol.length - 1], sample: patrol.filter((_, i) => i % 6 === 0).map((s) => ({ t: Math.round(s.t / 100) / 10, x: +s.x.toFixed(2), z: +s.z.toFixed(2), wp: s.wp, routeLen: s.routeLen, stuck: +s.stuck.toFixed(2), safe: s.safe })) };
const patrolOk = patrolReport.samples >= 35 && patrolReport.wpVisited.length >= 3 && maxStuck === 0 && unsafePatrol === 0 && dist > 5 && patrolReport.modes.every((m) => m === 'patrol');

// 3. chase navigation: the goose moves around obstacles, target never a penguin.
//    Automatic hare chasing is now love-gated (pairT>0, 18 m 360° vision) and
//    is verified deterministically in goose_love_qa.mjs.  Here we keep the
//    original navigation check deterministic by calling the goose manually
//    after putting a grounded bird ~1.5-4.5 m away in clear sight (the manual
//    call searches 6.2 m / 360° for a love scene or a bird).
let chase = null;
try {
  await p.waitForFunction(() => window.__fauna.goose().mode === 'patrol', { timeout: 20000, polling: 100 });
  const chaseSetup = await p.evaluate(() => {
    const F = window.__fauna; F.setAuto(false);
    const g = F.goose();
    const blocked = (x1, z1, x2, z2) => {
      for (let i = 1; i < 12; i++) {
        const k = i / 12, x = x1 + (x2 - x1) * k, z = z1 + (z2 - z1) * k;
        if (x > -2.5 && x < 3.75 && z > -1.65 && z < 1.65) return true;
      }
      return false;
    };
    let best = null;
    const clearLine = (x, z) => {
      for (let i = 1; i < 24; i++) {
        const k = i / 24, px = g.x + (x - g.x) * k, pz = g.z + (z - g.z) * k;
        if (!F.navSafe(px, pz, 0.28)) return false;
      }
      return !blocked(g.x, g.z, x, z);
    };
    // Prefer a bird 3.6-5.4 m away along a clear line: the 1.95-s bird chase
    // then keeps the goose moving long enough for the real-time samples below
    // to capture several safe route points (a 1.4-m target is reached before
    // the first software-rendered sample).  Fall back to the nearest safe
    // visible spot if no long clear line exists around the goose.
    outer: for (let r = 5.4; r >= 3.6; r -= 0.2) {
      for (let k = 0; k < 72; k++) {
        const a = k * Math.PI / 36, x = g.x + Math.cos(a) * r, z = g.z + Math.sin(a) * r;
        if (!F.navSafe(x, z, 0.30) || !clearLine(x, z)) continue;
        best = { x: +x.toFixed(2), z: +z.toFixed(2), r: +r.toFixed(2) }; break outer;
      }
    }
    if (!best) {
      outer2: for (let r = 1.4; r <= 5.0; r += 0.2) {
        for (let k = 0; k < 72; k++) {
          const a = k * Math.PI / 36, x = g.x + Math.cos(a) * r, z = g.z + Math.sin(a) * r;
          if (!F.navSafe(x, z, 0.30) || blocked(g.x, g.z, x, z)) continue;
          best = { x: +x.toFixed(2), z: +z.toFixed(2), r: +r.toFixed(2) }; break outer2;
        }
      }
    }
    if (!best) return { error: 'no visible safe bird spot near goose', goose: g };
    F.placeAnimal('bird-1', best.x, best.z); // grounded; autoSense is off here
    const before = F.events().length;
    const msg = F.interact('goose');
    return { before, bird: best, msg, gooseBefore: { x: +g.x.toFixed(2), z: +g.z.toFixed(2) } };
  });
  if (chaseSetup.error) throw new Error(chaseSetup.error);
  const baseEvents = chaseSetup.before;
  await p.waitForFunction((base) => window.__fauna.events().slice(base).some((e) => e.type === 'chase'), { timeout: 12000, polling: 50 }, baseEvents);
  const ev = await p.evaluate(() => window.__fauna.events()); const cEv = ev.slice(baseEvents).find((e) => e.type === 'chase'); const tid = cEv.target;
  const samples = []; const ct0 = Date.now(); let cMaxStuck = 0, cUnsafe = 0;
  while (Date.now() - ct0 < 9000) {
    const s = await p.evaluate(() => { const g = window.__fauna.goose(); return { ...g, safe: window.__fauna.navSafe(g.x, g.z, 0.22) }; });
    samples.push({ t: Date.now() - ct0, ...s }); cMaxStuck = Math.max(cMaxStuck, s.stuck || 0); if (!s.safe) cUnsafe++;
    if (s.mode === 'patrol' && samples.length > 4) break;
    await sleep(300);
  }
  const ev2 = await p.evaluate(() => window.__fauna.events()); const end = ev2.slice(baseEvents).find((e) => e.type === 'end' && e.target === tid);
  let cdist = 0; for (let i = 1; i < samples.length; i++) cdist += Math.hypot(samples[i].x - samples[i - 1].x, samples[i].z - samples[i - 1].z);
  chase = { target: tid, chaseEvent: cEv, endEvent: end || null, setup: chaseSetup, samples: samples.length, dist: +cdist.toFixed(2), maxStuck: cMaxStuck, unsafe: cUnsafe, modes: [...new Set(samples.map((s) => s.mode))], routeLens: [...new Set(samples.map((s) => s.routeLen))], start: samples[0], last: samples[samples.length - 1], eventTargets: ev2.slice(baseEvents).filter((e) => e.type === 'chase').map((e) => e.target) };
} catch (e) { chase = { error: String(e && e.message || e) }; }
const chaseOk = !!chase && /^(hare|bird)/.test(chase.target || '') && chase.samples >= 3 && chase.dist > 0.4 && chase.maxStuck === 0 && chase.unsafe === 0 && (chase.eventTargets || []).every((t) => /^(hare|bird)/.test(t || ''));

const report = { errors: errs, routesOk, patrolOk, chaseOk, routes, patrol: patrolReport, chase };
fs.writeFileSync(`${OUT}/fauna_goose_rocks.json`, JSON.stringify(report, null, 1));
console.log('GOOSE_ROCKS', JSON.stringify({ routesOk, patrolOk, chaseOk, rocks: routes.rockRoutes.length, detours: routes.rockRoutes.filter((r) => r.pts > 2).length, wpVisited: patrolReport.wpVisited, maxStuck, dist: patrolReport.dist, chase: chase && { target: chase.target, dist: chase.dist, maxStuck: chase.maxStuck, unsafe: chase.unsafe, modes: chase.modes, routeLens: chase.routeLens, end: !!chase.endEvent, error: chase.error }, errors: errs }, null, 1));
await b.close();
process.exitCode = errs.length === 0 && routesOk && patrolOk && chaseOk ? 0 : 1;
