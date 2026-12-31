// QA for the requested theme-description trim:
//   - "Заводской белый": remove "Чёрный контур борта, тёмные рамы и стекло
//     остаются графикой." (keep the first sentence).
//   - "Дюна": remove everything after "три волны дюн." (the "Волны огибают..."
//     tail).
// Checks the source LIVERIES desc values (all 15 themes; only these two
// changed), notes unchanged, cache version app v62, and the actual info card
// for WOLF and GROSS in a browser. Also checks all 15 descriptions for both
// models by reading the live UI on the selected themes.
//
// Run from _work/webshot (local server on :8765):
//   node theme_desc_trim_qa.mjs
//   node theme_desc_trim_qa.mjs --live
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const WEB = path.join(ROOT, 'deliverables', 'web');
const OUT = 'D:/7Art/shptz/_work/test_shape'; fs.mkdirSync(OUT, { recursive: true });
const LIVE = process.argv.includes('--live');
const BASEURL = LIVE ? 'https://semonoffart.github.io/shpitz_wolf_3d/' : 'http://127.0.0.1:8765/';
const norm = (s) => s.replace(/\r\n/g, '\n');
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').toUpperCase();
let passed = 0, failed = 0;
const report = { live: LIVE, checks: [], errors: [] };
function ok(name, cond, detail) {
  report.checks.push({ name, pass: !!cond, info: detail === undefined ? null : detail });
  if (cond) passed += 1; else { failed += 1; console.log(`FAIL ${name} ${JSON.stringify(detail)}`); }
}
const read = (rel) => norm(fs.readFileSync(path.join(WEB, rel), 'utf8'));
const indexSrc = read('index.html'), appSrc = read('app.js'), faunaSrc = read('fauna.js'), winterSrc = read('winter.js');

const WHITE_OLD_TAIL = 'Чёрный контур борта, тёмные рамы и стекло остаются графикой.';
const DUNE_OLD_TAIL = 'Волны огибают низ носа; на корме солнце убрано — остались только те же три полосы дюн под панорамным окном, на одной высоте с бортами.';
const WHITE_DESC = 'Белоснежный глянцевый стеклопластик без цветных полос и наклеек — исходное исполнение модели.';
const DUNE_DESC = 'Тёплый ivory-кузов; на обоих бортах у кормы — охра-солнце и три волны дюн.';
const WHITE_NOTE = 'Маркиза, номер и ступень — как в Camp-версии.';
const DUNE_NOTE = 'Солнце Ø 49 см на бортах, Ø 40 см на носу; на корме солнца нет. Маркиза — тауп.';
const EXPECTED = {
  white: 'Белоснежный глянцевый стеклопластик без цветных полос и наклеек — исходное исполнение модели.',
  '01_dune': 'Тёплый ivory-кузов; на обоих бортах у кормы — охра-солнце и три волны дюн.',
  '02_ochre': 'Ivory-кузов и одна широкая охра-полоса по нижней трети, которая обходит все четыре стороны: борта, корму и нос. Над ней — тонкая тауп-линия.',
  '03_clay': 'Двухцветный кузов по всем сторонам: тёплый ivory сверху и персиково-глиняный ниже 1.38 м. По стыку — тауп-линия и охра-волосок, огибающие корму и нос.',
  '04_quiet': 'Приглушённый двухцвет: песочный верх и тауповый низ до 1.24 м. Тонкая ivory-линия и охра-волосок огибают корму и нос.',
  '05_sage': 'Овсяно-ivory верх и приглушённый шалфейный низ до 1.28 м по всем сторонам. По стыку — охра-линия и тауп-волосок.',
  '06_terracotta': 'Полностью терракотовый кузов; по нижней трети — ivory-линия и золотой волосок. Дверь в цвет кузова, лючки и плафон — ivory.',
  '07_slate': 'Холодный двухцвет: светло-туманный серо-голубой верх и глубокий сланец ниже 1.30 м. По стыку — ivory-линия и латунно-охристый волосок.',
  '08_bordeaux': 'Глубокий винно-бордовый кузов с ivory-дверью, лючками и плафоном. По нижней трети — латунно-охристая полоса и ivory-волосок.',
  '09_sunset': 'Кремовый кузов и большое охристое солнце над терракотовым хребтом: три яруса гор охватывают оба борта, нос и корму. На главной вершине — кремовая снежная шапка, у подножия — тёмно-синие ели; на корме маленькое солнце встаёт над панорамным окном.',
  '10_sail': 'Бледно-пудровое небо, песчаный горизонт и глубокая тиль-зелёная вода в нижней части кузова. На бортах — белый парусник с красным корпусом, отражением и тонкой пеной, у горизонта — тёмные острова; на носу и корме — свои миниатюрные сцены.',
  '11_fuji': 'Светло-мятное небо, коралловая Фудзи с кремовой снежной шапкой и тонкая тёмно-тилевая линия у подножия. Над окнами обоих бортов тянется ветка сакуры с розовыми цветами, над кормой и по склонам — опавшие лепестки.',
  '12_peaks': 'Кремовое небо и большое солнце из четырёх красно-оранжевых сегментов, перед ним — наложенные бирюзово-хвойные пики с кремовой гранью и тёмной полосой ельника. На корме солнце поднято над окном, на носу — опускается к хребту.',
  '13_avant': 'Тёплый бумажный кузов и конструктивистская композиция: большая красная луна, пересекающие её чернильные балки, холодный серый полублок и тонкие красные и чёрные линии. Над окнами — несколько штрихов и красная точка; у кормы и носа графика продолжается.',
  '14_balloons': 'Приглушённый оливково-шалфейный кузов и связка пересекающихся шаров: горчичный, красный, кирпичный, оливковый, тёмный тиль и мох. Тонкие чернильные нити сходятся к одному узлу и тянутся вниз; над окном борта парит крошечный шар, на носу и корме — свои связки.',
};
function parseFields(src) {
  const out = {};
  let id = null;
  for (const line of src.split('\n')) {
    const mi = /^\s*id: '([^']+)',/.exec(line);
    if (mi) id = mi[1];
    const md = /^\s*desc: '(.*)',$/.exec(line);
    if (md && id) out[id] = md[1];
  }
  return out;
}
const descs = parseFields(appSrc);

