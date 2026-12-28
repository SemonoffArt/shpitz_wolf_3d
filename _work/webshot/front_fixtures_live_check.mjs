// Live verification after the turn-44 Pages deployment:
//   - remote code = local release and key GLBs match local byte-for-byte;
//   - all 15 themes on WOLF + GROSS: upper front/side stripe absent, rear belt
//     seam present; 14 front fixtures (2 oval lamps + 2 reflectors, with
//     gaskets/bezels/prisms/backing) at the exact designed positions; clear
//     glass-plastic materials (alpha blend, no emission) + opaque reflective
//     backing behind each reflector so theme art never shows through.
// Run after the Pages workflow for the turn-44 code commit is green:
//   node _work/webshot/front_fixtures_live_check.mjs
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const MODELS = path.join(ROOT, 'deliverables', 'web', 'assets', 'models');
const WEB = path.join(ROOT, 'deliverables', 'web');
const BASE = 'https://semonoffart.github.io/shpitz_wolf_3d/';
const OUT = 'D:/7Art/shptz/_work/theme44/live'; fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let passed = 0, failed = 0; const results = []; const detail = {};
function ok(name, cond, d) { if (cond) passed++; else failed++; results.push({ name, ok: !!cond, detail: d }); console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : ' ' + JSON.stringify(d).slice(0, 1800))); }
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex').toUpperCase();
const IDS = ['white', '01_dune', '02_ochre', '03_clay', '04_quiet', '05_sage', '06_terracotta', '07_slate', '08_bordeaux', '09_sunset', '10_sail', '11_fuji', '12_peaks', '13_avant', '14_balloons'];
const NAMES = { white: 'Заводской белый', '01_dune': '«Дюна»', '02_ochre': '«Охра»', '03_clay': '«Глина»', '04_quiet': '«Тихий тауп»', '05_sage': '«Шалфей»', '06_terracotta': '«Терракота»', '07_slate': '«Сланец»', '08_bordeaux': '«Бордо»', '09_sunset': '«Закат»', '10_sail': '«Парус»', '11_fuji': '«Фудзи»', '12_peaks': '«Хребет»', '13_avant': '«Авангард»', '14_balloons': '«Полёт»' };
const FRONT_SEAM = 'Body_BeltSeam_FrontAndSides', REAR_SEAM = 'Body_BeltSeam_Rear';
const PARTS = {
  'FrontMarker_Gasket': { pfx: 'FrontMarker', suf: 'Gasket', mat: 'Plastic_Charcoal', w: 0.136, c: 0.860, up: { wolf: [1.16000, 1.24185], gross: [1.16000, 1.24000] } },
  'FrontMarker_Bezel': { pfx: 'FrontMarker', suf: 'Bezel', mat: 'Chrome_Dull', w: 0.126, c: 0.860, up: { wolf: [1.16676, 1.23947], gross: [1.16400, 1.23600] } },
  'FrontMarker_Lens': { pfx: 'FrontMarker', suf: 'Lens', mat: 'Lamp_ClearPlastic', w: 0.104, c: 0.860, up: { wolf: [1.17644, 1.23327], gross: [1.17200, 1.22800] } },
  'FrontReflector_Gasket': { pfx: 'FrontReflector', suf: 'Gasket', mat: 'RightTrim_Seam', w: 0.122, c: 0.840, up: { wolf: [0.54419, 0.61488], gross: [0.54500, 0.61500] } },
  'FrontReflector_Backing': { pfx: 'FrontReflector', suf: 'Backing', mat: 'Reflector_Backing', w: 0.114, c: 0.840, up: { wolf: [0.54752, 0.61014], gross: [0.54900, 0.61100] } },
  'FrontReflector_Lens': { pfx: 'FrontReflector', suf: 'Lens', mat: 'Reflector_ClearPlastic', w: 0.114, c: 0.840, up: { wolf: [0.54645, 0.60986], gross: [0.54900, 0.61100] } },
  'FrontReflector_Prism': { pfx: 'FrontReflector', suf: 'Prism', mat: 'Reflector_ClearPlastic', w: 0.084, c: 0.840, up: { wolf: [0.55743, 0.59667], gross: [0.56100, 0.59900] } },
};
const TARGETS = [];
for (const s of ['R', 'L']) for (const key of Object.keys(PARTS)) { const p = PARTS[key]; TARGETS.push({ name: `${p.pfx}_${s}_${p.suf}`, side: s, spec: p }); }
const TNAMES = TARGETS.map((t) => t.name);
const NEW_MATS = {
  Lamp_ClearPlastic: { base: [0.597202, 0.686685, 0.658375], rough: 0.11, metal: 0, alpha: 0.46, blend: 'BLEND' },
  Reflector_ClearPlastic: { base: [0.752942, 0.822786, 0.791298], rough: 0.10, metal: 0, alpha: 0.34, blend: 'BLEND' },
  Reflector_Backing: { base: [0.791298, 0.838799, 0.814847], rough: 0.24, metal: 0.35, alpha: 1.0, blend: 'OPAQUE' },
};
const near = (a, b, eps) => typeof a === 'number' && Math.abs(a - b) <= eps;
const vecNear = (a, b, eps) => Array.isArray(a) && b.every((v, k) => near(a[k], v, eps));

