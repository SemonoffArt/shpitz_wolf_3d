// Turn-45..49 right-flank/body QA (WOLF + GROSS): street lamp 50 mm down + 50 mm
// left; WOLF right hatch 530 x 550 with the heater-intake grille and 0.0308 m
// gasket; left hatch 530 x 550, centred under the vertical left window at
// x=2.360, gasket 0.028 m, with its latch + louver removed; amber markers are
// symmetric (front L2/R2 at x=2.675, rear L1/R1 at x=0.625) and all on z=0.520;
// Manrope front wordmarks with the old word bounds; GLB URLs carry the ?v=54
// cache-buster.
// Static: all 30 GLBs. Runtime: all 30 loaded variants; one browser, one page
// per model at a time (never parallel tabs).
// Run from _work/webshot:  node right_flank_qa.mjs   (local server on :8765)
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const MODELS = path.join(ROOT, 'deliverables', 'web', 'assets', 'models');
const OUT = 'D:/7Art/shptz/_work/test_shape'; fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const IDS = ['white', '01_dune', '02_ochre', '03_clay', '04_quiet', '05_sage', '06_terracotta', '07_slate', '08_bordeaux', '09_sunset', '10_sail', '11_fuji', '12_peaks', '13_avant', '14_balloons'];
let passed = 0, failed = 0; const results = [];
function ok(name, cond, detail) {
  if (cond) passed++; else failed++;
  results.push({ name, ok: !!cond, detail });
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : ' ' + JSON.stringify(detail).slice(0, 2500)));
}
const near = (a, b, eps = 0.0008) => typeof a === 'number' && Math.abs(a - b) <= eps;
const arrNear = (a, b, eps = 0.0008) => Array.isArray(a) && b.every((v, i) => near(a[i], v, eps));
const glbJson = (file) => { const buf = fs.readFileSync(file); const len = buf.readUInt32LE(12); return JSON.parse(buf.subarray(20, 20 + len).toString('utf8')); };
const matName = (j, i) => j.materials?.[i]?.name || '';
function nodeOf(j, name) { return (j.nodes || []).find((n) => n.name === name); }
function nodeMats(j, name) { const n = nodeOf(j, name); return n && n.mesh != null ? (j.meshes[n.mesh].primitives || []).map((p) => matName(j, p.material)) : []; }
function rot(q, v) {
  const [x, y, z, w] = q;
  const ix = w * v[0] + y * v[2] - z * v[1], iy = w * v[1] + z * v[0] - x * v[2], iz = w * v[2] + x * v[1] - y * v[0], iw = -x * v[0] - y * v[1] - z * v[2];
  return [ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x];
}
// world AABB of one named mesh node (handles translation/rotation/scale; all target nodes are top-level)
function wbox(j, name) {
  const n = nodeOf(j, name); if (!n || n.mesh == null) return null;
  const t = n.translation || [0, 0, 0], s = n.scale || [1, 1, 1], q = n.rotation || [0, 0, 0, 1];
  let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const p of j.meshes[n.mesh].primitives || []) {
    const a = j.accessors[p.attributes.POSITION]; if (!a.min || !a.max) return null;
    for (const cx of [a.min[0], a.max[0]]) for (const cy of [a.min[1], a.max[1]]) for (const cz of [a.min[2], a.max[2]]) {
      let v = [cx * s[0], cy * s[1], cz * s[2]]; v = rot(q, v);
      v = [v[0] + t[0], v[1] + t[1], v[2] + t[2]];
      for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], v[k]); mx[k] = Math.max(mx[k], v[k]); }
    }
  }
  return { min: mn, max: mx, size: mx.map((v, k) => v - mn[k]), center: mx.map((v, k) => (v + mn[k]) / 2) };
}
function groupBox(j, names) {
  const bs = names.map((n) => wbox(j, n)); if (bs.some((b) => !b)) return null;
  const mn = [0, 1, 2].map((k) => Math.min(...bs.map((b) => b.min[k])));
  const mx = [0, 1, 2].map((k) => Math.max(...bs.map((b) => b.max[k])));
  return { min: mn, max: mx, size: mx.map((v, k) => v - mn[k]), center: mx.map((v, k) => (v + mn[k]) / 2) };
}
const PORCH = ['PorchLight_Housing', 'PorchLight_LED_1', 'PorchLight_LED_2', 'PorchLight_LED_3', 'PorchLight_LED_4', 'PorchLight_LED_5'];
const VENT = ['Vent_RightFront_Bezel', 'Vent_RightFront_Backing', 'Vent_RightFront_Slat_1', 'Vent_RightFront_Slat_2', 'Vent_RightFront_Slat_3', 'Vent_RightFront_Slat_4', 'Vent_RightFront_Slat_5'];
const PULL = ['EntryDoor_SilverPull', 'EntryDoor_PullStandoff_L', 'EntryDoor_PullStandoff_R'];
const VENT_PARTS = ['Reveal', 'Frame', 'Backing', 'Slat_1', 'Slat_2', 'Slat_3', 'Slat_4', 'Screw_1', 'Screw_2', 'Screw_3', 'Screw_4'];
const HATCH_NAMES = ['Hatch_RightUtility_Gasket', 'Hatch_RightUtility_OuterLip', 'Hatch_RightUtility_ShadowGap', 'Hatch_RightUtility_Leaf',
  'Hatch_RightUtility_Lock_Ring', 'Hatch_RightUtility_Lock_KeyCylinder', 'Hatch_RightUtility_Lock_KeySlot',
  ...VENT_PARTS.map((s) => `Hatch_RightUtility_Vent_${s}`),
  'Hatch_RightUtility_Latch', 'Hatch_RightUtility_LatchStandoff_L', 'Hatch_RightUtility_LatchStandoff_R',
  'Hatch_RightUtility_Hinge_1', 'Hatch_RightUtility_Hinge_2'];
