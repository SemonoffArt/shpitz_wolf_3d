import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const OUT = 'D:/7Art/shptz/_work/theme40/themed'; fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const NAMES = { white: 'Заводской белый', '01_dune': '«Дюна»', '02_ochre': '«Охра»', '03_clay': '«Глина»', '04_quiet': '«Тихий тауп»', '05_sage': '«Шалфей»', '06_terracotta': '«Терракота»', '07_slate': '«Сланец»', '08_bordeaux': '«Бордо»', '09_sunset': '«Закат»', '10_sail': '«Парус»', '11_fuji': '«Фудзи»', '12_peaks': '«Хребет»', '13_avant': '«Авангард»', '14_balloons': '«Полёт»' };
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars'];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: [...ARGS, '--window-size=1440,900'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 }, protocolTimeout: 300000 });
const errs = [];
for (const model of ['wolf', 'gross']) {
  const p = await b.newPage();
  p.on('pageerror', (e) => errs.push('PAGE ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|abacus|view.?counter|AudioContext/i.test(m.text())) errs.push('CON ' + m.text().slice(0, 160)); });
  await p.goto(`http://127.0.0.1:8765/index.html?trailer=${model}&th40=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => document.getElementById('loader')?.classList.contains('hidden'), { timeout: 240000, polling: 200 });
  await p.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important} .brand,.top-actions,.livery-info,.dock,.hint-right,.scene-caption,.fauna-tip{display:none!important}' });
  await p.evaluate(() => { window.__fauna.setAuto(false); const s = document.getElementById('spinToggle'); if (s && s.getAttribute('aria-pressed') === 'true') s.click(); document.getElementById('seasonSummer')?.click(); });
  await p.waitForFunction((m) => window.__trailer.loaded(m).length === 15, { timeout: 300000, polling: 200 }, model);
  await sleep(600);
  await p.evaluate(() => { window.__fauna.setOrbit(0, 1.46, 2.85, -1.33, 1.06, 0); window.__fauna.settleView(); });
  for (const id of ['white', '01_dune', '02_ochre', '03_clay', '04_quiet', '05_sage', '06_terracotta', '07_slate', '08_bordeaux', '09_sunset', '10_sail', '11_fuji', '12_peaks', '13_avant', '14_balloons']) {
    await p.evaluate((id) => document.querySelector(`.livery-btn[data-id="${id}"]`).click(), id);
    await p.waitForFunction((id, model, name) => { const i = window.__trailer.info(); return i.model === model && i.livery === id && i.ui.infoName === name; }, { timeout: 60000, polling: 80 }, id, model, NAMES[id]);
    await sleep(330);
    await p.screenshot({ path: `${OUT}/${model}_${id}.png` });
    console.log('SHOT', model, id);
  }
  await p.close();
}
console.log('ERRORS', JSON.stringify(errs));
await b.close();
