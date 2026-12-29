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
  'livery_white.glb': [6140800, '37CC2FCBFF1F212CB7F2796F2C426E208A5D3BE8156F5AD86D8F629990DCDA59'],
  'livery_01_dune.glb': [6577032, '41E38E35F458FE34083BB49084D57758B454B60037BE4A64D2136FA4406A631E'],
  'livery_02_ochre.glb': [6231932, '60B5F8F8628E2DB959D776AF423B4B91387CB49DCF469CF758AC57283DC730BC'],
  'livery_03_clay.glb': [6243948, 'F5781A50F3DF741FD318387F5EAC1D3E620F2D98A0748BAC14F4F59FB7EF2F66'],
  'livery_04_quiet.glb': [6269704, '2F3E406D8D9E61FF0C8533779D35BE649FE821D847ECFD78AECAC20824E3D1B9'],
  'livery_05_sage.glb': [6242232, '924DEBC59BEE291D1B8365CD885D3ACAC7E285377D9543172758AD0806B97448'],
  'livery_06_terracotta.glb': [6224932, 'C12735771A1D363F313E6C13D6B468C8E6EDEE9601D41264B9B8F9169D9B3AA7'],
  'livery_07_slate.glb': [6241608, 'C0F3D45D7F87F8464B05A1FECCD96FFB08ABC23AD092DE815B376C79ED907F19'],
  'livery_08_bordeaux.glb': [6223976, 'D2C50744A20D58292D1AAC9D543D7C574847C53126FA8B677A6028A8505CB797'],
  'livery_09_sunset.glb': [6527972, '6AEA368024196000B205527724AAFB570BA5631A3D292DE9AA5FCA5D91FB5ABC'],
  'livery_10_sail.glb': [6563808, 'F86664F5E6E740B7C9E32F5D9812B961CBBA59A71AC508AF486A6DF2EA345A37'],
  'livery_11_fuji.glb': [6904644, '784F42C94E485880C0A02CD65249E7299895980016C2048BEE6EBDAE974DF9A6'],
  'livery_12_peaks.glb': [6823840, '18E66B932AD9875D46DA34142A8E05621DFD4D0146D6FBCAED14354F198703B5'],
  'livery_13_avant.glb': [6344508, '7B2E52D875B8ADC222E74708993CB6277253905ABC0DD67F02A440943893B906'],
  'livery_14_balloons.glb': [6379712, '629720965C63E30FFBA6D29B32A6CC942FAFC9A112ECD496D6448341ED4D9209'],
  'gross_white.glb': [6426648, 'AB25D0D53C49BCD7A799FB43589FD34C847D95049068D818E377D26DDF64FB7C'],
  'gross_livery_01_dune.glb': [6712352, '6162223721F56CC9E4F312C34B6E527BC39A86619C9B67AD71AE42BC0479BBB1'],
  'gross_livery_02_ochre.glb': [6510488, '69E8AF0766DC8F2853B17670B50ACD035BB5756570314AAEE9521EFA1D6036A3'],
  'gross_livery_03_clay.glb': [6530024, 'A7F0328F98B24252653537F0565BB7C170BCD330ABCDA7BDEA4E9ECE38EC1649'],
  'gross_livery_04_quiet.glb': [6559308, 'D8939BA1F2588B4E04E80F8265FFE2CFD1B2F46A86BD00FEB8F52E046D0EE7AE'],
  'gross_livery_05_sage.glb': [6529428, '1C03FFB5D47A313515F0B6666BA18BEE31EEEA1A792120F60D466C0F2ADBFCF4'],
  'gross_livery_06_terracotta.glb': [6503272, 'B2928FC1F9E7972CA838CDA6250D08CD88432AC603D078793E63AB90250C40DA'],
  'gross_livery_07_slate.glb': [6529456, '7B5001B332C973693648B1C9197714E1F28105DA505626697AEDA18AE699BEC8'],
  'gross_livery_08_bordeaux.glb': [6503228, '6633F78F2FC3C4E46E73BE46EDEE9AF4724FB2F52E8E0BEDC6CA1F6904D7A7E2'],
  'gross_livery_09_sunset.glb': [6727644, '8D87C2CBC90550E07C1C6079A6F2D301BDE182988041FE8392C937AC44A7925B'],
  'gross_livery_10_sail.glb': [6777680, 'CC35A020B75B2D5B5C10EB9F5BEBA012A3E64CE5950A37F3BE647B686CE111FB'],
  'gross_livery_11_fuji.glb': [7107264, 'F7251179DBC18E85D5E46EF8949CFAA3088E0958F80C1966FAB946ADABB52568'],
  'gross_livery_12_peaks.glb': [6963000, '52C85CD21ED3356EE87E8C17CB1DE6A793B86F85D100088FCB4C332D29CD53A0'],
  'gross_livery_13_avant.glb': [6608576, 'BDB7EFECBED886E4B6A579F2B7DC2019910F3C61FC82905081F38C8AF753E913'],
  'gross_livery_14_balloons.glb': [6658572, '0524729B3707FCFAE8388FB9D7B873F6EE991EBED6DB54E01D8318A30352D5AA'],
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