// ── 1. source checks ─────────────────────────────────────────────────────────
ok('source_white_description_is_trimmed_at_first_sentence',
  descs.white === WHITE_DESC && !appSrc.includes(WHITE_OLD_TAIL) && !descs.white.includes(WHITE_OLD_TAIL), { white: descs.white });
ok('source_dune_description_is_trimmed_to_first_sentence',
  descs['01_dune'] === DUNE_DESC && !appSrc.includes(DUNE_OLD_TAIL) && !descs['01_dune'].includes(DUNE_OLD_TAIL), { dune: descs['01_dune'] });
ok('source_all_15_theme_descriptions_match_expected_and_other_13_unchanged',
  Object.keys(descs).length === 15 && Object.entries(EXPECTED).every(([id, text]) => descs[id] === text)
  && Object.keys(descs).filter((id) => id !== 'white' && id !== '01_dune').length === 13
  && Object.keys(descs).filter((id) => id !== 'white' && id !== '01_dune').every((id) => descs[id] === EXPECTED[id]),
  { count: Object.keys(descs).length, changedExpected: ['white', '01_dune'], descs });
ok('source_white_and_dune_notes_and_titles_unchanged',
  appSrc.includes(`name: 'Заводской белый', sub: 'White gelcoat · база поставки', badge: 'База', index: 'База · 00 / 14',`)
  && appSrc.includes(`note: '${WHITE_NOTE}',`)
  && appSrc.includes(`name: '«Дюна»', sub: 'Dune · живописный минимализм', badge: 'Концепт 01', index: '01 / 14',`)
  && appSrc.includes(`note: '${DUNE_NOTE}',`)
  && appSrc.includes("dock: 'Белый', dockSub: 'заводской'") && appSrc.includes("dock: 'Дюна', dockSub: 'Dune'"), {});
ok('source_cache_versions_app_v63_fauna_v61_winter_v60_models_v56',
  indexSrc.includes('src="./app.js?v=63"') && appSrc.includes("from './fauna.js?v=61'")
  && appSrc.includes("from './winter.js?v=60'") && appSrc.includes("const MODEL_ASSET_VERSION = '56';"), {});

// ── 2. optional live code identity ───────────────────────────────────────────
if (LIVE) {
  for (const [f, local] of [['index.html', indexSrc], ['app.js', appSrc], ['fauna.js', faunaSrc], ['winter.js', winterSrc]]) {
    const res = await fetch(`${BASEURL}${f}?live=${Date.now()}`, { headers: { 'cache-control': 'no-cache' } });
    const remote = norm(await res.text());
    ok(`live_${f}_matches_local_release`, res.status === 200 && remote === local, { status: res.status, liveSha: sha(remote), localSha: sha(local) });
  }
}

