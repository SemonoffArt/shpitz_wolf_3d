// QA for turns 43 + 44 (WOLF + GROSS): the thin upper front/side stripe is gone
// and each model has two oval clearance lamps (gasket + chrome bezel + clear
// lens) and two clear reflectors (gasket + lens + raised prism) on the front
// wall. Turn 44 replaces the opaque white glowing plastics with natural clear
// glass/plastic (glTF alphaMode BLEND, alpha 0.46 lamp / 0.34 reflector, no
// emission) and adds an opaque fixed silver-white reflective backing panel
// behind the reflector lens/prism so theme art never shows through.
// Static: all 30 GLBs; runtime: all 30 loaded variants.
// Run: node _work/webshot/front_fixtures_qa.mjs   (local server on :8765)
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const MODELS = path.join(ROOT, 'deliverables', 'web', 'assets', 'models');
const OUT = 'D:/7Art/shptz/_work/test_shape'; fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let passed = 0, failed = 0; const results = [];
function ok(name, cond, detail) {
  if (cond) passed++; else failed++;
  results.push({ name, ok: !!cond, detail });
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : ' ' + JSON.stringify(detail).slice(0, 2200)));
}
const IDS = ['white', '01_dune', '02_ochre', '03_clay', '04_quiet', '05_sage', '06_terracotta', '07_slate', '08_bordeaux', '09_sunset', '10_sail', '11_fuji', '12_peaks', '13_avant', '14_balloons'];
const NAMES = { white: 'Заводской белый', '01_dune': '«Дюна»', '02_ochre': '«Охра»', '03_clay': '«Глина»', '04_quiet': '«Тихий тауп»', '05_sage': '«Шалфей»', '06_terracotta': '«Терракота»', '07_slate': '«Сланец»', '08_bordeaux': '«Бордо»', '09_sunset': '«Закат»', '10_sail': '«Парус»', '11_fuji': '«Фудзи»', '12_peaks': '«Хребет»', '13_avant': '«Авангард»', '14_balloons': '«Полёт»' };
const FRONT_SEAM = 'Body_BeltSeam_FrontAndSides', REAR_SEAM = 'Body_BeltSeam_Rear';
const PARTS = {
  'FrontMarker_Gasket': { pfx: 'FrontMarker', suf: 'Gasket', mat: 'Plastic_Charcoal', w: 0.136, c: 0.860, up: { wolf: [1.16000, 1.24185], gross: [1.16000, 1.24000] }, verts: 506 },
  'FrontMarker_Bezel': { pfx: 'FrontMarker', suf: 'Bezel', mat: 'Chrome_Dull', w: 0.126, c: 0.860, up: { wolf: [1.16676, 1.23947], gross: [1.16400, 1.23600] }, verts: 506 },
  'FrontMarker_Lens': { pfx: 'FrontMarker', suf: 'Lens', mat: 'Lamp_ClearPlastic', w: 0.104, c: 0.860, up: { wolf: [1.17644, 1.23327], gross: [1.17200, 1.22800] }, verts: 650 },
  'FrontReflector_Gasket': { pfx: 'FrontReflector', suf: 'Gasket', mat: 'RightTrim_Seam', w: 0.122, c: 0.840, up: { wolf: [0.54419, 0.61488], gross: [0.54500, 0.61500] }, verts: 434 },
  'FrontReflector_Backing': { pfx: 'FrontReflector', suf: 'Backing', mat: 'Reflector_Backing', w: 0.114, c: 0.840, up: { wolf: [0.54752, 0.61014], gross: [0.54900, 0.61100] }, verts: { wolf: { R: 706, L: 706 }, gross: { R: 699, L: 697 } } },
  'FrontReflector_Lens': { pfx: 'FrontReflector', suf: 'Lens', mat: 'Reflector_ClearPlastic', w: 0.114, c: 0.840, up: { wolf: [0.54645, 0.60986], gross: [0.54900, 0.61100] }, verts: 706 },
  'FrontReflector_Prism': { pfx: 'FrontReflector', suf: 'Prism', mat: 'Reflector_ClearPlastic', w: 0.084, c: 0.840, up: { wolf: [0.55743, 0.59667], gross: [0.56100, 0.59900] }, verts: 434 },
};
const TARGETS = [];
for (const s of ['R', 'L']) for (const key of Object.keys(PARTS)) {
  const p = PARTS[key]; TARGETS.push({ name: `${p.pfx}_${s}_${p.suf}`, side: s, spec: p });
}
const WANT_MAT = Object.fromEntries(TARGETS.map((t) => [t.name, t.spec.mat]));
const NEW_MATS = {
  Lamp_ClearPlastic: { base: [0.597202, 0.686685, 0.658375], rough: 0.11, metal: 0, alpha: 0.46, coat: [0.55, 0.04], blend: 'BLEND' },
  Reflector_ClearPlastic: { base: [0.752942, 0.822786, 0.791298], rough: 0.10, metal: 0, alpha: 0.34, coat: [0.45, 0.05], blend: 'BLEND' },
  Reflector_Backing: { base: [0.791298, 0.838799, 0.814847], rough: 0.24, metal: 0.35, alpha: 1.0, coat: [0.30, 0.08], blend: 'OPAQUE' },
};
const near = (a, b, eps) => typeof a === 'number' && Math.abs(a - b) <= eps;
const vecNear = (a, b, eps) => Array.isArray(a) && a.length >= b.length && b.every((v, k) => near(a[k], v, eps));
function glbJson(file) {
  const buf = fs.readFileSync(file); const len = buf.readUInt32LE(12);
  return JSON.parse(buf.subarray(20, 20 + len).toString('utf8'));
}
function primsOf(j, name) {
  const nodes = (j.nodes || []).filter((n) => n.name === name);
  if (nodes.length !== 1 || nodes[0].mesh == null) return [];
  return (j.meshes[nodes[0].mesh].primitives || []).map((p) => {
    const a = j.accessors[p.attributes.POSITION];
    return { count: a.count, min: a.min, max: a.max, mat: j.materials[p.material]?.name || '' };
  });
}
function readAccessor(j, bin, idx, comps) {
  const a = j.accessors[idx], bv = j.bufferViews[a.bufferView];
  const cs = a.componentType === 5126 ? 4 : a.componentType === 5125 ? 4 : 2;
  const stride = bv.byteStride || cs * comps;
  const base = (bv.byteOffset || 0) + (a.byteOffset || 0);
  const out = [];
  for (let i = 0; i < a.count; i++) {
    const row = [];
    for (let c = 0; c < comps; c++) {
      const o = base + i * stride + c * cs;
      row.push(a.componentType === 5126 ? bin.readFloatLE(o) : a.componentType === 5125 ? bin.readUInt32LE(o) : bin.readUInt16LE(o));
    }
    out.push(comps === 1 ? row[0] : row);
  }
  return out;
}
// True if (across=uz, up=uy) lies inside any triangle of the named mesh in raw glTF space.
function triCovers(j, bin, name, upY, acrossZ) {
  const node = (j.nodes || []).find((n) => n.name === name);
  if (!node || node.mesh == null) return false;
  for (const p of j.meshes[node.mesh].primitives || []) {
    const pos = readAccessor(j, bin, p.attributes.POSITION, 3);
    const ind = readAccessor(j, bin, p.indices, 1);
    for (let i = 0; i < ind.length; i += 3) {
      const A = pos[ind[i]], B = pos[ind[i + 1]], C = pos[ind[i + 2]];
      const ax = A[2], ay = A[1], bx = B[2], by = B[1], cx = C[2], cy = C[1];
      const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
      if (Math.abs(den) < 1e-14) continue;
      const u = ((by - cy) * (acrossZ - cx) + (cx - bx) * (upY - cy)) / den;
      const v = ((cy - ay) * (acrossZ - cx) + (ax - cx) * (upY - cy)) / den;
      if (u >= -1e-7 && v >= -1e-7 && 1 - u - v >= -1e-7) return true;
    }
  }
  return false;
}

