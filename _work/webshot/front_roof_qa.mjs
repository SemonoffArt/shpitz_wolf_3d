// Turn-51 QA: WOLF roof/front-wall junction is a smooth C2 transition (no step).
// Static: all 15 WOLF GLBs (roof anchors, Body_Shell shoulder, trim centerlines);
// the 15 GROSS GLBs are not touched this turn (their hashes stay in sun_qa.mjs).
// Runtime: all 15 WOLF themes + GROSS white, one browser and one page at a time.
// Run from _work/webshot (local server on :8765):
//   node front_roof_qa.mjs            local
//   node front_roof_qa.mjs --live     GitHub Pages runtime (static files local)
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const WEB = path.join(ROOT, 'deliverables', 'web');
const MODELS = path.join(WEB, 'assets', 'models');
const OUT = 'D:/7Art/shptz/_work/test_shape'; fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const LIVE = process.argv.includes('--live');
const BASEURL = LIVE ? 'https://semonoffart.github.io/shpitz_wolf_3d/' : 'http://127.0.0.1:8765/index.html';
const IDS = ['white', '01_dune', '02_ochre', '03_clay', '04_quiet', '05_sage', '06_terracotta', '07_slate', '08_bordeaux', '09_sunset', '10_sail', '11_fuji', '12_peaks', '13_avant', '14_balloons'];
let passed = 0, failed = 0; const results = [];
function ok(name, cond, detail) {
  if (cond) passed++; else failed++;
  results.push({ name, ok: !!cond, detail });
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : ' ' + JSON.stringify(detail).slice(0, 2500)));
}

// ── C2 front-roof shoulder, identical to _work/build/wolf_common.py ─────────
const Z0 = 2.3321089373596493, X0 = 2.6490891424447938, XR = 2.325083536, L = X0 - XR;
const QA = [2.3321089373596493, 0.33677979000211455, -0.4788113063454326, 0.7946658054271196, -0.8105615386246446, 0.2958183121811941];
function zAt(t) { return ((((QA[5] * t + QA[4]) * t + QA[3]) * t + QA[2]) * t + QA[1]) * t + QA[0]; }
function blend(t) { return [X0 - L * t, zAt(t)]; }
function angles(pts) {
  return pts.slice(1).map((b, i) => {
    const a = pts[i];
    return +(Math.atan2(-(b[1] - a[1]), b[0] - a[0]) * 180 / Math.PI).toFixed(3);
  });
}
function maxJump(angs) { let m = 0; for (let i = 1; i < angs.length; i++) m = Math.max(m, Math.abs(angs[i] - angs[i - 1])); return +m.toFixed(3); }
const near = (a, b, eps = 0.0004) => typeof a === 'number' && Math.abs(a - b) <= eps;

