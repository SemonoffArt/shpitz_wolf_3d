import puppeteer from 'puppeteer-core';
const WEB = 'D:/7Art/shptz/deliverables/web';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars'];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: [...ARGS, '--window-size=1440,900'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 }, protocolTimeout: 300000 });
for (const [model, out] of [['wolf', 'preview_dune.png'], ['gross', 'preview_gross_dune.png']]) {
  const p = await b.newPage();
  await p.goto(`http://127.0.0.1:8765/index.html?trailer=${model}&dh40=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => document.getElementById('loader')?.classList.contains('hidden'), { timeout: 240000, polling: 200 });
  await p.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important} .brand,.top-actions,.livery-info,.dock,.hint-right,.scene-caption,.fauna-tip{display:none!important}' });
  await p.evaluate(() => { window.__fauna.setAuto(false); const s = document.getElementById('spinToggle'); if (s && s.getAttribute('aria-pressed') === 'true') s.click(); document.getElementById('seasonSummer')?.click(); });
  await sleep(650);
  await p.evaluate(() => document.querySelector('.livery-btn[data-id="01_dune"]').click());
  await p.waitForFunction((model) => { const i = window.__trailer.info(); return i.model === model && i.livery === '01_dune' && i.ui.infoName === '«Дюна»'; }, { timeout: 180000, polling: 130 }, model);
  await sleep(600);
  await p.evaluate(() => { window.__fauna.setOrbit(0.56, 1.34, 9.4, 0, 1.12, 0); window.__fauna.settleView(); });
  await sleep(600);
  await p.screenshot({ path: `${WEB}/${out}` });
  console.log('SHOT', out);
  await p.close();
}
await b.close();
