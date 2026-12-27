// Browser QA for turn-40 right-flank fittings + 2x rear reflectors + themed table lid.
// Verifies runtime mesh boxes on both models in the real web app and captures evidence shots.
// Run: node _work/webshot/right_fittings_browser_qa.mjs   (local server :8765)
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = 'D:/7Art/shptz/_work/test_shape';
const SHOT = path.join(OUT, 'right40_browser');
fs.mkdirSync(SHOT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const IDS = ['white', '01_dune', '02_ochre', '03_clay', '04_quiet', '05_sage', '06_terracotta', '07_slate', '08_bordeaux', '09_sunset', '10_sail', '11_fuji', '12_peaks', '13_avant', '14_balloons'];
const NAMES = { white: 'Заводской белый', '01_dune': '«Дюна»', '02_ochre': '«Охра»', '03_clay': '«Глина»', '04_quiet': '«Тихий тауп»', '05_sage': '«Шалфей»', '06_terracotta': '«Терракота»', '07_slate': '«Сланец»', '08_bordeaux': '«Бордо»', '09_sunset': '«Закат»', '10_sail': '«Парус»', '11_fuji': '«Фудзи»', '12_peaks': '«Хребет»', '13_avant': '«Авангард»', '14_balloons': '«Полёт»' };
const THEMES = IDS.filter((id) => id !== 'white');
const ART = { '01_dune': 3, '02_ochre': 1, '03_clay': 0, '04_quiet': 1, '05_sage': 0, '06_terracotta': 0, '07_slate': 0, '08_bordeaux': 0, '09_sunset': 4, '10_sail': 2, '11_fuji': 3, '12_peaks': 8, '13_avant': 5, '14_balloons': 0 };
const FILL = { '04_quiet': 1 };
const SHOTS = new Set(['01_dune', '02_ochre', '04_quiet', '05_sage', '06_terracotta', '07_slate', '09_sunset', '10_sail', '11_fuji', '12_peaks', '13_avant', '14_balloons']);

let passed = 0, failed = 0; const results = [];
function ok(name, cond, detail) {
  if (cond) passed++; else failed++;
  results.push({ name, ok: !!cond, detail });
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : ' ' + JSON.stringify(detail).slice(0, 1800)));
}
const near = (a, b, eps = 0.0022) => Math.abs(a - b) <= eps;
const gap1 = (a, b) => Math.max(a.min[2] - b.max[2], b.min[2] - a.max[2]);
const sameBox = (a, b, eps = 0.0003) => !!a && !!b && a.min.every((v, i) => Math.abs(v - b.min[i]) <= eps) && a.max.every((v, i) => Math.abs(v - b.max[i]) <= eps);
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars'];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: [...ARGS, '--window-size=1440,900'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 }, protocolTimeout: 300000 });
const errs = []; const detail = {};

