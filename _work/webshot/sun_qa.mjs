// QA for removal of the sun discs in themes 02..08 + Dune rear sun removed (WOLF + GROSS)
// Run: node _work/webshot/sun_qa.mjs   (local :8765)
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const MODELS = path.join(ROOT, 'deliverables', 'web', 'assets', 'models');
const OUT = 'D:/7Art/shptz/_work/test_shape';
const SHOT = 'D:/7Art/shptz/_work/gross_refs/sun36';
fs.mkdirSync(SHOT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let passed = 0, failed = 0; const results = [];
function ok(name, cond, detail) { if (cond) passed++; else failed++; results.push({ name, ok: !!cond, detail }); console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : ' ' + JSON.stringify(detail).slice(0, 1400))); }

const THEMES = [
  ['02_ochre', 'Ochre', '«Охра»', 'Ochre Line'],
  ['03_clay', 'Clay', '«Глина»', 'Clay Two-Tone'],
  ['04_quiet', 'Quiet', '«Тихий тауп»', 'Quiet Taupe'],
  ['05_sage', 'Sage', '«Шалфей»', 'Sage & Oat'],
  ['06_terracotta', 'Terracotta', '«Терракота»', 'Terracotta · тёплый монохром'],
  ['07_slate', 'Slate', '«Сланец»', 'Mist & Slate'],
  ['08_bordeaux', 'Bordeaux', '«Бордо»', 'Bordeaux & Brass'],
];
const KEEP_FAMILIES = { Ochre: ['Band', 'Pin'], Clay: ['Pin', 'Hair'], Quiet: ['Pin', 'Hair'], Sage: ['Band', 'Hair'], Terracotta: ['Band', 'Hair'], Slate: ['Band', 'Hair'], Bordeaux: ['Band', 'Hair'] };
const WEB = {
  'livery_white.glb': [6140768, '74D83C30691B5833B836D1F68A766EF63EB13F99A19CB521EF2AFBD9B6BFF626'],
  'livery_01_dune.glb': [6577004, '4D30BDE1EE55E7403F021B914C2C90EFDC9440EC91BC36D1250D708D5959A058'],
  'livery_02_ochre.glb': [6231900, '4ABB18C3C474EEDE1B57E1ACF0B48B604335CA4195A5A3C27E07587FC1B31B57'],
  'livery_03_clay.glb': [6243916, 'F18FA1A0C3775A5638C9DDA18681D330FBBF339ABC62E0505A1E616771B7E5AC'],
  'livery_04_quiet.glb': [6269676, '098C02EBBD45079618A854B9E96711E1D13B76E6E2963F138AFC806CC9AE1455'],
  'livery_05_sage.glb': [6242204, '2A8B8775A3964FDB04546BEBCD795AF7A89032E2D475EEB22EF236B04404DD3A'],
  'livery_06_terracotta.glb': [6224904, '911DA22B5282CC874E477A5026A63081C552B1BA846EA446AF7E2CBE07E04FDD'],
  'livery_07_slate.glb': [6241576, '65BDB43F53483371E9AEABE91EBD5575365F53C09603B7203657EA785F75ECBC'],
  'livery_08_bordeaux.glb': [6223948, 'A7B4759A88A3C531557038D2F99CCD536CD5E56EB684249F603C6E3D5AFC25CC'],
  'livery_09_sunset.glb': [6527940, '5D5A53CA6A1CD2397CB669857D1926CAE54CB4319450AB0B38B2F32411065139'],
  'livery_10_sail.glb': [6563776, '26D326E52AF92D3164057503C3273E2C9A668BB2CA25E9B3B9CE80164540AA8B'],
  'livery_11_fuji.glb': [6904616, '0690F505852B298C16BFBBFB4C6756F4519F553BA2450F4A99CE6D20D795915D'],
  'livery_12_peaks.glb': [6823812, '7E214D2B6832434B3A099FD839D1963D587B0F9A22BC63FEB5012819681D1E1C'],
  'livery_13_avant.glb': [6344480, 'DFD70DE6F8EA334D6A49D37FDF02FB42D5B62D0BF46BA146BB0CE09028D4EFEE'],
  'livery_14_balloons.glb': [6379684, '1FC78888B9513CC86A26091D5EE4E78FBDF66C67630A3CA454A8494F2234B374'],
  'gross_white.glb': [6426620, 'CD770326C6AF85C3A184A94DF665B6789632BF4295A21AC09C7AC7E46DC1E3E6'],
  'gross_livery_01_dune.glb': [6712320, 'F3912B2B94EB161FF4FEF0E13C6BBC448341C2ACDF76084E04E0AB9FE1D1F315'],
  'gross_livery_02_ochre.glb': [6510456, 'E8FEDA7BCC0BC353E564A9626606DA54D49258F454238F4A7D59A3A573AEAC29'],
  'gross_livery_03_clay.glb': [6529992, 'E2E773A948015D596ED6D837BA2965E7060D2939EAD808CF1B3C16221CC11A16'],
  'gross_livery_04_quiet.glb': [6559276, 'C5590AE2BFD635E41425DEA56E5BD7AEE07CB146E56CCB1CCEE266110045723D'],
  'gross_livery_05_sage.glb': [6529400, '2366722177081581928A7A305F267DBA3F1E25D02391AC0EAAB2B37A94471C77'],
  'gross_livery_06_terracotta.glb': [6503244, 'ED51371BD726BA31161399AE8F7C50B135BD28050A8B0E12D935B77613BC8246'],
  'gross_livery_07_slate.glb': [6529428, 'ACF0DFAD2193AC2B0A340668EA0154D81E633DDA865150F84BCEED890D6BE314'],
  'gross_livery_08_bordeaux.glb': [6503200, 'C16DF2BE4C21C5020B469A15F209ECDE2F5731AB8197F8197B57C89514FD7EC0'],
  'gross_livery_09_sunset.glb': [6727612, 'C1B1C74435738576C1F97C26E6025474EF52D3106AEEA41F6A705255B154FFA4'],
  'gross_livery_10_sail.glb': [6777652, '58DEFF664A12129FE90A34C7ADD59B667693BD714C31AD08BDD6CE3CFEFA0640'],
  'gross_livery_11_fuji.glb': [7107236, 'B90F8876C64E6823512B4252873E4BDEC0741F302394C3205EBA8E8299613A21'],
  'gross_livery_12_peaks.glb': [6962968, '4FCB795E04C40C4E274B6B3B9DD23B90997F66997DBEB76EB0B1ACAD4680C2D0'],
  'gross_livery_13_avant.glb': [6608544, '5F6875C9E2414EC298C9E13E23363488DDF7B88EFC2D5AF453239EB7C2631C33'],
  'gross_livery_14_balloons.glb': [6658544, 'CD62743F6CF116D337277BF877B771FB429ED36C292C4CD3B3224E3B1BF7A769'],
};
function glbNodes(file) {
  const buf = fs.readFileSync(file);
  const len = buf.readUInt32LE(12);
  const j = JSON.parse(buf.subarray(20, 20 + len).toString('utf8'));
  return (j.nodes || []).map((n) => n.name || '');
}
function sha(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').toUpperCase(); }

// ── 1. Static GLB checks ────────────────────────────────────────────────────
let glbOk = true; const glbDetail = {};
for (const [key, art] of THEMES) {
  for (const pref of ['', 'gross_']) {
    const fn = `${pref}livery_${key}.glb`; const file = path.join(MODELS, fn);
    const nodes = glbNodes(file); const lv = nodes.filter((n) => n.startsWith('Livery_'));
    const suns = lv.filter((n) => /Sun/i.test(n));
    const hasFamilies = KEEP_FAMILIES[art].every((fam) => lv.filter((n) => n.startsWith(`Livery_${art}_${fam}_`)).length >= 1);
    const ex = WEB[fn]; const st = fs.statSync(file);
    glbDetail[fn] = { livery: lv.length, suns, size: st.size, sha: sha(file) };
    if (lv.length !== 10 || suns.length !== 0 || !hasFamilies || !ex || st.size !== ex[0] || sha(file) !== ex[1]) glbOk = false;
  }
}
ok('seven_themes_x_two_models_have_no_sun_nodes_and_keep_stripes', glbOk, glbDetail);
let duneOk = true; const duneDetail = {};
for (const pref of ['', 'gross_']) {
  const fn = `${pref}livery_01_dune.glb`; const file = path.join(MODELS, fn); const lv = glbNodes(file).filter((n) => n.startsWith('Livery_'));
  const suns = lv.filter((n) => /Sun/i.test(n)); const ex = WEB[fn]; const st = fs.statSync(file);
  duneDetail[fn] = { livery: lv.length, suns, size: st.size };
  if (lv.length !== 15 || suns.length !== 3 || suns.includes('Livery_Dune_Sun_Rear') || !['Livery_Dune_Sun_Front', 'Livery_Dune_Sun_L', 'Livery_Dune_Sun_R'].every((n) => suns.includes(n)) || !ex || st.size !== ex[0] || sha(file) !== ex[1]) duneOk = false;
}
ok('dune_keeps_three_sun_discs_and_no_rear_sun_on_both_models', duneOk, duneDetail);
let hashOk = true; const badHash = [];
for (const [fn, [sz, h]] of Object.entries(WEB)) {
  const f = path.join(MODELS, fn); if (!fs.existsSync(f) || fs.statSync(f).size !== sz || sha(f) !== h) { hashOk = false; badHash.push(fn); }
}
ok('thirty_glbs_match_release_sizes_and_hashes_after_sun_and_rack_edits', hashOk && Object.keys(WEB).length === 30 && fs.readdirSync(MODELS).filter((f) => f.endsWith('.glb')).length === 30, { bad: badHash, total: Object.keys(WEB).length });

// ── 2. Static text checks in app catalog + art sources ─────────────────────
const app = fs.readFileSync(path.join(ROOT, 'deliverables', 'web', 'app.js'), 'utf8');
let catOk = true; const catDetail = {};
for (const [key, art, name, sub] of THEMES) {
  const m = app.match(new RegExp(`id: '${key}'[\\s\\S]*?\\n  \\},`));
  const block = m ? m[0] : '';
  const bad = /солн|sun/i.test(block);
  const subOk = key === '06_terracotta' ? block.includes("sub: 'Terracotta · тёплый монохром'") : true;
  catDetail[key] = { hasBlock: !!m, sunWords: bad, subOk, desc: (block.match(/desc: '([^']+)'/) || [])[1]?.slice(0, 180) };
  if (!m || bad || !subOk) catOk = false;
}
ok('catalog_descriptions_for_seven_themes_no_longer_promise_suns', catOk, catDetail);
const appDune = (app.match(/id: '01_dune'[\s\S]*?\n  \},/) || [''])[0];
const appPosters = (app.match(/id: '09_sunset'[\s\S]*?id: '14_balloons'[\s\S]*?\n  \},/) || [''])[0];
ok('catalog_keeps_sun_text_for_dune_and_poster_themes', /солн/.test(appDune) && /солн/.test(appPosters) && app.includes("sub: 'Terracotta · тёплый монохром'") && !app.includes('Terracotta Sun'), { duneSun: /солн/.test(appDune), postersSun: /солн/.test(appPosters) });
for (const rel of ['_work/tools/render_liveries.py', '_work/gross_build/gross_liveries.py']) {
  const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const themeText = src.slice(src.indexOf('key="02_ochre"'), src.indexOf('POSTER_SCHEMES'));
  const commented = src.replace(/#[^\n]*/g, '');
  const calls = [...commented.matchAll(/Livery_(\w+?)_Sun_/g)].map((m) => m[1]).filter((x) => !['Dune'].includes(x));
  ok(`art_source_${path.basename(rel)}_drops_7_theme_sun_calls`, calls.length === 0 && /Livery_Dune_Sun_/.test(src) && !/солн/i.test(themeText) && !/Terracotta Sun/.test(themeText), { calls: [...new Set(calls)], dune: /Livery_Dune_Sun_/.test(src), sunWords: (themeText.match(/[^\n]*солн[^\n]*/gi) || []).slice(0, 3) });
}

// ── 3. Browser: load every affected theme on WOLF and GROSS ────────────────
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars'];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: [...ARGS, '--window-size=1440,900'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 }, protocolTimeout: 300000 });
const p = await b.newPage(); const errs = [];
p.on('pageerror', (e) => errs.push('PAGE ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|abacus|view.?counter|AudioContext/i.test(m.text())) errs.push('CON ' + m.text().slice(0, 160)); });
try {
  await p.goto('http://127.0.0.1:8765/?sunqa=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => document.getElementById('loader')?.classList.contains('hidden'), { timeout: 240000, polling: 200 });
  await p.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' });
  await p.evaluate(() => { window.__fauna.setAuto(false); const s = document.getElementById('spinToggle'); if (s && s.getAttribute('aria-pressed') === 'true') s.click(); });
  await sleep(500);
  const sel = async (model, id, infoName, art) => {
    if (model === 'gross' && (await p.evaluate(() => window.__trailer.info().model)) !== 'gross') {
      await p.evaluate(() => document.getElementById('modelGross').click());
      await p.waitForFunction(() => { const i = window.__trailer.info(); return i.model === 'gross' && !!i.wrapperName; }, { timeout: 90000, polling: 120 });
      await sleep(350);
    }
    await p.evaluate((id) => document.querySelector(`.livery-btn[data-id="${id}"]`).click(), id);
    await p.waitForFunction((id, model, name) => { const i = window.__trailer.info(); return i.model === model && i.livery === id && i.wrapperName === 'Vehicle_' + model + '_' + id && i.ui.infoName === name; }, { timeout: 90000, polling: 100 }, id, model, infoName);
    await sleep(320);
    return p.evaluate((art) => {
      const T = window.__trailer, i = T.info();
      const sun = T.meshBoxes([`Livery_${art}_Sun_`]);
      const ex = T.meshBoxes([`Livery_${art}_Sun_Rear`, `Livery_${art}_Sun_Front`, `Livery_${art}_Sun_R`, `Livery_${art}_Sun_L`], true);
      return { model: i.model, livery: i.livery, wrapper: i.wrapperName, infoName: i.ui.infoName, desc: document.getElementById('infoDesc')?.textContent || '', note: document.getElementById('infoNote')?.textContent || '', sunCount: Object.values(sun).reduce((n, v) => n + v.count, 0), sunKeys: Object.keys(sun), sunExact: Object.fromEntries(Object.entries(ex).map(([k, v]) => [k, v.count])) };
    }, art);
  };
  let wolfOk = true; const wolfRows = {};
  for (const [key, art, name, sub] of THEMES) {
    const r = await sel('wolf', key, name, art);
    const rowOk = r.model === 'wolf' && r.livery === key && r.sunCount === 0 && r.sunKeys.length === 0 && !/солн/i.test(r.desc + ' ' + r.note);
    wolfRows[key] = { sunCount: r.sunCount, infoName: r.infoName, desc: r.desc.slice(0, 110) };
    if (!rowOk) wolfOk = false;
    if (key === '02_ochre' || key === '06_terracotta') {
      await p.evaluate(() => window.__fauna.hold(true));
      await p.evaluate(() => { window.__fauna.setOrbit(0.68, 1.36, 9.55, 0, 1.05, 0); window.__fauna.settleView(); });
      await sleep(260); await p.screenshot({ path: `${SHOT}/wolf_${key}.png` });
      await p.evaluate(() => window.__fauna.hold(false)); await sleep(120);
    }
  }
  ok('browser_wolf_seven_themes_have_zero_sun_meshes_and_clean_descriptions', wolfOk, wolfRows);
  // Dune control on WOLF
  const dW = await sel('wolf', '01_dune', '«Дюна»', 'Dune');
  ok('browser_wolf_dune_renders_three_suns_and_no_rear_sun', dW.sunCount === 3 && !('Livery_Dune_Sun_Rear' in dW.sunExact) && ['Livery_Dune_Sun_Front', 'Livery_Dune_Sun_L', 'Livery_Dune_Sun_R'].every((n) => dW.sunExact[n] === 1), dW);
  // GROSS: click modelGross while currently Dune → preserve Dune then iterate 7
  let grossOk = true; const grossRows = {};
  for (const [key, art, name, sub] of THEMES) {
    const r = await sel('gross', key, name, art);
    const rowOk = r.model === 'gross' && r.livery === key && r.sunCount === 0 && r.sunKeys.length === 0 && !/солн/i.test(r.desc + ' ' + r.note);
    grossRows[key] = { sunCount: r.sunCount, infoName: r.infoName, desc: r.desc.slice(0, 110) };
    if (!rowOk) grossOk = false;
    if (key === '06_terracotta' || key === '07_slate') {
      await p.evaluate(() => window.__fauna.hold(true));
      await p.evaluate(() => { window.__fauna.setOrbit(0.68, 1.36, 9.55, 0, 1.05, 0); window.__fauna.settleView(); });
      await sleep(260); await p.screenshot({ path: `${SHOT}/gross_${key}.png` });
      await p.evaluate(() => window.__fauna.hold(false)); await sleep(120);
    }
  }
  ok('browser_gross_seven_themes_have_zero_sun_meshes_and_clean_descriptions', grossOk, grossRows);
  const dG = await sel('gross', '01_dune', '«Дюна»', 'Dune');
  ok('browser_gross_dune_renders_three_suns_and_no_rear_sun', dG.sunCount === 3 && !('Livery_Dune_Sun_Rear' in dG.sunExact) && ['Livery_Dune_Sun_Front', 'Livery_Dune_Sun_L', 'Livery_Dune_Sun_R'].every((n) => dG.sunExact[n] === 1), dG);
  ok('browser_sun_qa_no_page_or_console_errors', errs.length === 0, errs);
} catch (e) { failed++; results.push({ name: 'BROWSER_EXCEPTION', ok: false, detail: String(e && e.stack || e) }); console.log('FAIL BROWSER_EXCEPTION ' + String(e && e.stack || e)); }
await b.close();
fs.writeFileSync(OUT + '/sun_qa_report.json', JSON.stringify({ passed, failed, results }, null, 2));
console.log(`\nSUN_QA ${passed}/${passed + failed} passed; errors=${failed}`);
process.exit(failed ? 1 : 0);
