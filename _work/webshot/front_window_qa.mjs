// QA for the front-window position (turns 42 + 44 + 50), WOLF + GROSS, all 15 variants.
// Static: all 30 GLBs; runtime: all 30 loaded variants.
// Turn-50 centre y=-0.580 m (glTF across +0.580); outer frame spans
// y -0.900..-0.260, i.e. 100 mm from the right flank y=-1.0 (turn 44 put it
// 80 mm from that edge, turn 50 moved another 20 mm). Sizes, height/profile,
// topology, materials and the left-hand WOLF/GROSS emboss remain unchanged.
// Run: node _work/webshot/front_window_qa.mjs   (local server on :8765)
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const MODELS = path.join(ROOT, 'deliverables', 'web', 'assets', 'models');
const OUT = 'D:/7Art/shptz/_work/test_shape';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let passed = 0, failed = 0; const results = [];
function ok(name, cond, detail) {
  if (cond) passed++; else failed++;
  results.push({ name, ok: !!cond, detail });
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : ' ' + JSON.stringify(detail).slice(0, 2200)));
}
const IDS = ['white', '01_dune', '02_ochre', '03_clay', '04_quiet', '05_sage', '06_terracotta', '07_slate', '08_bordeaux', '09_sunset', '10_sail', '11_fuji', '12_peaks', '13_avant', '14_balloons'];
const NAMES = { white: 'Заводской белый', '01_dune': '«Дюна»', '02_ochre': '«Охра»', '03_clay': '«Глина»', '04_quiet': '«Тихий тауп»', '05_sage': '«Шалфей»', '06_terracotta': '«Терракота»', '07_slate': '«Сланец»', '08_bordeaux': '«Бордо»', '09_sunset': '«Закат»', '10_sail': '«Парус»', '11_fuji': '«Фудзи»', '12_peaks': '«Хребет»', '13_avant': '«Авангард»', '14_balloons': '«Полёт»' };
const near = (a, b, eps) => typeof a === 'number' && Math.abs(a - b) <= eps;
// Raw glTF: x=length, y=height, z=across = -Blender y. Right/door side is z=+1.0.
const EXPECT = {
  wolf: {
    x: { Window_Front_Frame: [2.79612, 2.93372], Window_Front_Glass: [2.819, 2.92445], Window_Front_InnerBead: [2.80943, 2.93745] },
    up: { Window_Front_Frame: [1.58485, 1.97279], Window_Front_Glass: [1.60069, 1.96026], Window_Front_InnerBead: [1.59537, 1.96653] },
    emboss: 'Body_WolfEmboss', embossZ: [-0.50761, -0.10487],
  },
  gross: {
    x: { Window_Front_Frame: [2.784, 2.83], Window_Front_Glass: [2.806, 2.822], Window_Front_InnerBead: [2.796, 2.8355] },
    up: { Window_Front_Frame: [1.58725, 1.96675], Window_Front_Glass: [1.59925, 1.95475], Window_Front_InnerBead: [1.59525, 1.95875] },
    emboss: 'Body_GrossEmboss', embossZ: [-0.56001, -0.08431],
  },
};
const ACROSS = { Window_Front_Frame: [0.260, 0.900], Window_Front_Glass: [0.272, 0.888], Window_Front_InnerBead: [0.268, 0.892] };
const VCOUNT = { Window_Front_Frame: 720, Window_Front_Glass: 290, Window_Front_InnerBead: 720 };
const WIN = Object.keys(VCOUNT);

function glbJson(file) {
  const buf = fs.readFileSync(file); const len = buf.readUInt32LE(12);
  return JSON.parse(buf.subarray(20, 20 + len).toString('utf8'));
}
function primsOf(j, name) {
  const nodes = (j.nodes || []).filter((n) => n.name === name);
  if (nodes.length !== 1 || nodes[0].mesh == null) return [];
  return (j.meshes[nodes[0].mesh].primitives || []).map((p) => {
    const a = j.accessors[p.attributes.POSITION];
    return { count: a.count, min: a.min, max: a.max, mat: j.materials[p.material]?.name || '' };
  });
}

