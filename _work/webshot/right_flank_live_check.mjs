// Live verification of turn-45 right-flank changes on GitHub Pages:
//   - remote code matches the release; key GLBs match local byte-for-byte;
//   - all 15 themes on WOLF + GROSS show the lowered/left-shifted porch lamp,
//     raised round vent and raised door pull; WOLF hatch is 530 mm wide with
//     louver centred and wall bar at z=1.185; GROSS still has no right hatch.
// Run after the Pages workflow for the turn-45 code commit is green:
//   node _work/webshot/right_flank_live_check.mjs
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const MODELS = path.join(ROOT, 'deliverables', 'web', 'assets', 'models');
const WEB = path.join(ROOT, 'deliverables', 'web');
const BASE = 'https://semonoffart.github.io/shpitz_wolf_3d/';
const OUT = 'D:/7Art/shptz/_work/theme45/live'; fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let passed = 0, failed = 0; const results = []; const detail = {};
function ok(name, cond, d) { if (cond) passed++; else failed++; results.push({ name, ok: !!cond, detail: d }); console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : ' ' + JSON.stringify(d).slice(0, 2000))); }
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex').toUpperCase();
const IDS = ['white', '01_dune', '02_ochre', '03_clay', '04_quiet', '05_sage', '06_terracotta', '07_slate', '08_bordeaux', '09_sunset', '10_sail', '11_fuji', '12_peaks', '13_avant', '14_balloons'];
const near = (a, b, eps) => typeof a === 'number' && Math.abs(a - b) <= eps;
const PORCH = ['PorchLight_Housing', 'PorchLight_LED_1', 'PorchLight_LED_2', 'PorchLight_LED_3', 'PorchLight_LED_4', 'PorchLight_LED_5'];
const VENT = ['Vent_RightFront_Bezel', 'Vent_RightFront_Backing', 'Vent_RightFront_Slat_1', 'Vent_RightFront_Slat_2', 'Vent_RightFront_Slat_3', 'Vent_RightFront_Slat_4', 'Vent_RightFront_Slat_5'];
const PULL = ['EntryDoor_SilverPull', 'EntryDoor_PullStandoff_L', 'EntryDoor_PullStandoff_R'];
const HATCH = ['Hatch_RightUtility_Gasket', 'Hatch_RightUtility_OuterLip', 'Hatch_RightUtility_ShadowGap', 'Hatch_RightUtility_Leaf',
  'Hatch_RightUtility_Lock_Ring', 'Hatch_RightUtility_Lock_KeyCylinder', 'Hatch_RightUtility_Lock_KeySlot',
  'Hatch_RightUtility_Louver_Frame', ...Array.from({ length: 5 }, (_, i) => `Hatch_RightUtility_Louver_Slot_${i + 1}`),
  'Hatch_RightUtility_Latch', 'Hatch_RightUtility_LatchStandoff_L', 'Hatch_RightUtility_LatchStandoff_R',
  'Hatch_RightUtility_Hinge_1', 'Hatch_RightUtility_Hinge_2'];
const ALL = [...PORCH, ...VENT, ...PULL, ...HATCH];
function union(boxes, names) {
  const bs = names.map((n) => boxes[n]); if (bs.some((b) => !b)) return null;
  const min = [0, 1, 2].map((k) => Math.min(...bs.map((b) => b.min[k])));
  const max = [0, 1, 2].map((k) => Math.max(...bs.map((b) => b.max[k])));
  return { min, max, size: max.map((v, k) => v - min[k]), center: max.map((v, k) => (v + min[k]) / 2) };
}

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
const assetKeys = ['livery_white.glb', 'livery_04_quiet.glb', 'livery_09_sunset.glb', 'livery_11_fuji.glb', 'livery_12_peaks.glb',
  'gross_white.glb', 'gross_livery_04_quiet.glb', 'gross_livery_09_sunset.glb', 'gross_livery_11_fuji.glb', 'gross_livery_12_peaks.glb'];
