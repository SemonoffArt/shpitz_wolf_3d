// End-to-end QA of the winter / New Year mode and the winter-summer switch.
// Winter is the default on every load; summer restores the original palette,
// hides snow/decorations while keeping the plain fir by the campfire.
// Run: node winter_qa.mjs   (expects the local server on http://127.0.0.1:8765/)
import puppeteer from 'puppeteer-core';
import fs from 'fs';

const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = 'D:/7Art/shptz/_work/test_shape';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { errors: [], checks: {}, desktop: {}, mobile: {}, matrix: {}, shots: [] };
const ok = (name, pass, info) => {
  report.checks[name] = pass === true ? { pass: true, ...(info || {}) } : { pass: false, info };
  if (pass !== true) console.log('FAIL', name, JSON.stringify(info));
};

const launch = (w = 1440, h = 900) => puppeteer.launch({
  executablePath: chrome, headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars', `--window-size=${w},${h}`],
  defaultViewport: { width: w, height: h, deviceScaleFactor: 1 }, protocolTimeout: 300000,
});

async function boot(page) {
  page.on('pageerror', (e) => report.errors.push('PAGEERR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') report.errors.push('CONSOLE ' + m.text()); });
  await page.goto('http://127.0.0.1:8765/', { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => document.getElementById('loader')?.classList.contains('hidden'), { timeout: 120000, polling: 150 });
  await page.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' });
  // Auto-rotation now CONTINUES through manual interactions/reset (only its switch turns it off)
  // and is frame-rate independent; pause it through its own switch so screen-space coordinates
  // of the fir/penguins/snowman stay deterministic during this positional winter QA.
  await page.evaluate(() => {
    const s = document.getElementById('spinToggle'); if (s && s.getAttribute('aria-pressed') === 'true') s.click();
    const r = document.getElementById('resetView'); if (r) r.click(); // exact home framing for deterministic screen coordinates
    // At exact desktop home the outermost fir branch touches the right edge by ~2 px; a tiny
    // +0.018 rad azimuth keeps the whole fir in frame and matches the old QA framing.
    if (window.innerWidth >= 1024 && window.__fauna && window.__fauna.setOrbit) window.__fauna.setOrbit(0.750, 1.375, 7.78);
  });
  await new Promise((r) => setTimeout(r, 350));
}

const snap = (page) => page.evaluate(() => {
  const S = window.__season, W = window.__winter, T = W._tree, sn = W._snow;
  const info = S.info();
  const rect = (sel) => {
    const el = document.querySelector(sel); if (!el) return null;
    const r = el.getBoundingClientRect();
    return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height), hidden: el.hidden || r.width === 0 };
  };
  const appBg = getComputedStyle(document.getElementById('app')).backgroundImage;
  return {
    season: info.season, isWinter: info.isWinter, isSummer: info.isSummer, defaultWinter: info.defaultWinter,
    winterMode: info.winterMode,
    caption: info.caption, title: info.title, theme: info.theme, toggle: info.toggle,
    lighting: info.lighting, groundMap: info.groundMap, forest: info.forest,
    camperSnow: info.camperSnow, camperDecor: info.camperDecor, stump: info.stump, hares: info.hares,
    drifts: W ? W.driftObstacles : [],
    tracks: info.winterMode ? info.winterMode.tracks : null,
    animals: window.__fauna.state().animals.map((a) => ({ id: a.id, kind: a.kind, x: a.x, y: a.y, z: a.z, yaw: a.yaw, reactT: a.reactT, flyT: a.flyT })),
    treeScreen: S.treeScreen(),
    dom: {
      season: document.documentElement.dataset.season,
      winterPressed: document.getElementById('seasonWinter').getAttribute('aria-pressed'),
      summerPressed: document.getElementById('seasonSummer').getAttribute('aria-pressed'),
      labels: [document.getElementById('seasonWinter').innerText.trim(), document.getElementById('seasonSummer').innerText.trim()],
      groupLabel: document.getElementById('seasonToggle').getAttribute('aria-label'),
      themeMeta: document.querySelector('meta[name=theme-color]').getAttribute('content'),
      title: document.title,
      caption: document.getElementById('sceneCaptionText').textContent,
      appBgWinter: appBg.includes('rgb(34, 57, 84)') || appBg.includes('#223954'),
      overflowX: document.documentElement.scrollWidth > innerWidth + 1,
      overflowY: document.documentElement.scrollHeight > innerHeight + 1,
      scrollW: document.documentElement.scrollWidth, innerW: innerWidth,
    },
    scene: {
      treeParentVisible: T.group.parent ? T.group.parent.visible : null,
      treeParentName: T.group.parent ? T.group.parent.name : null,
      treePosition: T.group.position.toArray().map((n) => +n.toFixed(2)),
      treeScale: T.group.scale.x,
      decorVisible: T.decor.visible,
      decorChildren: T.decor.children.map((c) => c.name || c.type),
      bulbs: T.decor.children.find((c) => c.name === 'GarlandBulbs')?.count || 0,
      bulbGlow: T.decor.children.find((c) => c.name === 'GarlandGlow')?.geometry?.attributes?.position?.count || 0,
      baubleMeshes: T.decor.children.filter((c) => c.name === 'Baubles').map((m) => m.count),
      gifts: T.decor.children.filter((c) => c.name === 'Group').length,
      starVisible: T.starGlow.visible,
      tierColors: T.tierMats.map((m) => '#' + m.color.getHexString()),
      treeLight: +T.treeLight.intensity.toFixed(2),
      capNames: sn.capGroup.children.map((c) => c.name),
      capCounts: sn.capGroup.children.map((c) => c.count),
      capVisible: sn.capGroup.visible,
      rockCaps: sn.rockCaps.length,
      rockCapsVisible: sn.rockCaps.filter((c) => c.visible).length,
      stumpSnowVisible: sn.stumpSnow.visible,
      driftsVisible: sn.groundSnowGroup.visible,
      pileCount: sn.pileInst.count,
      flakesVisible: sn.flakes.visible,
      nearVisible: sn.near.visible,
      flakeCount: sn.flakeGeo.attributes.position.count,
      nearCount: sn.nearGeo.attributes.position.count,
      flakeY: +sn.flakeGeo.attributes.position.array[1].toFixed(3),
      flakeX: +sn.flakeGeo.attributes.position.array[0].toFixed(3),
      nearY: +sn.nearGeo.attributes.position.array[1].toFixed(3),
      starPulse: +T.starGlow.scale.x.toFixed(3),
      snowman: W._snowman ? {
        visible: W._snowman.visible,
        parentVisible: W._snowman.parent ? W._snowman.parent.visible : null,
        parentName: W._snowman.parent ? W._snowman.parent.name : null,
        position: W._snowman.position.toArray().map((n) => +n.toFixed(2)),
        rotationY: +W._snowman.rotation.y.toFixed(2),
        scale: +W._snowman.scale.x.toFixed(2),
        children: W._snowman.children.map((c) => c.name || c.type),
        hatChildren: (W._snowman.children.find((c) => c.name === 'SnowmanHat')?.children || []).map((c) => c.name || c.type),
        instanced: W._snowman.children.filter((c) => c.isInstancedMesh).map((c) => [c.name, c.count]),
        materialColors: (() => {
          const out = new Set();
          W._snowman.traverse((c) => { if (c.isMesh && c.material && c.material.color) out.add('#' + c.material.color.getHexString()); });
          return [...out].sort();
        })(),
      } : null,
    },
    snowmanScreen: (() => {
      const sm = W.debug().snowman;
      if (!sm) return null;
      const P = (y) => S.project(sm.x, y, sm.z).map(Math.round);
      return { base: P(0), mid: P(sm.height * 0.5), top: P(sm.height) };
    })(),
    obstacleInfo: (() => {
      const obs = window.__fauna.obstacles();
      return {
        total: obs.length,
        snowman: obs.filter((o) => o.kind === 'snowman').length,
        kinds: obs.reduce((m, o) => { m[o.kind] = (m[o.kind] || 0) + 1; return m; }, {}),
      };
    })(),
    layout: {
      brand: rect('.brand'), top: rect('.top-actions'), topRow: rect('.top-row'), seasonBox: rect('#seasonToggle'),
      winterBtn: rect('#seasonWinter'), summerBtn: rect('#seasonSummer'), forest: rect('#forestToggle'),
      actions: rect('.action-row'), info: rect('#liveryInfo'), dock: rect('.dock'), caption: rect('.scene-caption'),
    },
    fauna: {
      counts: window.__fauna.counts,
      penguins: window.__fauna.screen().filter((a) => a.kind === 'penguin').map((a) => {
        const st = window.__fauna.state().animals.find((s) => s.id === a.id) || {};
        return { id: a.id, x: a.x, y: a.y, wx: st.x, wz: st.z, wy: st.y, yaw: st.yaw, onScreen: a.onScreen, pick: window.__fauna.pickAt(a.x, a.y), top: document.elementFromPoint(a.x, a.y)?.id || null };
      }),
    },
  };
});

