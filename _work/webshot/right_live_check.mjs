// Live verification of turn-40 on GitHub Pages:
//   remote code + key GLBs = local release; runtime new right-flank fittings,
//   themed table lid and doubled rear reflectors work on WOLF + GROSS.
// Run after the Pages workflow for the turn-40 code commit is green:
//   node _work/webshot/right_live_check.mjs
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const MODELS = path.join(ROOT, 'deliverables', 'web', 'assets', 'models');
const WEB = path.join(ROOT, 'deliverables', 'web');
const BASE = 'https://semonoffart.github.io/shpitz_wolf_3d/';
const OUT = 'D:/7Art/shptz/_work/theme40/live'; fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let passed = 0, failed = 0; const results = []; const detail = {};
function ok(name, cond, d) { if (cond) passed++; else failed++; results.push({ name, ok: !!cond, detail: d }); console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : ' ' + JSON.stringify(d).slice(0, 1700))); }
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex').toUpperCase();
async function fetchBuf(url, tries = 4) {
  let err;
  for (let i = 0; i < tries; i++) {
    try { const r = await fetch(url + (url.includes('?') ? '&' : '?') + 'v=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return Buffer.from(await r.arrayBuffer()); }
    catch (e) { err = e; await sleep(1500 * (i + 1)); }
  }
  throw err;
}
const near = (a, b, eps = 0.003) => Math.abs(a - b) <= eps;

// ── 1. remote code = local release (LF-normalised) ───────────────────────────
for (const rel of ['index.html', 'app.js', 'fauna.js', 'winter.js']) {
  const local = fs.readFileSync(path.join(WEB, rel), 'utf8').replace(/\r\n/g, '\n');
  const rem = (await fetchBuf(BASE + rel)).toString('utf8').replace(/\r\n/g, '\n');
  ok('live_' + rel.replace('.', '_') + '_matches_local_release', sha(Buffer.from(rem)) === sha(Buffer.from(local)), { localBytes: Buffer.byteLength(local), remoteBytes: Buffer.byteLength(rem) });
}

// ── 2. key remote GLBs byte-identical to local turn-40 exports ────────────────
const assetKeys = ['livery_white.glb', 'gross_white.glb', 'livery_01_dune.glb', 'gross_livery_01_dune.glb', 'livery_04_quiet.glb', 'gross_livery_04_quiet.glb', 'livery_07_slate.glb', 'livery_10_sail.glb', 'gross_livery_10_sail.glb', 'livery_11_fuji.glb', 'livery_12_peaks.glb', 'gross_livery_13_avant.glb'];
const hashes = {};
for (const fn of assetKeys) {
  const local = fs.readFileSync(path.join(MODELS, fn));
  try {
    const rem = await fetchBuf(BASE + 'assets/models/' + fn);
    hashes[fn] = { bytes: rem.length, sha: sha(rem), ok: sha(rem) === sha(local) };
  } catch (e) { hashes[fn] = { error: String(e) }; }
}
detail.hashes = hashes;
ok('live_deployed_glbs_match_local_turn40_white_dune_quiet_slate_sail_fuji_peaks_avant', Object.values(hashes).every((h) => h.ok), hashes);
const prevNew = ['preview_right_side_fittings40.png', 'preview_table_lid_themes40.png', 'preview_rear_reflectors40.png'];
ok('release_previews_new_turn40_boards_exist_in_web_bundle', prevNew.every((f) => fs.existsSync(path.join(WEB, f)) && fs.statSync(path.join(WEB, f)).size > 300000), Object.fromEntries(prevNew.map((f) => [f, fs.statSync(path.join(WEB, f)).size])));

// ── 3. live runtime checks (WOLF + GROSS) ─────────────────────────────────────
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars'];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: [...ARGS, '--window-size=1280,900'], defaultViewport: { width: 1280, height: 900, deviceScaleFactor: 1 }, protocolTimeout: 420000 });
const errs = []; const close = (a, c, eps = 0.0025) => Math.abs(a - c) <= eps;
for (const model of ['wolf', 'gross']) {
  const p = await b.newPage();
  p.on('pageerror', (e) => errs.push('PAGE ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|abacus|view.?counter|AudioContext/i.test(m.text())) errs.push('CON ' + m.text().slice(0, 160)); });
  await p.goto(`${BASE}?trailer=${model}&live40=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await p.waitForFunction(() => document.getElementById('loader')?.classList.contains('hidden'), { timeout: 300000, polling: 250 });
  await p.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important} .brand,.top-actions,.livery-info,.dock,.hint-right,.scene-caption,.fauna-tip{display:none!important}' });
  await p.evaluate(() => { window.__fauna.setAuto(false); const s = document.getElementById('spinToggle'); if (s && s.getAttribute('aria-pressed') === 'true') s.click(); document.getElementById('seasonSummer')?.click(); });
  await sleep(700);
  const boxes = (px, ex = false) => p.evaluate((a, e) => window.__trailer.meshBoxes(a, e), px, ex);
  const g = await boxes(['FoldingTable_', 'ShowerHatch_', 'WaterFill_', 'HeaterIntake_', 'ReflectorTriangle_Left_', 'ReflectorTriangle_Right_', 'ReflectorSmall_']);
  const ex = await boxes(['FoldingTable_Frame', 'FoldingTable_Leaf', 'ShowerHatch_Frame', 'ShowerHatch_LockRing', 'WaterFill_Bezel', 'HeaterIntake_Frame'], true);
  const F = ex.FoldingTable_Frame, L = ex.FoldingTable_Leaf, SF = ex.ShowerHatch_Frame, WB = ex.WaterFill_Bezel, HF = ex.HeaterIntake_Frame;
  const off = F.min[0] - 0.215;
  const counts = { table: g.FoldingTable_?.count, shower: g.ShowerHatch_?.count, water: g.WaterFill_?.count, intake: g.HeaterIntake_?.count, triL: g.ReflectorTriangle_Left_?.count, triR: g.ReflectorTriangle_Right_?.count, small: g.ReflectorSmall_?.count };
  detail[`${model}_white`] = { counts, frame: F, leaf: L };
  ok(`live_${model}_new_right_fittings_present_with_counts_18_11_16_11_and_reflectors_5_5_4`, counts.table === 18 && counts.shower === 11 && counts.water === 16 && counts.intake === 11 && counts.triL === 5 && counts.triR === 5 && counts.small === 4, counts);
  ok(`live_${model}_sizes_positions_and_leaf_recess_match_turn40_geometry`,
    near(F.size[0], 0.82) && near(F.size[1], 0.44) && near(F.max[1], 1.305) && near(F.min[1], 0.865) && close(F.min[0] - off, 0.215)
    && near(L.size[0], 0.734) && near(L.size[1], 0.354) && near(F.max[2] - L.max[2], 0.009)
    && near(SF.size[0], 0.264) && near(SF.size[1], 0.182) && near((SF.min[0] - off) + SF.size[0] / 2, 1.185)
    && near(WB.size[0], 0.114) && near(WB.size[1], 0.114) && near((WB.min[0] - off) + WB.size[0] / 2, 0.155)
    && near(HF.size[0], 0.09) && near(HF.size[1], 0.084) && near((HF.min[0] - off) + HF.size[0] / 2, 0.91)
    && ex.ShowerHatch_LockRing.max[2] > L.max[2] + 0.005, { frame: [F.size, F.min[0] - off], leaf: L.size, recess: F.max[2] - L.max[2], shower: SF.size, water: WB.size, intake: HF.size });
  const TL = g.ReflectorTriangle_Left_, TR = g.ReflectorTriangle_Right_, SR = g.ReflectorSmall_;
  detail[`${model}_reflectors`] = { left: { size: TL.size, center: TL.center }, right: { size: TR.size, center: TR.center }, small: { size: SR.size, center: SR.center } };
  ok(`live_${model}_red_triangles_are_exactly_2x_with_small_reflector_shifted_inboard`,
    near(TL.size[1], 0.17504, 0.0015) && near(TL.size[2], 0.18928, 0.0015) && near(TR.size[1], 0.17504, 0.0015) && near(TR.size[2], 0.18928, 0.0015)
    && near(TL.center[1], 1.00192, 0.0015) && near(TR.center[1], 1.00192, 0.0015) && near(SR.center[1], 0.986) && near(SR.size[1], 0.082) && near(SR.size[2], 0.084)
    && near(Math.abs(SR.center[2] - TL.center[2]), 0.15, 0.002), detail[`${model}_reflectors`]);

  // Dune: clipped lid art; Quiet: upper fill; Slate: solid lid colour without art.
  const pick = async (id) => {
    await p.evaluate((id) => document.querySelector(`.livery-btn[data-id="${id}"]`).click(), id);
    await p.waitForFunction((id, model) => { const i = window.__trailer.info(); return i.model === model && i.livery === id; }, { timeout: 180000, polling: 130 }, id, model);
    await sleep(520);
  };
  const orbit = (a) => p.evaluate((v) => { window.__fauna.setOrbit(...v); window.__fauna.settleView(); }, a);
  await orbit([0, 1.46, 2.85, -1.33, 1.06, 0]); await sleep(300);
  await pick('01_dune');
  let r = await boxes(['TableLidArt_', 'TableLidUpper_', 'FoldingTable_Frame', 'FoldingTable_Leaf', 'ShowerHatch_Frame', 'WaterFill_Bezel', 'HeaterIntake_Frame']);
  const artDune = r.TableLidArt_;
  detail[`${model}_dune_lid`] = { art: artDune, frame: r.FoldingTable_Frame, leaf: r.FoldingTable_Leaf };
  await sleep(220); await p.screenshot({ path: `${OUT}/${model}_dune_right.png` });
  ok(`live_${model}_dune_theme_lid_has_3_clipped_art_objects_inside_leaf_and_frame_geometry_unchanged`,
    artDune?.count === 3 && artDune.min[0] >= L.min[0] - 0.001 && artDune.max[0] <= L.max[0] + 0.001 && artDune.min[1] >= L.min[1] - 0.001 && artDune.max[1] <= L.max[1] + 0.001
    && artDune.min[2] >= L.max[2] - 0.0002 && artDune.max[2] <= L.max[2] + 0.0045
    && r.FoldingTable_Frame.size.every((v, i) => Math.abs(v - F.size[i]) < 0.0002) && r.FoldingTable_Leaf.size.every((v, i) => Math.abs(v - L.size[i]) < 0.0002),
    { art: artDune, leaf: [L.min, L.max] });
  await pick('04_quiet');
  r = await boxes(['TableLidArt_', 'TableLidUpper_', 'FoldingTable_Leaf']);
  detail[`${model}_quiet_lid`] = { art: r.TableLidArt_, fill: r.TableLidUpper_ };
  await sleep(220); await p.screenshot({ path: `${OUT}/${model}_quiet_right.png` });
  ok(`live_${model}_quiet_theme_lid_has_1_pin_art_and_1_upper_strip_fill_inside_leaf`,
    r.TableLidArt_?.count === 1 && r.TableLidUpper_?.count === 1
    && [r.TableLidArt_, r.TableLidUpper_].every((a) => a && a.min[0] >= L.min[0] - 0.001 && a.max[0] <= L.max[0] + 0.001 && a.min[1] >= L.min[1] - 0.001 && a.max[1] <= L.max[1] + 0.001 && a.max[2] <= L.max[2] + 0.0045),
    detail[`${model}_quiet_lid`]);
  await pick('07_slate');
  r = await boxes(['TableLidArt_', 'FoldingTable_Leaf', 'FoldingTable_Frame']);
  ok(`live_${model}_slate_theme_lid_is_solid_colour_no_art_objects_and_frame_unchanged`,
    !r.TableLidArt_ && r.FoldingTable_Leaf?.size.every((v, i) => Math.abs(v - L.size[i]) < 0.0002), { leaf: r.FoldingTable_Leaf });
  await p.close();
}
ok('live_right_check_no_page_or_console_errors', errs.length === 0, errs);
const report = { passed, failed, total: passed + failed, results, detail };
fs.writeFileSync(path.join(OUT, 'right_live_report.json'), JSON.stringify(report, null, 2));
console.log(`RIGHT_LIVE_CHECK ${passed}/${passed + failed} passed; errors=${failed}`);
await b.close();
process.exit(failed ? 1 : 0);