// ── 1. Static: all 30 GLBs ──────────────────────────────────────────────────
const rows = {}; let existOk = true, placeOk = true, shapeOk = true, clearOk = true;
const existBad = [], placeBad = [], shapeBad = [], clearBad = [];
for (const [pref, model] of [['', 'wolf'], ['gross_', 'gross']]) {
  const E = EXPECT[model];
  for (const id of IDS) {
    const fn = id === 'white' ? (pref ? 'gross_white.glb' : 'livery_white.glb') : `${pref}livery_${id}.glb`;
    const j = glbJson(path.join(MODELS, fn));
    const p = Object.fromEntries(WIN.map((n) => [n, primsOf(j, n)]));
    const emb = primsOf(j, E.emboss);
    const row = { prims: {}, across: {} };
    for (const n of WIN) {
      const a = p[n];
      const one = a.length === 1;
      if (!one || a[0].count !== VCOUNT[n]) { existOk = false; existBad.push({ fn, n, prims: a.length, count: a[0]?.count }); }
      if (one) {
        row.prims[n] = { count: a[0].count, mat: a[0].mat };
        const zmin = a[0].min[2], zmax = a[0].max[2];
        row.across[n] = [+zmin.toFixed(5), +zmax.toFixed(5)];
        const pz = near(zmin, ACROSS[n][0], 0.0002) && near(zmax, ACROSS[n][1], 0.0002)
          && near((zmin + zmax) / 2, 0.580, 0.0002) && near(zmax - zmin, n === 'Window_Front_Frame' ? 0.640 : n === 'Window_Front_Glass' ? 0.616 : 0.624, 0.0002);
        if (!pz) { placeOk = false; placeBad.push({ fn, n, z: [zmin, zmax] }); }
        const shape = near(a[0].min[0], E.x[n][0], 0.0015) && near(a[0].max[0], E.x[n][1], 0.0015)
          && near(a[0].min[1], E.up[n][0], 0.0012) && near(a[0].max[1], E.up[n][1], 0.0012);
        if (!shape) { shapeOk = false; shapeBad.push({ fn, n, min: a[0].min, max: a[0].max }); }
      }
    }
    const ez = emb.length === 1 && near(emb[0].min[2], E.embossZ[0], 0.001) && near(emb[0].max[2], E.embossZ[1], 0.001);
    const gap = emb.length === 1 && p.Window_Front_Frame.length === 1 ? p.Window_Front_Frame[0].min[2] - emb[0].max[2] : null;
    const wantGap = model === 'wolf' ? 0.36487 : 0.34431;
    if (!ez || !near(gap, wantGap, 0.002)) { clearOk = false; clearBad.push({ fn, emb, gap, wantGap }); }
    rows[fn] = row;
  }
}
ok('all_30_glbs_have_full_window_front_frame_glass_inner_bead_at_expected_vertex_counts', existOk, existBad);
ok('all_30_glbs_window_is_at_y_minus_0p580_outer_y_minus_0p900_to_minus_0p260_gap_100mm_to_door_side', placeOk, placeBad);
ok('all_30_glbs_window_keeps_its_size_x_bounds_height_and_profile', shapeOk, shapeBad);
ok('all_30_glbs_keep_wolf_and_gross_emboss_unmoved_with_expected_clear_gap', clearOk, clearBad);