async function fetchBuf(url, tries = 5) {
  let err;
  for (let i = 0; i < tries; i++) {
    try { const r = await fetch(url + (url.includes('?') ? '&' : '?') + 'v=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return Buffer.from(await r.arrayBuffer()); }
    catch (e) { err = e; await sleep(1200 * (i + 1)); }
  }
  throw err;
}

// ── 1. Remote code + assets ─────────────────────────────────────────────────
for (const rel of ['index.html', 'app.js', 'fauna.js', 'winter.js']) {
  let local = fs.readFileSync(path.join(WEB, rel), 'utf8').replace(/\r\n/g, '\n'); let rem;
  try { rem = (await fetchBuf(BASE + rel)).toString('utf8').replace(/\r\n/g, '\n'); } catch (e) { rem = ''; }
  const row = { ok: !!rem && sha(Buffer.from(rem)) === sha(Buffer.from(local)), localBytes: Buffer.byteLength(local), remoteBytes: Buffer.byteLength(rem) };
  detail['code_' + rel] = row;
  ok('live_' + rel.replace('.', '_') + '_matches_local_release', row.ok, row);
}
const assetKeys = ['livery_white.glb', 'livery_02_ochre.glb', 'livery_09_sunset.glb', 'livery_10_sail.glb', 'livery_11_fuji.glb', 'livery_12_peaks.glb',
  'gross_white.glb', 'gross_livery_02_ochre.glb', 'gross_livery_09_sunset.glb', 'gross_livery_10_sail.glb', 'gross_livery_11_fuji.glb', 'gross_livery_12_peaks.glb'];
const hashes = {};
for (const fn of assetKeys) {
  const local = fs.readFileSync(path.join(MODELS, fn)); let rem = null;
  try { rem = await fetchBuf(BASE + 'assets/models/' + fn); } catch (e) { rem = null; }
  hashes[fn] = { bytes: rem?.length || 0, sha: rem ? sha(rem) : null, ok: !!rem && sha(rem) === sha(local) };
}
ok('live_deployed_key_glbs_match_local_turn44_release', Object.values(hashes).every((h) => h.ok), hashes);
detail.hashes = hashes;

// ── 2. Runtime: all 30 variants ─────────────────────────────────────────────
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars'];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: [...ARGS, '--window-size=1280,900'], defaultViewport: { width: 1280, height: 900, deviceScaleFactor: 1 }, protocolTimeout: 420000 });
const errs = []; const rts = {};
for (const model of ['wolf', 'gross']) {
  const p = await b.newPage();
  p.on('pageerror', (e) => errs.push('PAGE ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|abacus|view.?counter|AudioContext/i.test(m.text())) errs.push('CON ' + m.text().slice(0, 160)); });
  await p.goto(`${BASE}?trailer=${model}&frontfixlive=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await p.waitForFunction(() => document.getElementById('loader')?.classList.contains('hidden'), { timeout: 300000, polling: 200 });
  await p.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' });
  await p.evaluate(() => { const F = window.__fauna; F.setAuto(false); const s = document.getElementById('spinToggle'); if (s && s.getAttribute('aria-pressed') === 'true') s.click(); });
  await sleep(600);
  const geomBad = [], matBad = [], seamBad = []; const base = {}; const rows = {};
  for (const id of IDS) {
    await p.evaluate((id) => document.querySelector(`.livery-btn[data-id="${id}"]`).click(), id);
    await p.waitForFunction((id, model, want) => { const i = window.__trailer.info(); return i.model === model && i.livery === id && i.ui.infoName === want; }, { timeout: 180000, polling: 130 }, id, model, NAMES[id]);
    await sleep(390);
    const probe = await p.evaluate((names) => {
      const T = window.__trailer;
      return { boxes: T.meshBoxes(names, true), mats: T.materialInfo(names, true), seams: T.meshBoxes(['Body_BeltSeam_FrontAndSides', 'Body_BeltSeam_Rear'], true) };
    }, TNAMES);
    if (probe.seams[FRONT_SEAM] !== undefined || probe.seams[REAR_SEAM]?.count !== 1) seamBad.push({ id, seams: probe.seams });
    for (const t of TARGETS) {
      const bx = probe.boxes[t.name]; const sign = t.side === 'R' ? 1 : -1; const wantZ = sign * t.spec.c - 0.1275; const wantUp = t.spec.up[model];
      if (!bx || bx.count !== 1) { geomBad.push({ id, name: t.name, missing: true }); continue; }
      const okGeom = near(bx.center[2], wantZ, 0.0005) && near(bx.size[2], t.spec.w, 0.0005) && near(bx.min[1], wantUp[0], 0.0008) && near(bx.max[1], wantUp[1], 0.0008);
      if (!okGeom) geomBad.push({ id, name: t.name, box: bx, want: { z: wantZ, w: t.spec.w, up: wantUp } });
      const sig = [bx.min[0], bx.max[0], bx.min[2], bx.max[2], bx.min[1], bx.max[1]];
      if (id === 'white') base[t.name] = sig; else if (!sig.every((v, k) => near(v, base[t.name][k], 0.0005))) geomBad.push({ id, name: t.name, sig, base: base[t.name] });
      const info = probe.mats[t.name]; const m = info && info.length === 1 && info[0].name === t.name ? info[0].materials : null;
      const nm = m && m.length === 1 ? m[0] : null; const expM = NEW_MATS[t.spec.mat];
      const wantTransparent = !!expM && expM.blend !== 'OPAQUE';
      const okMat = !!nm && nm.name === t.spec.mat && (!expM || (vecNear(nm.color, expM.base, 0.0015)
        && near(nm.roughness, expM.rough, 0.005) && near(nm.metalness, expM.metal, 0.001)
        && near(nm.opacity, expM.alpha, 0.0005) && nm.transparent === wantTransparent && nm.transmission === 0
        && Array.isArray(nm.emissive) && nm.emissive.every((v) => Math.abs(v) < 1e-6)));
      if (!okMat) matBad.push({ id, name: t.name, info });
    }
    rows[id] = { seams: Object.keys(probe.seams), lens: probe.boxes['FrontMarker_R_Lens'], reflector: probe.boxes['FrontReflector_R_Prism'], materials: probe.mats };
  }
  rts[model] = rows;
  ok(`live_${model}_all_15_variants_show_14_front_fixtures_at_designed_bounds`, geomBad.length === 0, geomBad.slice(0, 8));
  ok(`live_${model}_all_15_themes_keep_clear_transparent_plastics_and_opaque_reflective_backing_materials`, matBad.length === 0, matBad.slice(0, 8));
  ok(`live_${model}_all_15_variants_have_no_upper_front_side_stripe_and_keep_rear_seam`, seamBad.length === 0, seamBad.slice(0, 8));
  await p.close();
}
ok('live_front_fixtures_check_no_page_or_console_errors', errs.length === 0, errs);
detail.runtime = rts;
const report = { url: BASE, passed, failed, total: passed + failed, results, detail };
fs.writeFileSync(path.join(OUT, 'front_fixtures_live_report.json'), JSON.stringify(report, null, 2));
console.log(`FRONT_FIXTURES_LIVE_CHECK ${passed}/${passed + failed} passed; errors=${failed}`);
await b.close();
process.exit(failed ? 1 : 0);
