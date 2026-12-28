// LIVE check on GitHub Pages after the turn-41 deployment:
//   - remote code matches the release; key GLBs match local byte-for-byte;
//   - all 15 themes on WOLF and GROSS keep EntryDoor_OuterFrame and its four
//     hinge plates fixed white (#EAE7E1), same geometry, zero *_Rdoor_frame
//     art layers;
//   - the live goat kicks a 3.10 s / 8-strike / 14-coin burst.
// Run after the Pages workflow for the code commit is green:
//   node _work/webshot/door_frame_live_check.mjs
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const MODELS = path.join(ROOT, 'deliverables', 'web', 'assets', 'models');
const WEB = path.join(ROOT, 'deliverables', 'web');
const BASE = 'https://semonoffart.github.io/shpitz_wolf_3d/';
const OUT = 'D:/7Art/shptz/_work/theme41/live'; fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let passed = 0, failed = 0; const results = []; const detail = {};
function ok(name, cond, d) { if (cond) passed++; else failed++; results.push({ name, ok: !!cond, detail: d }); console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : ' ' + JSON.stringify(d).slice(0, 1800))); }
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex').toUpperCase();
const IDS = ['white', '01_dune', '02_ochre', '03_clay', '04_quiet', '05_sage', '06_terracotta', '07_slate', '08_bordeaux', '09_sunset', '10_sail', '11_fuji', '12_peaks', '13_avant', '14_balloons'];
const NAMES = { white: 'Заводской белый', '01_dune': '«Дюна»', '02_ochre': '«Охра»', '03_clay': '«Глина»', '04_quiet': '«Тихий тауп»', '05_sage': '«Шалфей»', '06_terracotta': '«Терракота»', '07_slate': '«Сланец»', '08_bordeaux': '«Бордо»', '09_sunset': '«Закат»', '10_sail': '«Парус»', '11_fuji': '«Фудзи»', '12_peaks': '«Хребет»', '13_avant': '«Авангард»', '14_balloons': '«Полёт»' };
const FRAME = 'EntryDoor_OuterFrame', FRAME_MAT = 'EntryDoorFrame_White';
const TRIM = [FRAME, 'EntryDoor_Hinge_1', 'EntryDoor_Hinge_2', 'EntryDoor_Hinge_3', 'EntryDoor_Hinge_4'];
const EXPECT_COLOR = [0.822786, 0.799103, 0.752942];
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
const near = (a, b, eps) => typeof a === 'number' && Math.abs(a - b) <= eps;

