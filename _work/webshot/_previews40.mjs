// Turn-40 preview refresh: right-flank fittings, themed table lid, doubled rear reflectors.
// Outputs fresh web screenshots into deliverables/web (no-UI editorial views) and raw GROSS livery cells.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const WEB = 'D:/7Art/shptz/deliverables/web';
const RAW = 'D:/7Art/shptz/_work/theme40/preview_raw';
const CELLS = 'D:/7Art/shptz/_work/theme40/gross_board40';
for (const d of [RAW, CELLS]) fs.mkdirSync(d, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const NAMES = { white: 'Заводской белый', '01_dune': '«Дюна»', '02_ochre': '«Охра»', '03_clay': '«Глина»', '04_quiet': '«Тихий тауп»', '05_sage': '«Шалфей»', '06_terracotta': '«Терракота»', '07_slate': '«Сланец»', '08_bordeaux': '«Бордо»', '09_sunset': '«Закат»', '10_sail': '«Парус»', '11_fuji': '«Фудзи»', '12_peaks': '«Хребет»', '13_avant': '«Авангард»', '14_balloons': '«Полёт»' };
const IDS = ['white', '01_dune', '02_ochre', '03_clay', '04_quiet', '05_sage', '06_terracotta', '07_slate', '08_bordeaux', '09_sunset', '10_sail', '11_fuji', '12_peaks', '13_avant', '14_balloons'];
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars'];
const HIDE = '.brand,.top-actions,.livery-info,.dock,.hint-right,.scene-caption,.fauna-tip{display:none!important}';
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: [...ARGS, '--window-size=1440,900'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 }, protocolTimeout: 300000 });
const errs = [];
const t0 = Date.now();
const log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', ...a);