// ── 2. Runtime: all 30 loaded variants ──────────────────────────────────────
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars'];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: [...ARGS, '--window-size=1280,900'], defaultViewport: { width: 1280, height: 900, deviceScaleFactor: 1 }, protocolTimeout: 300000 });
const errs = []; const runtime = {}; const runtimeBad = []; const clearBadRt = []; const perModel = {};
for (const model of ['wolf', 'gross']) {
  const p = await b.newPage();
  p.on('pageerror', (e) => errs.push('PAGE ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|abacus|view.?counter|AudioContext/i.test(m.text())) errs.push('CON ' + m.text().slice(0, 160)); });
  await p.goto(`http://127.0.0.1:8765/index.html?trailer=${model}&frontwinqa=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => document.getElementById('loader')?.classList.contains('hidden'), { timeout: 240000, polling: 200 });
  await p.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' });
  await p.evaluate(() => { const F = window.__fauna; F.setAuto(false); const s = document.getElementById('spinToggle'); if (s && s.getAttribute('aria-pressed') === 'true') s.click(); });
  await sleep(550);
  const E = EXPECT[model]; const base = {};
  for (const id of IDS) {
    await p.evaluate((id) => document.querySelector(`.livery-btn[data-id="${id}"]`).click(), id);
    await p.waitForFunction((id, model, want) => { const i = window.__trailer.info(); return i.model === model && i.livery === id && i.ui.infoName === want; }, { timeout: 180000, polling: 130 }, id, model, NAMES[id]);
    await sleep(360);
    const targets = [...WIN, E.emboss];
    const boxes = await p.evaluate((names) => window.__trailer.meshBoxes(names, true), targets);
    const shellBoxes = await p.evaluate(() => window.__trailer.meshBoxes(['Body_Shell']));
    const wf = boxes.Window_Front_Frame, wg = boxes.Window_Front_Glass, wb = boxes.Window_Front_InnerBead, sh = shellBoxes.Body_Shell, em = boxes[E.emboss];
    // Runtime coords: z = -Blender y - 0.1275. New frame z = 0.1325..0.7725; door-side flank z = 0.8725.
    const rtZ = { Window_Front_Frame: [0.1325, 0.7725], Window_Front_Glass: [0.1445, 0.7605], Window_Front_InnerBead: [0.1405, 0.7645] };
    const vals = {};
    // Lower-split themes expose Body_Shell as two material primitives (count=2).
    let good = !!(wf && wg && wb && sh && em && wf.count === 1 && wg.count === 1 && wb.count === 1 && sh.count >= 1 && em.count === 1);
    for (const [n, box] of [['Window_Front_Frame', wf], ['Window_Front_Glass', wg], ['Window_Front_InnerBead', wb]]) {
      if (!box) { good = false; continue; }
      vals[n] = { z: [box.min[2], box.max[2]], centerZ: box.center[2], up: [box.min[1], box.max[1]], size: box.size };
      good = good && near(box.min[2], rtZ[n][0], 0.0003) && near(box.max[2], rtZ[n][1], 0.0003) && near(box.center[2], 0.4525, 0.0003)
        && near(box.min[1], E.up[n][0], 0.0012) && near(box.max[1], E.up[n][1], 0.0012)
        && near(box.size[2], n === 'Window_Front_Frame' ? 0.640 : n === 'Window_Front_Glass' ? 0.616 : 0.624, 0.0003);
    }
    const gapSide = wf && sh ? +(sh.max[2] - wf.max[2]).toFixed(4) : null;
    const gapOldCentre = wf ? +(wf.center[2] - 0.2725).toFixed(4) : null;
    good = good && near(gapSide, 0.1000, 0.0005) && Math.abs(gapOldCentre) > 0.17;
    if (!good || !vals.Window_Front_Frame) runtimeBad.push({ model, id, vals, gapSide, gapOldCentre });
    const gapEmboss = wf && em ? +(wf.min[2] - em.max[2]).toFixed(4) : null;
    const wantGap = model === 'wolf' ? 0.3649 : 0.3443;
    if (!near(gapEmboss, wantGap, 0.002)) clearBadRt.push({ model, id, gapEmboss, wantGap, em });
    // identical bounds across all 15 variants
    for (const n of WIN) {
      const key = `${n}`; const v = vals[n]?.z;
      if (!v) { runtimeBad.push({ model, id, missingBounds: n }); continue; }
      if (!base[key]) base[key] = v;
      if (!v.every((x, k) => near(x, base[key][k], 0.0002))) runtimeBad.push({ model, id, varying: n, v, base: base[key] });
    }
    runtime[`${model}_${id}`] = { window: vals, gapSide, gapOldCentre, gapEmboss };
    perModel[model] = runtime[`${model}_${id}`];
  }
  await p.close();
}
ok('runtime_all_15_variants_per_model_have_window_at_new_centre_100mm_from_right_flank', runtimeBad.length === 0, runtimeBad);
ok('runtime_window_keeps_clear_gap_to_wolf_gross_emboss_in_all_15_variants', clearBadRt.length === 0, clearBadRt);
ok('front_window_qa_no_page_or_console_errors', errs.length === 0, errs);

const report = { passed, failed, total: passed + failed, results, rows, runtime };
fs.writeFileSync(path.join(OUT, 'front_window_qa_report.json'), JSON.stringify(report, null, 2));
console.log(`FRONT_WINDOW_QA ${passed}/${passed + failed} passed; errors=${failed}`);
await b.close();
process.exit(failed ? 1 : 0);