const ov = (a, b) => {
  if (!a || !b || a.hidden || b.hidden) return 0;
  const x = Math.min(a.r, b.r) - Math.max(a.l, b.l);
  const y = Math.min(a.b, b.b) - Math.max(a.t, b.t);
  return x > 1 && y > 1 ? Math.round(x * y) : 0;
};

/* ══════════ 1. Desktop 1440×900: default winter, toggle, keyboard, reload ══════════ */
{
  const browser = await launch(1440, 900);
  const page = await browser.newPage();
  await boot(page);
  const d = report.desktop;
  await sleep(600);
  const raw = await page.evaluate(async () => (await fetch('./index.html')).text());
  const rawApp = await page.evaluate(async () => (await fetch('./app.js')).text());
  d.staticHtml = {
    defaultWinter: /<html[^>]*data-season="winter"/.test(raw),
    themeWinter: /name="theme-color" content="#2f4a62"/.test(raw),
    desc: /зимний новогодний режим/i.test(raw),
    toggleButtons: /id="seasonWinter"/.test(raw) && /id="seasonSummer"/.test(raw),
      winterScript: /import \{ createWinter, createCamperSnow, createCamperDecor \} from '\.\/winter\.js(?:\?v=\d+)?'/.test(rawApp) && /createWinter\(/.test(rawApp) && /createCamperSnow\(/.test(rawApp) && /createCamperDecor\(/.test(rawApp),
  };
  ok('static_html_defaults_to_winter', d.staticHtml.defaultWinter && d.staticHtml.themeWinter && d.staticHtml.desc && d.staticHtml.toggleButtons && d.staticHtml.winterScript, d.staticHtml);

  const w0 = await snap(page);
  d.winter0 = w0;
  ok('default_mode_is_winter', w0.season === 'winter' && w0.isWinter === true && w0.isSummer === false && w0.defaultWinter === true && w0.dom.season === 'winter', { season: w0.season, dom: w0.dom.season });
  ok('winter_switch_initial_state', w0.toggle.winterPressed === 'true' && w0.toggle.summerPressed === 'false' && w0.dom.winterPressed === 'true' && w0.dom.summerPressed === 'false' && w0.dom.labels.join('|') === 'Зима|Лето', { toggle: w0.toggle, labels: w0.dom.labels });
  ok('winter_titles_and_theme', /зимняя поляна/.test(w0.title) && w0.dom.title === w0.title && w0.caption === 'Camp · зимняя поляна у леса' && w0.theme === '#2f4a62' && w0.dom.themeMeta === '#2f4a62', { title: w0.title, caption: w0.caption, theme: w0.theme });
  ok('winter_sky_atmosphere', w0.dom.appBgWinter === true && w0.lighting.exposure > 1 && w0.lighting.sun < 2.0 && w0.lighting.hemi < 1.0, { bg: w0.dom.appBgWinter, lighting: w0.lighting });

  // ── scene content: decorated tree, snow, winter palette ─────────────────
  const tr = w0.winterMode.tree, sn = w0.winterMode.snow, sc = w0.scene;
  const pos = sc.treePosition;
  const fireDist = Math.hypot(pos[0] - 3.15, pos[2] - 2.60);
  const penguinDist = Math.min(...w0.fauna.penguins.map((p) => Math.hypot(pos[0] - p.wx, pos[2] - p.wz)));
  d.treeMetrics = { pos, fireDist: +fireDist.toFixed(2), penguinDist: +penguinDist.toFixed(2), height: tr.height, scale: tr.scale };
  ok('tree_is_small_fir_near_campfire', tr.tiers === 5 && tr.height >= 1.9 && tr.height <= 2.15 && pos[0] === 3.3 && pos[2] === 0.46 && fireDist > 1.6 && fireDist < 2.6 && penguinDist > 0.95,
    d.treeMetrics);
  ok('tree_is_decorated_in_winter', tr.decorated === true && sc.decorVisible === true && tr.garlandBulbs === 58 && sc.bulbs === 58 && sc.bulbGlow === 58 && tr.garlandTurns === 2.9 && tr.baubles === 27 && tr.starToys === 3 && tr.ornaments === 30 && sc.baubleMeshes.reduce((a, b) => a + b, 0) === 27 && sc.baubleMeshes.length === 6 && tr.gifts === 4 && sc.starVisible === true && tr.starFlipped === true,
    { tr, bulbs: sc.bulbs, glow: sc.bulbGlow, baubleMeshes: sc.baubleMeshes, gifts: sc.gifts });
  ok('tree_decor_objects_present', sc.decorChildren.includes('GarlandBulbs') && sc.decorChildren.includes('GarlandGlow') && sc.decorChildren.includes('GarlandString') && sc.decorChildren.filter((n) => n === 'Baubles').length === 6 && sc.decorChildren.includes('TreeDecorations') === false && sc.decorChildren.length >= 40,
    { children: sc.decorChildren.slice(0, 18), total: sc.decorChildren.length });
  ok('tree_has_warm_garland_lights', tr.lightsOn === true && tr.star === true && sc.treeLight > 1.5 && sc.starVisible === true, { light: sc.treeLight, star: sc.star });

  // ── snowman standing beside the fir (winter only) ────────────────────
  {
    const sm = w0.winterMode.snowman, smc = sc.snowman, sms = w0.snowmanScreen, oi = w0.obstacleInfo;
    const dTree = +Math.hypot(sm.x - pos[0], sm.z - pos[2]).toFixed(2);
    const dP1 = +Math.hypot(sm.x - 2.54, sm.z - 1.57).toFixed(2);
    const dP2 = +Math.hypot(sm.x - 3.44, sm.z - 1.48).toFixed(2);
    const dFire = +Math.hypot(sm.x - 3.15, sm.z - 2.60).toFixed(2);
    d.snowman = { sm, smc, sms, dTree, dP1, dP2, dFire, oi };
    ok('snowman_built_beside_fir_with_classic_parts', !!sm && sm.visible === true && sm.x === 2.57 && sm.z === 0.63 && Math.abs(sm.rot - 0.34) < 0.001 && sm.scale === 0.88 && sm.height >= 1.2 && sm.height <= 1.3
      && sm.parts.snowballs === 3 && sm.parts.baseMound === 1 && sm.parts.coalDots === 10 && sm.parts.eyes === 2 && sm.parts.mouthDots === 5 && sm.parts.buttons === 3
      && sm.parts.cheeks === 2 && sm.parts.carrotNose === 1 && sm.parts.twigs === 6 && sm.parts.scarfWrap === 1 && sm.parts.scarfTrim === 1 && sm.parts.scarfTail === 3
      && sm.parts.hat === 1 && sm.parts.hatSnow === 1 && sm.parts.hollyLeaves === 2 && sm.parts.hollyBerries === 3
      && sm.bounds.min[1] >= -0.05 && sm.bounds.max[1] <= 1.3 && sm.bounds.min[0] >= 2.05 && sm.bounds.max[0] <= 3.1 && sm.bounds.min[2] >= 0.25 && sm.bounds.max[2] <= 1.02, sm);
    ok('snowman_is_low_poly_forest_child_with_coal_scarf_hat', !!smc && smc.visible === true && smc.parentVisible === true && smc.parentName === w0.scene.treeParentName && smc.position[0] === 2.57 && smc.position[2] === 0.63 && smc.scale === 0.88 && Math.abs(smc.rotationY - 0.34) < 0.001
      && smc.children.includes('SnowmanCoal') && smc.children.includes('SnowmanScarf') && smc.children.includes('SnowmanScarfTail') && smc.children.includes('SnowmanHat') && smc.hatChildren.includes('SnowmanHatSnow')
      && smc.instanced.length === 1 && smc.instanced[0][0] === 'SnowmanCoal' && smc.instanced[0][1] === 10
      && smc.materialColors.includes('#fcfdff') && smc.materialColors.includes('#e6eef6') && smc.materialColors.includes('#1e252c') && smc.materialColors.includes('#c43c36') && smc.materialColors.includes('#f08a32') && smc.materialColors.includes('#f0c35a') && smc.materialColors.includes('#2e6b4d') && smc.materialColors.includes('#d93a34'), smc);
    ok('snowman_clear_of_penguins_fire_and_next_to_fir_inside_tree_nav_obstacle', dTree >= 0.68 && dTree <= 0.82 && (dTree - 0.31 * sm.scale) <= 0.5 && dP1 > 0.85 && dP2 > 1.1 && dFire > 1.8
      && oi.total === 111 && oi.snowman === 0 && oi.kinds.tree === 65 && oi.kinds.drift === 8 && oi.kinds.rock === 12, { dTree, dP1, dP2, dFire, bodyEdgeFromTree: +(dTree - 0.31 * sm.scale).toFixed(3), oi });
    ok('snowman_visible_on_desktop_home_left_of_fir_above_dock', !!sms && sms.top[1] > 0 && sms.mid[1] < 751 && sms.base[1] <= 900 && sms.base[0] >= 1020 && sms.base[0] <= 1110 && sms.base[0] < w0.treeScreen.bounds.left - 20 && sms.top[1] < sms.mid[1] && sms.mid[1] < sms.base[1], sms);
  }

  ok('snowfall_and_snow_caps_active', sn.falling === true && sn.flakes === 1140 && sn.drifts === 8 && sn.rockCaps === 12 && sn.coniferCaps === 168 && sc.capNames.length === 4 && sc.capCounts.every((c) => c === 42) && sc.capVisible === true && sc.rockCapsVisible === 12 && sc.stumpSnowVisible === true && sc.driftsVisible === true && sc.flakesVisible === true && sc.nearVisible === true && sc.flakeCount === 1050 && sc.nearCount === 90 && sc.pileCount === 8,
    { sn, caps: sc.capCounts, rocks: sc.rockCapsVisible, flakes: [sc.flakeCount, sc.nearCount], pile: sc.pileCount });
  ok('winter_palette_and_ground', w0.groundMap === 'snow' && w0.forest.grassVisible === false && w0.forest.flowersVisible === false && w0.forest.motesVisible === false && w0.forest.pineColor === '#234a43' && w0.forest.bushColor === '#b6c4c9' && w0.forest.rockColor === '#aab6bf' && w0.forest.hillColor === '#96adc2',
    { ground: w0.groundMap, forest: w0.forest });
  ok('tree_fully_visible_on_desktop_home', w0.treeScreen.inViewport === true && w0.treeScreen.base[1] <= 900 && w0.treeScreen.star[1] >= 0 && w0.treeScreen.bounds.left >= 0 && w0.treeScreen.bounds.right <= 1440 && w0.treeScreen.bounds.left > 1130,
    w0.treeScreen);
  // ── tighter pair of penguins on an arc around the campfire ──────────────
  {
    const pg = w0.fauna.penguins;
    const fireR = pg.map((p) => Math.hypot(p.wx - 3.15, p.wz - 2.60));
    const fireA = pg.map((p) => Math.atan2(p.wx - 3.15, p.wz - 2.60));
    let sep = Math.abs(fireA[0] - fireA[1]); if (sep > Math.PI) sep = Math.PI * 2 - sep;
    const arcDeg = +(sep * 180 / Math.PI).toFixed(1);
    const faceDot = pg.map((p) => { const dx = 3.15 - p.wx, dz = 2.60 - p.wz, d = Math.hypot(dx, dz); return +((Math.cos(p.yaw) * dx + (-Math.sin(p.yaw)) * dz) / d).toFixed(3); });
    const pDist = +Math.hypot(pg[1].wx - pg[0].wx, pg[1].wz - pg[0].wz).toFixed(2);
    const treeClear = pg.map((p) => +Math.hypot(p.wx - 3.3, p.wz - 0.46).toFixed(2));
    d.penguinArc = { penguins: pg.map((p) => ({ id: p.id, wx: p.wx, wz: p.wz, yaw: +p.yaw.toFixed(3), x: p.x, y: p.y, onScreen: p.onScreen, pick: p.pick, top: p.top })), fireR: fireR.map((r) => +r.toFixed(2)), arcDeg, pDist, faceDot, treeClear };
    ok('penguins_very_close_pair_on_short_arc_around_campfire', pg.length === 2 && Math.abs(pg[0].wx - 2.54) < 0.05 && Math.abs(pg[0].wz - 1.57) < 0.05 && Math.abs(pg[1].wx - 3.44) < 0.05 && Math.abs(pg[1].wz - 1.48) < 0.05 && fireR.every((r) => r > 1.1 && r < 1.3) && Math.abs(fireR[0] - fireR[1]) < 0.12 && arcDeg > 40 && arcDeg < 55 && pg.every((p) => p.wz < 2.6) && pDist > 0.86 && pDist < 1.0 && faceDot.every((v) => v > 0.9), d.penguinArc);
    ok('penguins_even_closer_than_previous_pair', Math.abs(pDist - 0.9) < 0.04 && Math.abs(arcDeg - 45.2) < 2.5 && fireR.every((r) => r < 1.22) && treeClear[1] > 1.0, { pDist, arcDeg, fireR: fireR.map((r) => +r.toFixed(2)), treeClear });
    ok('penguins_clear_of_fir_and_visible_on_desktop_home', treeClear.every((v) => v > 0.98) && pg.every((p) => p.onScreen === true && p.pick === p.id && p.top === 'scene') && pg[0].x < pg[1].x && pg[0].y <= 752 && pg[1].x >= 1160 && w0.treeScreen.inViewport === true, { treeClear, penguins: pg, tree: w0.treeScreen.bounds });
    ok('closer_penguins_still_above_dock_and_right_of_dock_on_desktop', pg[0].y <= 752 && pg[1].x >= 1160 && pg[1].y >= pg[0].y, { p1: [pg[0].x, pg[0].y], p2: [pg[1].x, pg[1].y], dockTop: 751, dockRight: 1130 });
  }

  // ── snow on the camper surfaces ─────────────────────────────────────────
  {
    const cs = w0.camperSnow, b = cs && cs.bounds;
    const coverOk = !!cs && cs.livery === 'white' && cs.season === true && cs.visible === true && cs.roofVisible === true && cs.awningVisible === true && cs.boxVisible === true && cs.tailVisible === true && !('rackVisible' in cs) && cs.parts.roof === 10 && cs.parts.awning === 3 && !('rack' in cs.parts) && cs.parts.box === 5 && cs.parts.tail === 6 && cs.total === 24;
    const boundsOk = !!b && b.roof.min[1] <= 2.48 && b.roof.max[1] >= 2.62 && b.roof.max[0] - b.roof.min[0] >= 3.1 && b.roof.max[2] - b.roof.min[2] >= 2.1 && b.roof.min[0] <= -2.0 && b.roof.max[0] >= 0.9 && b.roof.min[2] <= -1.05 && b.roof.max[2] >= 0.85
      && b.awning.min[0] <= -1.8 && b.awning.max[0] >= 0.5 && b.awning.min[2] <= 0.88 && b.awning.max[2] >= 1.0 && b.awning.max[1] >= 2.53 && b.awning.min[1] <= 2.42
      && !('rack' in b)
      && b.box.min[0] >= 1.0 && b.box.max[0] <= 1.6 && b.box.min[2] <= -0.58 && b.box.max[2] >= 0.38 && b.box.min[1] <= 0.86 && b.box.max[1] >= 0.90
      && b.tail.min[0] <= -2.15 && b.tail.max[0] <= -2.0 && b.tail.min[1] <= 1.06 && b.tail.max[1] >= 1.09 && b.tail.min[1] >= 1.0 && b.tail.min[2] <= -1.0 && b.tail.max[2] >= 0.75 && b.tail.min[2] >= -1.12 && b.tail.max[2] <= 0.86;
    d.camperSnow = cs;
    ok('camper_snow_covers_roof_awning_box_and_tail_lights_no_rack', coverOk && boundsOk, { cs });
    ok('snow_on_tail_lights_is_small_and_above_lamp_tops', cs.parts.tail === 6 && cs.bounds.tail.max[1] - cs.bounds.tail.min[1] <= 0.12 && cs.bounds.tail.max[1] <= 1.13 && cs.bounds.tail.min[1] >= 1.02 && cs.bounds.tail.max[2] - cs.bounds.tail.min[2] < 2.0, { tail: cs.bounds.tail });
  }
  ok('winter_hares_are_white', w0.hares && w0.hares.winter === true && w0.hares.colors.hare === '#f1efe8' && w0.hares.colors.hareDark === '#cdd6da' && w0.hares.colors.hareCream === '#fdfcf8' && w0.hares.colors.hareEar === '#ecd6cf' && w0.hares.colors.hareNose === '#8c7578', w0.hares);
  ok('winter_deciduous_trees_are_bare_branches_only', w0.forest.deciduousLeavesTotal === 66 && w0.forest.deciduousLeavesVisible === 0 && w0.forest.bareBranches.visible === true && w0.forest.bareBranches.trees === 22 && w0.forest.bareBranches.branches === 594 && w0.winterMode.bare.visible === true, { forest: w0.forest, bare: w0.winterMode.bare });
  ok('snow_clumps_lie_on_bare_branches', w0.forest.bareBranches.snowClumps === 792 && w0.forest.bareBranches.snowVisible === true && w0.winterMode.bare.snowClumps === 792 && w0.winterMode.bare.snowVisible === true && w0.winterMode.bare.visible === true, { bare: w0.winterMode.bare });
  {
    const cd = w0.camperDecor, b = cd && cd.bounds;
    // Latest follow-up: NO wreath anywhere; garlands right of the door and at
    // the front removed completely (with their bows/baubles). Only the rear/
    // left garland above the side window remains: 12 bulbs, 2 bows, 1 bauble.
    const decOk = !!cd && cd.visible === true && cd.bulbsVisible === true && cd.parts.wreath === 0
      && cd.parts.sideRearSwags === 2 && cd.parts.sideFrontSwags === 0 && cd.parts.noseSwags === 0 && cd.parts.bulbs === 12
      && cd.parts.bows === 2 && cd.parts.ornaments === 1
      && cd.bounds.wreath === undefined && cd.bounds.sideGarlandFront === undefined && cd.bounds.frontGarland === undefined;
    const bOk = !!b && b.sideGarlandRear
      && b.sideGarlandRear.min[0] <= -1.8 && b.sideGarlandRear.max[0] <= -0.40 && b.sideGarlandRear.max[0] >= -0.42
      && b.sideGarlandRear.min[1] <= 2.15 && b.sideGarlandRear.max[1] >= 2.27 && b.sideGarlandRear.min[2] >= 0.93
      && b.bows.min[0] <= -1.88 && b.bows.max[0] <= -0.34 && b.bows.max[0] >= -0.40 && b.bows.min[1] <= 2.22 && b.bows.max[1] >= 2.33
      && b.ornaments.min[0] <= -1.14 && b.ornaments.max[0] <= -1.02 && b.ornaments.min[2] >= 0.90 && b.ornaments.max[2] >= 0.98 && b.ornaments.max[1] >= 2.27;
    d.camperDecor = cd;
    ok('camper_decor_only_left_garland_12_bulbs_2_bows_1_bauble_no_wreath', decOk && bOk, { cd });
    ok('camper_garlands_removed_right_of_door_and_front', cd.parts.sideFrontSwags === 0 && cd.parts.noseSwags === 0 && cd.doorZoneVertices === 0
      && b.sideGarlandRear.max[0] <= -0.40 && b.bows.max[0] <= -0.34 && b.ornaments.max[0] <= -1.02,
      { doorZoneVertices: cd.doorZoneVertices, rear: b.sideGarlandRear, bowMaxX: b.bows.max[0], ornamentMaxX: b.ornaments.max[0], removed: { rightOfDoorSwags: cd.parts.sideFrontSwags, frontSwags: cd.parts.noseSwags } });
  }
  ok('stump_moved_away_from_campfire', w0.stump && w0.stump.x === 4.4 && w0.stump.z === 3.1 && w0.stump.fireDistance === 1.35 && w0.stump.fireDistance > 1.3 && w0.stump.snow && w0.stump.snow.x === 4.4 && w0.stump.snow.z === 3.1 && w0.stump.mushrooms.length === 3 && w0.stump.mushrooms.every((m) => Math.hypot(m[0] - 3.15, m[1] - 2.60) > 1.3), w0.stump);

  // ── snowdrifts are small and registered as nav obstacles ────────────────
  {
    const dr = sn.driftList || [];
    const allObstacles = await page.evaluate(() => window.__fauna.obstacles());
    const obstacles = allObstacles.filter((o) => o.kind === 'drift');
    const rocks = allObstacles.filter((o) => o.kind === 'rock');
    const clearest = w0.animals.map((a) => ({ id: a.id, clear: +Math.min(...dr.map((q) => Math.hypot(a.x - q.x, a.z - q.z) - q.r)).toFixed(2) }));
    ok('snowdrifts_are_small_and_clear_of_all_animals', sn.drifts === 8 && dr.length === 8 && dr.every((q) => q.sz <= 1.18 && q.sx <= 0.86 && q.sy <= 0.23 && Math.hypot(q.x, q.z) <= 9.2) && obstacles.length === 8 && clearest.every((v) => v.clear >= 0.18), { drifts: dr, obstacles: obstacles.length, clearest });
    const goneDrift = (q) => (q.x === -4.35 && q.z === 3.1) || (q.x === -2.25 && q.z === 4.8) || (q.x === -4.35 && q.z === -3.25) || (q.x === 4.55 && q.z === -3.85);
    const removedRockAt = (x, z) => Math.abs(x - 4.43) < 0.02 && Math.abs(z - 5.4) < 0.02;
    ok('two_rear_right_and_two_left_flank_drifts_removed_rock_removed_outer_banks_kept',
      dr.every((q) => !goneDrift(q)) && obstacles.every((o) => !goneDrift(o))
      && dr.some((q) => q.x === -6.35 && q.z === 2.9) && dr.some((q) => q.x === -6.25 && q.z === -3.75)
      && dr.some((q) => q.x === 0.95 && q.z === -8.15) && dr.some((q) => q.x === 8.85 && q.z === 0.15)
      && rocks.length === 12 && !rocks.some((o) => removedRockAt(o.x, o.z))
      && rocks.some((o) => Math.abs(o.x - 0.94) < 0.02 && Math.abs(o.z - 6.2) < 0.02)
      && rocks.some((o) => Math.abs(o.x + 6.44) < 0.02 && Math.abs(o.z + 3.06) < 0.02)
      && rocks.some((o) => Math.abs(o.x - 10.45) < 0.02 && Math.abs(o.z - 2.07) < 0.02),
      { drifts: dr.map((q) => [q.x, q.z]), obstacles: obstacles.length, rocks: rocks.length, removedDrifts: [[-4.35, 3.1], [-2.25, 4.8], [-4.35, -3.25], [4.55, -3.85]], removedRock: [4.43, 5.4], outerKept: [[-6.35, 2.9], [-6.25, -3.75], [0.95, -8.15], [8.85, 0.15]] });
  }

  // animation is actually running (sample twice).  Software GL can take >1 s
  // per frame, so wait for the flake buffer to actually advance before the second
  // sample instead of relying on a fixed wall-clock sleep; a paused/frozen app
  // still fails after the 9 s timeout.
  await page.waitForFunction((prev) => {
    const W = window.__winter, sn = W && W._snow; if (!sn) return false;
    const a = sn.flakeGeo.attributes.position.array, n = sn.nearGeo.attributes.position.array;
    return Math.abs(a[1] - prev[1]) > 0.001 || Math.abs(a[0] - prev[0]) > 0.001 || Math.abs(n[1] - prev[2]) > 0.001;
  }, { timeout: 9000, polling: 100 }, [sc.flakeX, sc.flakeY, sc.nearY]).catch(() => {});
  await sleep(180);
  const w1 = await snap(page);
  ok('snowfall_animates', sc.flakeY !== w1.scene.flakeY && sc.flakeX !== w1.scene.flakeX && sc.nearY !== w1.scene.nearY && w1.scene.flakeY >= 0 && w1.scene.flakeY <= 7.6, { before: [sc.flakeX, sc.flakeY, sc.nearY], after: [w1.scene.flakeX, w1.scene.flakeY, w1.scene.nearY] });
  ok('tree_star_twinkles', Math.abs(w1.scene.starPulse - sc.starPulse) > 0.002 || Math.abs(w1.scene.treeLight - sc.treeLight) > 0.01, { before: [sc.starPulse, sc.treeLight], after: [w1.scene.starPulse, w1.scene.treeLight] });

  // ── «Кофр» toggle: only the snow cap on the box lid follows the box ─────
  await page.click('#boxToggle'); await sleep(420);
  const cbOff = await snap(page);
  ok('camper_box_snow_hides_with_box', cbOff.camperSnow.boxVisible === false && cbOff.camperSnow.boxAllowed === false && cbOff.camperSnow.roofVisible === true && cbOff.camperSnow.awningVisible === true && cbOff.camperSnow.tailVisible === true && cbOff.camperSnow.visible === true && !('rack' in cbOff.camperSnow.parts) && cbOff.camperSnow.parts.tail === 6 && cbOff.camperSnow.total === 24, { box: cbOff.camperSnow.boxVisible, roof: cbOff.camperSnow.roofVisible, tail: cbOff.camperSnow.tailVisible, total: cbOff.camperSnow.total });
  ok('camper_decor_stays_when_box_hidden', cbOff.camperDecor.visible === true && cbOff.camperDecor.bulbsVisible === true && cbOff.camperDecor.parts.bulbs === 12 && cbOff.camperDecor.parts.bows === 2 && cbOff.camperDecor.doorZoneVertices === 0, { decor: cbOff.camperDecor.parts, visible: cbOff.camperDecor.visible });
  await page.click('#boxToggle'); await sleep(420);
  const cbOn = await snap(page);
  ok('camper_box_snow_returns_with_box', cbOn.camperSnow.boxVisible === true && cbOn.camperSnow.boxAllowed === true && cbOn.camperSnow.visible === true && cbOn.camperSnow.total === 24 && cbOn.camperSnow.parts.roof === 10 && cbOn.camperSnow.parts.awning === 3 && cbOn.camperSnow.parts.box === 5 && cbOn.camperSnow.parts.tail === 6, { box: cbOn.camperSnow.boxVisible, total: cbOn.camperSnow.total, parts: cbOn.camperSnow.parts });

  // ── footprints: appear behind walkers, fade, then expire ───────────────
  await page.waitForFunction(() => { const tr = window.__season.info().winterMode.tracks; return tr.active > 0 && tr.kinds.hare > 0 && tr.kinds.goose > 0 && tr.kinds.birds > 0; }, { timeout: 14000, polling: 150 }).catch(() => {});
  const trA = await snap(page);
  const markAudit = await page.evaluate(() => {
    const W = window.__winter, marks = W._tracks.getMarks(), dr = W.driftObstacles, now = W._tracks.getClock();
    return {
      total: marks.length,
      kinds: marks.reduce((o, m) => { o[m.kind] = (o[m.kind] || 0) + 1; return o; }, {}),
      inFire: marks.filter((m) => Math.hypot(m.x - 3.15, m.z - 2.6) < 0.82).length,
      inDrift: marks.filter((m) => dr.some((d) => Math.hypot(m.x - d.x, m.z - d.z) < d.r - 0.02)).length,
      expired: marks.filter((m) => now - m.born >= m.life).length,
      badY: marks.filter((m) => !(m.life > 0) || Math.abs(m.size) > 2).length,
    };
  });
  ok('footprints_appear_behind_walking_animals', trA.tracks.active > 0 && trA.tracks.meshVisible === true && trA.tracks.kinds.hare > 0 && trA.tracks.kinds.goose > 0 && trA.tracks.kinds.birds > 0 && trA.tracks.kinds.penguin === 0 && markAudit.total === trA.tracks.active && markAudit.inFire === 0 && markAudit.inDrift === 0 && markAudit.expired === 0 && trA.tracks.lifetimes.hare === 9.5 && trA.tracks.lifetimes.goose === 12 && trA.tracks.lifetimes.birds === 6.5, { tracks: trA.tracks, markAudit });
  const fade0 = await page.evaluate(() => {
    const W = window.__winter, marks = W._tracks.getMarks(), now = W._tracks.getClock();
    const h = marks.filter((m) => m.kind === 'hare' && now - m.born >= 0.8 && now - m.born <= 4.2);
    if (!h.length) return null;
    const q = h[0];
    window.__qaMark = { born: q.born, kind: q.kind, x: q.x, z: q.z };
    return { age: +(now - q.born).toFixed(2), alpha: +W._tracks.alphaOf(q).toFixed(3), clock: +now.toFixed(2) };
  });
  // Wait for real age/alpha progression instead of a fixed sleep: software WebGL can stall a frame.
  await page.waitForFunction((age0, alpha0) => {
    const W = window.__winter, q = window.__qaMark; if (!q) return false;
    const m = W._tracks.getMarks().find((x) => x.born === q.born && x.kind === q.kind && x.x === q.x && x.z === q.z);
    if (!m) return false;
    const now = W._tracks.getClock();
    return now - m.born >= age0 + 0.35 && W._tracks.alphaOf(m) <= alpha0 - 0.03;
  }, { timeout: 16000, polling: 150 }, fade0.age, fade0.alpha).catch(() => {});
  const fade1 = await page.evaluate(() => {
    const W = window.__winter, q = window.__qaMark, now = W._tracks.getClock();
    const m = q && W._tracks.getMarks().find((x) => x.born === q.born && x.kind === q.kind && x.x === q.x && x.z === q.z);
    return m ? { found: true, age: +(now - m.born).toFixed(2), alpha: +W._tracks.alphaOf(m).toFixed(3), clock: +now.toFixed(2) } : { found: false, clock: +now.toFixed(2) };
  });
  ok('footprints_fade_gradually', !!fade0 && fade1.found === true && fade1.alpha < fade0.alpha - 0.02 && fade1.alpha > 0.03 && fade1.age > fade0.age + 0.2, { fade0, fade1 });
  const qaMark = await page.evaluate(() => window.__qaMark);
  await page.waitForFunction((q) => !window.__winter._tracks.getMarks().some((x) => x.born === q.born && x.kind === q.kind && x.x === q.x && x.z === q.z), { timeout: 28000, polling: 150 }, qaMark).catch(() => {});
  const fade2 = await page.evaluate((q) => {
    const W = window.__winter, marks = W._tracks.getMarks(), now = W._tracks.getClock();
    return {
      oldGone: !marks.some((x) => x.born === q.born && x.kind === q.kind && x.x === q.x && x.z === q.z),
      active: marks.length, oldest: +(Math.max(0, ...marks.map((m) => now - m.born))).toFixed(2),
      expired: marks.filter((m) => now - m.born >= m.life).length,
      maxLife: window.__season.info().winterMode.tracks.maxLife, meshVisible: W._tracks.mesh.visible,
    };
  }, qaMark);
  ok('footprints_expire_after_lifetime', fade2.oldGone === true && fade2.expired === 0 && fade2.oldest < fade2.maxLife && fade2.active > 0 && fade2.meshVisible === true, fade2);

  // click "Лето": original summer returns
  await page.click('#seasonSummer'); await sleep(900);
  const s0 = await snap(page); d.summer0 = s0;
  ok('summer_switch_state', s0.season === 'summer' && s0.isWinter === false && s0.dom.season === 'summer' && s0.toggle.winterPressed === 'false' && s0.toggle.summerPressed === 'true' && s0.dom.summerPressed === 'true', { season: s0.season, toggle: s0.toggle });
  ok('summer_titles_and_theme', s0.caption === 'Camp · поляна в лесу' && s0.title === 'Shpitz WOLF — 3D-модель кемпера PETSUN · летняя поляна' && s0.theme === '#273a2d' && s0.dom.themeMeta === '#273a2d' && s0.dom.appBgWinter === false, { caption: s0.caption, title: s0.title, theme: s0.theme });
  ok('summer_lighting_and_ground_restored', s0.groundMap === 'summer' && s0.lighting.exposure === 1.02 && s0.lighting.sun === 2.35 && s0.lighting.hemi === 1.08 && s0.lighting.fog === '#efe5ce' && s0.lighting.fogNear === 22 && s0.lighting.fogFar === 105, { ground: s0.groundMap, lighting: s0.lighting });
  ok('summer_forest_palette_restored', s0.forest.grassVisible === true && s0.forest.flowersVisible === true && s0.forest.motesVisible === true && s0.forest.pineColor === '#3d5944' && s0.forest.bushColor === '#758b56' && s0.forest.rockColor === '#999384' && s0.forest.hillColor === '#78938c', s0.forest);
  ok('summer_snow_and_decor_hidden', s0.scene.flakesVisible === false && s0.scene.nearVisible === false && s0.scene.capVisible === false && s0.scene.rockCapsVisible === 0 && s0.scene.stumpSnowVisible === false && s0.scene.driftsVisible === false && s0.scene.decorVisible === false && s0.scene.starVisible === false && s0.scene.treeLight === 0 && s0.winterMode.tree.decorated === false && s0.winterMode.snow.falling === false && s0.winterMode.snow.ground === 'summer' && s0.scene.snowman.visible === false && s0.scene.snowman.parentVisible === true && s0.winterMode.snowman.visible === false,
    { scene: { flakes: s0.scene.flakesVisible, caps: s0.scene.capVisible, rockCaps: s0.scene.rockCapsVisible, stump: s0.scene.stumpSnowVisible, drifts: s0.scene.driftsVisible, decor: s0.scene.decorVisible, light: s0.scene.treeLight } });
  ok('summer_keeps_plain_green_fir', s0.scene.treeParentVisible === true && s0.scene.decorVisible === false && s0.scene.tierColors[0] === '#2d5c3f' && s0.winterMode.tree.tiers === 5 && s0.treeScreen.inViewport === true, { tier0: s0.scene.tierColors[0], tree: s0.treeScreen.bounds });
  ok('summer_deciduous_leaves_return_branches_hide', s0.forest.deciduousLeavesTotal === 66 && s0.forest.deciduousLeavesVisible === 66 && s0.forest.bareBranches.visible === false && s0.forest.bareBranches.branches === 594 && s0.forest.bareBranches.snowVisible === false && s0.winterMode.bare.visible === false && s0.winterMode.bare.snowVisible === false, { forest: s0.forest, bare: s0.winterMode.bare });
  ok('summer_hares_are_brown_again', s0.hares && s0.hares.winter === false && s0.hares.colors.hare === '#b6a486' && s0.hares.colors.hareDark === '#8f7d63' && s0.hares.colors.hareCream === '#f2e8d2' && s0.hares.colors.hareEar === '#e4b9a5' && s0.hares.colors.hareNose === '#7a5850', s0.hares);
  ok('summer_camper_snow_and_footprints_hidden', s0.camperSnow.visible === false && s0.camperSnow.roofVisible === false && s0.camperSnow.awningVisible === false && !('rackVisible' in s0.camperSnow) && s0.camperSnow.boxVisible === false && s0.camperSnow.tailVisible === false && s0.camperSnow.season === false && s0.tracks.active === 0 && s0.tracks.meshVisible === false, { cs: { visible: s0.camperSnow.visible, season: s0.camperSnow.season, tail: s0.camperSnow.tailVisible }, tracks: s0.tracks });
  ok('summer_camper_decor_hidden', s0.camperDecor.visible === false && s0.camperDecor.bulbsVisible === false && s0.camperDecor.season === false, { decor: { visible: s0.camperDecor.visible, bulbs: s0.camperDecor.bulbsVisible } });
  ok('summer_leaves_other_controls_intact', await page.evaluate(() => document.getElementById('forestToggle').getAttribute('aria-pressed') === 'true' && document.getElementById('spinToggle').getAttribute('aria-pressed') === 'false' && document.getElementById('boxToggle').getAttribute('aria-pressed') === 'true' && document.getElementById('musicToggle').getAttribute('aria-pressed') === 'true' && window.__fauna.counts.hare === 3 && window.__fauna.counts.penguin === 2), 'controls');

  await page.screenshot({ path: `${OUT}/winter_qa_desktop_summer.png` });

  // click "Зима" again
  await page.click('#seasonWinter'); await sleep(900);
  const w2 = await snap(page);
  ok('click_winter_restores_winter', w2.season === 'winter' && w2.scene.decorVisible === true && w2.scene.flakesVisible === true && w2.scene.capVisible === true && w2.groundMap === 'snow' && w2.scene.treeLight > 1.5 && w2.scene.tierColors[0] === '#1c4439' && w2.forest.grassVisible === false && w2.scene.snowman.visible === true && w2.winterMode.snowman.visible === true, { season: w2.season, decor: w2.scene.decorVisible, flakes: w2.scene.flakesVisible, ground: w2.groundMap, snowman: w2.scene.snowman.visible });
  ok('winter_restores_bare_branches_white_hares_and_camper_snow', w2.forest.deciduousLeavesVisible === 0 && w2.forest.bareBranches.visible === true && w2.hares.colors.hare === '#f1efe8' && w2.hares.winter === true && w2.camperSnow.visible === true && w2.camperSnow.roofVisible === true && w2.camperSnow.boxVisible === true && w2.camperSnow.tailVisible === true && w2.camperSnow.total === 24 && w2.forest.bareBranches.snowVisible === true && w2.camperDecor.visible === true && w2.camperDecor.bulbsVisible === true && w2.camperDecor.parts.bulbs === 12 && w2.camperDecor.doorZoneVertices === 0, { forest: w2.forest, hares: w2.hares, camper: { visible: w2.camperSnow.visible, total: w2.camperSnow.total }, decor: w2.camperDecor.visible });
  await page.waitForFunction(() => window.__season.info().winterMode.tracks.active > 0, { timeout: 5000, polling: 150 }).catch(() => {});
  ok('winter_restores_footprint_emission', (await page.evaluate(() => window.__season.info().winterMode.tracks.active)) > 0, null);
  await page.screenshot({ path: `${OUT}/winter_qa_desktop_winter.png` });

  // clicking the already active option must not flip the state
  await page.click('#seasonWinter'); await sleep(350);
  ok('clicking_active_winter_keeps_winter', (await page.evaluate(() => window.__season.isWinter())) === true, null);

  // keyboard S toggles both ways without touching other controls
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.keyboard.press('s'); await sleep(700);
  const k1 = await page.evaluate(() => ({ season: document.documentElement.dataset.season, w: window.__season.isWinter(), forest: document.getElementById('forestToggle').getAttribute('aria-pressed'), spin: document.getElementById('spinToggle').getAttribute('aria-pressed'), box: document.getElementById('boxToggle').getAttribute('aria-pressed'), music: document.getElementById('musicToggle').getAttribute('aria-pressed') }));
  await page.keyboard.press('s'); await sleep(700);
  const k2 = await page.evaluate(() => ({ season: document.documentElement.dataset.season, w: window.__season.isWinter() }));
  ok('keyboard_s_toggles_winter_summer', k1.season === 'summer' && k1.w === false && k2.season === 'winter' && k2.w === true, { k1, k2 });
  ok('keyboard_s_leaves_other_controls', k1.forest === 'true' && k1.spin === 'false' && k1.box === 'true' && k1.music === 'true', k1);

  // forest off in winter: tree/fire vanish with the forest, snowfield & snowfall remain
  await page.click('#forestToggle'); await sleep(250);
  await page.waitForFunction(() => { const t = window.__winter._tracks; return t.getMarks().length === 0 && t.getActive() === false && !t.mesh.visible; }, { timeout: 6000, polling: 120 }).catch(() => {});
  await sleep(150);
  const fOff = await snap(page);
  ok('winter_forest_off_keeps_snow', fOff.scene.treeParentVisible === false && fOff.scene.flakesVisible === true && fOff.scene.nearVisible === true && fOff.scene.driftsVisible === true && fOff.caption === 'Camp · снежная поляна' && fOff.groundMap === 'snow' && fOff.scene.snowman.visible === true && fOff.scene.snowman.parentVisible === false && fOff.winterMode.snowman.visible === false, { parent: fOff.scene.treeParentVisible, flakes: fOff.scene.flakesVisible, drifts: fOff.scene.driftsVisible, caption: fOff.caption, snowman: { own: fOff.scene.snowman.visible, parent: fOff.scene.snowman.parentVisible, effective: fOff.winterMode.snowman.visible } });
  ok('winter_forest_off_hides_branches_clears_tracks_keeps_camper_snow', fOff.forest.bareBranches.visible === true && fOff.scene.treeParentVisible === false && fOff.forest.deciduousLeavesVisible === 0 && fOff.tracks.active === 0 && fOff.tracks.meshVisible === false && fOff.tracks.auto === false && fOff.camperSnow.visible === true && fOff.camperSnow.roofVisible === true && fOff.camperSnow.tailVisible === true && fOff.camperDecor.visible === true && fOff.camperDecor.bulbsVisible === true && fOff.forest.bareBranches.snowVisible === true && fOff.hares.colors.hare === '#f1efe8', { bare: fOff.forest.bareBranches, parent: fOff.scene.treeParentVisible, tracks: fOff.tracks, camper: fOff.camperSnow.visible });
  await page.screenshot({ path: `${OUT}/winter_qa_desktop_forest_off.png` });
  await page.click('#forestToggle'); await sleep(500);
  ok('winter_forest_on_restores_tree', (await page.evaluate(() => window.__season.info().caption)) === 'Camp · зимняя поляна у леса' && (await page.evaluate(() => window.__winter._tree.group.parent.visible)) === true && (await page.evaluate(() => window.__season.info().winterMode.snowman.visible)) === true, null);

  // snow layer follows a livery change (breakaway Dune wrapper also gets it)
  await page.click('.livery-btn[data-id="01_dune"]');
  await page.waitForFunction(() => document.querySelector('.livery-btn[aria-selected="true"]')?.dataset.id === '01_dune' && !document.getElementById('liveryInfo').hidden, { timeout: 20000, polling: 100 }).catch(() => {});
  await page.waitForFunction(() => window.__season.camperSnow() && window.__season.camperSnow().livery === '01_dune', { timeout: 10000, polling: 120 }).catch(() => {});
  await sleep(450);
  const lv = await snap(page);
  ok('camper_snow_follows_livery_switch', lv.camperSnow && lv.camperSnow.livery === '01_dune' && lv.camperSnow.visible === true && lv.camperSnow.season === true && lv.camperSnow.total === 24 && lv.camperSnow.parts.box === 5 && lv.camperSnow.parts.tail === 6 && lv.camperSnow.bounds.roof.max[1] >= 2.62, { cs: lv.camperSnow });
  ok('camper_decor_and_tail_snow_follow_livery_switch', lv.camperDecor && lv.camperDecor.livery === '01_dune' && lv.camperDecor.visible === true && lv.camperDecor.parts.bulbs === 12 && lv.camperDecor.parts.wreath === 0 && lv.camperDecor.doorZoneVertices === 0 && lv.camperSnow.tailVisible === true && lv.camperSnow.bounds.tail.max[1] >= 1.09, { decor: lv.camperDecor.parts, tail: lv.camperSnow.bounds.tail, door: lv.camperDecor.doorZoneVertices });

  // reload: winter is the default again even after choosing summer
  await page.click('#seasonSummer'); await sleep(500);
  await page.reload({ waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => document.getElementById('loader')?.classList.contains('hidden'), { timeout: 120000, polling: 150 });
  await page.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' });
  await sleep(700);
  const rl = await snap(page);
  ok('reload_returns_to_default_winter', rl.season === 'winter' && rl.toggle.summerPressed === 'false' && rl.toggle.winterPressed === 'true' && rl.groundMap === 'snow' && rl.scene.decorVisible === true && rl.scene.flakesVisible === true, { season: rl.season, toggle: rl.toggle });
  ok('reload_restores_bare_trees_white_hares_and_camper_snow', rl.forest.deciduousLeavesVisible === 0 && rl.forest.bareBranches.visible === true && rl.hares.colors.hare === '#f1efe8' && rl.camperSnow.livery === 'white' && rl.camperSnow.visible === true && rl.camperSnow.total === 24 && rl.camperSnow.tailVisible === true && rl.camperDecor.visible === true && rl.camperDecor.parts.bulbs === 12 && rl.camperDecor.doorZoneVertices === 0 && rl.forest.bareBranches.snowVisible === true && rl.scene.snowman.visible === true && rl.winterMode.snowman.visible === true, { forest: rl.forest.bareBranches, hares: rl.hares.colors.hare, camper: rl.camperSnow.livery, decor: rl.camperDecor.visible, snowman: rl.scene.snowman.visible });

  await browser.close();
}

/* ══════════ 2. Mobile 390×844: layout, tree visibility above card ══════════ */
{
  const browser = await launch(390, 844);
  const page = await browser.newPage();
  await boot(page);
  await sleep(700);
  const m0 = await snap(page);
  report.mobile.initial = m0;
  const L = m0.layout;
    ok('mobile_brand_title_card_hidden_only_meta_pill_remains', await page.evaluate(() => {
      const b = document.querySelector('.brand'), m = document.querySelector('.brand-meta'), h = document.querySelector('.brand h1');
      const r = b.getBoundingClientRect(), hr = h.getBoundingClientRect(), hs = getComputedStyle(h);
      // The big title card is gone; the semantic H1 stays for screen readers as
      // a 1px clipped node (display:block + position:absolute), so test that
      // visual hiding instead of `display:none`.
      return getComputedStyle(document.querySelector('.brand-mark')).display === 'none'
        && hs.position === 'absolute' && hr.width <= 1.01 && hr.height <= 1.01 && hs.overflow === 'hidden'
        && r.height <= 34 && Math.abs(r.height - m.getBoundingClientRect().height) < 2 && r.bottom <= innerHeight - 70;
    }), { brand: L.brand });
  ok('mobile_no_overflow_winter', m0.dom.overflowX === false && m0.dom.overflowY === false, { ox: m0.dom.overflowX, oy: m0.dom.overflowY, sw: m0.dom.scrollW, iw: m0.dom.innerW });
  ok('mobile_season_toggle_visible_and_labeled', L.seasonBox.w >= 110 && L.seasonBox.l >= 0 && L.seasonBox.r <= 390 && L.seasonBox.t >= 0 && L.seasonBox.b <= 844 && m0.dom.labels.join('|') === 'Зима|Лето' && m0.dom.winterPressed === 'true', { seasonBox: L.seasonBox, labels: m0.dom.labels });
  ok('mobile_top_row_clear_of_brand', ov(L.brand, L.top) === 0 && ov(L.brand, L.topRow) === 0 && ov(L.topRow, L.actions) === 0 && ov(L.winterBtn, L.summerBtn) === 0, { overlaps: { brandTop: ov(L.brand, L.top), brandRow: ov(L.brand, L.topRow), rowActions: ov(L.topRow, L.actions), winterSummer: ov(L.winterBtn, L.summerBtn) } });
  ok('mobile_top_clear_of_card_and_dock', L.top.b <= L.info.t && L.top.b <= L.dock.t && ov(L.top, L.info) === 0 && ov(L.top, L.dock) === 0, { top: L.top, info: L.info, dock: L.dock });
  ok('mobile_tree_fully_above_open_card', m0.treeScreen.inViewport === true && m0.treeScreen.base[1] <= L.info.t && m0.treeScreen.bounds.bottom <= L.info.t + 1 && m0.treeScreen.star[1] >= 300, { tree: m0.treeScreen, cardTop: L.info.t });
  ok('mobile_penguins_close_around_fire_above_open_card', m0.fauna.penguins.length === 2 && m0.fauna.penguins.every((p) => p.onScreen === true && p.pick === p.id && p.top === 'scene' && p.y <= L.info.t) && m0.fauna.penguins[0].x < m0.fauna.penguins[1].x && m0.fauna.penguins[0].wx < 3.15 && m0.fauna.penguins[1].wx > 3.15 && Math.abs(Math.hypot(m0.fauna.penguins[1].x - m0.fauna.penguins[0].x, m0.fauna.penguins[1].y - m0.fauna.penguins[0].y) - 62) < 15, { penguins: m0.fauna.penguins, cardTop: L.info.t });
  ok('mobile_snowman_beside_tree_visible_above_open_card', m0.winterMode.snowman.visible === true && m0.scene.snowman.visible === true && !!m0.snowmanScreen && m0.snowmanScreen.top[1] >= 0 && m0.snowmanScreen.top[1] < m0.snowmanScreen.base[1] && m0.snowmanScreen.base[1] <= L.info.t && m0.snowmanScreen.base[0] >= 190 && m0.snowmanScreen.base[0] <= 238 && m0.snowmanScreen.base[0] < m0.treeScreen.bounds.left - 8, { snowman: m0.snowmanScreen, tree: m0.treeScreen.bounds, cardTop: L.info.t });
  ok('mobile_winter_hares_bare_trees_and_camper_snow', m0.hares.colors.hare === '#f1efe8' && m0.forest.deciduousLeavesVisible === 0 && m0.forest.bareBranches.visible === true && m0.camperSnow.visible === true && m0.camperSnow.total === 24 && m0.camperSnow.tailVisible === true && m0.camperDecor.visible === true && m0.camperDecor.parts.bulbs === 12 && m0.camperDecor.doorZoneVertices === 0 && m0.forest.bareBranches.snowVisible === true, { hares: m0.hares.colors.hare, bare: m0.forest.bareBranches, cs: m0.camperSnow.visible, decor: m0.camperDecor.visible });
  await page.screenshot({ path: `${OUT}/winter_qa_mobile_winter_card.png` });

  // dismiss card: full tree + snowfall + campfire scene visible; card hidden
  await page.click('#liveryInfo'); await sleep(500);
  const m1 = await snap(page);
  ok('mobile_card_can_be_dismissed_in_winter', m1.layout.info.hidden === true && m1.treeScreen.inViewport === true && m1.treeScreen.base[1] > 450 && m1.treeScreen.base[1] <= 844, { infoHidden: m1.layout.info.hidden, baseY: m1.treeScreen.base[1] });
  ok('mobile_hidden_card_shows_both_penguins_around_fire', m1.fauna.penguins.length === 2 && m1.fauna.penguins.every((p) => p.onScreen === true && p.pick === p.id) && m1.tracks.active > 0, { penguins: m1.fauna.penguins.map((p) => [p.id, p.x, p.y]), tracks: m1.tracks.active });
  await page.screenshot({ path: `${OUT}/winter_qa_mobile_winter_hidden.png` });

  // switch to summer on the phone: plain fir stays by the camper and campfire
  await page.click('#seasonSummer'); await sleep(800);
  const m2 = await snap(page);
  ok('mobile_summer_switch', m2.season === 'summer' && m2.scene.decorVisible === false && m2.scene.flakesVisible === false && m2.scene.capVisible === false && m2.scene.snowman.visible === false && m2.winterMode.snowman.visible === false && m2.treeScreen.inViewport === true && m2.dom.overflowX === false, { season: m2.season, decor: m2.scene.decorVisible, flakes: m2.scene.flakesVisible, treeIn: m2.treeScreen.inViewport, snowman: m2.scene.snowman.visible });
  ok('mobile_summer_restores_brown_hares_leaves_and_plain_camper', m2.hares.colors.hare === '#b6a486' && m2.forest.deciduousLeavesVisible === 66 && m2.forest.bareBranches.visible === false && m2.camperSnow.visible === false && m2.camperDecor.visible === false && m2.forest.bareBranches.snowVisible === false && m2.tracks.active === 0, { hares: m2.hares.colors.hare, leaves: m2.forest.deciduousLeavesVisible, bare: m2.forest.bareBranches.visible, cs: m2.camperSnow.visible, decor: m2.camperDecor.visible });
  await page.screenshot({ path: `${OUT}/winter_qa_mobile_summer.png` });
  await page.click('#seasonWinter'); await sleep(700);
  await page.waitForFunction(() => window.__season.info().winterMode.tracks.active > 0, { timeout: 9000, polling: 150 }).catch(() => {});
  const m3 = await snap(page);
  ok('mobile_winter_returns', m3.season === 'winter' && m3.scene.decorVisible === true && m3.scene.snowman.visible === true && m3.winterMode.snowman.visible === true && m3.hares.colors.hare === '#f1efe8' && m3.forest.bareBranches.visible === true && m3.forest.bareBranches.snowVisible === true && m3.camperSnow.visible === true && m3.camperSnow.tailVisible === true && m3.camperDecor.visible === true && m3.camperDecor.parts.bulbs === 12 && m3.camperDecor.doorZoneVertices === 0 && m3.tracks.active > 0, { season: m3.season, hares: m3.hares.colors.hare, bare: m3.forest.bareBranches.visible, cs: m3.camperSnow.visible, decor: m3.camperDecor.visible, snowman: m3.scene.snowman.visible, tracks: m3.tracks.active });
  await browser.close();
}

/* ══════════ 3. All five viewports: layout, toggle labels, winter default ══════════ */
for (const [w, h] of [[1440, 900], [1366, 768], [1024, 768], [768, 1024], [390, 844]]) {
  const browser = await launch(w, h);
  const page = await browser.newPage();
  await boot(page);
  await sleep(700);
  const s = await snap(page);
  const L = s.layout;
  const key = `${w}x${h}`;
  report.matrix[key] = {
    season: s.season, toggle: s.toggle, labels: s.dom.labels,
    brand: L.brand, top: L.top, row: L.topRow, seasonBox: L.seasonBox, actions: L.actions, info: L.info, dock: L.dock,
    overlaps: {
      brandTop: ov(L.brand, L.top), brandRow: ov(L.brand, L.topRow), brandSeason: ov(L.brand, L.seasonBox),
      rowActions: ov(L.topRow, L.actions), rowBrand: ov(L.topRow, L.brand), topInfo: ov(L.top, L.info), topDock: ov(L.top, L.dock),
      seasonInfo: ov(L.seasonBox, L.info), seasonDock: ov(L.seasonBox, L.dock),
    },
    overflowX: s.dom.overflowX, overflowY: s.dom.overflowY,
    treeInViewport: s.treeScreen.inViewport, treeBounds: s.treeScreen.bounds, treeBase: s.treeScreen.base,
    overflow: false,
  };
  const M = report.matrix[key];
  ok(`layout_${key}_winter_default_and_toggle`, s.season === 'winter' && s.toggle.winterPressed === 'true' && s.toggle.summerPressed === 'false' && s.dom.labels.join('|') === 'Зима|Лето' && s.dom.overflowX === false && s.dom.overflowY === false, { season: s.season, labels: s.dom.labels, ox: s.dom.overflowX, oy: s.dom.overflowY });
  const overlapsOk = Object.values(M.overlaps).every((v) => v === 0);
  ok(`layout_${key}_no_overlaps`, overlapsOk && L.seasonBox.l >= 0 && L.seasonBox.r <= w && L.seasonBox.t >= 0 && L.seasonBox.b <= h && L.top.l >= 0 && L.top.r <= w && L.top.t >= 0 && L.top.b <= h && L.forest.r <= w, { overlaps: M.overlaps, top: L.top, seasonBox: L.seasonBox });
  ok(`layout_${key}_tree_in_viewport`, s.treeScreen.inViewport === true && s.treeScreen.bounds.bottom <= h && s.treeScreen.bounds.right <= w && s.treeScreen.bounds.left >= 0, { bounds: s.treeScreen.bounds, base: s.treeScreen.base });
    ok(`layout_${key}_winter_features`, s.hares.colors.hare === '#f1efe8' && s.forest.deciduousLeavesVisible === 0 && s.forest.bareBranches.visible === true && s.camperSnow.visible === true && s.camperSnow.total === 24 && s.camperSnow.tailVisible === true && s.camperDecor.visible === true && s.camperDecor.parts.bulbs === 12 && s.camperDecor.parts.wreath === 0 && s.camperDecor.doorZoneVertices === 0 && s.forest.bareBranches.snowClumps === 792 && s.forest.bareBranches.snowVisible === true && s.winterMode.snow.drifts === 8 && s.winterMode.snow.rockCaps === 12 && s.winterMode.snowman.visible === true && s.scene.snowman.visible === true && s.winterMode.snowman.parts.snowballs === 3, { hares: s.hares.colors.hare, bare: s.forest.bareBranches.visible, camper: s.camperSnow.visible, decor: s.camperDecor.visible, drifts: s.winterMode.snow.drifts, rockCaps: s.winterMode.snow.rockCaps, snowman: s.winterMode.snowman.visible });
  if (w !== 390 && h !== 844) await page.screenshot({ path: `${OUT}/winter_qa_${key}.png` });
  await browser.close();
}

fs.writeFileSync(`${OUT}/winter_qa_report.json`, JSON.stringify(report, null, 1));
const total = Object.keys(report.checks).length;
const passed = Object.values(report.checks).filter((c) => c.pass).length;
const failed = Object.entries(report.checks).filter(([, c]) => !c.pass).map(([n]) => n);
console.log(`WINTER_QA ${passed}/${total} passed; errors=${report.errors.length}; failed=${failed.join(',') || 'none'}`);
if (report.errors.length) console.log(report.errors.slice(0, 8).join('\n'));
process.exitCode = passed === total && report.errors.length === 0 ? 0 : 1;
