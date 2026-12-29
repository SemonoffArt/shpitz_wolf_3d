// Turn-45/46 right-flank QA (WOLF + GROSS): street lamp 50 mm down + 50 mm left,
// WOLF hatch 530 mm wide with the heater-intake grille, both hatch gaskets 30%
// thinner radially with unchanged outer sizes, round vent at z=1.740, door/hatch
// silver bars at z=1.185 symmetric about x=2.342, and the right front amber
// marker centred under the right hatch at x=2.675.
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

// ── 1. Static checks over all 30 GLBs ───────────────────────────────────────
let sharedStructOk = true, sharedGeomOk = true, hatchOk = true, matsOk = true, markerOk = true;
const bad = { struct: [], geom: [], hatch: [], mats: [], marker: [] };
const rows = {};
for (const [pref, model] of [['', 'wolf'], ['gross_', 'gross']]) {
  for (const id of IDS) {
    const fn = id === 'white' ? (pref ? 'gross_white.glb' : 'livery_white.glb') : `${pref}livery_${id}.glb`;
    const j = glbJson(path.join(MODELS, fn));
    const names = (j.nodes || []).map((n) => n.name || '');
    const row = { porch: 0, vent: 0, pull: 0, hatch: 0, n: names.length };
    const count = (pfx) => names.filter((n) => n.startsWith(pfx)).length;
    row.porch = count('PorchLight_'); row.vent = count('Vent_RightFront_'); row.pull = count('EntryDoor_SilverPull') + count('EntryDoor_PullStandoff');
    row.hatch = count('Hatch_RightUtility_');
    if (row.porch !== 6 || row.vent !== 7 || row.pull !== 3 || row.hatch !== (model === 'wolf' ? 23 : 0)) {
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
    // right front amber marker + gasket centred under the hatch (x=2.675); left L2 kept at 2.720
    const mra = wbox(j, 'SideMarker_Amber_R2'), mrg = wbox(j, 'SideMarker_Gasket_R2'), mla = wbox(j, 'SideMarker_Amber_L2');
    const markerGood = !!mra && !!mrg && !!mla
      && arrNear(mra.center, [2.675, 0.520], 0.0006) && arrNear(mrg.center, [2.675, 0.520], 0.0006)
      && near(mra.size[0], 0.085, 0.001) && near(mra.size[1], 0.040, 0.001)
      && near(mrg.size[0], 0.093, 0.001) && near(mrg.size[1], 0.048, 0.001)
      && near(mla.center[0], 2.720, 0.0006) && near(mla.center[1], 0.520, 0.0006);
    if (!markerGood) { markerOk = false; bad.marker.push({ fn, amberR2: mra, gasketR2: mrg, amberL2: mla }); }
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
      };
      for (const [nm, exp] of Object.entries(want)) {
        if (model === 'gross' && nm.startsWith('Hatch_RightUtility_')) continue;
        const got = nodeMats(j, nm);
        if (JSON.stringify(got) !== JSON.stringify(exp)) { matsOk = false; bad.mats.push({ fn, nm, got, exp }); }
      }
    }
    rows[fn] = row;
  }
}
ok('all_30_glbs_have_expected_turn46_node_counts_6_porch_7_vent_3_pull_and_wolf_only_23_hatch', sharedStructOk, bad.struct.slice(0, 8));
ok('all_30_glbs_shared_parts_match_final_bounds_lamp_x1550_z2215_vent_z1740_door_pull_z1185', sharedGeomOk, bad.geom.slice(0, 6));
ok('all_15_wolf_glbs_hatch_530mm_thinner_gasket_heater_grille_centred_wall_bar_symmetric', hatchOk, bad.hatch.slice(0, 6));
ok('all_30_glbs_right_amber_marker_and_gasket_centred_x2675_under_hatch_left_marker_kept', markerOk, bad.marker.slice(0, 6));
ok('white_wolf_and_gross_glbs_keep_expected_materials_on_all_affected_parts', matsOk, bad.mats.slice(0, 10));