// ── GLB reader (positions only) ─────────────────────────────────────────────
function readGlb(file) {
  const buf = fs.readFileSync(file);
  const jl = buf.readUInt32LE(12);
  const j = JSON.parse(buf.subarray(20, 20 + jl).toString('utf8'));
  let off = 20 + jl, bin = null;
  while (off + 8 <= buf.length) {
    const len = buf.readUInt32LE(off), type = buf.readUInt32LE(off + 4);
    if (type === 0x004E4942) bin = buf.subarray(off + 8, off + 8 + len);
    off += 8 + len;
  }
  return { j, bin };
}
function positions(g, nodeName) {
  const n = (g.j.nodes || []).find((x) => x.name === nodeName);
  if (!n || n.mesh == null) return null;
  const out = [];
  for (const pr of g.j.meshes[n.mesh].primitives || []) {
    const ai = pr.attributes.POSITION; if (ai == null) continue;
    const a = g.j.accessors[ai], bv = g.j.bufferViews[a.bufferView];
    const base = (bv.byteOffset || 0) + (a.byteOffset || 0);
    const stride = bv.byteStride || 12, b = g.bin;
    for (let i = 0; i < a.count; i++) {
      const o = base + i * stride;
      out.push([b.readFloatLE(o), b.readFloatLE(o + 4), b.readFloatLE(o + 8)]);
    }
  }
  return out;
}
const uniqRound = (rows) => {
  const m = new Map();
  for (const [x, z] of rows) m.set(`${x.toFixed(5)},${z.toFixed(5)}`, [+x.toFixed(5), +z.toFixed(5)]);
  return [...m.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
};
function shoulderError(actual, expected) {
  if (actual.length !== expected.length) return { ok: false, reason: `count ${actual.length} != ${expected.length}`, actual: actual.length };
  let worst = 0;
  for (const a of actual) {
    let best = Infinity;
    for (const b of expected) best = Math.min(best, Math.hypot(a[0] - b[0], a[1] - b[1]));
    worst = Math.max(worst, best);
  }
  return { ok: worst < 0.0005, worst: +worst.toFixed(6), actual: actual.length, expected: expected.length };
}
const expShell = uniqRound([[(XR), 2.47], ...Array.from({ length: 48 }, (_, i) => blend((i + 1) / 48))]);
const expTrim = uniqRound([[(XR), 2.47], ...Array.from({ length: 40 }, (_, i) => blend(1 - (i + 1) / 40))]);
const shellPlan = expShell.slice().sort((a, b) => a[0] - b[0]);
const trimPlan = expTrim.slice().sort((a, b) => a[0] - b[0]);
const planShellA = angles(shellPlan), planTrimA = angles(trimPlan);

// ── 1. Static checks across all 15 WOLF GLBs ───────────────────────────────
let cacheOk = true, cacheDetail = {};
{
  const app = fs.readFileSync(path.join(WEB, 'app.js'), 'utf8');
  const idx = fs.readFileSync(path.join(WEB, 'index.html'), 'utf8');
  const glbs = fs.readdirSync(MODELS).filter((f) => f.endsWith('.glb'));
  cacheDetail = {
    appV56: /const MODEL_ASSET_VERSION = '56'/.test(app),
    appLoadsV57: /app\.js\?v=57/.test(idx),
    glbCount: glbs.length,
  };
  cacheOk = cacheDetail.appV56 && cacheDetail.appLoadsV57 && glbs.length === 30;
}
ok('cache_busters_bumped_to_glb_v56_and_app_v57', cacheOk, cacheDetail);

let staticOk = true, staticCount = 0; const staticBad = [], staticRows = {};
let mbOk = true, mbCount = 0; const mbBad = [];
for (const id of IDS) {
  const fn = id === 'white' ? 'livery_white.glb' : `livery_${id}.glb`;
  const g = readGlb(path.join(MODELS, fn));
  const sv = positions(g, 'Body_Shell');
  if (!sv) { staticOk = false; staticBad.push({ fn, reason: 'no Body_Shell' }); continue; }
  staticCount++;
  const shellShoulder = uniqRound(sv.filter((p) => p[0] >= XR - 5e-4 && p[1] >= Z0 - 2e-4 && Math.abs(Math.abs(p[2]) - 1) < 2e-4).map((p) => [p[0], p[1]]));
  const shellErr = shoulderError(shellShoulder, expShell);
  const sa = angles(shellShoulder);
  const roofPt = shellShoulder.find((p) => Math.abs(p[0] - XR) < 5e-4 && Math.abs(p[1] - 2.47) < 5e-4);
  // Flat roof only: the first shoulder sample lies 4.5e-6 below the roof, so
  // the tolerance must stay below that in the float32 GLB.
  const flatTop = sv.filter((p) => Math.abs(p[1] - 2.47) < 1e-6 && Math.abs(Math.abs(p[2]) - 1) < 2e-4);
  const roofMin = Math.min(...flatTop.map((p) => p[0])), roofMax = Math.max(...flatTop.map((p) => p[0]));
  const shellOk = shellErr.ok && shellShoulder.length === 48 && roofPt && roofMin < 1.194 && near(roofMax, XR, 5e-4)
    && Math.max(...sa) < 50 && sa[0] < 0.5 && maxJump(sa) < 2.0;
  if (!shellOk) { staticOk = false; staticBad.push({ fn, shellErr, n: shellShoulder.length, roofPt, roofMin, roofMax, first: sa[0], maxJump: maxJump(sa) }); }
  // trims: 4074 verts = 291 rings * 14, ring mean = path center
  const trims = {};
  for (const name of ['Body_PerimeterTrim_L', 'Body_PerimeterTrim_R']) {
    const tv = positions(g, name);
    if (!tv || tv.length !== 4074) { mbOk = false; mbBad.push({ fn, name, verts: tv ? tv.length : null }); trims[name] = null; continue; }
    const centers = [];
    for (let i = 0; i < 291; i++) {
      let x = 0, y = 0, z = 0;
      for (let k = 0; k < 14; k++) { const p = tv[i * 14 + k]; x += p[0]; y += p[1]; z += p[2]; }
      centers.push([x / 14, y / 14, z / 14]);
    }
    const shoulder = uniqRound(centers.filter((c) => c[0] >= XR - 5e-4 && c[1] >= Z0 - 2e-4 && Math.abs(Math.abs(c[2]) - 1.003) < 3e-4).map((c) => [c[0], c[1]]));
    const err = shoulderError(shoulder, expTrim);
    const ca = angles(shoulder);
    const tOk = err.ok && shoulder.length === 41 && ca[0] < 0.5 && maxJump(ca) < 2.2;
    if (!tOk) { mbOk = false; mbBad.push({ fn, name, err, n: shoulder.length, first: ca[0], maxJump: maxJump(ca) }); }
    trims[name] = { points: shoulder.length, err, first: ca[0], maxJump: maxJump(ca) };
  }
  const mirrorOk = trims.Body_PerimeterTrim_L && trims.Body_PerimeterTrim_R && trims.Body_PerimeterTrim_L.points === trims.Body_PerimeterTrim_R.points;
  if (!mirrorOk) { mbOk = false; mbBad.push({ fn, mirror: 'trim point count mismatch' }); }
  mbCount++;
  staticRows[fn] = { shellPoints: shellShoulder.length, shellErr, shellFirst: sa[0], shellMaxJump: maxJump(sa),
    roofMin: +roofMin.toFixed(5), roofMax: +roofMax.toFixed(5), trims };
}
ok('wolf_all_15_glbs_shell_shoulder_matches_C2_blend_48_points_tangent_no_step', staticOk && staticCount === 15, { bad: staticBad.slice(0, 6), rows: staticRows });
ok('wolf_all_15_glbs_both_trims_follow_C2_blend_41_ring_centers_40_shoulder_no_step', mbOk && mbCount === 15 && mbBad.length === 0, { bad: mbBad.slice(0, 6) });
ok('static_reference_polylines_are_smooth',
  Math.max(...planShellA) < 50 && planShellA[0] < 0.5 && planShellA[0] > -0.2 && maxJump(planShellA) < 2.0
  && Math.max(...planTrimA) < 50 && planTrimA[0] < 0.5 && planTrimA[0] > -0.2 && maxJump(planTrimA) < 2.2,
  { shellFirst: planShellA[0], shellMaxJump: maxJump(planShellA), trimFirst: planTrimA[0], trimMaxJump: maxJump(planTrimA) });

// ── 2. Runtime: all 15 WOLF themes, then GROSS white ────────────────────────
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars'];
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: [...ARGS, '--window-size=1440,900'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 }, protocolTimeout: 300000 });
const errs = [];
const filterErr = (s) => !/Failed to load resource|abacus|view.?counter|AudioContext/i.test(s);
const runtime = { wolf: {}, gross: null };
let rtFilesOk = true, rtWolfOk = true, rtGrossOk = true; const rtBad = [], rtFilesBad = [];

