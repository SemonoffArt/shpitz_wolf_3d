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
  'livery_white.glb': [6140812, 'E93C13DFF3FDA0563371151A33B49195FCC77E3FF51CB867756365203B002789'],
  'livery_01_dune.glb': [6577048, '10CBC2B6D8744C6864DCC98BA88E70347AC21C1020B377F306CD6FAF1E4B5B57'],
  'livery_02_ochre.glb': [6231944, '911FDD435346BB39098BF10FB05F93394F483C2CFB82FB5211709119F01518BC'],
  'livery_03_clay.glb': [6243960, '56B02D1246202227C351AF7C1807414F2B0982E78965C4CBCF3CA243A21912F7'],
  'livery_04_quiet.glb': [6269720, '6655C2A843DDE1E17F3909F8A3D2100224DD2F40D9604AA07C2C0CFA033C5D25'],
  'livery_05_sage.glb': [6242248, '5422D174E5DCF17486B49A50D030F367348E22610E35E24C400B9DB6CC851409'],
  'livery_06_terracotta.glb': [6224948, '7903AB6E157C575A6D04D12DC863B616D361F333FA274F4B010FF8570CB7E723'],
  'livery_07_slate.glb': [6241620, '8DD2AC82278E759391DDEB923DF9D79381851C276BC28F3C5D56D15F5767C02E'],
  'livery_08_bordeaux.glb': [6223992, '623F5190910622B2CC96BC81C3CAF61688E4E90080FFFA6CED7D218C76D8BF0C'],
  'livery_09_sunset.glb': [6527984, '6FD0337A4AA7E0BF936E4E936FB08D22620D313399E0C5939F0DD901849A8D94'],
  'livery_10_sail.glb': [6563820, 'ABB3454C2BB6B8B581A876785CB2DFC64AA847703FB2F21CC688A0A684887DF5'],
  'livery_11_fuji.glb': [6904660, 'E932ACFE032074286A59C3A048A25F2B821C6A2706EAFAFFAF8501608A95F946'],
  'livery_12_peaks.glb': [6823856, '8108B3E79532405E23FC036BAEEDAA1D360DDA7307D82E76D9E2F6B77D2BEA5F'],
  'livery_13_avant.glb': [6344524, '91255DA7DFE31B7F626426BED55BA0B4323D53679FEDE3FA0552D57DDD055409'],
  'livery_14_balloons.glb': [6379728, '866FE82F63AD4DB867E758225E5D7E55ECDF955E3DD8C82A8F906D685608DAEF'],
  'gross_white.glb': [6426664, '27DA09C5DD3A5A6766A293037E080240C4AA41FFE98DB226B1805BE413E8B3A5'],
  'gross_livery_01_dune.glb': [6712368, '2CBFD1CB7392D0287EC24E52CC067B6FD3C946BB9D3FEB81C36C6E46C0851D1F'],
  'gross_livery_02_ochre.glb': [6510504, '3FB21067E8B34479330CBA79DAAC1D70132B5EF5616DE6EC5C2E0AA95EBCBF5C'],
  'gross_livery_03_clay.glb': [6530040, 'D3F4A0F07519C34A0A2FBB1FAE318578D0D0012466E6A1C2B718305793C96B54'],
  'gross_livery_04_quiet.glb': [6559324, '15EC27ADB8D408AF88C5A578A71C16A0E2DBF2111CE242EF075C23EE1D2E8D29'],
  'gross_livery_05_sage.glb': [6529444, 'D856371D949896167AE334E1DA670CDC9EF158E71BD42F80D58CA484BB0AF6FA'],
  'gross_livery_06_terracotta.glb': [6503288, '37B31254FCF87FECA6DAA83B7B97F00DBE235AFA4AFD7736A5C84D55D8201E4F'],
  'gross_livery_07_slate.glb': [6529472, 'B853F19B8DC1059964610627E9E39F17C41358BFB7178159722FC2A06F66CDAA'],
  'gross_livery_08_bordeaux.glb': [6503244, '918E50D45589F9FF160BE0C1E39A9A69442D3C27F0E0EF2F8B1C04B723722C7C'],
  'gross_livery_09_sunset.glb': [6727660, '405180234423BEA5E8B493CA581005FB4E74F15764B46FFB05FC05B9F1D000FE'],
  'gross_livery_10_sail.glb': [6777696, '238AEF503F556AE70083831D6E8323AEADA5D2C1AD7413F48BFC4D234940F5F9'],
  'gross_livery_11_fuji.glb': [7107280, '207A0ADF019B72170ABA0C82CEACDAF986CC0D581EE66C704A3D6A1360BACD69'],
  'gross_livery_12_peaks.glb': [6963012, 'E6195B7672E9EBA0CF3736E2CD659295953718B5BBACA9B9E1544FF530E37D11'],
  'gross_livery_13_avant.glb': [6608592, 'EB660FE76F3D84A641E83BFA5339AA2F824BA3F8BAC095D1BEB79AE84D4B4778'],
  'gross_livery_14_balloons.glb': [6658588, 'A187EAA8CED08718EE3269BB7029496F36EB88E2B7933159BA0607DE55977255'],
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