const hashes = {};
for (const fn of assetKeys) {
  const local = fs.readFileSync(path.join(MODELS, fn)); let rem = null;
  try { rem = await fetchBuf(BASE + 'assets/models/' + fn); } catch (e) { rem = null; }
  hashes[fn] = { bytes: rem?.length || 0, sha: rem ? sha(rem) : null, ok: !!rem && sha(rem) === sha(local) };
}
ok('live_deployed_key_glbs_match_local_turn45_release', Object.values(hashes).every((h) => h.ok), hashes);
detail.hashes = hashes;

// ── 2. Runtime: all 30 variants ─────────────────────────────────────────────
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars'];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: [...ARGS, '--window-size=1280,900'], defaultViewport: { width: 1280, height: 900, deviceScaleFactor: 1 }, protocolTimeout: 420000 });
const errs = [];
for (const model of ['wolf', 'gross']) {
  const p = await b.newPage();
  p.on('pageerror', (e) => errs.push('PAGE ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|abacus|view.?counter|AudioContext/i.test(m.text())) errs.push('CON ' + m.text().slice(0, 160)); });
  await p.goto(`${BASE}?trailer=${model}&rflive=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await p.waitForFunction(() => document.getElementById('loader')?.classList.contains('hidden'), { timeout: 300000, polling: 200 });
  await p.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' });
  await p.evaluate(() => { const F = window.__fauna; F.setAuto(false); const s = document.getElementById('spinToggle'); if (s && s.getAttribute('aria-pressed') === 'true') s.click(); });
  await sleep(600);
  const rows = {}; const badShared = [], badHatch = [], badGross = [], badVary = []; const base = {};
  for (const id of IDS) {
    await p.evaluate((id) => document.querySelector(`.livery-btn[data-id="${id}"]`).click(), id);
    await p.waitForFunction((id, model) => { const i = window.__trailer.info(); return i.model === model && i.livery === id; }, { timeout: 180000, polling: 130 }, id, model);
    await sleep(380);
    const boxes = await p.evaluate((names) => window.__trailer.meshBoxes(names, true), [...ALL, 'FoldingTable_Frame']);
    // meshBoxes is wrapper-local: recover world x with the static table-frame anchor
    const fx = boxes.FoldingTable_Frame?.min?.[0];
    const xoff = typeof fx === 'number' ? fx - 0.215 : 0;
    for (const k of Object.keys(boxes)) {
      const bx = boxes[k];
      if (bx && Array.isArray(bx.min)) { bx.min[0] -= xoff; bx.max[0] -= xoff; bx.center[0] -= xoff; }
    }
    const pb = union(boxes, PORCH), vb = union(boxes, VENT), db = union(boxes, PULL);
    const sharedGood = !!pb && !!vb && !!db
      && near(pb.center[0], 1.550, 0.002) && near(pb.center[1], 2.215, 0.002) && near(pb.size[0], 0.235, 0.003) && near(pb.size[1], 0.050, 0.003)
      && near(vb.center[0], 2.565, 0.003) && near(vb.center[1], 1.740, 0.003) && near(vb.size[0], 0.086, 0.003) && near(vb.size[1], 0.086, 0.003)
      && near(db.center[0], 2.233, 0.002) && near(db.center[1], 1.185, 0.002) && near(db.size[0], 0.082, 0.003) && near(db.size[1], 0.014, 0.003);
    if (!sharedGood) badShared.push({ id, porch: pb, vent: vb, pull: db });
    const sig = JSON.stringify([pb && pb.center, pb && pb.size, vb && vb.center, vb && vb.size, db && db.center, db && db.size]);
    if (!base.shared) base.shared = sig; else if (sig !== base.shared) { badVary.push({ id, kind: 'shared', sig, base: base.shared }); badShared.push({ id, vary: true }); }
    const row = { porch: pb && [pb.center, pb.size], vent: vb && [vb.center, vb.size], pull: db && [db.center, db.size] };
    if (model === 'wolf') {
      const gasket = boxes.Hatch_RightUtility_Gasket, frame = boxes.Hatch_RightUtility_Louver_Frame, bar = boxes.Hatch_RightUtility_Latch;
      const louver = union(boxes, HATCH.filter((n) => n.startsWith('Hatch_RightUtility_Louver_')));
      const st = union(boxes, ['Hatch_RightUtility_LatchStandoff_L', 'Hatch_RightUtility_LatchStandoff_R']);
      const lock = boxes.Hatch_RightUtility_Lock_Ring;
      const hinge1 = boxes.Hatch_RightUtility_Hinge_1, hinge2 = boxes.Hatch_RightUtility_Hinge_2;
      const hgood = !!gasket && !!frame && !!bar && !!louver && !!st && !!lock
        && near(gasket.min[0], 2.410, 0.002) && near(gasket.max[0], 2.940, 0.002) && near(gasket.size[0], 0.530, 0.002)
        && near(gasket.min[1], 0.585, 0.002) && near(gasket.max[1], 1.135, 0.002)
        && near(louver.center[0], 2.675, 0.002) && near(louver.center[1], 0.714, 0.002) && near(louver.size[0], 0.078, 0.003)
        && near(bar.center[0], 2.451, 0.002) && near(bar.center[1], 1.185, 0.002) && near(bar.size[0], 0.075, 0.003)
        && near(st.center[0], 2.451, 0.002) && near(st.center[1], 1.185, 0.002)
        && near(lock.center[0], 2.514, 0.002)
        && near((hinge1.center[0] + hinge2.center[0]) / 2, 2.920, 0.002)
        && near((db.center[0] + bar.center[0]) / 2, 2.342, 0.002)
        && near(bar.min[1], 1.178, 0.002) && near(bar.max[1], 1.192, 0.002);
      if (!hgood) badHatch.push({ id, gasket, louver, bar, standoffs: st, lock, hinges: [hinge1?.center, hinge2?.center] });
      const hsig = JSON.stringify([gasket && gasket.min, gasket && gasket.max, bar && bar.center, louver && louver.center]);
      if (!base.hatch) base.hatch = hsig; else if (hsig !== base.hatch) { badVary.push({ id, kind: 'hatch', hsig, base: base.hatch }); badHatch.push({ id, vary: true }); }
      row.hatch = { gasket: gasket && [gasket.min, gasket.max], louver: louver && [louver.center, louver.size], bar: bar && [bar.center, bar.size], standoffs: st && [st.center, st.size], lock: lock && lock.center };
    } else if (Object.keys(boxes).some((n) => n.startsWith('Hatch_RightUtility_'))) {
      badGross.push({ id, hatch: Object.keys(boxes).filter((n) => n.startsWith('Hatch_RightUtility_')) });
    }
    rows[id] = row;
  }
  detail[model] = rows;
  ok(`live_${model}_all_15_variants_show_lamp_x1550_z2215_vent_z1740_and_door_pull_z1185`, badShared.length === 0, badShared);
  ok(`live_${model}_shared_part_bounds_identical_across_all_15_variants`, badVary.filter((x) => x.kind === 'shared').length === 0, badVary.filter((x) => x.kind === 'shared'));
  if (model === 'wolf') {
    ok('live_wolf_all_15_themes_show_530mm_hatch_centred_louver_wall_bar_x2451_z1185_and_symmetry', badHatch.length === 0, badHatch);
    ok('live_wolf_hatch_bounds_identical_across_all_15_themes', badVary.filter((x) => x.kind === 'hatch').length === 0, badVary.filter((x) => x.kind === 'hatch'));
  } else {
    ok('live_gross_all_15_variants_still_have_no_right_utility_hatch', badGross.length === 0, badGross);
  }
  await p.close();
}
ok('live_right_flank_turn45_check_no_page_or_console_errors', errs.length === 0, errs);

const report = { url: BASE, passed, failed, total: passed + failed, results, detail };
fs.writeFileSync(path.join(OUT, 'right_flank_live_report.json'), JSON.stringify(report, null, 2));
console.log(`RIGHT_FLANK_LIVE_CHECK ${passed}/${passed + failed} passed; errors=${failed}`);
await b.close();
process.exit(failed ? 1 : 0);