const LEFT_HATCH_NAMES = ['Hatch_LeftUtility_Gasket', 'Hatch_LeftUtility_OuterLip', 'Hatch_LeftUtility_ShadowGap', 'Hatch_LeftUtility_Leaf',
  'Hatch_LeftUtility_Lock_Ring', 'Hatch_LeftUtility_Lock_KeyCylinder', 'Hatch_LeftUtility_Lock_KeySlot',
  'Hatch_LeftUtility_Hinge_1', 'Hatch_LeftUtility_Hinge_2'];

// ── 1. Static checks over all 30 GLBs ───────────────────────────────────────
let sharedStructOk = true, sharedGeomOk = true, hatchOk = true, leftHatchOk = true, matsOk = true, markerOk = true, wordmarkOk = true;
const bad = { struct: [], geom: [], hatch: [], left: [], mats: [], marker: [], wordmark: [] };
const rows = {};
for (const [pref, model] of [['', 'wolf'], ['gross_', 'gross']]) {
  for (const id of IDS) {
    const fn = id === 'white' ? (pref ? 'gross_white.glb' : 'livery_white.glb') : `${pref}livery_${id}.glb`;
    const j = glbJson(path.join(MODELS, fn));
    const names = (j.nodes || []).map((n) => n.name || '');
    const row = { porch: 0, vent: 0, pull: 0, hatch: 0, left: 0, n: names.length };
    const count = (pfx) => names.filter((n) => n.startsWith(pfx)).length;
    row.porch = count('PorchLight_'); row.vent = count('Vent_RightFront_'); row.pull = count('EntryDoor_SilverPull') + count('EntryDoor_PullStandoff');
    row.hatch = count('Hatch_RightUtility_');
    row.left = count('Hatch_LeftUtility_');
    if (row.porch !== 6 || row.vent !== 7 || row.pull !== 3 || row.hatch !== (model === 'wolf' ? 23 : 0)
      || row.left !== 9 || names.some((n) => n.startsWith('Hatch_LeftUtility_Latch') || n.startsWith('Hatch_LeftUtility_Louver'))
      || !LEFT_HATCH_NAMES.every((n) => names.includes(n))) {
      sharedStructOk = false; bad.struct.push({ fn, row });
    }
    // shared parts bounds
    const pb = groupBox(j, PORCH), vb = groupBox(j, VENT), db = groupBox(j, PULL);
    const goodShared = !!pb && !!vb && !!db
      && arrNear(pb.center, [1.550, 2.215], 0.0006) && near(pb.size[0], 0.235, 0.0015) && near(pb.size[1], 0.050, 0.0015)
      && near(pb.max[1], 2.240, 0.0006) && near(pb.min[1], 2.190, 0.0006)
      && arrNear(vb.center, [2.565, 1.740], 0.0006) && near(vb.size[0], 0.086, 0.0015) && near(vb.size[1], 0.086, 0.0015)
      && arrNear(db.center, [2.233, 1.185], 0.0006) && near(db.size[0], 0.082, 0.0015) && near(db.size[1], 0.014, 0.0015)
      && near(db.max[1], 1.192, 0.0006) && near(db.min[1], 1.178, 0.0006);
    if (!goodShared) { sharedGeomOk = false; bad.geom.push({ fn, porch: pb, vent: vb, pull: db }); }
    // yellow side markers: mirror pairs on one level z=0.520 (front 2.675, rear 0.625)
    const mra = wbox(j, 'SideMarker_Amber_R2'), mrg = wbox(j, 'SideMarker_Gasket_R2');
    const mla = wbox(j, 'SideMarker_Amber_L2'), mlg = wbox(j, 'SideMarker_Gasket_L2');
    const mra1 = wbox(j, 'SideMarker_Amber_R1'), mrg1 = wbox(j, 'SideMarker_Gasket_R1');
    const mla1 = wbox(j, 'SideMarker_Amber_L1'), mlg1 = wbox(j, 'SideMarker_Gasket_L1');
    const markerGood = !!mra && !!mrg && !!mla && !!mlg && !!mra1 && !!mrg1 && !!mla1 && !!mlg1
      && arrNear(mra.center, [2.675, 0.520], 0.0006) && arrNear(mrg.center, [2.675, 0.520], 0.0006)
      && near(mra.size[0], 0.085, 0.001) && near(mra.size[1], 0.040, 0.001)
      && near(mrg.size[0], 0.093, 0.001) && near(mrg.size[1], 0.048, 0.001)
      && arrNear(mla.center, [2.675, 0.520], 0.0006) && arrNear(mlg.center, [2.675, 0.520], 0.0006)
      && near(mla.size[0], 0.085, 0.001) && near(mla.size[1], 0.040, 0.001)
      && near(mlg.size[0], 0.093, 0.001) && near(mlg.size[1], 0.048, 0.001)
      && arrNear(mra1.center, [0.625, 0.520], 0.0006) && arrNear(mrg1.center, [0.625, 0.520], 0.0006)
      && arrNear(mla1.center, [0.625, 0.520], 0.0006) && arrNear(mlg1.center, [0.625, 0.520], 0.0006)
      && near(mla1.size[0], 0.085, 0.001) && near(mla1.size[1], 0.040, 0.001)
      && near(mlg1.size[0], 0.093, 0.001) && near(mlg1.size[1], 0.048, 0.001);
    if (!markerGood) { markerOk = false; bad.marker.push({ fn, amberR2: mra, gasketR2: mrg, amberL2: mla, gasketL2: mlg,
      amberR1: mra1, gasketR1: mrg1, amberL1: mla1, gasketL1: mlg1 }); }
    // left hatch: 530 x 550, centred at x=2.360 under the vertical left window, no latch/louver
    const lg = wbox(j, 'Hatch_LeftUtility_Gasket'), llip = wbox(j, 'Hatch_LeftUtility_OuterLip');
    const lleaf = wbox(j, 'Hatch_LeftUtility_Leaf'), llock = wbox(j, 'Hatch_LeftUtility_Lock_Ring');
    const lh1 = wbox(j, 'Hatch_LeftUtility_Hinge_1'), lh2 = wbox(j, 'Hatch_LeftUtility_Hinge_2');
    const goodLeft = !!lg && !!llip && !!lleaf && !!llock && !!lh1 && !!lh2
      && arrNear(lg.center, [2.360, 0.935], 0.0006) && arrNear(lg.size, [0.530, 0.550], 0.001)
      && near(lg.min[0], 2.095, 0.0006) && near(lg.max[0], 2.625, 0.0006)
      && near(lg.min[1], 0.660, 0.0006) && near(lg.max[1], 1.210, 0.0006)
      && near(llip.min[0], 2.088, 0.0006) && near(llip.max[0], 2.632, 0.0006)
      && near(llip.min[1], 0.653, 0.0006) && near(llip.max[1], 1.217, 0.0006)
      && near(lleaf.size[0], 0.456, 0.001) && near(lleaf.size[1], 0.476, 0.001)
      && near(lleaf.min[0], 2.132, 0.001) && near(lleaf.max[0], 2.588, 0.001)
      && near(lleaf.min[1], 0.697, 0.001) && near(lleaf.max[1], 1.173, 0.001)
      && arrNear(llock.center, [2.183, 0.953], 0.0006)
      && near(lh1.center[0], 2.605, 0.0006) && near(lh2.center[0], 2.605, 0.0006)
      && near(lh1.center[1], 0.803, 0.0006) && near(lh2.center[1], 1.067, 0.0006);
    if (!goodLeft) { leftHatchOk = false; bad.left.push({ fn, gasket: lg, lip: llip, leaf: lleaf, lock: llock, hinges: [lh1?.center, lh2?.center] }); }
    // front wordmark: clean Manrope glyphs, old y/up bounds preserved
    const mainWord = wbox(j, model === 'wolf' ? 'Body_WolfEmboss' : 'Body_GrossEmboss');
    const shadowWord = wbox(j, model === 'wolf' ? 'Body_WolfEmboss_Shadow' : 'Body_GrossWord_Shadow');
    const wantWordUp = model === 'wolf' ? [1.83281, 1.93087] : [1.81188, 1.90260];
    const wantWordZ = model === 'wolf' ? [-0.50764, -0.10483] : [-0.56007, -0.08425];
    const goodWord = !!mainWord && !!shadowWord
      && near(mainWord.min[1], wantWordUp[0], 0.0012) && near(mainWord.max[1], wantWordUp[1], 0.0012)
      && near(mainWord.min[2], wantWordZ[0], 0.001) && near(mainWord.max[2], wantWordZ[1], 0.001);
    if (!goodWord) { wordmarkOk = false; bad.wordmark.push({ fn, mainWord, shadowWord, wantWordUp, wantWordZ }); }
    if (model === 'wolf') {
      const hb = groupBox(j, HATCH_NAMES), gb = wbox(j, 'Hatch_RightUtility_Gasket'), leaf = wbox(j, 'Hatch_RightUtility_Leaf');
      const vf = wbox(j, 'Hatch_RightUtility_Vent_Frame'), vr = wbox(j, 'Hatch_RightUtility_Vent_Reveal');
      const bar = wbox(j, 'Hatch_RightUtility_Latch'), st = groupBox(j, ['Hatch_RightUtility_LatchStandoff_L', 'Hatch_RightUtility_LatchStandoff_R']);
      const lock = wbox(j, 'Hatch_RightUtility_Lock_Ring');
      const hg1 = wbox(j, 'Hatch_RightUtility_Hinge_1'), hg2 = wbox(j, 'Hatch_RightUtility_Hinge_2');
      const goodHatch = !!hb && !!gb && !!leaf && !!vf && !!vr && !!bar && !!st && !!lock
        && near(gb.min[0], 2.410, 0.0006) && near(gb.max[0], 2.940, 0.0006) && near(gb.size[0], 0.530, 0.001)
        && near(gb.min[1], 0.585, 0.0006) && near(gb.max[1], 1.135, 0.0006)
        && near(leaf.size[0], 0.4504, 0.001) && near(leaf.size[1], 0.4704, 0.001)
        && near(leaf.min[0], 2.4498, 0.001) && near(leaf.max[0], 2.9002, 0.001)
        && near(leaf.min[1], 0.6248, 0.001) && near(leaf.max[1], 1.0952, 0.001)
        && arrNear(vf.center, [2.675, 0.7008], 0.0006) && arrNear(vf.size, [0.090, 0.084], 0.0015)
        && arrNear(vr.center, [2.675, 0.7008], 0.0006) && arrNear(vr.size, [0.098, 0.092], 0.0015)
        && arrNear(bar.center, [2.451, 1.185], 0.0006) && arrNear(bar.size, [0.075, 0.014], 0.0015)
        && arrNear(st.center, [2.451, 1.185], 0.0006) && near(st.size[0], 0.06175, 0.0015)
        && near(lock.center[0], 2.5008, 0.0006) && near((hg1.center[0] + hg2.center[0]) / 2, 2.920, 0.0006)
        && near(bar.min[1], 1.178, 0.0006) && near(bar.max[1], 1.192, 0.0006)
        && near((db.center[0] + bar.center[0]) / 2, 2.342, 0.0006)
        && near(db.center[0], 2.233, 0.0006) && near(bar.center[0], 2.451, 0.0006);
      if (!goodHatch) { hatchOk = false; bad.hatch.push({ fn, gasket: gb, leaf, ventFrame: vf, ventReveal: vr, bar, standoffs: st, lock, hinges: [hg1?.center, hg2?.center] }); }
    }
    if (id === 'white') {
      const want = {
        'PorchLight_Housing': ['Body_PanelWhite'], 'PorchLight_LED_1': ['LED_Warm'],
        'Vent_RightFront_Bezel': ['Chrome_Dull'], 'Vent_RightFront_Backing': ['Plastic_Charcoal'], 'Vent_RightFront_Slat_1': ['Aluminum_Satin'],
        'EntryDoor_SilverPull': ['Aluminum_Brushed'], 'EntryDoor_PullStandoff_L': ['Aluminum_Brushed'],
        'Hatch_RightUtility_Gasket': ['Plastic_BlackTrim'], 'Hatch_RightUtility_OuterLip': ['Rubber_Black'], 'Hatch_RightUtility_Leaf': ['Body_DoorWhite'],
        'Hatch_RightUtility_Vent_Reveal': ['RightTrim_Seam'], 'Hatch_RightUtility_Vent_Frame': ['RightTrim_White'],
        'Hatch_RightUtility_Vent_Backing': ['Plastic_Charcoal'], 'Hatch_RightUtility_Vent_Slat_1': ['RightTrim_White'],
        'Hatch_RightUtility_Vent_Screw_1': ['Steel_Dark'],
        'Hatch_RightUtility_Latch': ['Aluminum_Brushed'], 'Hatch_RightUtility_LatchStandoff_L': ['Aluminum_Brushed'],
        'Hatch_RightUtility_Hinge_1': ['Plastic_Charcoal'], 'Hatch_RightUtility_Lock_Ring': ['Plastic_BlackTrim'],
        'Hatch_LeftUtility_Gasket': ['Plastic_BlackTrim'], 'Hatch_LeftUtility_OuterLip': ['Rubber_Black'], 'Hatch_LeftUtility_Leaf': ['Body_DoorWhite'],
        'Hatch_LeftUtility_Lock_Ring': ['Plastic_BlackTrim'], 'Hatch_LeftUtility_Hinge_1': ['Plastic_Charcoal'],
        'Body_WolfEmboss': ['Body_WolfEmboss'], 'Body_WolfEmboss_Shadow': ['Body_EmbossShadow'],
        'Body_GrossEmboss': ['Body_WolfEmboss'], 'Body_GrossWord_Shadow': ['Body_EmbossShadow'],
      };
      for (const [nm, exp] of Object.entries(want)) {
        if (model === 'gross' && nm.startsWith('Hatch_RightUtility_')) continue;
        if (model === 'gross' && nm.startsWith('Body_Wolf')) continue;
        if (model === 'wolf' && nm.startsWith('Body_Gross')) continue;
        const got = nodeMats(j, nm);
        if (JSON.stringify(got) !== JSON.stringify(exp)) { matsOk = false; bad.mats.push({ fn, nm, got, exp }); }
      }
    }
    rows[fn] = row;
  }
}
ok('all_30_glbs_have_expected_turn49_node_counts_6_porch_7_vent_3_pull_9_left_and_wolf_only_23_right_hatch', sharedStructOk, bad.struct.slice(0, 8));
ok('all_30_glbs_shared_parts_match_final_bounds_lamp_x1550_z2215_vent_z1740_door_pull_z1185', sharedGeomOk, bad.geom.slice(0, 6));
ok('all_15_wolf_glbs_hatch_530mm_thinner_gasket_heater_grille_centred_wall_bar_symmetric', hatchOk, bad.hatch.slice(0, 6));
ok('all_30_glbs_left_hatch_9_parts_530x550_centred_x2360_under_vertical_window_no_latch_louver', leftHatchOk, bad.left.slice(0, 6));
ok('all_30_glbs_yellow_side_markers_symmetric_on_level_z0520_front_x2675_rear_x0625', markerOk, bad.marker.slice(0, 6));
ok('all_30_glbs_front_wordmarks_keep_bounds_and_wolf_gross_materials_after_manrope_switch', wordmarkOk, bad.wordmark.slice(0, 6));
ok('white_wolf_and_gross_glbs_keep_expected_materials_on_all_affected_parts', matsOk, bad.mats.slice(0, 10));