// ── 1. Static: all 30 GLBs ──────────────────────────────────────────────────
let seamOk = true, presentOk = true, boundsOk = true, matsOk = true;
const seamBad = [], presentBad = [], boundsBad = [], matsBad = [];
const staticRows = {}; const baseX = {};
for (const [pref, model] of [['', 'wolf'], ['gross_', 'gross']]) {
  for (const id of IDS) {
    const fn = id === 'white' ? (pref ? 'gross_white.glb' : 'livery_white.glb') : `${pref}livery_${id}.glb`;
    const j = glbJson(path.join(MODELS, fn));
    const names = (j.nodes || []).map((n) => n.name || '');
    const mats = j.materials || [];
    const row = { across: {}, up: {}, x: {}, mats: {} };
    if (names.includes(FRONT_SEAM) || !names.includes(REAR_SEAM)) { seamOk = false; seamBad.push({ fn, front: names.includes(FRONT_SEAM), rear: names.includes(REAR_SEAM) }); }
    for (const t of TARGETS) {
      const prims = primsOf(j, t.name);
      const wantVerts = t.spec.verts && typeof t.spec.verts[model] === 'object' ? t.spec.verts[model][t.side]
        : (typeof t.spec.verts === 'object' ? t.spec.verts[model] : t.spec.verts);
      const one = prims.length === 1 && prims[0].mat === WANT_MAT[t.name] && prims[0].count === wantVerts;
      if (!one) { presentOk = false; presentBad.push({ fn, name: t.name, prims: prims.map((p) => ({ mat: p.mat, count: p.count })) }); continue; }
      const p = prims[0];
      // glTF: y=up, z=across=-Blender y; R side (Blender y<0) is +z, L side is -z.
      const sign = t.side === 'R' ? 1 : -1;
      const cz = (p.min[2] + p.max[2]) / 2, wz = p.max[2] - p.min[2];
      const upW = t.spec.up[model];
      const geomGood = near(cz, sign * t.spec.c, 0.0005) && near(wz, t.spec.w, 0.0005)
        && near(p.min[1], upW[0], 0.0008) && near(p.max[1], upW[1], 0.0008);
      if (!geomGood) { boundsOk = false; boundsBad.push({ fn, name: t.name, min: p.min, max: p.max, want: { c: sign * t.spec.c, w: t.spec.w, up: upW } }); }
      if (id === 'white') baseX[`${model}:${t.name}`] = [p.min[0], p.max[0]];
      else {
        const bx = baseX[`${model}:${t.name}`];
        if (!near(p.min[0], bx[0], 0.0006) || !near(p.max[0], bx[1], 0.0006)) { boundsOk = false; boundsBad.push({ fn, name: t.name, x: [p.min[0], p.max[0]], base: bx }); }
      }
      row.across[t.name] = [+p.min[2].toFixed(5), +p.max[2].toFixed(5)];
      row.up[t.name] = [+p.min[1].toFixed(5), +p.max[1].toFixed(5)];
      row.x[t.name] = [+p.min[0].toFixed(5), +p.max[0].toFixed(5)];
      row.mats[t.name] = p.mat;
    }
    // fixed new material PBR in every GLB + exclusive users on 2 lamp lenses / 4 reflector parts
    for (const [mname, exp] of Object.entries(NEW_MATS)) {
      const m = mats.find((x) => x.name === mname); const pbr = m?.pbrMetallicRoughness || {}; const cc = m?.extensions?.KHR_materials_clearcoat || {};
      const blend = exp.blend === 'BLEND';
      const good = !!m && (blend ? m.alphaMode === 'BLEND' : (m.alphaMode === undefined || m.alphaMode === 'OPAQUE'))
        && vecNear(pbr.baseColorFactor, exp.base, 0.0015)
        && near(pbr.baseColorFactor?.[3], exp.alpha, 0.0005)
        && near(pbr.roughnessFactor, exp.rough, 0.005) && near(pbr.metallicFactor, exp.metal, 0.001)
        && m.emissiveFactor === undefined && !m.extensions?.KHR_materials_transmission
        && near(cc.clearcoatFactor, exp.coat[0], 0.005) && near(cc.clearcoatRoughnessFactor, exp.coat[1], 0.005);
      if (!good) { matsOk = false; matsBad.push({ fn, mname, material: m }); }
    }
    for (const oldName of ['Lamp_White', 'Reflector_White']) {
      if (mats.some((x) => x.name === oldName)) { matsOk = false; matsBad.push({ fn, oldMaterialStillPresent: oldName }); }
    }
    const WATCHED = ['Lamp_ClearPlastic', 'Reflector_ClearPlastic', 'Reflector_Backing'];
    const users = { Lamp_ClearPlastic: [], Reflector_ClearPlastic: [], Reflector_Backing: [] };
    for (const nd of j.nodes || []) {
      if (nd.mesh == null) continue;
      const matsOn = [...new Set((j.meshes[nd.mesh].primitives || []).map((p) => j.materials[p.material]?.name || ''))];
      if (matsOn.length > 1 || (matsOn.length === 1 && [...WATCHED, 'Plastic_Charcoal', 'Chrome_Dull', 'RightTrim_Seam'].includes(matsOn[0]))) {
        if (TARGETS.some((t) => t.name === nd.name)) {
          const want = WANT_MAT[nd.name];
          if (matsOn.length !== 1 || matsOn[0] !== want) { matsOk = false; matsBad.push({ fn, node: nd.name, mats: matsOn, want }); }
        }
      }
      for (const mn of WATCHED) if (matsOn.includes(mn)) users[mn].push(nd.name);
    }
    const wantLampUsers = ['FrontMarker_R_Lens', 'FrontMarker_L_Lens'].sort();
    const wantReflUsers = ['FrontReflector_R_Lens', 'FrontReflector_L_Lens', 'FrontReflector_R_Prism', 'FrontReflector_L_Prism'].sort();
    const wantBackingUsers = ['FrontReflector_R_Backing', 'FrontReflector_L_Backing'].sort();
    if (JSON.stringify(users.Lamp_ClearPlastic.sort()) !== JSON.stringify(wantLampUsers) || JSON.stringify(users.Reflector_ClearPlastic.sort()) !== JSON.stringify(wantReflUsers)
      || JSON.stringify(users.Reflector_Backing.sort()) !== JSON.stringify(wantBackingUsers)) {
      matsOk = false; matsBad.push({ fn, users });
    }
    staticRows[fn] = row;
  }
}
ok('all_30_glbs_have_upper_front_and_sides_stripe_removed_and_rear_belt_seam_kept', seamOk, seamBad);
ok('all_30_glbs_have_14_front_fixtures_with_exact_unique_materials_and_vertex_counts', presentOk, presentBad);
ok('all_30_glbs_fixture_bounds_match_design_and_stay_identical_across_15_themes', boundsOk, boundsBad.slice(0, 12));
ok('all_30_glbs_clear_plastic_materials_are_alpha_blended_non_emissive_with_expected_pbr_and_exclusive_users', matsOk, matsBad);

