// QA for the fixed-white entry-door outer frame + hinge plates (WOLF + GROSS, all 15 variants):
//   - static: all 30 GLBs use exactly one EntryDoorFrame_White primitive on
//     EntryDoor_OuterFrame + EntryDoor_Hinge_1..4, with the same warm-white
//     colour (#EAE7E1), roughness and geometry in every variant; no
//     *_Rdoor_frame theme-art node remains;
//     theme art on the leaf layer keeps its exact previous per-theme counts;
//   - runtime: all 30 loaded variants keep the untouched fixed-white material
//     (including Quiet/Slate/Sail), identical frame bounds, and zero old frame
//     art layers; close-up QA screenshots are written under _work only.
// Run: node _work/webshot/door_frame_qa.mjs   (local server on :8765)
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const MODELS = path.join(ROOT, 'deliverables', 'web', 'assets', 'models');
const OUT = 'D:/7Art/shptz/_work/test_shape';
const SHOT = 'D:/7Art/shptz/_work/theme41/door_frame_shots';
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(SHOT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let passed = 0, failed = 0; const results = [];
function ok(name, cond, detail) {
  if (cond) passed++; else failed++;
  results.push({ name, ok: !!cond, detail });
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : ' ' + JSON.stringify(detail).slice(0, 2200)));
}
const IDS = ['white', '01_dune', '02_ochre', '03_clay', '04_quiet', '05_sage', '06_terracotta', '07_slate', '08_bordeaux', '09_sunset', '10_sail', '11_fuji', '12_peaks', '13_avant', '14_balloons'];
const NAMES = { white: 'Заводской белый', '01_dune': '«Дюна»', '02_ochre': '«Охра»', '03_clay': '«Глина»', '04_quiet': '«Тихий тауп»', '05_sage': '«Шалфей»', '06_terracotta': '«Терракота»', '07_slate': '«Сланец»', '08_bordeaux': '«Бордо»', '09_sunset': '«Закат»', '10_sail': '«Парус»', '11_fuji': '«Фудзи»', '12_peaks': '«Хребет»', '13_avant': '«Авангард»', '14_balloons': '«Полёт»' };
const FRAME = 'EntryDoor_OuterFrame';
const TRIM = [FRAME, 'EntryDoor_Hinge_1', 'EntryDoor_Hinge_2', 'EntryDoor_Hinge_3', 'EntryDoor_Hinge_4'];
const FRAME_MAT = 'EntryDoorFrame_White';
const WHITE_HEX = '#EAE7E1';
const EXPECT_COLOR = [0.822786, 0.799103, 0.752942]; // linear RGB of #EAE7E1
const LEAF_COUNTS = { white: 0, '01_dune': 0, '02_ochre': 2, '03_clay': 2, '04_quiet': 2, '05_sage': 2, '06_terracotta': 2, '07_slate': 2, '08_bordeaux': 2, '09_sunset': 3, '10_sail': 4, '11_fuji': 3, '12_peaks': 5, '13_avant': 0, '14_balloons': 0 };
const OLD_FRAME_NAMES = [
  'Livery_Ochre_Band_Rdoor_frame', 'Livery_Ochre_Pin_Rdoor_frame', 'Livery_Clay_Pin_Rdoor_frame', 'Livery_Clay_Hair_Rdoor_frame',
  'Livery_Quiet_Pin_Rdoor_frame', 'Livery_Quiet_Hair_Rdoor_frame', 'Livery_Sage_Band_Rdoor_frame', 'Livery_Sage_Hair_Rdoor_frame',
  'Livery_Terracotta_Band_Rdoor_frame', 'Livery_Terracotta_Hair_Rdoor_frame', 'Livery_Slate_Band_Rdoor_frame', 'Livery_Slate_Hair_Rdoor_frame',
  'Livery_Bordeaux_Band_Rdoor_frame', 'Livery_Bordeaux_Hair_Rdoor_frame',
  'Sunset_Far_R_Rdoor_frame', 'Sunset_Fore_R_Rdoor_frame', 'Sunset_Main_R_Rdoor_frame',
  'Sail_Horizon_R_Rdoor_frame', 'Sail_Sand_R_Rdoor_frame', 'Sail_SeaWrap_R_Rdoor_frame', 'Sail_SwellB_R_Rdoor_frame',
  'Fuji_Base_R_Rdoor_frame', 'Fuji_Far_R_Rdoor_frame', 'Fuji_Main_R_Rdoor_frame',
  'Peaks_Back_R_Rdoor_frame', 'Peaks_Facet_R_Rdoor_frame', 'Peaks_Fore_R_Rdoor_frame', 'Peaks_Front_R_Rdoor_frame', 'Peaks_Mid_R_Rdoor_frame',
];