// ── 2. Runtime checks over all 30 loaded variants ───────────────────────────
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars'];
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: [...ARGS, '--window-size=1440,900'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 }, protocolTimeout: 300000 });
const errs = []; const runtime = {};
let rtSharedOk = true, rtHatchOk = true, rtLeftOk = true, rtGrossOk = true, rtMarkerOk = true, rtFilesOk = true; const rtBad = [];
for (const model of ['wolf', 'gross']) {
  const p = await browser.newPage();
  p.on('pageerror', (e) => errs.push(`${model} PAGE ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|abacus|view.?counter|AudioContext/i.test(m.text())) errs.push(`${model} CON ${m.text().slice(0, 180)}`); });
  await p.goto(`http://127.0.0.1:8765/index.html?trailer=${model}&rf49qa=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => document.getElementById('loader')?.classList.contains('hidden'), { timeout: 240000, polling: 200 });
  await p.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important} .brand,.top-actions,.livery-info,.dock,.hint-right,.scene-caption,.fauna-tip{display:none!important}' });
  await p.evaluate(() => { window.__fauna?.setAuto(false); const s = document.getElementById('spinToggle'); if (s && s.getAttribute('aria-pressed') === 'true') s.click(); document.getElementById('seasonSummer')?.click(); });
  const fileUrls = await p.evaluate((m) => window.__trailer.files(m), model);
  const filesGood = Object.keys(fileUrls).length === 15 && Object.values(fileUrls).every((u) => u.endsWith('?v=54'));
  if (!filesGood) { rtFilesOk = false; rtBad.push({ model, kind: 'files', sample: fileUrls.white, count: Object.keys(fileUrls).length }); }
  const pick = async (id) => {
    await p.evaluate((id) => { const b = document.querySelector(`.livery-btn[data-id="${id}"]`); if (!b) throw new Error('no livery btn ' + id); b.click(); }, id);
    await p.waitForFunction((id, model) => { const i = window.__trailer?.info?.(); return i && i.model === model && i.livery === id; }, { timeout: 180000, polling: 140 }, id, model);
    await sleep(380);
  };
  runtime[model] = {};
  for (const id of IDS) {
    await pick(id);
    const boxes = await p.evaluate(() => window.__trailer.meshBoxes(['PorchLight_', 'Vent_RightFront_', 'EntryDoor_SilverPull', 'EntryDoor_PullStandoff', 'Hatch_RightUtility_', 'Hatch_LeftUtility_',
      'SideMarker_Amber_R2', 'SideMarker_Gasket_R2', 'SideMarker_Amber_L2', 'SideMarker_Gasket_L2', 'SideMarker_Amber_R1', 'SideMarker_Gasket_R1', 'SideMarker_Amber_L1', 'SideMarker_Gasket_L1', 'FoldingTable_Frame']));
    // meshBoxes is wrapper-local: recover world x with the static table-frame anchor
    const fx = boxes.FoldingTable_Frame?.min?.[0];
    const xoff = typeof fx === 'number' ? fx - 0.215 : 0;
    for (const k of Object.keys(boxes)) {
      const bx = boxes[k];
      if (bx && Array.isArray(bx.min)) { bx.min[0] -= xoff; bx.max[0] -= xoff; bx.center[0] -= xoff; }
    }
    const b = boxes;
    const porch = b.PorchLight_, vent = b.Vent_RightFront_, bar = b.EntryDoor_SilverPull, st = b.EntryDoor_PullStandoff, hatch = b.Hatch_RightUtility_;
    const leftHatch = b.Hatch_LeftUtility_;
    const mra = b.SideMarker_Amber_R2, mrg = b.SideMarker_Gasket_R2, mla = b.SideMarker_Amber_L2, mlg = b.SideMarker_Gasket_L2;
    const mra1 = b.SideMarker_Amber_R1, mrg1 = b.SideMarker_Gasket_R1, mla1 = b.SideMarker_Amber_L1, mlg1 = b.SideMarker_Gasket_L1;
    const sharedGood = !!porch && !!vent && !!bar && !!st && porch.count === 6 && vent.count === 7 && st.count === 2
      && near(porch.center[0], 1.550, 0.001) && near(porch.center[1], 2.215, 0.001) && near(porch.size[0], 0.235, 0.0015) && near(porch.size[1], 0.050, 0.0015)
      && near(vent.center[0], 2.565, 0.002) && near(vent.center[1], 1.740, 0.002) && near(vent.size[0], 0.086, 0.002) && near(vent.size[1], 0.086, 0.002)
      && near(bar.center[0], 2.233, 0.001) && near(bar.center[1], 1.185, 0.001)
      && near(bar.min[1], 1.178, 0.0015) && near(bar.max[1], 1.192, 0.0015);
    if (!sharedGood) { rtSharedOk = false; rtBad.push({ model, id, kind: 'shared', porch, vent, bar, st }); }
    const markerGood = !!mra && !!mrg && !!mla && !!mlg && !!mra1 && !!mrg1 && !!mla1 && !!mlg1
      && near(mra.center[0], 2.675, 0.001) && near(mra.center[1], 0.520, 0.001)
      && near(mrg.center[0], 2.675, 0.001) && near(mrg.center[1], 0.520, 0.001)
      && near(mra.size[0], 0.085, 0.002) && near(mra.size[1], 0.040, 0.002)
      && near(mrg.size[0], 0.093, 0.002) && near(mrg.size[1], 0.048, 0.002)
      && near(mla.center[0], 2.675, 0.001) && near(mla.center[1], 0.520, 0.001)
      && near(mlg.center[0], 2.675, 0.001) && near(mlg.center[1], 0.520, 0.001)
      && near(mla.size[0], 0.085, 0.002) && near(mla.size[1], 0.040, 0.002)
      && near(mlg.size[0], 0.093, 0.002) && near(mlg.size[1], 0.048, 0.002)
      && near(mra1.center[0], 0.625, 0.001) && near(mra1.center[1], 0.520, 0.001)
      && near(mrg1.center[0], 0.625, 0.001) && near(mrg1.center[1], 0.520, 0.001)
      && near(mla1.center[0], 0.625, 0.001) && near(mla1.center[1], 0.520, 0.001)
      && near(mlg1.center[0], 0.625, 0.001) && near(mlg1.center[1], 0.520, 0.001)
      && near(mla1.size[0], 0.085, 0.002) && near(mla1.size[1], 0.040, 0.002)
      && near(mlg1.size[0], 0.093, 0.002) && near(mlg1.size[1], 0.048, 0.002);
    if (!markerGood) { rtMarkerOk = false; rtBad.push({ model, id, kind: 'marker', amberR2: mra, gasketR2: mrg, amberL2: mla, gasketL2: mlg,
      amberR1: mra1, gasketR1: mrg1, amberL1: mla1, gasketL1: mlg1 }); }
    const leftGood = !!leftHatch && leftHatch.count === 9
      && near(leftHatch.min[0], 2.088, 0.002) && near(leftHatch.max[0], 2.632, 0.002)
      && near(leftHatch.min[1], 0.653, 0.002) && near(leftHatch.max[1], 1.217, 0.002)
      && near((leftHatch.min[0] + leftHatch.max[0]) / 2, 2.360, 0.002);
    if (!leftGood) { rtLeftOk = false; rtBad.push({ model, id, kind: 'left', leftHatch }); }
    if (model === 'wolf') {
      const hgood = !!hatch && hatch.count === 23 && near(hatch.min[0], 2.403, 0.002) && near(hatch.max[0], 2.947, 0.002)
        && near(hatch.max[1], 1.192, 0.002) && hatch.min[1] < 0.579;
      if (!hgood) { rtHatchOk = false; rtBad.push({ model, id, kind: 'hatch', hatch }); }
    } else {
      if (hatch) { rtGrossOk = false; rtBad.push({ model, id, kind: 'gross_hatch_present', hatch }); }
    }
    runtime[model][id] = { porch: porch && [porch.center, porch.size], vent: vent && [vent.center, vent.size], bar: bar && [bar.center, bar.size],
      markers: { amberR2: mra && [mra.center, mra.size], gasketR2: mrg && [mrg.center, mrg.size],
        amberL2: mla && [mla.center, mla.size], gasketL2: mlg && [mlg.center, mlg.size],
        amberR1: mra1 && [mra1.center, mra1.size], gasketR1: mrg1 && [mrg1.center, mrg1.size],
        amberL1: mla1 && [mla1.center, mla1.size], gasketL1: mlg1 && [mlg1.center, mlg1.size] },
      hatch: hatch ? { count: hatch.count, min: hatch.min, max: hatch.max } : null,
      leftHatch: leftHatch ? { count: leftHatch.count, min: leftHatch.min, max: leftHatch.max } : null };
  }
  await p.close();
}
await browser.close();
ok('runtime_all_30_variants_show_porch_lamp_x1550_z2215_vent_z1740_and_door_pull_z1185', rtSharedOk, rtBad.filter((x) => x.kind === 'shared').slice(0, 8));
ok('runtime_all_15_wolf_variants_show_23_right_hatch_parts_with_wider_extent_and_wall_bar', rtHatchOk, rtBad.filter((x) => x.kind === 'hatch').slice(0, 8));
ok('runtime_all_30_variants_show_9_left_hatch_parts_530x550_centred_x2360_under_vertical_window', rtLeftOk, rtBad.filter((x) => x.kind === 'left').slice(0, 8));
ok('runtime_all_15_gross_variants_have_no_right_hatch_as_before', rtGrossOk, rtBad.filter((x) => x.kind === 'gross_hatch_present').slice(0, 8));
ok('runtime_all_30_variants_show_yellow_markers_symmetric_on_level_z0520', rtMarkerOk, rtBad.filter((x) => x.kind === 'marker').slice(0, 8));
ok('runtime_both_models_build_all_15_glb_urls_with_cache_busting_version_v54', rtFilesOk, rtBad.filter((x) => x.kind === 'files').slice(0, 4));
ok('right_flank_qa_no_page_or_console_errors', errs.length === 0, errs.slice(0, 12));
const report = { passed, failed, total: passed + failed, results, detail: { rows, runtime } };
fs.writeFileSync(path.join(OUT, 'right_flank_turn49_web_report.json'), JSON.stringify(report, null, 2));
console.log(`RIGHT_FLANK_QA ${passed}/${passed + failed} passed; errors=${failed}`);
process.exit(failed ? 1 : 0);