// In every GLB the opaque seam gasket AND the opaque reflective backing must
// both cover the centre sample, with the clear lens/prism in front: theme art
// can never show through, but the reflective backing does.
let backingOk = true; const backingBad = [];
for (const [pref, model] of [['', 'wolf'], ['gross_', 'gross']]) {
  for (const id of IDS) {
    const fn = id === 'white' ? (pref ? 'gross_white.glb' : 'livery_white.glb') : `${pref}livery_${id}.glb`;
    const buf = fs.readFileSync(path.join(MODELS, fn)); const jlen = buf.readUInt32LE(12);
    const j = JSON.parse(buf.subarray(20, 20 + jlen).toString('utf8'));
    const bin = buf.subarray(20 + jlen + 8);
    for (const [side, cz] of [['R', 0.84], ['L', -0.84]]) {
      const up = 0.58;
      const g = triCovers(j, bin, `FrontReflector_${side}_Gasket`, up, cz);
      const bk = triCovers(j, bin, `FrontReflector_${side}_Backing`, up, cz);
      const l = triCovers(j, bin, `FrontReflector_${side}_Lens`, up, cz);
      const p = triCovers(j, bin, `FrontReflector_${side}_Prism`, up, cz);
      if (!g || !bk || !l || !p) { backingOk = false; backingBad.push({ fn, side, gasketCoversCentre: g, backingCoversCentre: bk, lensCoversCentre: l, prismCoversCentre: p }); }
    }
  }
}
ok('all_30_glbs_reflectors_have_opaque_gasket_and_reflective_backing_covering_centre_under_clear_lens_prism', backingOk, backingBad.slice(0, 8));