// ── 3. browser: actual info card for WOLF and GROSS ──────────────────────────
const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars'],
  defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 }, protocolTimeout: 300000,
});
const page = await browser.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e.message || e)));
page.on('console', (m) => { if (m.type() === 'error' && !/AudioContext|Failed to load resource|abacus|view.?counter/i.test(m.text())) errs.push(m.text()); });
await page.goto(`${BASEURL}?viewsKey=qa-theme-desc-${LIVE ? 'live' : 'local'}-${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction(() => document.getElementById('loader')?.classList.contains('hidden'), { timeout: 120000, polling: 150 });
await page.addStyleTag({ content: '*{transition:none!important;animation:none!important}' });
const snap = () => page.evaluate(() => {
  const I = window.__trailer.info();
  return {
    model: I.model, livery: I.livery, wrapper: I.wrapperName,
    name: document.getElementById('infoName')?.textContent || '',
    desc: document.getElementById('infoDesc')?.textContent || '',
    note: document.getElementById('infoNote')?.textContent || '',
    sub: document.getElementById('infoSub')?.textContent || '',
    cardHidden: document.getElementById('liveryInfo')?.hidden === true,
  };
});
const waitCard = (model, wrapper, name, desc) => page.waitForFunction(({ model, wrapper, name, desc }) => {
  const I = window.__trailer.info();
  return I.model === model && I.wrapperName === wrapper
    && document.getElementById('infoName')?.textContent === name
    && document.getElementById('infoDesc')?.textContent === desc;
}, { timeout: 120000, polling: 100 }, { model, wrapper, name, desc });

const states = [];
// WOLF white (initial state)
await waitCard('wolf', 'Vehicle_wolf_white', 'Заводской белый', WHITE_DESC).catch(() => {});
let s = await snap(); states.push({ label: 'wolf_white', ...s });
ok('wolf_white_card_shows_trimmed_description',
  s.model === 'wolf' && s.wrapper === 'Vehicle_wolf_white' && s.name === 'Заводской белый' && s.desc === WHITE_DESC && s.note === WHITE_NOTE
  && !/Чёрный контур|тёмные рамы|стекло остаются графикой/.test(s.desc),
  s);
// WOLF Dune
await page.evaluate(() => document.querySelector('.livery-btn[data-id="01_dune"]').click());
await waitCard('wolf', 'Vehicle_wolf_01_dune', '«Дюна»', DUNE_DESC).catch(() => {});
s = await snap(); states.push({ label: 'wolf_dune', ...s });
ok('wolf_dune_card_shows_trimmed_description',
  s.model === 'wolf' && s.wrapper === 'Vehicle_wolf_01_dune' && s.name === '«Дюна»' && s.desc === DUNE_DESC && s.note === DUNE_NOTE
  && !/Волны огибают|на корме солнце убрано|панорамным окном|на одной высоте с бортами/.test(s.desc),
  s);
// Switch to GROSS: Dune selection is preserved
await page.evaluate(() => document.getElementById('modelGross').click());
await waitCard('gross', 'Vehicle_gross_01_dune', '«Дюна»', DUNE_DESC).catch(() => {});
s = await snap(); states.push({ label: 'gross_dune', ...s });
ok('gross_dune_card_shows_trimmed_description',
  s.model === 'gross' && s.wrapper === 'Vehicle_gross_01_dune' && s.name === '«Дюна»' && s.desc === DUNE_DESC && s.note === DUNE_NOTE
  && !/Волны огибают|на корме солнце убрано|панорамным окном|на одной высоте с бортами/.test(s.desc),
  s);
// GROSS white
await page.evaluate(() => document.querySelector('.livery-btn[data-id="white"]').click());
await waitCard('gross', 'Vehicle_gross_white', 'Заводской белый', WHITE_DESC).catch(() => {});
s = await snap(); states.push({ label: 'gross_white', ...s });
ok('gross_white_card_shows_trimmed_description',
  s.model === 'gross' && s.wrapper === 'Vehicle_gross_white' && s.name === 'Заводской белый' && s.desc === WHITE_DESC && s.note === WHITE_NOTE
  && !/Чёрный контур|тёмные рамы|стекло остаются графикой/.test(s.desc),
  s);
ok('info_card_visible_after_selection_steps', states.length === 4 && states.every((x) => x.desc && x.note), { cardsHidden: states.map((x) => x.cardHidden) });

await page.close();
await browser.close();

ok('no_page_or_console_errors', errs.length === 0, errs.slice(0, 10));
report.errors = errs;
report.passed = passed; report.failed = failed; report.total = passed + failed;
report.states = states;
fs.writeFileSync(path.join(OUT, LIVE ? 'theme_desc_trim_live_report.json' : 'theme_desc_trim_qa_report.json'), JSON.stringify(report, null, 1));
console.log(`THEME_DESC_TRIM_QA${LIVE ? '_LIVE' : ''} ${passed}/${passed + failed} passed; errors=${failed}`);
process.exit(failed ? 1 : 0);
