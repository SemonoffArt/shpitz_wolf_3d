// Focused QA for the glowing winter camper garland (turn 50, WOLF + GROSS).
// One browser page per model, opened sequentially (minimal Chrome load).
// Run from _work/webshot with the local server on :8765:
//   node camper_garland_qa.mjs            (local)
//   node camper_garland_qa.mjs --live     (GitHub Pages)
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = 'D:/7Art/shptz/_work/test_shape'; fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let passed = 0, failed = 0; const results = [];
function ok(name, cond, detail) {
  if (cond) passed++; else failed++;
  results.push({ name, ok: !!cond, detail });
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : ' ' + JSON.stringify(detail).slice(0, 2500)));
}
const IDS = ['white', '01_dune', '02_ochre', '03_clay', '04_quiet', '05_sage', '06_terracotta', '07_slate', '08_bordeaux', '09_sunset', '10_sail', '11_fuji', '12_peaks', '13_avant', '14_balloons'];
const near = (a, b, eps) => typeof a === 'number' && Math.abs(a - b) <= eps;
const LIVE = process.argv.includes('--live');
const BASEURL = LIVE ? 'https://semonoffart.github.io/shpitz_wolf_3d/' : 'http://127.0.0.1:8765/index.html';

// Static source check: glow halo, point lights and animation hook exist.
const winterSrc = fs.readFileSync(path.join(ROOT, 'deliverables', 'web', 'winter.js'), 'utf8');
const appSrc = fs.readFileSync(path.join(ROOT, 'deliverables', 'web', 'app.js'), 'utf8');
ok('source_has_camper_garland_halo_point_lights_twinkle_and_animation_hook',
  winterSrc.includes("name = 'CamperGarlandHalo'") && winterSrc.includes('CamperGarlandLight_') && winterSrc.includes('new THREE.PointLight(0xffc479')
  && winterSrc.includes('A.glowMat.opacity =') && winterSrc.includes('A.haloMat.opacity =')
  && /camperDecor\.update\(t\)/.test(appSrc),
  { halo: winterSrc.includes('CamperGarlandHalo'), lights: winterSrc.includes('CamperGarlandLight_'), hook: /camperDecor\.update\(t\)/.test(appSrc) });

const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars'];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: [...ARGS, '--window-size=1440,900'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 }, protocolTimeout: 300000 });
const errs = []; const report = {};
for (const model of ['wolf', 'gross']) {
  const p = await b.newPage();
  p.on('pageerror', (e) => errs.push(`${model} PAGE ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|abacus|view.?counter|AudioContext/i.test(m.text())) errs.push(`${model} CON ${m.text().slice(0, 180)}`); });
  const url = LIVE ? `${BASEURL}?trailer=${model}&garlandqa=${Date.now()}` : `${BASEURL}?trailer=${model}&garlandqa=${Date.now()}`;
  await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await p.waitForFunction(() => document.getElementById('loader')?.classList.contains('hidden'), { timeout: 240000, polling: 200 });
  await p.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important} .brand,.top-actions,.livery-info,.dock,.hint-right,.scene-caption,.fauna-tip{display:none!important}' });
  await p.evaluate(() => { window.__fauna?.setAuto(false); const s = document.getElementById('spinToggle'); if (s && s.getAttribute('aria-pressed') === 'true') s.click(); document.getElementById('seasonWinter')?.click(); });
  await sleep(800);
  const getD = () => p.evaluate(() => window.__season.camperDecor());
  const d0 = await getD();
  await sleep(850);
  const d1 = await getD();
  const twinkle = Math.abs(d1.lightIntensity - d0.lightIntensity) > 0.002 || Math.abs(d1.haloOpacity - d0.haloOpacity) > 0.002 || Math.abs(d1.glowOpacity - d0.glowOpacity) > 0.002;
  ok(`${model}_camper_garland_point_lights_and_halo_twinkle_over_time`, twinkle, { t0: d0, t1: d1 });

  const bad = []; const rows = {};
  for (const id of IDS) {
    await p.evaluate((id) => document.querySelector(`.livery-btn[data-id="${id}"]`).click(), id);
    await p.waitForFunction((id, model) => { const i = window.__trailer.info(); return i.model === model && i.livery === id; }, { timeout: 180000, polling: 140 }, id, model);
    await sleep(430);
    const d = await getD();
    const bnd = d && d.bounds && d.bounds.sideGarlandRear;
    const good = !!d && d.season === true && d.visible === true && d.bulbsVisible === true && d.glowVisible === true && d.haloVisible === true
      && d.parts.bulbs === 12 && d.parts.sideRearSwags === 2 && d.parts.sideFrontSwags === 0 && d.parts.noseSwags === 0
      && d.parts.wreath === 0 && d.parts.bows === 2 && d.parts.ornaments === 1 && d.doorZoneVertices === 0
      && d.lights === 2 && d.lightsOn === true && d.lightIntensity > 0.1 && d.glowOpacity > 0.5 && d.haloOpacity > 0.3
      && !!bnd && bnd.min[0] <= -1.8 && bnd.max[0] >= -0.42 && bnd.min[1] <= 2.15 && bnd.max[1] >= 2.27 && bnd.min[2] >= 0.93;
    rows[id] = { lights: d?.lights, on: d?.lightsOn, intensity: d?.lightIntensity, glow: d?.glowOpacity, halo: d?.haloOpacity, bulbs: d?.parts?.bulbs };
    if (!good) bad.push({ id, d });
  }
  ok(`${model}_all_15_themes_show_glowing_garland_lights_halo_and_12_bulbs`, bad.length === 0, { bad: bad.slice(0, 4), rows });

  // Summer must hide the decor and switch the point lights off; winter restores them.
  await p.evaluate(() => document.getElementById('seasonSummer')?.click());
  await p.waitForFunction(() => window.__season?.isWinter?.() === false, { timeout: 30000, polling: 100 });
  await sleep(700);
  const ds = await getD();
  const summerOk = ds && ds.visible === false && ds.bulbsVisible === false && ds.lightsOn === false && ds.lightIntensity === 0 && ds.parts.bulbs === 12;
  ok(`${model}_summer_hides_glowing_garland_and_switches_point_lights_off`, summerOk, ds);
  await p.evaluate(() => document.getElementById('seasonWinter')?.click());
  await p.waitForFunction(() => window.__season?.isWinter?.() === true, { timeout: 30000, polling: 100 });
  await sleep(800);
  const dw = await getD();
  const winterOk = dw && dw.visible === true && dw.bulbsVisible === true && dw.glowVisible === true && dw.haloVisible === true && dw.lightsOn === true && dw.lightIntensity > 0.1;
  ok(`${model}_return_to_winter_restores_glowing_garland_lights_and_halo`, winterOk, dw);
  report[model] = { twinkle0: d0, twinkle1: d1, themes: rows, summer: ds, winter: dw };
  await p.close();
}
await b.close();
ok('camper_garland_qa_no_page_or_console_errors', errs.length === 0, errs.slice(0, 10));
report.passed = passed; report.failed = failed; report.total = passed + failed; report.results = results; report.errors = errs;
fs.writeFileSync(path.join(OUT, LIVE ? 'camper_garland_live_report.json' : 'camper_garland_qa_report.json'), JSON.stringify(report, null, 2));
console.log(`CAMPER_GARLAND_QA ${passed}/${passed + failed} passed; errors=${failed}`);
process.exit(failed ? 1 : 0);