function glbJson(file) {
  const buf = fs.readFileSync(file); const len = buf.readUInt32LE(12);
  return JSON.parse(buf.subarray(20, 20 + len).toString('utf8'));
}
const near = (a, b, eps) => typeof a === 'number' && Math.abs(a - b) <= eps;

// ── 1. Static GLBs ──────────────────────────────────────────────────────────
const rows = {}, baselines = {};
let matOk = true, noFrameLayers = true, leafOk = true;
const matBad = [], layerBad = [], leafBad = [];
for (const [pref, model] of [['', 'wolf'], ['gross_', 'gross']]) {
  for (const id of IDS) {
    const fn = id === 'white' ? (pref ? 'gross_white.glb' : 'livery_white.glb') : `${pref}livery_${id}.glb`;
    const j = glbJson(path.join(MODELS, fn));
    const nodes = j.nodes || [];
    const mats = j.materials || [];
    const trim = {};
    for (const name of TRIM) {
      const found = nodes.filter((n) => n.name === name);
      const prims = found.length === 1 && found[0].mesh != null ? (j.meshes[found[0].mesh].primitives || []).map((p) => ({
        mat: mats[p.material]?.name || '', count: j.accessors[p.attributes.POSITION]?.count,
        min: j.accessors[p.attributes.POSITION]?.min, max: j.accessors[p.attributes.POSITION]?.max,
      })) : [];
      trim[name] = { count: found.length, prims };
    }
    const mat = mats.find((m) => m.name === FRAME_MAT);
    const col = mat?.pbrMetallicRoughness?.baseColorFactor;
    const colorOk = !!col && col.length >= 3 && EXPECT_COLOR.every((v, k) => near(col[k], v, 0.0012)) && (col[3] ?? 1) === 1;
    const roughOk = near(mat?.pbrMetallicRoughness?.roughnessFactor, 0.30, 0.005);
    const metalOk = (mat?.pbrMetallicRoughness?.metallicFactor ?? 1) <= 0.001;
    const primOk = TRIM.every((name) => trim[name].count === 1 && trim[name].prims.length === 1
      && trim[name].prims[0].mat === FRAME_MAT && trim[name].prims[0].count > 0);
    // The fixed material must be used by the frame ring + four hinge plates, and no other mesh/primitive.
    const users = [];
    for (const n of nodes) {
      if (n.mesh == null) continue;
      for (const p of j.meshes[n.mesh].primitives || []) if (mats[p.material]?.name === FRAME_MAT) users.push(n.name);
    }
    const onlyTrim = users.length === TRIM.length && JSON.stringify([...users].sort()) === JSON.stringify([...TRIM].sort());
    const gk = JSON.stringify(TRIM.map((name) => [name, trim[name].prims.map((p) => [p.count, p.min, p.max])]));
    if (!baselines[model]) baselines[model] = gk;
    const geomOk = TRIM.every((name) => trim[name].prims.length > 0) && gk === baselines[model];
    const leafs = nodes.filter((n) => /_Rdoor_leaf$/.test(n.name || ''));
    const frames = nodes.filter((n) => /_Rdoor_frame$/.test(n.name || ''));
    const goodMat = primOk && colorOk && roughOk && metalOk && onlyTrim && geomOk;
    const goodLeaf = leafs.length === LEAF_COUNTS[id];
    if (!goodMat) { matOk = false; matBad.push({ fn, trim: Object.fromEntries(TRIM.map((n) => [n, { count: trim[n].count, prims: trim[n].prims.map((p) => p.mat) }])), col, rough: mat?.pbrMetallicRoughness?.roughnessFactor, metal: mat?.pbrMetallicRoughness?.metallicFactor, users, geomOk }); }
    if (frames.length) { noFrameLayers = false; layerBad.push({ fn, frames: frames.map((n) => n.name) }); }
    if (!goodLeaf) { leafOk = false; leafBad.push({ fn, leafs: leafs.map((n) => n.name), want: LEAF_COUNTS[id] }); }
    rows[fn] = { trimMats: Object.fromEntries(TRIM.map((n) => [n, trim[n].prims.map((p) => p.mat)])), color: col ? col.slice(0, 3).map((v) => +v.toFixed(4)) : null, roughness: mat?.pbrMetallicRoughness?.roughnessFactor, leafNodes: leafs.length, oldFrameNodes: frames.length };
  }
}
ok('all_30_glbs_have_fixed_white_EntryDoorFrame_White_on_the_frame_and_four_hinge_plates', matOk,
  { bad: matBad, white: WHITE_HEX, expectedLinear: EXPECT_COLOR, samples: Object.fromEntries(['livery_white.glb', 'livery_04_quiet.glb', 'livery_07_slate.glb', 'livery_10_sail.glb', 'gross_livery_09_sunset.glb'].map((k) => [k, rows[k]])) });