async function fetchBuf(url, tries = 5) {
  let err;
  for (let i = 0; i < tries; i++) {
    try { const r = await fetch(url + (url.includes('?') ? '&' : '?') + 'v=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return Buffer.from(await r.arrayBuffer()); }
    catch (e) { err = e; await sleep(1200 * (i + 1)); }
  }
  throw err;
}

// ── 1. Remote sources + assets ──────────────────────────────────────────────
const codeRows = {};
for (const rel of ['index.html', 'app.js', 'fauna.js', 'winter.js']) {
  let local = fs.readFileSync(path.join(WEB, rel), 'utf8').replace(/\r\n/g, '\n');
  let rem;
  try { rem = (await fetchBuf(BASE + rel)).toString('utf8').replace(/\r\n/g, '\n'); } catch (e) { rem = ''; }
  codeRows[rel] = { ok: !!rem && sha(Buffer.from(rem)) === sha(Buffer.from(local)), localBytes: Buffer.byteLength(local), remoteBytes: Buffer.byteLength(rem) };
  ok('live_' + rel.replace('.', '_') + '_matches_local_release', codeRows[rel].ok, codeRows[rel]);
}
const assetKeys = ['livery_white.glb', 'livery_04_quiet.glb', 'livery_06_terracotta.glb', 'livery_07_slate.glb', 'livery_09_sunset.glb', 'livery_10_sail.glb', 'livery_12_peaks.glb',
  'gross_white.glb', 'gross_livery_04_quiet.glb', 'gross_livery_06_terracotta.glb', 'gross_livery_07_slate.glb', 'gross_livery_09_sunset.glb', 'gross_livery_10_sail.glb', 'gross_livery_12_peaks.glb'];
const hashes = {};
for (const fn of assetKeys) {
  const local = fs.readFileSync(path.join(MODELS, fn)); let rem = null;
  try { rem = await fetchBuf(BASE + 'assets/models/' + fn); } catch (e) { rem = null; }
  hashes[fn] = { bytes: rem?.length || 0, ok: !!rem && sha(rem) === sha(local), sha: rem ? sha(rem) : null };
}
ok('live_deployed_key_glbs_match_local_turn41_release', Object.values(hashes).every((h) => h.ok), hashes);
detail.code = codeRows; detail.hashes = hashes;

// ── 2. Remote runtime: all 30 variants ──────────────────────────────────────
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars'];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: [...ARGS, '--window-size=1280,900'], defaultViewport: { width: 1280, height: 900, deviceScaleFactor: 1 }, protocolTimeout: 420000 });
const errs = [];
let coinLive = null;
for (const model of ['wolf', 'gross']) {
  const p = await b.newPage();
  p.on('pageerror', (e) => errs.push('PAGE ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|abacus|view.?counter|AudioContext/i.test(m.text())) errs.push('CON ' + m.text().slice(0, 160)); });
  await p.goto(`${BASE}?trailer=${model}&doorlive=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await p.waitForFunction(() => document.getElementById('loader')?.classList.contains('hidden'), { timeout: 300000, polling: 200 });
  await p.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important} .brand,.top-actions,.livery-info,.dock,.hint-right,.scene-caption,.fauna-tip{display:none!important}' });
  await p.evaluate(() => { const F = window.__fauna; F.setAuto(false); const s = document.getElementById('spinToggle'); if (s && s.getAttribute('aria-pressed') === 'true') s.click(); document.getElementById('seasonSummer')?.click(); });
  await sleep(650);
  const badMat = [], badBox = [], oldLayers = []; const rows = {}; const baseBoxes = {};
  for (const id of IDS) {
    await p.evaluate((id) => document.querySelector(`.livery-btn[data-id="${id}"]`).click(), id);
    await p.waitForFunction((id, model, want) => { const i = window.__trailer.info(); return i.model === model && i.livery === id && i.ui.infoName === want; }, { timeout: 180000, polling: 130 }, id, model, NAMES[id]);
    await sleep(430);
    const probe = await p.evaluate((targets, oldNames) => {
      const T = window.__trailer;
      return { mats: T.materialInfo(targets, true), boxes: T.meshBoxes(targets, true), oldFrames: T.meshBoxes(oldNames, true) };
    }, TRIM, OLD_FRAME_NAMES);
    const matRow = {};
    for (const name of TRIM) {
      const f = probe.mats[name];
      const fm = f && f.length === 1 && f[0].name === name ? f[0].materials : null;
      const materialOk = !!fm && fm.length === 1 && fm[0].name === FRAME_MAT && near(fm[0].roughness, 0.30, 0.005) && near(fm[0].metalness, 0, 0.001)
        && EXPECT_COLOR.every((v, k) => near(fm[0].color[k], v, 0.0012));
      matRow[name] = fm?.[0] || null;
      if (!materialOk) badMat.push({ id, part: name, partMats: f });
      const box = probe.boxes[name];
      if (!baseBoxes[name]) baseBoxes[name] = box;
      const boxOk = !!box && !!baseBoxes[name] && box.min.every((v, k) => near(v, baseBoxes[name].min[k], 0.0002)) && box.max.every((v, k) => near(v, baseBoxes[name].max[k], 0.0002));
      if (!boxOk) badBox.push({ id, part: name, box, base: baseBoxes[name] });
    }
    const old = Object.keys(probe.oldFrames); if (old.length) oldLayers.push({ id, names: old });
    rows[id] = { materials: matRow, boxes: probe.boxes, oldFrameLayers: old.length };
  }
  detail[model] = rows;
  ok(`live_${model}_all_15_variants_keep_fixed_white_EntryDoorFrame_White_on_frame_and_hinges_after_tuning`, badMat.length === 0, badMat);
  ok(`live_${model}_entry_door_frame_and_hinge_bounds_identical_in_all_15_variants`, badBox.length === 0, badBox);
  ok(`live_${model}_zero_Rdoor_frame_art_nodes_in_all_15_variants`, oldLayers.length === 0, oldLayers);
  if (model === 'wolf') {
    await p.evaluate(() => document.getElementById('seasonWinter').click());
    await p.waitForFunction(() => window.__fauna.goatDebug()[0]?.visible === true, { timeout: 12000, polling: 150 });
    coinLive = await p.evaluate(() => {
      const F = window.__fauna, dt = 1 / 60; F.setAuto(false); F.hold(true); F.step(dt, 1);
      const ft = document.getElementById('forestToggle'); ft.click(); F.step(dt, 1); ft.click(); F.step(dt, 1);
      const G = () => F.goatDebug()[0]; let g = G(), T = 0;
      const baseTotal = g.coinTotal, baseEv = g.coinEvents; let start = null, end = null, maxStrikes = 0;
      for (let i = 0; i < Math.round(20 / dt); i++) {
        F.step(dt, 1); T += dt; g = G();
        if (start == null && g.coinT > 0) start = T;
        if (start != null && g.coinT > 0) maxStrikes = Math.max(maxStrikes, g.coinStrikes);
        if (start != null && g.coinT <= 0) { end = T; break; }
      }
      return { start, end, duration: end == null || start == null ? null : +(end - start).toFixed(3), strikes: maxStrikes, coins: g.coinTotal - baseTotal, coinDur: g.coinDur, impacts: g.coinImpacts.length, payout: g.coinPayout.reduce((a, b) => a + b, 0), period: g.coinPeriod, events: g.coinEvents - baseEv, leaves: g.coinLifetime };
    });
  }
  await p.close();
}
ok('live_wolf_goat_coin_burst_is_doubled_3p10s_8_strikes_14_coins',
  !!coinLive && Math.abs(coinLive.duration - 3.10) <= 0.05 && coinLive.strikes === 8 && coinLive.coins === 14
  && coinLive.coinDur === 3.1 && coinLive.impacts === 8 && coinLive.payout === 14 && coinLive.period === 60 && coinLive.events === 1 && coinLive.leaves === 30,
  coinLive);
ok('live_door_frame_and_goat_no_page_or_console_errors', errs.length === 0, errs);
detail.coin = coinLive;

const report = { url: BASE, passed, failed, total: passed + failed, results, detail };
fs.writeFileSync(path.join(OUT, 'door_frame_live_report.json'), JSON.stringify(report, null, 2));
console.log(`DOOR_FRAME_LIVE_CHECK ${passed}/${passed + failed} passed; errors=${failed}`);
await b.close();
process.exit(failed ? 1 : 0);
