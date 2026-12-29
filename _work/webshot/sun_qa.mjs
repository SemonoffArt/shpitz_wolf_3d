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
  'livery_white.glb': [6159108, '0A1D4786BB575DA81897AA7357AE4AE3D93CEB17DC4AC164B60138C4BD981963'],
  'livery_01_dune.glb': [6595340, '1A170CF6056D67517925878655FFE7A4A2793355FDE2A0CBE295E0C6364630A6'],
  'livery_02_ochre.glb': [6250240, 'A08BC027CE36A41CA941AF028BBF63DA516BF8DA6E4EF6AFD4A78FB2702515F5'],
  'livery_03_clay.glb': [6262256, '23D41A08059E508A77EC215FBAA212EDF0F0A66EBA6B331C4FFB7F4A0864BB5D'],
  'livery_04_quiet.glb': [6288012, '447A22D906903C53CB3D88D8924602EA842CEF73F558479F5477BB714793159A'],
  'livery_05_sage.glb': [6260540, '5FF56C1DFB9BE7A579EF5237F0B8F01912E47520E4DEE47D524B1FE9DE2DC0A9'],
  'livery_06_terracotta.glb': [6243240, '8C73DC314FEB3F8820F9989DC31AC54321393CFBE7404088DEAFACAAEFA861AF'],
  'livery_07_slate.glb': [6259916, '86C22A7478D807661F9DD47F6FEF494E6AE05102D42CC0F258F110BCFFBC90FC'],
  'livery_08_bordeaux.glb': [6242284, '0382707D4A04083B084B5E3F7C777B337C80CD4D989B1C43ACD3D80303F348AA'],
  'livery_09_sunset.glb': [6546280, 'F21BADD782E285C2792D858E7543B434867B4272BA6C0CB837F68839728424E3'],
  'livery_10_sail.glb': [6582112, '3301748BF5810F328996AE8AF83394A6C05E2521FC78E9322EB0EF70E59416A5'],
  'livery_11_fuji.glb': [6922948, '591E426CECF08CDFD854CBF4A78DD5D9639B8B755770186FC9D232469C6739E0'],
  'livery_12_peaks.glb': [6842148, '8F51A25B7786115AAB857098E6A6C42BFFC34CF183C8983D58B104C9758E5FA0'],
  'livery_13_avant.glb': [6362820, 'FEB05DC6D4636D92ECCCCEE39484473289A816AABD85AC7D3ADE140BD99EA686'],
  'livery_14_balloons.glb': [6398020, 'E6625440A83FF7A1B7EE3F302FA2FDF8E4BD610E71530395C1EDC1585D3F2EB1'],
  'gross_white.glb': [6389732, '16E6C12368A01E59B684DC2B42D4BE1D7E6393C1D31B02940A15916DCE140F17'],
  'gross_livery_01_dune.glb': [6675432, 'E8080EBDE86E0E0A9512EAD77D930ACA6D8B0A6B75F4D697B953C0B9EBD39040'],
  'gross_livery_02_ochre.glb': [6473568, '1D11B0ABA4A384AC602AAA8F456DD05BA4B768E0058D9A35E6513F69901ACDF9'],
  'gross_livery_03_clay.glb': [6493104, 'D7F002A556A783050EA67D9A69BCF6CC9F822037BD08F021718A0272F7D14624'],
  'gross_livery_04_quiet.glb': [6522388, 'D3F673FFA37642C69C1FA514AB3790B1C1771EC0E6A66ACF41DA5B908DF44796'],
  'gross_livery_05_sage.glb': [6492508, '8711ED246C33A9C045FA8F66B1B06665191A2989DB37DBF23AEDD36BF68223ED'],
  'gross_livery_06_terracotta.glb': [6466352, '17D5FDD332C0F7B301965986B7AC989922683EFB1809D46AAB30A30BDF04E57B'],
  'gross_livery_07_slate.glb': [6492540, '2B39B38C9C59EB8F925D3203351F9DBCA2D43F3945C6CF235A96E9BE80781B3E'],
  'gross_livery_08_bordeaux.glb': [6466308, '9AD402665D6DB30F6AAF4BF17A91DFAD148C7EE01337186A2B3B793D9CD402A4'],
  'gross_livery_09_sunset.glb': [6690724, '12DDA63F2D97FD0CCCE6B8987CF3D6C49C1F14DFC4ECE9BA241C58FD79694D1B'],
  'gross_livery_10_sail.glb': [6740764, '92DAEBF4A00EFAF706D6AA773037CD13C756EED46C356DC8FA5DCE434C07F89E'],
  'gross_livery_11_fuji.glb': [7070344, '0AFD15E5D58472A862A42D97B13E9CDB62B31E8A77146A98F5474AEB1BAF75AF'],
  'gross_livery_12_peaks.glb': [6926080, '26E5A79ECEC531173A32D357CEF851F2915152B552896D0E76D2D16117A5A599'],
  'gross_livery_13_avant.glb': [6571656, 'E0CDCEC1E51842A52D0402EC7406340041433CCCE22413729B1439200CA541A8'],
  'gross_livery_14_balloons.glb': [6621652, 'A3BF41EAA3D5AF2BABD5438FF6345B74A0DF1FF2C3AA82E028C1F4B156E9AD6E'],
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
