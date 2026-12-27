// Static QA across all 30 exported GLBs:
//   - the new right-flank fittings keep fixed neutral materials in every theme;
//   - ONLY the folding-table leaf carries the theme colour (TableLid_Theme);
//   - theme artwork is clipped to the leaf face rectangle and sits just above it
//     (the frame stays white / neutral).
// Run: node _work/webshot/right_livery_qa.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const MODELS = path.join(ROOT, 'deliverables', 'web', 'assets', 'models');
const OUT = 'D:/7Art/shptz/_work/test_shape';
fs.mkdirSync(OUT, { recursive: true });

const IDS = ['white', '01_dune', '02_ochre', '03_clay', '04_quiet', '05_sage', '06_terracotta', '07_slate', '08_bordeaux', '09_sunset', '10_sail', '11_fuji', '12_peaks', '13_avant', '14_balloons'];
// Lid base colour: theme base, or lower colour when the theme split is at/above the lid; Quiet is lower taupe.
const LID_HEX = {
  '01_dune': '#F5F0E4', '02_ochre': '#F5F0E4', '03_clay': '#BE7A55', '04_quiet': '#5F5242',
  '05_sage': '#687F75', '06_terracotta': '#A65F4A', '07_slate': '#384B5B', '08_bordeaux': '#5F3346',
  '09_sunset': '#EFE2C8', '10_sail': '#3E5759', '11_fuji': '#BFD7D3', '12_peaks': '#EADCC0',
  '13_avant': '#EDE8DE', '14_balloons': '#C3C09A', white: '#E8E5DE',
};
// number of theme-art objects clipped onto the leaf (white / plain colour themes have 0)
const ART_COUNTS = {
  '01_dune': 3, '02_ochre': 1, '03_clay': 0, '04_quiet': 1, '05_sage': 0, '06_terracotta': 0, '07_slate': 0,
  '08_bordeaux': 0, '09_sunset': 4, '10_sail': 2, '11_fuji': 3, '12_peaks': 8, '13_avant': 5, '14_balloons': 0, white: 0,
};
const FILL_COUNTS = { '04_quiet': 1 };
const NEUTRAL = new Set(['RightTrim_White', 'RightTrim_Leaf', 'RightTrim_Seam', 'Chrome_Dull', 'Aluminum_Satin', 'Plastic_Charcoal', 'Steel_Dark', 'Rubber_Black']);

let passed = 0, failed = 0; const results = [];
function ok(name, cond, detail) {
  if (cond) passed++; else failed++;
  results.push({ name, ok: !!cond, detail });
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : ' ' + JSON.stringify(detail).slice(0, 1800)));
}
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const hexLin = (h) => [lin(parseInt(h.slice(1, 3), 16)), lin(parseInt(h.slice(3, 5), 16)), lin(parseInt(h.slice(5, 7), 16))];
const glbJson = (file) => { const buf = fs.readFileSync(file); const len = buf.readUInt32LE(12); return JSON.parse(buf.subarray(20, 20 + len).toString('utf8')); };

const rows = {};
let allNeutral = true, allLid = true, allBounds = true, allCounts = true;
const neutralBad = [], lidBad = [], boundsBad = [], countBad = [], artBad = [];
const frameColors = new Set(); const leafColors = {};
const lidBounds = { x: [1e9, -1e9], y: [1e9, -1e9], z: [1e9, -1e9] };

