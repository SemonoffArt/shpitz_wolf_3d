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
  'livery_white.glb': [6106384, '3EE63739DF495E120CAA6D2D7BC556695DED0289FFAD73EA53CC0DC792E74377'],
  'livery_01_dune.glb': [6542620, '9F795B78F1275DE98B0B105A260B2F850F42FC53FA1AEC52F93B8AEFE5AB2316'],
  'livery_02_ochre.glb': [6197516, '7ED33B3CED7B61ED8B2FB751719535EFD14F3E2F5601D4D795E2BC84BA1049D4'],
  'livery_03_clay.glb': [6209532, '943795EEAD623ACBAA61168B9398F57E4DCF4437A0ED4B04ABA2D2CBED4F7A65'],
  'livery_04_quiet.glb': [6235288, '627B4673B1752565D26EBBE83CB6CD892E25124219D66A07B193C9C216741351'],
  'livery_05_sage.glb': [6207820, 'DDE3CE4F2B5342B6073F0FE8899EDECC52568079C46A77E2428636D8E55B139F'],
  'livery_06_terracotta.glb': [6190520, '062C2E7EA4BD43E370B3C6EBA61C8D3925D2682549E741E6376AE06A443171BF'],
  'livery_07_slate.glb': [6207192, 'B2A85CCF046A488D957221F345E9DFE275DA6DED3F607A30A8366978E3F8BEA6'],
  'livery_08_bordeaux.glb': [6189564, '712B1296B0DD2FD17668B99BBEE682D45F0A80F384901CD23474756421DD492C'],
  'livery_09_sunset.glb': [6493556, 'F2AF699B80CE42E46159BD8415EB4132BCB3D3F4456E4550F01271F029D59383'],
  'livery_10_sail.glb': [6529388, '8E1712CB1B8CFEFD853516B0C7DA76875128131A60693A47FE9FC7B1D8997351'],
  'livery_11_fuji.glb': [6870228, '20E24863A5DD3FDED8DCE76B627B670D2552011BE3B26D07482716D4E0AD3F0B'],
  'livery_12_peaks.glb': [6789428, '80D674FE23C65BFD005A75E44B45CD47ABB0B4EDB1FE4C9F423F221C0376832B'],
  'livery_13_avant.glb': [6310092, '997E7D99DA42FFF05690D8419184A06C3B8C9B8CA2E263E5CA06799D5FCE7F4A'],
  'livery_14_balloons.glb': [6345296, '0A93F14B69C6D3FAA2E3005C1C315A2805047DDECD12D53009B984CDEA01ECB4'],
  'gross_white.glb': [6389144, '9D6C2005E11D644CDF2F61B63DD4464BD98071E1AA64B52A59A4E4B14F21E5B3'],
  'gross_livery_01_dune.glb': [6674848, '113C52235F17ABC1C44C9E318D7F1101A170C8096BFC95E9AF872F1C03DC9C4F'],
  'gross_livery_02_ochre.glb': [6472984, '37F088D4A1FDD035CA94BD3B8E36F4697917262578E72FE7DB2C24EFB287178D'],
  'gross_livery_03_clay.glb': [6492520, 'CD82C1127509F6C15D8F2F10FA7E7941D58C237E74ABF7D3A8BF9AEF1329585B'],
  'gross_livery_04_quiet.glb': [6521804, 'D4A90144C52BCAE0A2306213381FDF1275CE2A224ED6F31D6A687A2FB6263C13'],
  'gross_livery_05_sage.glb': [6491924, '4ADDDA13DEC2C8A29813562E9CD17D74D50C5771F5B1335A24826D8134EE532C'],
  'gross_livery_06_terracotta.glb': [6465768, 'BAEA5155D4DEDBBEBBE4F8C8F3F32397916BEC3BE646B53BFAA39D1A62111A4E'],
  'gross_livery_07_slate.glb': [6491952, '8B2CE847833000B130CEC6C7E0DF71F88786120A2EDAB30DB65CB9D2FCC266DC'],
  'gross_livery_08_bordeaux.glb': [6465724, '42730BE412F8E70252C694013EE9B779DE6DE35607EE51A6B7ADC8CCB49EA6F7'],
  'gross_livery_09_sunset.glb': [6690140, '34FAC0B36B27710E1AD32FAB1AD085D3811A0422FDF85E58D122F82182BCC216'],
  'gross_livery_10_sail.glb': [6740176, '9E023714D53B82ABBF857D05DB8FEE5CB6F3A94E8B5D94B5E0F39BF40E6643BA'],
  'gross_livery_11_fuji.glb': [7069760, '6F96EC551597EEC91ED8DC58663C037BD53B9AC35EFE3A5A33B087C6D1B630B1'],
  'gross_livery_12_peaks.glb': [6925492, 'C8CD1B29D31D03932EC6638E07298CD7E5CC52597D1A9F8F1B78A1712F82DF09'],
  'gross_livery_13_avant.glb': [6571072, 'D6538FA623DD863CDBD7840F8F5BEA2E2804E4DCD966136ADE1EB694A57D7A1D'],
  'gross_livery_14_balloons.glb': [6621068, 'FF464752B24396F01BEF01D4FE66B280A36363EDA4DCB074479064551900AE84'],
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