// ── 2. Runtime: all 30 loaded variants ──────────────────────────────────────
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars'];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: [...ARGS, '--window-size=1280,900'], defaultViewport: { width: 1280, height: 900, deviceScaleFactor: 1 }, protocolTimeout: 360000 });
const errs = []; const rtBad = []; const rtMatBad = []; const rtSeamBad = []; const rtRows = {};
const TNAMES = TARGETS.map((t) => t.name);
for (const model of ['wolf', 'gross']) {
  const p = await b.newPage();
  p.on('pageerror', (e) => errs.push('PAGE ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|abacus|view.?counter|AudioContext/i.test(m.text())) errs.push('CON ' + m.text().slice(0, 160)); });
  await p.goto(`http://127.0.0.1:8765/index.html?trailer=${model}&frontfixqa=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => document.getElementById('loader')?.classList.contains('hidden'), { timeout: 240000, polling: 200 });
  await p.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' });
  await p.evaluate(() => { const F = window.__fauna; F.setAuto(false); const s = document.getElementById('spinToggle'); if (s && s.getAttribute('aria-pressed') === 'true') s.click(); });
  await sleep(550);
  const base = {};
  for (const id of IDS) {
    await p.evaluate((id) => document.querySelector(`.livery-btn[data-id="${id}"]`).click(), id);
    await p.waitForFunction((id, model, want) => { const i = window.__trailer.info(); return i.model === model && i.livery === id && i.ui.infoName === want; }, { timeout: 180000, polling: 130 }, id, model, NAMES[id]);
    await sleep(420);
    const probe = await p.evaluate((names) => {
      const T = window.__trailer;
      return {
        boxes: T.meshBoxes(names, true),
        mats: T.materialInfo(names, true),
        seams: T.meshBoxes(['Body_BeltSeam_FrontAndSides', 'Body_BeltSeam_Rear'], true),
      };
    }, TNAMES);
    // seams: front stripe missing, rear seam present once
    if (probe.seams[FRONT_SEAM] !== undefined || probe.seams[REAR_SEAM]?.count !== 1) rtSeamBad.push({ model, id, seams: probe.seams });
    for (const t of TARGETS) {
      const bx = probe.boxes[t.name]; const info = probe.mats[t.name];
      const sign = t.side === 'R' ? 1 : -1;
      const wantZ = sign * t.spec.c - 0.1275, wantUp = t.spec.up[model];
      const mat = info && info.length === 1 && info[0].name === t.name ? info[0].materials : null;
      const expMat = NEW_MATS[t.spec.mat];
      const opaqueMat = !!expMat && expMat.blend === 'OPAQUE';
      const materialGood = !!mat && mat.length === 1 && mat[0].name === t.spec.mat
        && (!expMat || (vecNear(mat[0].color, expMat.base, 0.0015) && near(mat[0].roughness, expMat.rough, 0.005)
          && near(mat[0].metalness, expMat.metal, 0.001) && near(mat[0].opacity, expMat.alpha, 0.0005)
          && (opaqueMat ? mat[0].transparent === false : mat[0].transparent === true) && mat[0].transmission === 0
          && Array.isArray(mat[0].emissive) && mat[0].emissive.every((v) => Math.abs(v) < 1e-6)));
      if (!materialGood) rtMatBad.push({ model, id, name: t.name, info });
      if (!bx || bx.count !== 1) { rtBad.push({ model, id, name: t.name, missing: true }); continue; }
      const geomGood = near(bx.center[2], wantZ, 0.0005) && near(bx.size[2], t.spec.w, 0.0005)
        && near(bx.min[1], wantUp[0], 0.0008) && near(bx.max[1], wantUp[1], 0.0008);
      if (!geomGood) rtBad.push({ model, id, name: t.name, box: bx, want: { z: wantZ, w: t.spec.w, up: wantUp } });
      if (id === 'white') base[t.name] = [bx.min[0], bx.max[0], bx.min[2], bx.max[2], bx.min[1], bx.max[1]];
      else {
        const sig = [bx.min[0], bx.max[0], bx.min[2], bx.max[2], bx.min[1], bx.max[1]];
        if (!sig.every((v, k) => near(v, base[t.name][k], 0.0005))) rtBad.push({ model, id, name: t.name, sig, base: base[t.name] });
      }
    }
    rtRows[`${model}_${id}`] = { seams: Object.keys(probe.seams), sample: { lens: probe.boxes['FrontMarker_R_Lens'], reflector: probe.boxes['FrontReflector_R_Prism'] } };
  }
  await p.close();
}
ok('runtime_all_15_variants_per_model_show_all_12_front_fixtures_at_identical_bounds', rtBad.length === 0, rtBad.slice(0, 10));
ok('runtime_lamp_reflector_clear_plastics_and_opaque_reflective_backing_keep_expected_pbr_in_all_30_variants', rtMatBad.length === 0, rtMatBad.slice(0, 10));
ok('runtime_front_side_upper_stripe_missing_and_rear_belt_seam_kept_in_all_30_variants', rtSeamBad.length === 0, rtSeamBad.slice(0, 10));
ok('front_fixtures_qa_no_page_or_console_errors', errs.length === 0, errs);

const report = { passed, failed, total: passed + failed, results, staticRows, runtime: rtRows };
fs.writeFileSync(path.join(OUT, 'front_fixtures_qa_report.json'), JSON.stringify(report, null, 2));
console.log(`FRONT_FIXTURES_QA ${passed}/${passed + failed} passed; errors=${failed}`);
await b.close();
process.exit(failed ? 1 : 0);