ok('all_30_glbs_have_zero_theme_art_nodes_on_the_outer_frame', noFrameLayers, { bad: layerBad, checkedNames: OLD_FRAME_NAMES.length });
ok('remaining_door_theme_art_is_on_leaf_only_with_previous_counts', leafOk, { bad: leafBad });

// ── 2. Runtime: all 30 variants ─────────────────────────────────────────────
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars'];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: [...ARGS, '--window-size=1440,900'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 }, protocolTimeout: 300000 });
const errs = [];
const runtime = {}; const runtimeBad = []; const boxBad = []; const oldLayerBad = [];
for (const model of ['wolf', 'gross']) {
  const p = await b.newPage();
  p.on('pageerror', (e) => errs.push('PAGE ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|abacus|view.?counter|AudioContext/i.test(m.text())) errs.push('CON ' + m.text().slice(0, 160)); });
  await p.goto(`http://127.0.0.1:8765/index.html?trailer=${model}&doorframeqa=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => document.getElementById('loader')?.classList.contains('hidden'), { timeout: 240000, polling: 200 });
  await p.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important} .brand,.top-actions,.livery-info,.dock,.hint-right,.scene-caption,.fauna-tip{display:none!important}' });
  await p.evaluate(() => { const F = window.__fauna; F.setAuto(false); const s = document.getElementById('spinToggle'); if (s && s.getAttribute('aria-pressed') === 'true') s.click(); document.getElementById('seasonSummer')?.click(); });
  await sleep(600);
  await p.evaluate(() => { const F = window.__fauna; F.setOrbit(0, 1.46, 3.35, -0.03, 1.43, 0); F.settleView(); });
  const baseBoxes = {};
  for (const id of IDS) {
    await p.evaluate((id) => document.querySelector(`.livery-btn[data-id="${id}"]`).click(), id);
    await p.waitForFunction((id, model, want) => { const i = window.__trailer.info(); return i.model === model && i.livery === id && i.ui.infoName === want; }, { timeout: 180000, polling: 130 }, id, model, NAMES[id]);
    await sleep(520);
    const probe = await p.evaluate((targets, oldNames) => {
      const T = window.__trailer;
      return {
        mats: T.materialInfo(targets, true),
        boxes: T.meshBoxes(targets, true),
        oldFrames: T.meshBoxes(oldNames, true),
      };
    }, TRIM, OLD_FRAME_NAMES);
    const matRow = {};
    for (const name of TRIM) {
      const f = probe.mats[name];
      const fm = f && f.length === 1 && f[0].name === name ? f[0].materials : null;
      const materialOk = !!fm && fm.length === 1 && fm[0].name === FRAME_MAT && near(fm[0].roughness, 0.30, 0.005) && near(fm[0].metalness, 0, 0.001)
        && EXPECT_COLOR.every((v, k) => near(fm[0].color[k], v, 0.0012));
      matRow[name] = fm?.[0] || null;
      if (!materialOk) runtimeBad.push({ model, id, part: name, partMats: f });
      const box = probe.boxes[name];
      if (!baseBoxes[name]) baseBoxes[name] = box;
      const boxOk = !!box && !!baseBoxes[name] && box.min.every((v, k) => near(v, baseBoxes[name].min[k], 0.0002)) && box.max.every((v, k) => near(v, baseBoxes[name].max[k], 0.0002));
      if (!boxOk) boxBad.push({ model, id, part: name, box, base: baseBoxes[name] });
    }
    const oldNames = Object.keys(probe.oldFrames);
    if (oldNames.length) oldLayerBad.push({ model, id, oldNames });
    runtime[`${model}_${id}`] = { materials: matRow, boxes: probe.boxes, oldFrameNodes: oldNames.length };
    await sleep(180);
    await p.screenshot({ path: `${SHOT}/${model}_${id}_door.png` });
  }
  await p.close();
}
ok('runtime_all_15_variants_per_model_keep_the_fixed_white_EntryDoorFrame_White_material_on_frame_and_hinges', runtimeBad.length === 0, { bad: runtimeBad });
ok('runtime_entry_door_frame_and_hinge_bounds_are_identical_in_all_15_variants_per_model', boxBad.length === 0, { bad: boxBad });
ok('runtime_no_old_Rdoor_frame_art_nodes_exist_in_any_of_the_30_variants', oldLayerBad.length === 0, { bad: oldLayerBad, checkedNames: OLD_FRAME_NAMES.length });
ok('door_frame_qa_no_page_or_console_errors', errs.length === 0, errs);

const report = { passed, failed, total: passed + failed, results, whiteHex: WHITE_HEX, expectedLinear: EXPECT_COLOR, staticRows: rows, runtime };
fs.writeFileSync(path.join(OUT, 'door_frame_qa_report.json'), JSON.stringify(report, null, 2));
console.log(`DOOR_FRAME_QA ${passed}/${passed + failed} passed; errors=${failed}`);
await b.close();
process.exit(failed ? 1 : 0);