for (const model of ['wolf', 'gross']) {
  const t0 = Date.now();
  const p = await b.newPage();
  p.on('pageerror', (e) => errs.push('PAGE ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|abacus|view.?counter|AudioContext/i.test(m.text())) errs.push('CON ' + m.text().slice(0, 160)); });
  await p.goto(`http://127.0.0.1:8765/index.html?trailer=${model}&rfqa=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => document.getElementById('loader')?.classList.contains('hidden'), { timeout: 240000, polling: 200 });
  await p.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important} .brand,.top-actions,.livery-info,.dock,.hint-right,.scene-caption,.fauna-tip{display:none!important}' });
  await p.evaluate(() => { window.__fauna.setAuto(false); const s = document.getElementById('spinToggle'); if (s && s.getAttribute('aria-pressed') === 'true') s.click(); document.getElementById('seasonSummer')?.click(); });
  await sleep(700);
  const boxes = (pfx, exact = false) => p.evaluate((a, e) => window.__trailer.meshBoxes(a, e), pfx, exact);
  const pick = async (id) => {
    await p.evaluate((id) => document.querySelector(`.livery-btn[data-id="${id}"]`).click(), id);
    await p.waitForFunction((id, model, name) => { const i = window.__trailer.info(); return i.model === model && i.livery === id && i.ui.infoName === name; }, { timeout: 180000, polling: 120 }, id, model, NAMES[id]);
    await sleep(380);
  };
  const orbit = (a) => p.evaluate((v) => { window.__fauna.setOrbit(...v); window.__fauna.settleView(); }, a);
  const RIGHT = [0, 1.46, 2.85, -1.33, 1.06, 0];
  const REAR = [-Math.PI / 2, 1.48, 3.35, -2.086, 0.97, 0];

  // ── white base model: geometry / placement / counts ──────────────────────
  const g = await boxes(['FoldingTable_', 'ShowerHatch_', 'WaterFill_', 'HeaterIntake_', 'ReflectorTriangle_Left_', 'ReflectorTriangle_Right_', 'ReflectorSmall_', 'TailLight_Left_', 'TailLight_Right_', 'Plate_']);
  const ex = await boxes(['FoldingTable_Frame', 'FoldingTable_Leaf', 'FoldingTable_RearGasket', 'ShowerHatch_Frame', 'ShowerHatch_Leaf', 'ShowerHatch_LockRing', 'ShowerHatch_LockCylinder', 'WaterFill_Bezel', 'WaterFill_Cap', 'HeaterIntake_Frame', 'HeaterIntake_Backing'], true);
  detail[`${model}_white_group_counts`] = Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v.count]));
  const F = ex.FoldingTable_Frame, L = ex.FoldingTable_Leaf, SF = ex.ShowerHatch_Frame, SL = ex.ShowerHatch_Leaf, HF = ex.HeaterIntake_Frame, HB = ex.HeaterIntake_Backing;
  const WB = ex.WaterFill_Bezel, WC = ex.WaterFill_Cap;
  const O = F.min[0] - 0.215;
  const rx = (v) => +(v - O).toFixed(4);
  ok(`${model}_runtime_white_new_fittings_counts_18_11_16_11_and_reflectors_5_5_4`,
    g.FoldingTable_?.count === 18 && g.ShowerHatch_?.count === 11 && g.HeaterIntake_?.count === 11 && g.WaterFill_?.count === 16
    && g.ReflectorTriangle_Left_?.count === 5 && g.ReflectorTriangle_Right_?.count === 5 && g.ReflectorSmall_?.count === 4,
    detail[`${model}_white_group_counts`]);

  const tableOk = rx(F.min[0]) === 0.215 && rx(F.max[0]) === 1.035 && near(F.min[1], 0.865) && near(F.max[1], 1.305) && near(F.size[2], 0.036)
    && rx(L.min[0]) === 0.258 && rx(L.max[0]) === 0.992 && near(L.min[1], 0.908) && near(L.max[1], 1.262) && near(L.size[2], 0.015)
    && near(F.max[2] - L.max[2], 0.009, 0.0004) // leaf face sits 9 mm behind the white frame face
    && ex.FoldingTable_RearGasket && near(ex.FoldingTable_RearGasket.size[2], 0.016);
  detail[`${model}_table`] = { offsetX: +O.toFixed(4), frame: F, leaf: L, recess: +(F.max[2] - L.max[2]).toFixed(4) };
  ok(`${model}_runtime_table_820x440_at_x0625_z1085_recessed_leaf_9mm_white_frame`, tableOk, detail[`${model}_table`]);

  const showerOk = rx(SF.min[0]) === 1.053 && rx(SF.max[0]) === 1.317 && near(SF.min[1], 0.767) && near(SF.max[1], 0.949) && near(SF.size[2], 0.03)
    && near((rx(SL.min[0]) + rx(SL.max[0])) / 2, 1.185) && near((SL.min[1] + SL.max[1]) / 2, 0.858)
    && ex.ShowerHatch_LockRing && ex.ShowerHatch_LockCylinder
    && ex.ShowerHatch_LockRing.max[2] > SL.max[2] + 0.005 && ex.ShowerHatch_LockCylinder.max[2] > SL.max[2] + 0.0005
    && ex.ShowerHatch_LockCylinder.max[2] <= ex.ShowerHatch_LockRing.max[2] + 0.0002
    && near(rx(ex.ShowerHatch_LockRing.center[0]), rx(SF.min[0]) + 0.132 + 0.004) && near(ex.ShowerHatch_LockRing.center[1], 0.868);
  detail[`${model}_shower`] = { frame: SF, leaf: SL, lockRing: ex.ShowerHatch_LockRing, lockCyl: ex.ShowerHatch_LockCylinder };
  ok(`${model}_runtime_shower_hatch_264x182_at_x1185_z0858_with_proud_key_lock_on_leaf`, showerOk, detail[`${model}_shower`]);

  const waterOk = rx(WB.min[0]) === 0.098 && rx(WB.max[0]) === 0.212 && near(WB.min[1], 0.808) && near(WB.max[1], 0.922) && near(WB.size[0], 0.114) && near(WB.size[1], 0.114) && near(WB.size[2], 0.02)
    && near((rx(WC.min[0]) + rx(WC.max[0])) / 2, 0.155) && near((WC.min[1] + WC.max[1]) / 2, 0.865) && near(WC.size[0], 0.09) && near(WC.size[1], 0.09)
    && WC.max[2] < WB.max[2] - 0.001; // bezel rim proud of the inner cap
  const louverOk = rx(HF.min[0]) === 0.865 && rx(HF.max[0]) === 0.955 && near(HF.min[1], 0.756) && near(HF.max[1], 0.84) && near(HF.size[2], 0.026)
    && near((rx(HB.min[0]) + rx(HB.max[0])) / 2, 0.91) && near((HB.min[1] + HB.max[1]) / 2, 0.798) && HB.max[2] < HF.max[2] - 0.006;
  detail[`${model}_water_louver`] = { waterBezel: WB, waterCap: WC, heaterFrame: HF, heaterBacking: HB };
  ok(`${model}_runtime_water_neck_114mm_at_x0155_z0865_bezel_proud_of_90mm_cap`, waterOk, detail[`${model}_water_louver`]);
  ok(`${model}_runtime_heater_intake_90x84_at_x0910_z0798_recessed_under_table_right_corner`, louverOk, detail[`${model}_water_louver`]);
  ok(`${model}_runtime_right_fittings_clearances_table_water_shower_louver_no_overlap`,
    rx(WB.max[0]) <= rx(F.min[0]) - 0.001 && rx(SF.min[0]) - rx(F.max[0]) >= 0.015
    && (HF.max[1] <= F.min[1] - 0.02) && rx(HF.max[0]) < 0.985,
    { gap_water_table_mm: +((rx(F.min[0]) - rx(WB.max[0])) * 1000).toFixed(1), gap_table_shower_mm: +((rx(SF.min[0]) - rx(F.max[0])) * 1000).toFixed(1), gap_intake_table_mm: +((F.min[1] - HF.max[1]) * 1000).toFixed(1), gap_intake_arch_mm: +((0.985 - rx(HF.max[0])) * 1000).toFixed(1) });

  const TL = g.ReflectorTriangle_Left_, TR = g.ReflectorTriangle_Right_, SR = g.ReflectorSmall_, TLL = g.TailLight_Left_, TLR = g.TailLight_Right_, PL = g.Plate_;
  const gapLT = gap1(TL, TLL), gapRT = gap1(TR, TLR), gapLS = gap1(TL, SR), gapPlate = gap1(SR, PL);
  const triOk = near(TL.size[1], 0.17504, 0.0015) && near(TL.size[2], 0.18928, 0.0015) && near(TR.size[1], 0.17504, 0.0015) && near(TR.size[2], 0.18928, 0.0015)
    && near(TL.center[1], 1.00192, 0.0015) && near(TR.center[1], 1.00192, 0.0015)
    && near(Math.abs(TR.center[2] - TL.center[2]), 1.03, 0.002) // centres at +/-0.515
    && Math.abs(TL.center[2]) > 0.46; // wrapper shift does not move it off the reflector pivot
  detail[`${model}_reflectors`] = { left: TL, right: TR, small: SR, gaps_mm: { leftTail: +(gapLT * 1000).toFixed(1), rightTail: +(gapRT * 1000).toFixed(1), smallLeft: +(gapLS * 1000).toFixed(1), smallPlate: +(gapPlate * 1000).toFixed(1) }, smallCenterY: SR.center[1], smallCenterZ: SR.center[2] };
  ok(`${model}_runtime_red_triangles_exactly_2x_old_spans_0p18928x0p17504_centred_z1p00192`, triOk, detail[`${model}_reflectors`]);
  ok(`${model}_runtime_reflectors_clear_tail_lamps_small_reflector_moved_inboard_and_clear_of_plate`,
    gapLT > 0.008 && gapRT > 0.008 && gapLS > 0.008 && gapPlate > 0.040 && near(SR.size[1], 0.082) && near(SR.size[2], 0.084) && near(SR.center[1], 0.986)
    && near(SR.center[2], TL.center[2] + 0.15, 0.002),
    detail[`${model}_reflectors`]);

  // ── screenshots + all-theme runtime checks ───────────────────────────────
  await orbit(RIGHT);
  await p.screenshot({ path: `${SHOT}/${model}_white_right.png` });
  await orbit(REAR);
  await p.screenshot({ path: `${SHOT}/${model}_white_rear.png` });
  await orbit(RIGHT);
  let themeOk = true, artOk = true, geoOk = true; const tdetail = {};
  for (const id of THEMES) {
    await pick(id);
    const r = await boxes(['TableLidArt_', 'TableLidUpper_', 'FoldingTable_Frame', 'FoldingTable_Leaf', 'ShowerHatch_Frame', 'HeaterIntake_Frame', 'WaterFill_Bezel']);
    const art = r.TableLidArt_, fill = r.TableLidUpper_;
    const aCount = art?.count || 0, fCount = fill?.count || 0;
    const cntExpected = ART[id], fillExpected = FILL[id] || 0;
    if (aCount !== cntExpected || fCount !== fillExpected) { themeOk = false; tdetail[id] = { art: aCount, fill: fCount, wantArt: cntExpected, wantFill: fillExpected }; }
    const same = sameBox(r.FoldingTable_Frame, ex.FoldingTable_Frame) && sameBox(r.FoldingTable_Leaf, ex.FoldingTable_Leaf) && sameBox(r.ShowerHatch_Frame, ex.ShowerHatch_Frame) && sameBox(r.HeaterIntake_Frame, ex.HeaterIntake_Frame) && sameBox(r.WaterFill_Bezel, ex.WaterFill_Bezel);
    if (!same) { geoOk = false; tdetail[id] = { ...(tdetail[id] || {}), geometryChanged: true }; }
    for (const [nm, bxx] of [['art', art], ['fill', fill]]) {
      if (!bxx) continue;
      const inside = bxx.min[0] >= L.min[0] - 0.001 && bxx.max[0] <= L.max[0] + 0.001 && bxx.min[1] >= L.min[1] - 0.001 && bxx.max[1] <= L.max[1] + 0.001;
      const aboveLeaf = bxx.min[2] >= L.max[2] - 0.0002 && bxx.max[2] <= L.max[2] + 0.0045;
      if (!inside || !aboveLeaf) { artOk = false; tdetail[id] = { ...(tdetail[id] || {}), [nm]: bxx }; }
    }
    if (SHOTS.has(id)) {
      await sleep(160);
      await p.screenshot({ path: `${SHOT}/${model}_${id}_right.png` });
    }
  }
  detail[`${model}_themeRows`] = tdetail;
  ok(`${model}_runtime_all_14_themes_keep_same_fitting_geometry_and_expected_lid_art_counts`, themeOk && geoOk, tdetail);
  ok(`${model}_runtime_theme_lid_art_and_quiet_upper_fill_stay_inside_the_leaf_just_above_its_face`, artOk, tdetail);
  await p.close();
  console.log('MODEL_DONE', model, ((Date.now() - t0) / 1000).toFixed(1) + 's');
}

ok('right_fittings_browser_qa_no_page_or_console_errors', errs.length === 0, errs);
const report = { passed, failed, total: passed + failed, results, detail };
fs.writeFileSync(path.join(OUT, 'right_fittings_browser_report.json'), JSON.stringify(report, null, 2));
console.log(`RIGHT_FITTINGS_BROWSER_QA ${passed}/${passed + failed} passed; errors=${failed}`);
await b.close();
process.exit(failed ? 1 : 0);