for (const [pref, model] of [['', 'wolf'], ['gross_', 'gross']]) {
  for (const id of IDS) {
    const fn = id === 'white' ? (pref ? 'gross_white.glb' : 'livery_white.glb') : `${pref}livery_${id}.glb`;
    const j = glbJson(path.join(MODELS, fn));
    const names = (j.nodes || []).map((n) => n.name || '');
    const matName = (i) => j.materials?.[i]?.name || '';
    const nodePrims = (name) => {
      const n = j.nodes.find((x) => x.name === name);
      if (!n || n.mesh == null) return [];
      return (j.meshes[n.mesh].primitives || []).map((p) => ({ mat: matName(p.material), min: j.accessors[p.attributes.POSITION].min, max: j.accessors[p.attributes.POSITION].max }));
    };
    const nodesMats = (name) => {
      const n = j.nodes.find((x) => x.name === name);
      if (!n || n.mesh == null) return [];
      return (j.meshes[n.mesh].primitives || []).map((p) => matName(p.material));
    };
    // 1) neutral fixed materials on every new part except the lid + its clipped art
    for (const n of names) {
      if (!/^(FoldingTable_|ShowerHatch_|HeaterIntake_|WaterFill_)/.test(n)) continue;
      if (n === 'FoldingTable_Leaf') continue;
      for (const m of nodesMats(n)) if (!NEUTRAL.has(m)) { allNeutral = false; neutralBad.push({ fn, n, m }); }
    }
    // explicit anchors
    if (JSON.stringify(nodesMats('FoldingTable_Frame')) !== JSON.stringify(['RightTrim_White']) || JSON.stringify(nodesMats('FoldingTable_Leaf')) !== JSON.stringify(['TableLid_Theme']) || JSON.stringify(nodesMats('ShowerHatch_Frame')) !== JSON.stringify(['RightTrim_White']) || JSON.stringify(nodesMats('ShowerHatch_Leaf')) !== JSON.stringify(['RightTrim_Leaf']) || JSON.stringify(nodesMats('HeaterIntake_Frame')) !== JSON.stringify(['RightTrim_White']) || JSON.stringify(nodesMats('WaterFill_Bezel')) !== JSON.stringify(['Chrome_Dull'])) { allNeutral = false; neutralBad.push({ fn, explicit: ['FoldingTable_Frame', 'FoldingTable_Leaf', 'ShowerHatch_Frame', 'ShowerHatch_Leaf', 'HeaterIntake_Frame', 'WaterFill_Bezel'].map((nm) => [nm, nodesMats(nm)]) }); }

    // 2) leaf base colour = expected theme colour; frame colour constant white
    const leafMat = (j.materials || []).find((m) => m.name === 'TableLid_Theme');
    const frameMat = (j.materials || []).find((m) => m.name === 'RightTrim_White');
    const leafCol = leafMat?.pbrMetallicRoughness?.baseColorFactor;
    const frameCol = frameMat?.pbrMetallicRoughness?.baseColorFactor;
    const exp = hexLin(LID_HEX[id]);
    const lidOk = !!leafCol && exp.every((v, k) => Math.abs(v - leafCol[k]) <= 0.012) && leafCol[3] === 1;
    if (!lidOk) { allLid = false; lidBad.push({ fn, leafCol, exp }); }
    leafColors[fn] = leafCol ? leafCol.slice(0, 3).map((v) => +v.toFixed(4)) : null;
    if (!frameCol) { allLid = false; lidBad.push({ fn, frame: null }); }
    else frameColors.add(frameCol.map((v) => +v.toFixed(4)).join(','));
    // quiet upper strip fill material should use the upper sand colour
    if (id === '04_quiet') {
      const up = (j.materials || []).find((m) => m.name === 'Livery_04_quiet_TableLidUpper')?.pbrMetallicRoughness?.baseColorFactor;
      const expUp = hexLin('#B7A27A');
      if (!up || !expUp.every((v, k) => Math.abs(v - up[k]) <= 0.012)) { allLid = false; lidBad.push({ fn, upperFill: up, expUp }); }
    }

    // 3) art counts and containment on the leaf
    const artNodes = (j.nodes || []).filter((n) => /^TableLidArt_/.test(n.name || ''));
    const fillNodes = (j.nodes || []).filter((n) => /^TableLidUpper_/.test(n.name || ''));
    if (artNodes.length !== ART_COUNTS[id] || fillNodes.length !== (FILL_COUNTS[id] || 0)) { allCounts = false; countBad.push({ fn, art: artNodes.map((n) => n.name), fill: fillNodes.map((n) => n.name), wantArt: ART_COUNTS[id] }); }
    for (const n of [...artNodes, ...fillNodes]) {
      const pos = (j.meshes[n.mesh].primitives || []).map((p) => ({ min: j.accessors[p.attributes.POSITION].min, max: j.accessors[p.attributes.POSITION].max, mat: matName(p.material) }));
      for (const p of pos) {
        lidBounds.x = [Math.min(lidBounds.x[0], p.min[0]), Math.max(lidBounds.x[1], p.max[0])];
        lidBounds.y = [Math.min(lidBounds.y[0], p.min[1]), Math.max(lidBounds.y[1], p.max[1])];
        lidBounds.z = [Math.min(lidBounds.z[0], p.min[2]), Math.max(lidBounds.z[1], p.max[2])];
        // glTF Z = -Blender Y; the outward right flank face sits at +1.019..+1.023
        const inLeaf = p.min[0] >= 0.2585 && p.max[0] <= 0.9915 && p.min[1] >= 0.9075 && p.max[1] <= 1.2625 && p.min[2] >= 1.0190 && p.max[2] <= 1.0228;
        if (!inLeaf) { allBounds = false; boundsBad.push({ fn, n: n.name, mat: p.mat, min: p.min, max: p.max }); }
        if (!/^Livery_/.test(p.mat)) { artBad.push({ fn, n: n.name, mat: p.mat }); allBounds = false; }
      }
    }
    rows[fn] = { objects: names.length, art: artNodes.length, fills: fillNodes.length, leafColor: leafColors[fn], frameColor: frameCol ? frameCol.slice(0, 3).map((v) => +v.toFixed(4)) : null };
  }
}

ok('all_new_right_fittings_except_lid_keep_fixed_neutral_materials_in_every_glb', allNeutral, neutralBad);
ok('only_folding_table_leaf_receives_theme_colour_matching_each_theme_and_quiet_upper_strip', allLid, { bad: lidBad, leafColors: { dune: leafColors['livery_01_dune.glb'], slate: leafColors['livery_07_slate.glb'], quiet: leafColors['livery_04_quiet.glb'] } });
ok('folding_table_frame_RightTrim_White_has_identical_white_colour_in_all_30_glbs', frameColors.size === 1, [...frameColors]);
ok('theme_artwork_objects_on_the_lid_have_expected_counts_per_theme', allCounts, countBad);
ok('all_theme_lid_art_and_quiet_upper_fill_are_clipped_inside_the_leaf_face_and_lie_just_in_front_of_it', allBounds && artBad.length === 0, { boundsBad, artBad, overallBounds: lidBounds });
ok('lid_colour_varies_by_theme_and_is_not_used_by_any_other_new_fitting', new Set(Object.values(leafColors).map((v) => v && v.join(','))).size >= 9, Object.fromEntries(Object.entries(leafColors).filter(([k]) => /^(gross_)?livery_(01_dune|04_quiet|07_slate|10_sail)\.glb$/.test(k))));

const report = { passed, failed, total: passed + failed, results, detail: { rows, lidArtBounds: lidBounds } };
fs.writeFileSync(path.join(OUT, 'right_livery_qa_report.json'), JSON.stringify(report, null, 2));
console.log(`RIGHT_LIVERY_QA ${passed}/${passed + failed} passed; errors=${failed}`);
process.exit(failed ? 1 : 0);
