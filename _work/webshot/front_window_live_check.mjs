// Live verification of the moved front window on GitHub Pages (turn 50):
//   - remote code matches the release; key GLBs match local byte-for-byte;
//   - all 15 themes on WOLF + GROSS show Window_Front_Frame/Glass/InnerBead at
//     the new centre z=0.4525 runtime (Blender y=-0.580), 100 mm from the
//     right/door-side flank, with the WOLF/GROSS emboss still clear to the left.
// Run after the Pages workflow for the turn-50 code commit is green:
//   node _work/webshot/front_window_live_check.mjs
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const MODELS = path.join(ROOT, 'deliverables', 'web', 'assets', 'models');
const WEB = path.join(ROOT, 'deliverables', 'web');
const BASE = 'https://semonoffart.github.io/shpitz_wolf_3d/';
const OUT = 'D:/7Art/shptz/_work/theme50/live'; fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let passed = 0, failed = 0; const results = []; const detail = {};
function ok(name, cond, d) { if (cond) passed++; else failed++; results.push({ name, ok: !!cond, detail: d }); console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : ' ' + JSON.stringify(d).slice(0, 1800))); }
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex').toUpperCase();
const IDS = ['white', '01_dune', '02_ochre', '03_clay', '04_quiet', '05_sage', '06_terracotta', '07_slate', '08_bordeaux', '09_sunset', '10_sail', '11_fuji', '12_peaks', '13_avant', '14_balloons'];
const NAMES = { white: 'Заводской белый', '01_dune': '«Дюна»', '02_ochre': '«Охра»', '03_clay': '«Глина»', '04_quiet': '«Тихий тауп»', '05_sage': '«Шалфей»', '06_terracotta': '«Терракота»', '07_slate': '«Сланец»', '08_bordeaux': '«Бордо»', '09_sunset': '«Закат»', '10_sail': '«Парус»', '11_fuji': '«Фудзи»', '12_peaks': '«Хребет»', '13_avant': '«Авангард»', '14_balloons': '«Полёт»' };
const WIN = ['Window_Front_Frame', 'Window_Front_Glass', 'Window_Front_InnerBead'];
const WANT_Z = { Window_Front_Frame: [0.1325, 0.7725], Window_Front_Glass: [0.1445, 0.7605], Window_Front_InnerBead: [0.1405, 0.7645] };
const WANT_UP = { wolf: { Window_Front_Frame: [1.58485, 1.97279], Window_Front_Glass: [1.60069, 1.96026], Window_Front_InnerBead: [1.59537, 1.96653] }, gross: { Window_Front_Frame: [1.58725, 1.96675], Window_Front_Glass: [1.59925, 1.95475], Window_Front_InnerBead: [1.59525, 1.95875] } };
const WANT_WIDTH = { Window_Front_Frame: 0.640, Window_Front_Glass: 0.616, Window_Front_InnerBead: 0.624 };
const near = (a, b, eps) => typeof a === 'number' && Math.abs(a - b) <= eps;