// WOLF: all 15 themes sequentially on one page
{
  const p = await browser.newPage();
  p.on('pageerror', (e) => errs.push(`wolf PAGE ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error' && filterErr(m.text())) errs.push(`wolf CON ${m.text().slice(0, 180)}`); });
  await p.goto(`${BASEURL}?trailer=wolf&frontroofqa=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: LIVE ? 180000 : 120000 });
  await p.waitForFunction(() => document.getElementById('loader')?.classList.contains('hidden'), { timeout: 240000, polling: 200 });
  await p.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important} .brand,.top-actions,.livery-info,.dock,.hint-right,.scene-caption,.fauna-tip{display:none!important}' });
  await p.evaluate(() => { window.__fauna?.setAuto(false); const s = document.getElementById('spinToggle'); if (s && s.getAttribute('aria-pressed') === 'true') s.click(); document.getElementById('seasonSummer')?.click(); });
  const fileUrls = await p.evaluate(() => window.__trailer.files('wolf'));
  const fg = Object.keys(fileUrls).length === 15 && Object.values(fileUrls).every((u) => u.endsWith('?v=56'));
  if (!fg) { rtFilesOk = false; rtFilesBad.push({ model: 'wolf', sample: fileUrls.white, n: Object.keys(fileUrls).length }); }
  for (const id of IDS) {
    await p.evaluate((id) => { const b = document.querySelector(`.livery-btn[data-id="${id}"]`); if (!b) throw new Error('no livery btn ' + id); b.click(); }, id);
    await p.waitForFunction((id) => { const i = window.__trailer?.info?.(); return i && i.model === 'wolf' && i.livery === id; }, { timeout: 180000, polling: 140 }, id);
    await sleep(420);
    const b = await p.evaluate(() => window.__trailer.meshBoxes(['Body_Shell', 'Body_PerimeterTrim_L', 'Body_PerimeterTrim_R']));
    const sh = b.Body_Shell, tl = b.Body_PerimeterTrim_L, tr = b.Body_PerimeterTrim_R;
    // Some liveries split Body_Shell into two material primitives (Body_Gelcoat
    // + Livery_*_Lower), so the runtime count is 1 for white and 2 for those.
    const themeOk = !!sh && !!tl && !!tr && (sh.count === 1 || sh.count === 2) && tl.count === 1 && tr.count === 1
      && near(sh.size[0], 3.1, 0.012) && near(sh.size[1], 2.14, 0.005) && near(sh.size[2], 2.0, 0.005)
      && near(sh.max[1], 2.47, 0.005) && near(sh.min[1], 0.33, 0.005)
      && near(tl.size[0], 3.126, 0.01) && near(tr.size[0], 3.126, 0.01);
    if (!themeOk) { rtWolfOk = false; rtBad.push({ model: 'wolf', id, shell: sh, trimL: tl, trimR: tr }); }
    runtime.wolf[id] = { shell: sh ? { count: sh.count, size: sh.size, min: sh.min, max: sh.max } : null,
      trimL: tl ? { count: tl.count, size: tl.size } : null, trimR: tr ? { count: tr.count, size: tr.size } : null };
  }
  await p.close();
}
// GROSS: white only; the WOLF shoulder change must not affect GROSS (its own
// profile/hashes are verified separately; this is the runtime load sanity check).
{
  const p = await browser.newPage();
  p.on('pageerror', (e) => errs.push(`gross PAGE ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error' && filterErr(m.text())) errs.push(`gross CON ${m.text().slice(0, 180)}`); });
  await p.goto(`${BASEURL}?trailer=gross&frontroofqa=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: LIVE ? 180000 : 120000 });
  await p.waitForFunction(() => document.getElementById('loader')?.classList.contains('hidden'), { timeout: 240000, polling: 200 });
  const fileUrls = await p.evaluate(() => window.__trailer.files('gross'));
  const fg = Object.keys(fileUrls).length === 15 && Object.values(fileUrls).every((u) => u.endsWith('?v=56'));
  if (!fg) { rtFilesOk = false; rtFilesBad.push({ model: 'gross', sample: fileUrls.gross_white, n: Object.keys(fileUrls).length }); }
  const b = await p.evaluate(() => window.__trailer.meshBoxes(['Body_Shell', 'Body_PerimeterTrim_L', 'Body_PerimeterTrim_R']));
  const sh = b.Body_Shell;
  const grossOk = !!sh && sh.count === 1 && near(sh.size[0], 2.8, 0.012) && sh.size[1] > 2.1 && near(sh.size[2], 2.0, 0.005)
    && near(sh.max[1], 2.47, 0.005) && b.Body_PerimeterTrim_L && b.Body_PerimeterTrim_R;
  if (!grossOk) { rtGrossOk = false; rtBad.push({ model: 'gross', shell: sh, trims: [!!b.Body_PerimeterTrim_L, !!b.Body_PerimeterTrim_R] }); }
  runtime.gross = { shell: sh ? { count: sh.count, size: sh.size, min: sh.min, max: sh.max } : null, files: fileUrls };
  await p.close();
}
await browser.close();
ok('runtime_wolf_all_15_themes_load_with_body_shell_and_both_trims', rtWolfOk, rtBad.filter((x) => x.model === 'wolf').slice(0, 5));
ok('runtime_gross_white_still_loads_unaffected_by_wolf_roof_fix', rtGrossOk, rtBad.filter((x) => x.model === 'gross').slice(0, 3));
ok('runtime_both_models_build_15_glb_urls_with_cache_busting_version_v56', rtFilesOk, rtFilesBad);
ok('front_roof_qa_no_page_or_console_errors', errs.length === 0, errs.slice(0, 12));

const report = { mode: LIVE ? 'live' : 'local', passed, failed, total: passed + failed, results,
  detail: { expected: { z0: Z0, x0: X0, xr: XR, L }, cache: cacheDetail, staticRows, runtime, errors: errs } };
fs.writeFileSync(path.join(OUT, LIVE ? 'front_roof_live_report.json' : 'front_roof_web_report.json'), JSON.stringify(report, null, 2));
console.log(`FRONT_ROOF_QA ${passed}/${passed + failed} passed; errors=${failed}`);
process.exit(failed ? 1 : 0);