// ── 2. Runtime checks over all 30 loaded variants ───────────────────────────
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars'];
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: [...ARGS, '--window-size=1440,900'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 }, protocolTimeout: 300000 });
const errs = []; const runtime = {};
let rtSharedOk = true, rtHatchOk = true, rtGrossOk = true, rtMarkerOk = true; const rtBad = [];
for (const model of ['wolf', 'gross']) {
  const p = await browser.newPage();
  p.on('pageerror', (e) => errs.push(`${model} PAGE ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|abacus|view.?counter|AudioContext/i.test(m.text())) errs.push(`${model} CON ${m.text().slice(0, 180)}`); });
  await p.goto(`http://127.0.0.1:8765/index.html?trailer=${model}&rf46qa=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => document.getElementById('loader')?.classList.contains('hidden'), { timeout: 240000, polling: 200 });
  await p.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important} .brand,.top-actions,.livery-info,.dock,.hint-right,.scene-caption,.fauna-tip{display:none!important}' });
  await p.evaluate(() => { window.__fauna?.setAuto(false); const s = document.getElementById('spinToggle'); if (s && s.getAttribute('aria-pressed') === 'true') s.click(); document.getElementById('seasonSummer')?.click(); });
  const pick = async (id) => {
    await p.evaluate((id) => { const b = document.querySelector(`.livery-btn[data-id="${id}"]`); if (!b) throw new Error('no livery btn ' + id); b.click(); }, id);
    await p.waitForFunction((id, model) => { const i = window.__trailer?.info?.(); return i && i.model === model && i.livery === id; }, { timeout: 180000, polling: 140 }, id, model);
    await sleep(380);
  };
  runtime[model] = {};
  for (const id of IDS) {
    await pick(id);
    const boxes = await p.evaluate(() => window.__trailer.meshBoxes(['PorchLight_', 'Vent_RightFront_', 'EntryDoor_SilverPull', 'EntryDoor_PullStandoff', 'Hatch_RightUtility_', 'SideMarker_Amber_R2', 'SideMarker_Gasket_R2', 'SideMarker_Amber_L2', 'FoldingTable_Frame']));
    // meshBoxes is wrapper-local: recover world x with the static table-frame anchor
    const fx = boxes.FoldingTable_Frame?.min?.[0];
    const xoff = typeof fx === 'number' ? fx - 0.215 : 0;
    for (const k of Object.keys(boxes)) {
      const bx = boxes[k];
      if (bx && Array.isArray(bx.min)) { bx.min[0] -= xoff; bx.max[0] -= xoff; bx.center[0] -= xoff; }
    }
    const b = boxes;
    const porch = b.PorchLight_, vent = b.Vent_RightFront_, bar = b.EntryDoor_SilverPull, st = b.EntryDoor_PullStandoff, hatch = b.Hatch_RightUtility_;
    const mra = b.SideMarker_Amber_R2, mrg = b.SideMarker_Gasket_R2, mla = b.SideMarker_Amber_L2;
    const sharedGood = !!porch && !!vent && !!bar && !!st && porch.count === 6 && vent.count === 7 && st.count === 2
      && near(porch.center[0], 1.550, 0.001) && near(porch.center[1], 2.215, 0.001) && near(porch.size[0], 0.235, 0.0015) && near(porch.size[1], 0.050, 0.0015)
      && near(vent.center[0], 2.565, 0.002) && near(vent.center[1], 1.740, 0.002) && near(vent.size[0], 0.086, 0.002) && near(vent.size[1], 0.086, 0.002)
      && near(bar.center[0], 2.233, 0.001) && near(bar.center[1], 1.185, 0.001)
      && near(bar.min[1], 1.178, 0.0015) && near(bar.max[1], 1.192, 0.0015);
    if (!sharedGood) { rtSharedOk = false; rtBad.push({ model, id, kind: 'shared', porch, vent, bar, st }); }
    const markerGood = !!mra && !!mrg && !!mla
      && near(mra.center[0], 2.675, 0.001) && near(mra.center[1], 0.520, 0.001)
      && near(mrg.center[0], 2.675, 0.001) && near(mrg.center[1], 0.520, 0.001)
      && near(mra.size[0], 0.085, 0.002) && near(mra.size[1], 0.040, 0.002)
      && near(mrg.size[0], 0.093, 0.002) && near(mrg.size[1], 0.048, 0.002)
      && near(mla.center[0], 2.720, 0.001) && near(mla.center[1], 0.520, 0.001);
    if (!markerGood) { rtMarkerOk = false; rtBad.push({ model, id, kind: 'marker', amberR2: mra, gasketR2: mrg, amberL2: mla }); }
    if (model === 'wolf') {
      const hgood = !!hatch && hatch.count === 23 && near(hatch.min[0], 2.403, 0.002) && near(hatch.max[0], 2.947, 0.002)
        && near(hatch.max[1], 1.192, 0.002) && hatch.min[1] < 0.579;
      if (!hgood) { rtHatchOk = false; rtBad.push({ model, id, kind: 'hatch', hatch }); }
    } else {
      if (hatch) { rtGrossOk = false; rtBad.push({ model, id, kind: 'gross_hatch_present', hatch }); }
    }
    runtime[model][id] = { porch: porch && [porch.center, porch.size], vent: vent && [vent.center, vent.size], bar: bar && [bar.center, bar.size],
      markers: { amberR2: mra && [mra.center, mra.size], gasketR2: mrg && [mrg.center, mrg.size], amberL2: mla && [mla.center, mla.size] },
      hatch: hatch ? { count: hatch.count, min: hatch.min, max: hatch.max } : null };
  }
  await p.close();
}
await browser.close();
ok('runtime_all_30_variants_show_porch_lamp_x1550_z2215_vent_z1740_and_door_pull_z1185', rtSharedOk, rtBad.filter((x) => x.kind === 'shared').slice(0, 8));
ok('runtime_all_15_wolf_variants_show_23_right_hatch_parts_with_wider_extent_and_wall_bar', rtHatchOk, rtBad.filter((x) => x.kind === 'hatch').slice(0, 8));
ok('runtime_all_15_gross_variants_have_no_right_hatch_as_before', rtGrossOk, rtBad.filter((x) => x.kind === 'gross_hatch_present').slice(0, 8));
ok('runtime_all_30_variants_show_right_amber_marker_and_gasket_centred_x2675_and_left_marker_x2720', rtMarkerOk, rtBad.filter((x) => x.kind === 'marker').slice(0, 8));
ok('right_flank_qa_no_page_or_console_errors', errs.length === 0, errs.slice(0, 12));
const report = { passed, failed, total: passed + failed, results, detail: { rows, runtime } };
fs.writeFileSync(path.join(OUT, 'right_flank_turn46_web_report.json'), JSON.stringify(report, null, 2));
console.log(`RIGHT_FLANK_QA ${passed}/${passed + failed} passed; errors=${failed}`);
process.exit(failed ? 1 : 0);