async function fetchBuf(url, tries = 5) {
  let err;
  for (let i = 0; i < tries; i++) {
    try { const r = await fetch(url + (url.includes('?') ? '&' : '?') + 'v=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return Buffer.from(await r.arrayBuffer()); }
    catch (e) { err = e; await sleep(1200 * (i + 1)); }
  }
  throw err;
}

// ── 1. Remote code + key assets ─────────────────────────────────────────────
for (const rel of ['index.html', 'app.js', 'fauna.js', 'winter.js']) {
  let local = fs.readFileSync(path.join(WEB, rel), 'utf8').replace(/\r\n/g, '\n'); let rem;
  try { rem = (await fetchBuf(BASE + rel)).toString('utf8').replace(/\r\n/g, '\n'); } catch (e) { rem = ''; }
  const row = { ok: !!rem && sha(Buffer.from(rem)) === sha(Buffer.from(local)), localBytes: Buffer.byteLength(local), remoteBytes: Buffer.byteLength(rem) };
  detail['code_' + rel] = row;
  ok('live_' + rel.replace('.', '_') + '_matches_local_release', row.ok, row);
}
const assetKeys = ['livery_white.glb', 'livery_04_quiet.glb', 'livery_09_sunset.glb', 'livery_10_sail.glb', 'livery_12_peaks.glb',
  'gross_white.glb', 'gross_livery_04_quiet.glb', 'gross_livery_09_sunset.glb', 'gross_livery_10_sail.glb', 'gross_livery_12_peaks.glb'];
const hashes = {};
for (const fn of assetKeys) {
  const local = fs.readFileSync(path.join(MODELS, fn)); let rem = null;
  try { rem = await fetchBuf(BASE + 'assets/models/' + fn); } catch (e) { rem = null; }
  hashes[fn] = { bytes: rem?.length || 0, sha: rem ? sha(rem) : null, ok: !!rem && sha(rem) === sha(local) };
}
ok('live_deployed_key_glbs_match_local_turn50_release', Object.values(hashes).every((h) => h.ok), hashes);
detail.hashes = hashes;

// ── 2. Runtime: all 30 variants ─────────────────────────────────────────────
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars'];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: [...ARGS, '--window-size=1280,900'], defaultViewport: { width: 1280, height: 900, deviceScaleFactor: 1 }, protocolTimeout: 420000 });
const errs = [];
for (const model of ['wolf', 'gross']) {
  const p = await b.newPage();
  p.on('pageerror', (e) => errs.push('PAGE ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|abacus|view.?counter|AudioContext/i.test(m.text())) errs.push('CON ' + m.text().slice(0, 160)); });
  await p.goto(`${BASE}?trailer=${model}&frontlive=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await p.waitForFunction(() => document.getElementById('loader')?.classList.contains('hidden'), { timeout: 300000, polling: 200 });
  await p.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' });
  await p.evaluate(() => { const F = window.__fauna; F.setAuto(false); const s = document.getElementById('spinToggle'); if (s && s.getAttribute('aria-pressed') === 'true') s.click(); });
  await sleep(600);
  const rows = {}; const badPlace = [], badGap = [], badVary = []; const base = {};
  const emboss = model === 'wolf' ? 'Body_WolfEmboss' : 'Body_GrossEmboss';
  const wantEmbossGap = model === 'wolf' ? 0.3649 : 0.3443;
  for (const id of IDS) {
    await p.evaluate((id) => document.querySelector(`.livery-btn[data-id="${id}"]`).click(), id);
    await p.waitForFunction((id, model, want) => { const i = window.__trailer.info(); return i.model === model && i.livery === id && i.ui.infoName === want; }, { timeout: 180000, polling: 130 }, id, model, NAMES[id]);
    await sleep(380);
    const boxes = await p.evaluate((names) => window.__trailer.meshBoxes(names, true), [...WIN, emboss]);
    const shell = (await p.evaluate(() => window.__trailer.meshBoxes(['Body_Shell']))).Body_Shell;
    const wf = boxes.Window_Front_Frame, em = boxes[emboss];
    const vals = {}; let placeOk = !!(wf && shell && wf.count === 1 && shell.count >= 1);
    for (const n of WIN) {
      const bx = boxes[n];
      if (!bx || bx.count !== 1) { placeOk = false; continue; }
      vals[n] = { z: [bx.min[2], bx.max[2]], centerZ: bx.center[2], up: [bx.min[1], bx.max[1]], widthZ: bx.size[2], minX: bx.min[0], maxX: bx.max[0] };
      placeOk = placeOk && near(bx.min[2], WANT_Z[n][0], 0.0003) && near(bx.max[2], WANT_Z[n][1], 0.0003) && near(bx.center[2], 0.4525, 0.0003)
        && near(bx.size[2], WANT_WIDTH[n], 0.0003) && near(bx.min[1], WANT_UP[model][n][0], 0.0012) && near(bx.max[1], WANT_UP[model][n][1], 0.0012);
      const sig = `${bx.min[2]}|${bx.max[2]}|${bx.min[1]}|${bx.max[1]}|${bx.min[0]}|${bx.max[0]}`;
      if (!base[n]) base[n] = sig; else if (sig !== base[n]) { badVary.push({ id, n, sig, base: base[n] }); placeOk = false; }
    }
    const gapSide = wf && shell ? +(shell.max[2] - wf.max[2]).toFixed(4) : null;
    const gapEmb = wf && em ? +(wf.min[2] - em.max[2]).toFixed(4) : null;
    placeOk = placeOk && near(gapSide, 0.1000, 0.0005);
    const gapOk = !!em && em.count === 1 && near(gapEmb, wantEmbossGap, 0.002);
    if (!placeOk) badPlace.push({ id, vals, gapSide });
    if (!gapOk) badGap.push({ id, gapEmb, wantEmbossGap, em });
    rows[id] = { window: vals, gapSide, gapEmboss: gapEmb };
  }
  detail[model] = rows;
  ok(`live_${model}_all_15_variants_have_front_window_at_new_centre_and_100mm_from_right_flank`, badPlace.length === 0, badPlace);
  ok(`live_${model}_window_bounds_identical_across_all_15_variants`, badVary.length === 0, badVary);
  ok(`live_${model}_window_keeps_clear_gap_to_emboss_in_all_15_variants`, badGap.length === 0, badGap);
  await p.close();
}
ok('live_front_window_check_no_page_or_console_errors', errs.length === 0, errs);

const report = { url: BASE, passed, failed, total: passed + failed, results, detail };
fs.writeFileSync(path.join(OUT, 'front_window_live_report.json'), JSON.stringify(report, null, 2));
console.log(`FRONT_WINDOW_LIVE_CHECK ${passed}/${passed + failed} passed; errors=${failed}`);
await b.close();
process.exit(failed ? 1 : 0);