async function open(model, { hide = true, summer = false, w = 1440, h = 900 } = {}) {
  const p = await b.newPage();
  await p.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  p.on('pageerror', (e) => errs.push('PAGE ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|abacus|view.?counter|AudioContext/i.test(m.text())) errs.push('CON ' + m.text().slice(0, 160)); });
  await p.goto(`http://127.0.0.1:8765/index.html?trailer=${model}&pv40=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => document.getElementById('loader')?.classList.contains('hidden'), { timeout: 240000, polling: 200 });
  await p.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' });
  if (hide) await p.addStyleTag({ content: HIDE });
  await p.evaluate(() => { window.__fauna.setAuto(false); const s = document.getElementById('spinToggle'); if (s && s.getAttribute('aria-pressed') === 'true') s.click(); });
  if (hide && summer) await p.evaluate(() => document.getElementById('seasonSummer')?.click());
  await sleep(650);
  return p;
}
async function pick(p, model, id) {
  await p.evaluate((id) => document.querySelector(`.livery-btn[data-id="${id}"]`).click(), id);
  await p.waitForFunction((id, model, name) => { const i = window.__trailer.info(); return i.model === model && i.livery === id && i.ui.infoName === name; }, { timeout: 180000, polling: 120 }, id, model, NAMES[id]);
  await sleep(520);
}
async function orbit(p, a, ms = 460) { await p.evaluate((a) => { window.__fauna.setOrbit(...a); window.__fauna.settleView(); }, a); await sleep(ms); }
async function snap(p, name, dest = WEB) { await p.screenshot({ path: path.join(dest, name) }); log('SHOT', name); }

// ── 1. WOLF summer close/side previews ───────────────────────────────────────
{
  const p = await open('wolf', { hide: true, summer: true });
  await pick(p, 'wolf', '10_sail');
  await orbit(p, [0, 1.45, 7.8, 0, 1.18, 0]);
  await snap(p, 'preview_theme_sail_side.png');
  await pick(p, 'wolf', '01_dune');
  await orbit(p, [-Math.PI / 2, 1.45, 6.6, 0, 1.18, 0]);
  await snap(p, 'preview_theme_dune_rear.png');
  await orbit(p, [-Math.PI / 2, 1.5, 3.65, -2.086, 1.0, 0]);
  await snap(p, 'preview_theme_plate2027.png');
  await p.close();
}
// ── 2. WOLF winter rear previews ─────────────────────────────────────────────
{
  const p = await open('wolf', { hide: true, summer: false });
  await pick(p, 'wolf', 'white');
  await orbit(p, [-2.02, 1.36, 6.8, 0, 1.16, 0]);
  await snap(p, 'preview_wolf_rear_norack.png');
  await orbit(p, [-1.24, 1.36, 3.9, -2.02, 1.0, 0.05]);
  await snap(p, 'preview_winter_tail_lights.png');
  await orbit(p, [-Math.PI / 2, 1.36, 8.8, 0, 1.15, 0]);
  await snap(p, 'preview_wolf_mudflaps.png');
  await p.close();
}
// ── 3. GROSS Dune winter rear + white winter rear ────────────────────────────
{
  const p = await open('gross', { hide: true, summer: false });
  await pick(p, 'gross', '01_dune');
  await orbit(p, [-2.08, 1.35, 8.1, 0, 1.14, 0]);
  await snap(p, 'preview_gross_rear.png');
  await pick(p, 'gross', 'white');
  await orbit(p, [-2.02, 1.36, 6.8, 0, 1.16, 0]);
  await snap(p, 'preview_gross_rear_norack.png');
  await p.close();
}
// ── 4. GROSS 15 livery cells for the refreshed liveries board (summer) ────────
{
  const p = await open('gross', { hide: true, summer: true, w: 960, h: 600 });
  await sleep(400);
  for (const id of IDS) {
    await pick(p, 'gross', id);
    await orbit(p, [0.92, 1.36, 7.7, 0.05, 1.22, 0], 380);
    await p.screenshot({ path: `${CELLS}/${id}.png` });
    log('CELL', id);
  }
  await p.close();
}
// ── 5. UI previews: rear close with plate + 1920x1080 campfire rear (Dune) ────
{
  const p = await open('wolf', { hide: false, summer: false });
  await p.waitForFunction(() => [...document.querySelectorAll('.livery-btn')].every((b) => b.dataset.loaded === 'true'), { timeout: 240000, polling: 200 });
  // rear close: rotate + zoom like the turn-39 plate preview
  await p.mouse.move(720, 470); await p.mouse.down(); await p.mouse.move(1180, 470, { steps: 22 }); await p.mouse.up(); await sleep(750);
  await p.mouse.move(720, 560); for (let i = 0; i < 3; i++) { await p.mouse.wheel({ deltaY: -150 }); await sleep(110); }
  await sleep(800);
  const spinOn = async () => { const cur = await p.evaluate(() => document.getElementById('spinToggle').getAttribute('aria-pressed') === 'true'); if (!cur) { await p.click('#spinToggle'); await sleep(380); } };
  const spinOff = async () => { const cur = await p.evaluate(() => document.getElementById('spinToggle').getAttribute('aria-pressed') === 'true'); if (cur) { await p.click('#spinToggle'); await sleep(150); } };
  await spinOn(); await p.screenshot({ path: `${WEB}/preview_plate.png` }); log('SHOT preview_plate.png'); await spinOff();
  await p.close();
}
{
  const p = await open('wolf', { hide: false, summer: false, w: 1920, h: 1080 });
  await p.waitForFunction(() => [...document.querySelectorAll('.livery-btn')].every((b) => b.dataset.loaded === 'true'), { timeout: 240000, polling: 200 });
  await pick(p, 'wolf', '01_dune');
  await p.evaluate(() => document.getElementById('resetView').click()); await sleep(650);
  await p.mouse.move(614, 518); await p.mouse.down(); await p.mouse.move(1210, 551, { steps: 24 }); await p.mouse.up(); await sleep(850);
  const cur = await p.evaluate(() => document.getElementById('spinToggle').getAttribute('aria-pressed') === 'true');
  if (!cur) { await p.click('#spinToggle'); await sleep(420); }
  await p.screenshot({ path: `${WEB}/preview_rear_campfire.png` }); log('SHOT preview_rear_campfire.png');
  await p.close();
}
log('ERRORS', JSON.stringify(errs));
await b.close();
process.exit(errs.length ? 1 : 0);
