/* ==========================================================================
   Shpitz WOLF / PETSUN — зимний новогодний режим
   Snow-covered clearing, frosted conifers, falling snow and a small Christmas
   tree beside the campfire.  The tree is always present; garlands, baubles,
   a star, gifts and lights are switched on only in winter.

   Everything here is procedural (no external assets).  `createWinter()` takes
   references from app.js and returns { setEnabled, update, debug }.
   ========================================================================== */
import * as THREE from 'three';

// A small fir (≈1.9 m with the star) at the camper-side rear-right of the
// campfire, close to the embers but outside the fire ring and the fauna paths.
const TREE_POS = { x: 3.3, z: 0.46, scale: 0.8 };
// A classic low-poly snowman standing beside the fir on its left/front side.
// Its feet sit on the edge of the tree's little snow mound and its body is
// deliberately kept inside the tree's existing 0.5 m navigation obstacle, so
// hares/geese already walk around it without needing another obstacle.
const SNOWMAN_POS = { x: 2.57, z: 0.63, rot: 0.34, scale: 0.88 };
const TAU = Math.PI * 2;

function rng(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function snowGroundTexture() {
  const S = 1024;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  const cx = S / 2, cy = S / 2, rad = S / 2;
  // Cold blue hour snow: warm lit clearing, bluish shade under the tree line.
  const grd = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
  grd.addColorStop(0.000, '#f4efe4');
  grd.addColorStop(0.052, '#f1eee8');
  grd.addColorStop(0.095, '#e4e8ed');
  grd.addColorStop(0.128, '#cedae4');
  grd.addColorStop(0.165, '#b8c9d8');
  grd.addColorStop(0.220, '#a2b7ca');
  grd.addColorStop(0.310, '#8ea5bb');
  grd.addColorStop(0.520, '#7e96ae');
  grd.addColorStop(0.780, '#7189a2');
  grd.addColorStop(1.000, '#657c96');
  g.fillStyle = grd; g.fillRect(0, 0, S, S);

  const r2 = rng(20261225);
  // soft wind-packed snow patches: warm cream in the clearing, cool drifts outside
  for (let i = 0; i < 320; i++) {
    const a = r2() * TAU;
    const radius = Math.sqrt(r2()) * rad * 0.99;
    const x = cx + Math.cos(a) * radius;
    const y = cy + Math.sin(a) * radius;
    const e = radius / rad;
    let col;
    if (e < 0.13) {
      col = r2() < 0.5
        ? `rgba(255,252,244,${0.08 + r2() * 0.11})`
        : `rgba(174,190,206,${0.05 + r2() * 0.08})`;
    } else if (e < 0.27) {
      col = r2() < 0.48
        ? `rgba(236,242,248,${0.07 + r2() * 0.10})`
        : `rgba(108,131,158,${0.06 + r2() * 0.10})`;
    } else {
      col = r2() < 0.5
        ? `rgba(180,197,215,${0.05 + r2() * 0.08})`
        : `rgba(62,82,108,${0.06 + r2() * 0.10})`;
    }
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(x, y, 16 + r2() * 96, 10 + r2() * 52, r2() * Math.PI, 0, TAU);
    g.fill();
  }
  // blue-grey tree shadows around the clearing rim
  for (let i = 0; i < 46; i++) {
    const a = r2() * TAU, rr0 = 0.125 + r2() * 0.16;
    const x = cx + Math.cos(a) * rad * rr0, y = cy + Math.sin(a) * rad * rr0;
    g.save();
    g.translate(x, y); g.rotate(a + Math.PI / 2 + (r2() - 0.5) * 0.5);
    const lg = g.createLinearGradient(0, -rad * 0.11, 0, rad * 0.035);
    lg.addColorStop(0, 'rgba(71,94,122,0)');
    lg.addColorStop(0.7, `rgba(71,94,122,${0.10 + r2() * 0.10})`);
    lg.addColorStop(1, 'rgba(71,94,122,0)');
    g.fillStyle = lg;
    g.beginPath(); g.ellipse(0, 0, rad * (0.018 + r2() * 0.018), rad * 0.085, 0, 0, TAU); g.fill();
    g.restore();
  }
  // tiny sparkling ice crystals
  for (let i = 0; i < 1700; i++) {
    const a = r2() * TAU, radius = Math.sqrt(r2()) * rad * 0.97;
    const x = cx + Math.cos(a) * radius, y = cy + Math.sin(a) * radius;
    const e = radius / rad;
    g.fillStyle = e < 0.15 ? `rgba(255,255,250,${0.18 + r2() * 0.32})` : `rgba(220,232,246,${0.10 + r2() * 0.22})`;
    g.beginPath(); g.arc(x, y, 0.7 + r2() * 1.5, 0, TAU); g.fill();
  }
  // a trampled warm path sweeping past the caravan / campfire
  g.save();
  g.translate(cx, cy); g.rotate(-0.20);
  const p = g.createLinearGradient(-rad * 0.11, 0, rad * 0.13, 0);
  p.addColorStop(0, 'rgba(214,198,172,0)');
  p.addColorStop(0.5, 'rgba(219,203,176,0.20)');
  p.addColorStop(1, 'rgba(214,198,172,0)');
  g.fillStyle = p;
  g.beginPath(); g.ellipse(24, 18, rad * 0.10, rad * 0.58, 0, 0, TAU); g.fill();
  g.restore();
  // warm orange pool of firelight around the campfire (world 3.15, 2.60 -> uv ~(.518,.530))
  const fx = cx + (3.15 / 86) * S, fy = cy + (2.60 / 86) * S;
  const firePool = g.createRadialGradient(fx, fy, 0, fx, fy, 205);
  firePool.addColorStop(0, 'rgba(255,196,122,0.26)');
  firePool.addColorStop(0.45, 'rgba(255,184,112,0.11)');
  firePool.addColorStop(1, 'rgba(255,184,112,0)');
  g.fillStyle = firePool; g.fillRect(fx - 220, fy - 220, 440, 440);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  return tex;
}

function glowTexture(draw) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const DOT_TEX = glowTexture((g) => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,0.98)');
  gr.addColorStop(0.38, 'rgba(255,246,230,0.72)');
  gr.addColorStop(0.72, 'rgba(255,238,210,0.24)');
  gr.addColorStop(1, 'rgba(255,238,210,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
});

const GLOW_TEX = glowTexture((g) => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.22, 'rgba(255,255,255,0.85)');
  gr.addColorStop(0.5, 'rgba(255,236,200,0.34)');
  gr.addColorStop(1, 'rgba(255,236,200,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
});

function starGeometry(outer, inner, depth) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * TAU;
    const r = i % 2 === 0 ? outer : inner;
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1 });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

/* ── Footprint shapes in the snow (local: x = lateral, y = forward) ─────── */
function footprintShapes() {
  const ellipse = (cx, cy, rx, ry, rot, segs = 8) => {
    const pts = [];
    const c = Math.cos(rot), s = Math.sin(rot);
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * TAU;
      const x = Math.cos(a) * rx, y = Math.sin(a) * ry;
      pts.push([cx + x * c - y * s, cy + x * s + y * c]);
    }
    const tris = [];
    for (let i = 0; i < segs; i++) tris.push([[cx, cy], pts[i], pts[(i + 1) % segs]]);
    return tris;
  };
  // Hare: a pair of long hind-foot pads side by side, slightly splayed.
  const hare = [
    ...ellipse(-0.040, 0.006, 0.024, 0.072, 0.17, 8),
    ...ellipse(0.040, -0.006, 0.024, 0.072, -0.17, 8),
  ];
  // Goose / penguin: three-toed webbed print (fan of a scalloped outline).
  const web = [
    [0, 0.105], [0.024, 0.070], [0.050, 0.090], [0.071, 0.044], [0.078, 0.004],
    [0.049, -0.042], [0.024, -0.026], [0, -0.072], [-0.024, -0.026],
    [-0.049, -0.042], [-0.078, 0.004], [-0.071, 0.044], [-0.050, 0.090], [-0.024, 0.070],
  ];
  const goose = [];
  for (let i = 0; i < web.length; i++) goose.push([[0, 0.01], web[i], web[(i + 1) % web.length]]);
  // Small bird: three slender claw/toe marks.
  const bird = [];
  for (const a of [-0.55, 0, 0.55]) {
    const dx = Math.sin(a), dy = Math.cos(a);
    const px = Math.cos(a), py = -Math.sin(a);
    const bx = 0, by = 0.004, w = 0.010, len = 0.078;
    bird.push([[bx - px * w, by - py * w], [bx + px * w, by + py * w], [dx * len, dy * len]]);
  }
  // Goat: a cloven hoof — two pointed toe pads split by a clear V-gap, with
  // two small dewclaw marks behind.  Local x = lateral, y = forward.
  const goat = [
    ...ellipse(-0.037, 0.018, 0.027, 0.081, 0.16, 8),
    ...ellipse(0.037, 0.018, 0.027, 0.081, -0.16, 8),
    ...ellipse(-0.040, -0.071, 0.017, 0.030, 0.38, 6),
    ...ellipse(0.040, -0.071, 0.017, 0.030, -0.38, 6),
  ];
  return { hare, goose, bird, goat };
}

/* ── Snow lying on the camper's surfaces (web-only winter layer) ──────────
   All coordinates are in the prepared vehicle wrapper's local frame
   (body roof y≈2.47, awning roll z≈0.85..1.07 on the door side, GKA box
   x≈1.06..1.54 / y≈0.24..0.85).  The same
   geometry is reused for all nine livery wrappers; the box lid snow is a
   separate group so the «Кофр» toggle hides it together with the box.     */
let camperSnowAssets = null;
function getCamperSnowAssets() {
  if (camperSnowAssets) return camperSnowAssets;
  const ico = new THREE.IcosahedronGeometry(1, 1);
  const mats = [
    new THREE.MeshStandardMaterial({ color: 0xf4f9fd, roughness: 0.9, metalness: 0, flatShading: true, envMapIntensity: 0.35 }),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0, flatShading: true, envMapIntensity: 0.32 }),
    new THREE.MeshStandardMaterial({ color: 0xe3eef8, roughness: 0.9, metalness: 0, flatShading: true, envMapIntensity: 0.34 }),
    new THREE.MeshStandardMaterial({ color: 0xd9e6f2, roughness: 0.92, metalness: 0, flatShading: true, envMapIntensity: 0.3 }),
  ];
  camperSnowAssets = { ico, mats };
  return camperSnowAssets;
}

export function createCamperSnow(model = 'wolf') {
  const { ico, mats } = getCamperSnowAssets();
  const group = new THREE.Group();
  group.name = 'CamperSnow';
  let seasonOn = false, boxOn = true;
  let snowIndex = 0;

  const makeGroup = (name) => { const g = new THREE.Group(); g.name = name; group.add(g); return g; };
  const roof = makeGroup('CamperSnowRoof');
  const awning = makeGroup('CamperSnowAwning');
  const box = makeGroup('CamperSnowBox');
  const tail = makeGroup('CamperSnowTailLights');

  const blob = (parent, tag, [x, y, z, sx, sy, sz, mi = 0, rot = 0]) => {
    const m = new THREE.Mesh(ico, mats[mi % mats.length]);
    m.name = `CamperSnow_${tag}_${++snowIndex}`;
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.rotation.set(0, rot, 0);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // Roof blanket: a 20 cm cushion following the flat roof (x≈-2.05..0.85,
  // z≈-1.12..0.88), with soft overhanging lips front/rear and wind-blown
  // ridges.  The lower halves of the blobs sink into the roof, so only the
  // rounded snow cap and its edge read.
  // SHPITZ GROSS has the same 2470 mm roof height and the same wrapper origin
  // (tow hitch and rear body dominate the bbox), but its corrected side
  // profile has 0.50 m roof corners: the flat roof spans only local
  // x≈-1.59..+0.22 (vs -1.01..+1.01 on WOLF).  The blanket therefore follows
  // the flat roof and drapes over the rounded rear/front shoulders; the rear
  // blobs are shaped so the goat stance (x=-1.0) and the three trail
  // hoofprints at x=-1.92/-1.68/-1.44 still land on snow, as on WOLF.
  const roofLayout = model === 'gross' ? [
    [-0.70, 2.48, -0.14, 1.02, 0.19, 1.04, 0, 0.04],   // main cushion over the flat roof (-1.72..0.32)
    [-1.86, 2.42, -0.10, 0.24, 0.16, 0.82, 2, 0.10],   // snow draped over the rounded rear shoulder
    [-1.68, 2.57, -0.18, 0.32, 0.09, 0.36, 1, 0.20],   // rear mound under the goat trail prints 1-3
    [0.24, 2.46, -0.08, 0.20, 0.13, 0.90, 1, -0.08],   // front lip over the rounded front shoulder
    [-1.36, 2.60, -0.42, 0.48, 0.085, 0.34, 1, 0.25],  // drifts / ridges on top
    [-0.92, 2.62, 0.22, 0.56, 0.08, 0.32, 0, -0.18],
    [-0.46, 2.63, -0.48, 0.50, 0.085, 0.28, 2, 0.12],
    [-0.02, 2.61, 0.16, 0.48, 0.085, 0.34, 1, -0.22],
    [0.30, 2.54, -0.28, 0.34, 0.08, 0.32, 3, 0.30],
    [-1.64, 2.57, 0.40, 0.32, 0.075, 0.26, 0, 0.42],
    [-0.62, 2.55, 0.80, 1.12, 0.13, 0.24, 2, 0.05],    // door-side overhang
  ] : [
    [-0.64, 2.48, -0.14, 1.46, 0.19, 1.04, 0, 0.04],   // main cushion
    [-1.80, 2.44, -0.12, 0.38, 0.14, 0.94, 2, 0.10],   // rear lip
    [0.58, 2.40, -0.08, 0.38, 0.13, 0.90, 1, -0.08],   // front lip
    [-1.36, 2.60, -0.42, 0.48, 0.085, 0.34, 1, 0.25],  // drifts / ridges on top
    [-0.92, 2.62, 0.22, 0.56, 0.08, 0.32, 0, -0.18],
    [-0.46, 2.63, -0.48, 0.50, 0.085, 0.28, 2, 0.12],
    [-0.02, 2.61, 0.16, 0.48, 0.085, 0.34, 1, -0.22],
    [0.30, 2.54, -0.28, 0.34, 0.08, 0.32, 3, 0.30],
    [-1.64, 2.57, 0.40, 0.32, 0.075, 0.26, 0, 0.42],
    [-0.62, 2.55, 0.80, 1.12, 0.13, 0.24, 2, 0.05],    // door-side overhang
  ];
  roofLayout.forEach((d) => blob(roof, 'Roof', d));

  // Snow resting on the rolled awning on the door side (x≈-1.9..0.54, z≈0.96).
  [
    [-1.25, 2.47, 0.955, 0.62, 0.085, 0.115, 0, 0.03],
    [-0.22, 2.48, 0.955, 0.62, 0.09, 0.12, 1, -0.03],
    [0.45, 2.44, 0.955, 0.16, 0.075, 0.105, 2, 0.10],
  ].forEach((d) => blob(awning, 'Awning', d));

  // Snow cap on the black GKA L500 box lid — hidden together with the box by
  // «Кофр» / B.  WOLF: lid centre local x≈1.30.  GROSS: the box was moved
  // 0.305 m towards the front wall (Blender x=3.085), so its snow follows.
  [
    [1.30, 0.82, -0.12, 0.27, 0.12, 0.49, 0, 0.03],
    [1.28, 0.85, -0.42, 0.20, 0.075, 0.17, 1, 0.15],
    [1.35, 0.85, -0.12, 0.20, 0.085, 0.20, 2, -0.12],
    [1.28, 0.82, 0.20, 0.21, 0.07, 0.16, 1, 0.22],
    [1.31, 0.82, 0.355, 0.18, 0.06, 0.075, 3, -0.05],
  ].map((d) => [d[0] + (model === 'gross' ? -0.305 : 0), ...d.slice(1)]).forEach((d) => blob(box, 'Box', d));

  // A little snow on the two rear lamp clusters (TailLight_Left/Right:
  // housings x≈-2.154..-2.078, y≈0.862..1.054, z≈-1.085..-0.75 and
  // 0.495..0.831).  Only small caps on the top edge / rear lip so the red
  // and amber lenses stay readable; these stay when the box is hidden.
  for (const c of [-0.918, 0.663]) {
    [
      [-2.122, 1.074, c, 0.078, 0.040, 0.150, 0, 0.04],
      [-2.155, 1.060, c - 0.095, 0.050, 0.028, 0.070, 2, 0.12],
      [-2.082, 1.078, c + 0.085, 0.055, 0.032, 0.075, 1, -0.10],
    ].forEach((d) => blob(tail, 'Tail', d));
  }

  function apply() {
    group.visible = seasonOn;
    box.visible = seasonOn && boxOn;
  }
  function setSeason(on) { seasonOn = !!on; apply(); }
  function setBoxVisible(on) { boxOn = !!on; apply(); }

  function boundsOf(obj) {
    obj.updateWorldMatrix(true, true);
    const b = new THREE.Box3().setFromObject(obj);
    if (b.isEmpty()) return null;
    // report wrapper-local bounds (the wrapper briefly scales down during a
    // livery switch animation; diagnostics must not depend on that)
    if (group.parent) b.applyMatrix4(new THREE.Matrix4().copy(group.parent.matrixWorld).invert());
    const round = (n) => +n.toFixed(2);
    return { min: [round(b.min.x), round(b.min.y), round(b.min.z)], max: [round(b.max.x), round(b.max.y), round(b.max.z)] };
  }
  function debug() {
    return {
      season: seasonOn, boxAllowed: boxOn, model,
      visible: group.visible, roofVisible: group.visible && roof.visible,
      awningVisible: group.visible && awning.visible,
      boxVisible: group.visible && box.visible,
      tailVisible: group.visible && tail.visible,
      parts: {
        roof: roof.children.length, awning: awning.children.length,
        box: box.children.length, tail: tail.children.length,
      },
      total: roof.children.length + awning.children.length + box.children.length + tail.children.length,
      bounds: {
        roof: boundsOf(roof), awning: boundsOf(awning), box: boundsOf(box), tail: boundsOf(tail),
      },
    };
  }
  apply();
  return { group, boxSnow: box, roofSnow: roof, awningSnow: awning, setSeason, setBoxVisible, debug, model };
}

/* ── New Year decorations on the camper (web-only winter layer) ───────────
   No wreath anywhere, and only ONE garland run remains: above the side
   window LEFT of the door (x -1.82…-0.41).  Per the latest follow-up the
   garland right of the door (front corner) and the nose/front garland were
   removed completely, together with the bows and baubles hanging from
   them.  Remaining decor: 12 warm fairy bulbs + glow, two red bows at the
   ends of the rear run and one hanging red bauble.  The door span
   x -0.327…0.273 stays completely free of any decoration, and nothing is
   mounted on the front wall.  Coordinates are in the prepared wrapper's
   local frame.  All nine wrappers get their own lightweight group;
   everything hides in summer.                                             */
let camperDecorAssets = null;
function getCamperDecorAssets() {
  if (camperDecorAssets) return camperDecorAssets;
  const std = (color, extra = {}) => new THREE.MeshStandardMaterial({
    color, roughness: 0.55, metalness: 0, flatShading: true, envMapIntensity: 0.4, ...extra,
  });
  const mats = {
    red: std(0xc92f36, { roughness: 0.4, metalness: 0.05 }),
    redDark: std(0x9d232a, { roughness: 0.45 }),
    gold: std(0xf2bd55, { roughness: 0.28, metalness: 0.65, envMapIntensity: 0.9 }),
    wire: std(0x224a36, { roughness: 0.8 }),
    redBauble: std(0xd83b3b, { roughness: 0.22, metalness: 0.35, emissive: 0xd83b3b, emissiveIntensity: 0.1, envMapIntensity: 1.1 }),
    goldBauble: std(0xf2bb4f, { roughness: 0.22, metalness: 0.5, emissive: 0xf2bb4f, emissiveIntensity: 0.08, envMapIntensity: 1.1 }),
    iceBauble: std(0x78cfe4, { roughness: 0.22, metalness: 0.35, emissive: 0x78cfe4, emissiveIntensity: 0.1, envMapIntensity: 1.1 }),
  };
  const geo = {
    ico1: new THREE.IcosahedronGeometry(1, 1),
    ico0: new THREE.IcosahedronGeometry(1, 0),
    sphere: new THREE.SphereGeometry(1, 10, 8),
    bulb: new THREE.IcosahedronGeometry(0.031, 1),
    unitCyl: new THREE.CylinderGeometry(1, 1, 1, 5, 1),
    cap: new THREE.CylinderGeometry(0.016, 0.019, 0.026, 6, 1),
  };

  // ── swag layouts: rear side run, front-corner run, nose run ─────────────
  // The door occupies x -0.327…0.273 on the z≈0.88 side.  Anchors stop at
  // x=-0.41 (rear run, 14 cm left of the frame) and resume at x=0.35
  // (front corner, 8 cm right of the frame), so nothing crosses the door.
  const swagSets = [
    { zone: 'sideRear', anchors: [[-1.82, 2.285, 0.945], [-1.10, 2.285, 0.945], [-0.41, 2.285, 0.945]], count: 6, sag: 0.145, bulge: 0.016, hang: 0.032, wave: 'side' },
  ];
  const bulbHex = [0xffd36a, 0xff5a46, 0xfff1c4, 0x69d68a, 0xffd36a, 0x8fd8ff, 0xffd36a, 0xff5a46];
  const swagDefs = [];
  const bulbDefs = [];
  let bulbNo = 0;
  for (const set of swagSets) {
    for (let s = 0; s < set.anchors.length - 1; s++) {
      const A = set.anchors[s], B = set.anchors[s + 1];
      const pts = [];
      for (let i = 0; i <= 14; i++) {
        const tt = i / 14, k = Math.sin(Math.PI * tt);
        pts.push(new THREE.Vector3(
          A[0] + (B[0] - A[0]) * tt + (set.wave === 'front' ? set.bulge * k : 0),
          A[1] + (B[1] - A[1]) * tt - set.sag * k,
          A[2] + (B[2] - A[2]) * tt + (set.wave === 'side' ? set.bulge * k : 0),
        ));
      }
      swagDefs.push({ zone: set.zone, index: s, geo: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, 0.0085, 4, false) });
      for (let j = 0; j < set.count; j++) {
        const tt = (j + 0.5) / set.count, k = Math.sin(Math.PI * tt);
        const x = A[0] + (B[0] - A[0]) * tt + (set.wave === 'front' ? set.bulge * k : 0);
        const y = A[1] + (B[1] - A[1]) * tt - set.sag * k - set.hang;
        const z = A[2] + (B[2] - A[2]) * tt + (set.wave === 'side' ? set.bulge * k + 0.018 : 0.035);
        bulbDefs.push({ x, y, z, hex: bulbHex[bulbNo % bulbHex.length] });
        bulbNo++;
      }
    }
  }
  // one hanging bauble under the rear/left garland anchor (outside the door)
  const ornamentDefs = [
    { x: -1.10, y: 2.285, z: 0.962, mat: 'redBauble', top: 2.285 },
  ];
  // red bows: only both ends of the remaining rear/left run
  const bowDefs = [
    { x: -1.82, y: 2.30, z: 0.966, scale: 0.74, rotY: 0, name: 'GarlandRearBow' },
    { x: -0.445, y: 2.30, z: 0.966, scale: 0.62, rotY: 0, name: 'GarlandRearInnerBow' },
  ];
  const glowPos = new Float32Array(bulbDefs.length * 3);
  const glowCol = new Float32Array(bulbDefs.length * 3);
  const tc = new THREE.Color();
  bulbDefs.forEach((b, i) => {
    glowPos[i * 3] = b.x; glowPos[i * 3 + 1] = b.y; glowPos[i * 3 + 2] = b.z;
    tc.setHex(b.hex); glowCol[i * 3] = tc.r; glowCol[i * 3 + 1] = tc.g; glowCol[i * 3 + 2] = tc.b;
  });
  const glowGeo = new THREE.BufferGeometry();
  glowGeo.setAttribute('position', new THREE.BufferAttribute(glowPos, 3));
  glowGeo.setAttribute('color', new THREE.BufferAttribute(glowCol, 3));
  const glowMat = new THREE.PointsMaterial({
    map: DOT_TEX, size: 0.135, sizeAttenuation: true, transparent: true, opacity: 0.85,
    vertexColors: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  // Turn 50: a soft normal-blended colour halo around every bulb, visible even
  // on the bright white camper wall, plus warm point lights that actually light
  // the wall and garland like a real string of fairy lights.
  const haloMat = new THREE.PointsMaterial({
    map: GLOW_TEX, size: 0.24, sizeAttenuation: true, transparent: true, opacity: 0.62,
    vertexColors: true, depthWrite: false, blending: THREE.NormalBlending, toneMapped: false,
  });
  camperDecorAssets = { mats, geo, swagDefs, bulbDefs, glowGeo, glowMat, haloMat, ornamentDefs, bowDefs };
  return camperDecorAssets;
}

export function createCamperDecor() {
  const A = getCamperDecorAssets();
  const { mats, geo } = A;
  const group = new THREE.Group();
  group.name = 'CamperDecor';
  let seasonOn = false;
  const addMesh = (parent, g, mat, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz);
    m.castShadow = false; m.receiveShadow = false;
    parent.add(m);
    return m;
  };
  const makeGroup = (name) => { const g = new THREE.Group(); g.name = name; group.add(g); return g; };

  // ── garlands (wires + bright bulbs + additive glow) ─────────────────────
  const sideRear = makeGroup('CamperDecorGarlandSideRear');
  A.swagDefs.forEach((s) => {
    const m = new THREE.Mesh(s.geo, mats.wire);
    m.name = 'GarlandRearSideWire';
    m.castShadow = false;
    sideRear.add(m);
  });
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const bulbs = new THREE.InstancedMesh(geo.bulb, bulbMat, A.bulbDefs.length);
  bulbs.name = 'CamperGarlandBulbs';
  bulbs.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  A.bulbDefs.forEach((b, i) => {
    dummy.position.set(b.x, b.y, b.z);
    dummy.rotation.set(0, i * 0.9, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    bulbs.setMatrixAt(i, dummy.matrix);
    bulbs.setColorAt(i, col.setHex(b.hex));
  });
  bulbs.instanceMatrix.needsUpdate = true;
  if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;
  group.add(bulbs);
  const halo = new THREE.Points(A.glowGeo, A.haloMat);
  halo.name = 'CamperGarlandHalo';
  halo.frustumCulled = false;
  group.add(halo);
  const glow = new THREE.Points(A.glowGeo, A.glowMat);
  glow.name = 'CamperGarlandGlow';
  glow.frustumCulled = false;
  group.add(glow);
  const LIGHT_BASE = 0.34;
  const lightGroup = makeGroup('CamperGarlandLights');
  const garlandLights = [
    { x: -1.52, y: 2.16, z: 1.14, phase: 0.0 },
    { x: -0.72, y: 2.16, z: 1.14, phase: 1.9 },
  ].map((d, i) => {
    const L = new THREE.PointLight(0xffc479, LIGHT_BASE, 1.8, 2.0);
    L.name = `CamperGarlandLight_${i + 1}`;
    L.position.set(d.x, d.y, d.z);
    L.castShadow = false;
    lightGroup.add(L);
    return L;
  });

  // ── red bows with a little gold bell ────────────────────────────────────
  const bows = makeGroup('CamperDecorBows');
  A.bowDefs.forEach((def) => {
    const b = new THREE.Group();
    b.name = def.name;
    b.position.set(def.x, def.y, def.z);
    b.rotation.set(0, def.rotY, 0);
    b.scale.setScalar(def.scale);
    for (const s of [-1, 1]) {
      addMesh(b, geo.ico1, mats.red, s * 0.064, 0.012, 0.008, 0.078, 0.045, 0.028, 0, 0, s * 0.40);
      addMesh(b, geo.ico1, mats.redDark, s * 0.050, 0.006, -0.006, 0.048, 0.030, 0.022, 0, 0, s * 0.20);
      addMesh(b, geo.ico1, mats.red, s * 0.034, -0.068, 0.000, 0.026, 0.068, 0.014, 0, 0, s * 0.30);
    }
    addMesh(b, geo.ico0, mats.red, 0, 0.008, 0.022, 0.032, 0.035, 0.030);
    addMesh(b, geo.ico0, mats.gold, 0, 0.006, 0.047, 0.017, 0.019, 0.013);
    bows.add(b);
  });

  // ── little hanging baubles with gold caps and strings ───────────────────
  const ornaments = makeGroup('CamperDecorOrnaments');
  A.ornamentDefs.forEach((o, i) => {
    const s = 0.047;
    const cy = o.top - 0.105;
    addMesh(ornaments, geo.unitCyl, mats.gold, o.x, (o.top + cy + 0.03) / 2, o.z, 0.0035, o.top - cy - 0.03, 0.0035);
    addMesh(ornaments, geo.cap, mats.gold, o.x, cy + s + 0.008, o.z);
    const orb = addMesh(ornaments, geo.sphere, mats[o.mat], o.x, cy, o.z, s, s, s);
    orb.name = `HangingBauble_${i + 1}`;
    orb.castShadow = false;
  });

  function setSeason(on) {
    seasonOn = !!on;
    group.visible = seasonOn;
    garlandLights.forEach((L) => { L.intensity = seasonOn ? LIGHT_BASE : 0; });
  }
  // Gentle warm twinkle on the glass bulbs/halos and the point lights.  The
  // shared glow materials are animated only for the visible camper decor.
  function update(t) {
    if (!seasonOn) return;
    const wave = (phase) => 0.5 + 0.5 * Math.sin(t * 3.2 + phase);
    A.glowMat.opacity = 0.82 + 0.18 * wave(0.0);
    A.haloMat.opacity = 0.56 + 0.14 * wave(0.7);
    A.glowMat.size = 0.155 + 0.035 * wave(1.2);
    garlandLights.forEach((L, i) => { L.intensity = LIGHT_BASE * (0.84 + 0.16 * wave(i * 2.1)); });
  }
  function boundsOf(obj) {
    obj.updateWorldMatrix(true, true);
    const b = new THREE.Box3().setFromObject(obj);
    if (b.isEmpty()) return null;
    if (group.parent) b.applyMatrix4(new THREE.Matrix4().copy(group.parent.matrixWorld).invert());
    const round = (n) => +n.toFixed(2);
    return { min: [round(b.min.x), round(b.min.y), round(b.min.z)], max: [round(b.max.x), round(b.max.y), round(b.max.z)] };
  }
  // Diagnostic: vertices of EVERY decor mesh (incl. instanced bulbs) that fall
  // inside the door corridor (x -0.327…0.273, y 0.545…2.315, z > 0.84).
  // Must be exactly 0: no garland/bow/bauble may cross or touch the door.
  function doorZoneVertices() {
    group.updateWorldMatrix(true, true);
    const inv = new THREE.Matrix4();
    if (group.parent) inv.copy(group.parent.matrixWorld).invert(); else inv.identity();
    const v = new THREE.Vector3(), im = new THREE.Matrix4(), mm = new THREE.Matrix4();
    let hits = 0;
    const inDoor = (p) => p.x > -0.33 && p.x < 0.28 && p.y > 0.54 && p.y < 2.32 && p.z > 0.84;
    group.traverse((o) => {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
      const pos = o.geometry.attributes.position;
      if (o.isInstancedMesh) {
        for (let k = 0; k < o.count; k++) {
          o.getMatrixAt(k, im);
          mm.multiplyMatrices(o.matrixWorld, im).premultiply(inv);
          for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(mm); if (inDoor(v)) hits++; }
        }
      } else {
        mm.multiplyMatrices(inv, o.matrixWorld);
        const step = Math.max(1, Math.floor(pos.count / 400));
        for (let i = 0; i < pos.count; i += step) { v.fromBufferAttribute(pos, i).applyMatrix4(mm); if (inDoor(v)) hits++; }
        // always include the last sampled corner too
        v.fromBufferAttribute(pos, pos.count - 1).applyMatrix4(mm); if (inDoor(v)) hits++;
      }
    });
    return hits;
  }
  function debug() {
    const parts = {
      sideRearSwags: 2, sideFrontSwags: 0, noseSwags: 0, bulbs: A.bulbDefs.length,
      bows: A.bowDefs.length, ornaments: A.ornamentDefs.length, wreath: 0,
    };
    return {
      season: seasonOn, visible: group.visible,
      parts,
      bounds: {
        sideGarlandRear: boundsOf(sideRear),
        bows: boundsOf(bows), ornaments: boundsOf(ornaments),
      },
      doorZoneVertices: doorZoneVertices(),
      bulbsVisible: group.visible && bulbs.visible,
      glowVisible: group.visible && glow.visible,
      haloVisible: group.visible && halo.visible,
      lights: garlandLights.length,
      lightsOn: !!(seasonOn && group.visible && garlandLights.every((L) => L.intensity > 0.05)),
      lightIntensity: +garlandLights.reduce((sum, L) => sum + L.intensity, 0).toFixed(3),
      glowOpacity: +A.glowMat.opacity.toFixed(3),
      haloOpacity: +A.haloMat.opacity.toFixed(3),
    };
  }
  setSeason(false);
  return { group, sideRear, bows, ornaments, bulbs, halo, glow, lights: garlandLights, setSeason, update, debug };
}

/* ── Bare winter branches of the deciduous trees ──────────────────────────
   Local segments [ax,ay,az, bx,by,bz, radius] for one leafless crown.  A
   seeded generator gives each tree a slightly different fork while the
   shared 5-sided tapered cylinder keeps the whole ring at one instanced
   draw call.  Leaf canopies are hidden by app.js in winter.               */
function bareBranchSegments(seed) {
  let s = ((seed + 1) * 7919 + 104729) % 233280;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  const segs = [];
  const add = (a, b, r) => segs.push([a[0], a[1], a[2], b[0], b[1], b[2], r]);
  const base = [0, 1.62, 0];
  // central leader (3 tapering segments)
  let p = base;
  const lead = [
    [0.07 + (rnd() - 0.5) * 0.1, 2.55, 0.05],
    [(rnd() - 0.5) * 0.36, 3.42, (rnd() - 0.5) * 0.32],
    [(rnd() - 0.5) * 0.32, 4.32, (rnd() - 0.5) * 0.3],
  ];
  const leadR = [0.13, 0.095, 0.06];
  lead.forEach((q, i) => { add(p, q, leadR[i]); p = q; });
  // five main boughs, each bending upward and ending in two twigs
  const az0 = [-2.48, -1.25, 0.02, 1.3, 2.56];
  for (let i = 0; i < 5; i++) {
    const az = az0[i] + (rnd() - 0.5) * 0.32;
    const y0 = 1.5 + rnd() * 0.28;
    const a = [0, y0, 0];
    const len1 = 1.0 + rnd() * 0.38;
    const el1 = 0.68 + rnd() * 0.2;
    const mid = [
      Math.cos(az) * Math.cos(el1) * len1,
      y0 + Math.sin(el1) * len1,
      Math.sin(az) * Math.cos(el1) * len1,
    ];
    const az2 = az + (rnd() - 0.5) * 0.55;
    const el2 = 0.8 + rnd() * 0.22;
    const len2 = 0.72 + rnd() * 0.42;
    const end = [
      mid[0] + Math.cos(az2) * Math.cos(el2) * len2,
      mid[1] + Math.sin(el2) * len2,
      mid[2] + Math.sin(az2) * Math.cos(el2) * len2,
    ];
    add(a, mid, 0.12);
    add(mid, end, 0.068);
    // side twig off the first bend
    const azT = az + (rnd() < 0.5 ? 0.75 : -0.7);
    const elT = 0.55 + rnd() * 0.35;
    const lenT = 0.42 + rnd() * 0.3;
    add(mid, [
      mid[0] + Math.cos(azT) * Math.cos(elT) * lenT,
      mid[1] + Math.sin(elT) * lenT,
      mid[2] + Math.sin(azT) * Math.cos(elT) * lenT,
    ], 0.036);
    // short upward twig near the tip
    const azT2 = az2 + (rnd() - 0.5) * 1.1;
    const elT2 = 0.95 + rnd() * 0.25;
    const lenT2 = 0.36 + rnd() * 0.26;
    const tipBase = [end[0] * 0.45 + mid[0] * 0.55, end[1] * 0.45 + mid[1] * 0.55, end[2] * 0.45 + mid[2] * 0.55];
    add(tipBase, [
      tipBase[0] + Math.cos(azT2) * Math.cos(elT2) * lenT2,
      tipBase[1] + Math.sin(elT2) * lenT2,
      tipBase[2] + Math.sin(azT2) * Math.cos(elT2) * lenT2,
    ], 0.032);
  }
  // two low spreading boughs for a fuller leafless silhouette
  for (const az of [0.62 + rnd() * 0.2, 3.82 + rnd() * 0.2]) {
    const a = [0, 1.65, 0];
    const len = 0.85 + rnd() * 0.28;
    const el = 0.58 + rnd() * 0.15;
    const b = [Math.cos(az) * Math.cos(el) * len, 1.65 + Math.sin(el) * len, Math.sin(az) * Math.cos(el) * len];
    add(a, b, 0.085);
    add(b, [b[0] + Math.cos(az + 0.25) * 0.45, b[1] + 0.28, b[2] + Math.sin(az + 0.25) * 0.45], 0.038);
  }
  return segs;
}

/* ── Small Christmas tree ───────────────────────────────────────────────── */
function buildTree() {
  const group = new THREE.Group();
  group.name = 'ChristmasTree';
  group.position.set(TREE_POS.x, 0, TREE_POS.z);
  group.scale.setScalar(TREE_POS.scale);

  // tier silhouette, bottom -> top
  const tiers = [
    { y: 0.72, r: 0.64, h: 0.74, green: 0x1c4439, summer: 0x2d5c3f },
    { y: 1.07, r: 0.54, h: 0.68, green: 0x225046, summer: 0x346746 },
    { y: 1.39, r: 0.43, h: 0.62, green: 0x285c50, summer: 0x3c704d },
    { y: 1.67, r: 0.32, h: 0.56, green: 0x2e685a, summer: 0x447a54 },
    { y: 1.93, r: 0.22, h: 0.52, green: 0x357363, summer: 0x4c835b },
  ];
  // lowest point of the canopy
  const canopyBottom = tiers[0].y - tiers[0].h / 2;
  const canopyTop = tiers[tiers.length - 1].y + tiers[tiers.length - 1].h / 2;

  // trunk
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 0.95, flatShading: true });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.105, 0.56, 7, 1), trunkMat);
  trunk.position.y = 0.28; trunk.castShadow = true; trunk.receiveShadow = true;
  group.add(trunk);

  // layered cone tiers (slightly rotated against each other, flat shaded)
  const tierMats = [];
  tiers.forEach((t, i) => {
    const mat = new THREE.MeshStandardMaterial({
      color: t.green, roughness: 0.86, metalness: 0.0, flatShading: true, envMapIntensity: 0.32,
    });
    mat.userData.summerColor = t.summer;
    mat.userData.winterColor = t.green;
    tierMats.push(mat);
    const m = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 8, 1), mat);
    m.position.y = t.y;
    m.scale.set(t.r, t.h, t.r);
    m.rotation.y = i * 0.42 + 0.15;
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
  });

  // maximum canopy radius at local height y (for placing garland/baubles on the surface)
  const radiusAt = (y) => {
    let r = 0.09;
    for (const t of tiers) {
      const base = t.y - t.h / 2, top = t.y + t.h / 2;
      if (y >= base && y <= top) r = Math.max(r, t.r * (1 - (y - base) / t.h));
    }
    return r;
  };

  const decor = new THREE.Group();
  decor.name = 'TreeDecorations';
  group.add(decor);

  // snow mound around the trunk (winter only)
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf4f8fb, roughness: 0.92, metalness: 0, flatShading: true, envMapIntensity: 0.28 });
  const snowBase = new THREE.Mesh(new THREE.DodecahedronGeometry(0.78, 0), snowMat);
  snowBase.position.y = 0.08;
  snowBase.scale.set(1.0, 0.2, 0.9);
  snowBase.rotation.y = 0.4;
  snowBase.receiveShadow = true;
  decor.add(snowBase);

  // ── garland: gold string + spiral of glowing bulbs ──────────────────────
  const GARLAND_TURNS = 2.9;
  const BULBS = 58;
  const bulbCols = [0xffd27a, 0xff5b4a, 0x7fe7ff, 0xfff1c2, 0x6ff0a6];
  const bulbGeo = new THREE.IcosahedronGeometry(0.042, 0);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, BULBS);
  bulbs.name = 'GarlandBulbs';
  const glowPos = new Float32Array(BULBS * 3);
  const glowCol = new Float32Array(BULBS * 3);
  const dummy = new THREE.Object3D();
  const curvePts = [];
  const cTmp = new THREE.Color();
  for (let i = 0; i < BULBS; i++) {
    const u = i / (BULBS - 1);
    const y = 0.64 + u * 1.46;
    const ang = 0.55 + u * GARLAND_TURNS * TAU;
    const rr = radiusAt(y) + 0.035;
    const px = Math.cos(ang) * rr, pz = Math.sin(ang) * rr;
    dummy.position.set(px, y, pz);
    const s = 0.82 + 0.34 * ((i * 7) % 5) / 4;
    dummy.scale.setScalar(s);
    dummy.rotation.set(i * 0.7, i * 1.1, 0);
    dummy.updateMatrix();
    bulbs.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(bulbCols[i % bulbCols.length]);
    bulbs.setColorAt(i, cTmp);
    glowPos[i * 3] = px; glowPos[i * 3 + 1] = y; glowPos[i * 3 + 2] = pz;
    cTmp.multiplyScalar(0.9);
    glowCol[i * 3] = cTmp.r; glowCol[i * 3 + 1] = cTmp.g; glowCol[i * 3 + 2] = cTmp.b;
    curvePts.push(new THREE.Vector3(px * 0.995, y, pz * 0.995));
  }
  bulbs.instanceMatrix.needsUpdate = true;
  if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;
  decor.add(bulbs);

  const cableGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curvePts), 150, 0.009, 4, false);
  const cable = new THREE.Mesh(cableGeo, new THREE.MeshStandardMaterial({ color: 0xc79a4a, roughness: 0.42, metalness: 0.55, emissive: 0x5a3a10, emissiveIntensity: 0.35 }));
  cable.name = 'GarlandString';
  decor.add(cable);

  const glowGeo = new THREE.BufferGeometry();
  glowGeo.setAttribute('position', new THREE.BufferAttribute(glowPos, 3));
  glowGeo.setAttribute('color', new THREE.BufferAttribute(glowCol, 3));
  const glowMat = new THREE.PointsMaterial({
    map: GLOW_TEX, size: 0.24, sizeAttenuation: true, transparent: true, opacity: 0.92,
    vertexColors: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const bulbGlow = new THREE.Points(glowGeo, glowMat);
  bulbGlow.name = 'GarlandGlow';
  bulbGlow.frustumCulled = false;
  decor.add(bulbGlow);

  // ── toys: glossy baubles in several colours + little hanging stars ──────
  const baublePalette = [
    { hex: 0xe2453a, n: 6 }, // red
    { hex: 0xf2bb4f, n: 6 }, // gold
    { hex: 0x68cfe5, n: 4 }, // ice blue
    { hex: 0x2f8f76, n: 4 }, // emerald
    { hex: 0xfff0d2, n: 4 }, // cream / pearl
    { hex: 0x9aa7b5, n: 3 }, // silver
  ];
  const rnd = rng(2027);
  const baubleGeo = new THREE.SphereGeometry(1, 10, 8);
  const capGeo = new THREE.CylinderGeometry(0.032, 0.038, 0.05, 6, 1);
  const capMat = new THREE.MeshStandardMaterial({ color: 0xd9ad55, metalness: 0.7, roughness: 0.3 });
  let ornamentCount = 0;
  let baublesOnly = 0;
  baublePalette.forEach((p) => {
    const mat = new THREE.MeshStandardMaterial({
      color: p.hex, roughness: 0.22, metalness: 0.45, emissive: p.hex, emissiveIntensity: 0.10, envMapIntensity: 1.15,
    });
    const mesh = new THREE.InstancedMesh(baubleGeo, mat, p.n);
    mesh.name = 'Baubles';
    mesh.castShadow = false;
    for (let i = 0; i < p.n; i++) {
      const y = 0.72 + rnd() * 1.24;
      const ang = rnd() * TAU;
      const rr = radiusAt(y) * (0.80 + rnd() * 0.16) + 0.03;
      const size = 0.064 + rnd() * 0.032;
      const px = Math.cos(ang) * rr, pz = Math.sin(ang) * rr;
      dummy.position.set(px, y, pz);
      dummy.scale.setScalar(size);
      dummy.rotation.set(0, rnd() * TAU, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      // small gold cap above each bauble
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.set(px, y + size + 0.012, pz);
      cap.scale.setScalar(0.8 + size * 2.0);
      decor.add(cap);
    }
    mesh.instanceMatrix.needsUpdate = true;
    decor.add(mesh);
    baublesOnly += p.n;
  });

  // three small hanging golden stars as extra toys
  const starToyGeo = starGeometry(0.085, 0.036, 0.022);
  const starToyMat = new THREE.MeshStandardMaterial({
    color: 0xffd36b, emissive: 0xffb42e, emissiveIntensity: 0.9, metalness: 0.55, roughness: 0.28,
  });
  [[0.82, 0.42, 1.28], [1.32, 1.25, 1.05], [1.78, 3.6, 1.16]].forEach(([y, ang, size]) => {
    const rr = radiusAt(y) * 0.9 + 0.06;
    const s = new THREE.Mesh(starToyGeo, starToyMat);
    s.position.set(Math.cos(ang) * rr, y, Math.sin(ang) * rr);
    s.scale.setScalar(size);
    s.rotation.y = ang + 0.6;
    decor.add(s);
    ornamentCount++;
  });

  // ── star on top ─────────────────────────────────────────────────────────
  const topY = canopyTop + 0.19;
  const starMat = new THREE.MeshStandardMaterial({
    color: 0xffd979, emissive: 0xffb52f, emissiveIntensity: 1.55, metalness: 0.35, roughness: 0.3,
  });
  const topStarGeo = starGeometry(0.2, 0.08, 0.055);
  const s1 = new THREE.Mesh(topStarGeo, starMat);
  s1.position.y = topY; s1.scale.setScalar(1.0);
  const s2 = new THREE.Mesh(topStarGeo, starMat);
  s2.position.y = topY; s2.scale.setScalar(1.0); s2.rotation.y = Math.PI / 2;
  const starPivot = new THREE.Group();
  starPivot.position.y = topY;
  s1.position.y = 0; s2.position.y = 0;
  starPivot.add(s1, s2);
  starPivot.rotation.y = 0.25;
  // flipped 180° in its own plane: the single point now faces UP (the raw
  // star shape is generated with its first point at -PI/2, i.e. downwards)
  starPivot.rotation.z = Math.PI;
  decor.add(starPivot);

  const starGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: GLOW_TEX, color: 0xffd98a, transparent: true, opacity: 0.8, depthWrite: false,
    blending: THREE.AdditiveBlending, toneMapped: false,
  }));
  starGlow.position.set(0, topY, 0);
  starGlow.scale.set(1.05, 1.05, 1);
  decor.add(starGlow);

  // warm light from the tree garlands / star
  const treeLight = new THREE.PointLight(0xffc876, 1.85, 4.4, 2.0);
  treeLight.position.set(0, 1.35, 0);
  group.add(treeLight);

  // ── wrapped gifts under the tree ────────────────────────────────────────
  const giftGeo = new THREE.BoxGeometry(1, 1, 1);
  const giftDefs = [
    { x: 0.32, z: 0.24, w: 0.30, h: 0.22, d: 0.26, rot: 0.32, box: 0xc43c36, ribbon: 0xffe6b0 },
    { x: -0.32, z: 0.20, w: 0.24, h: 0.17, d: 0.24, rot: -0.42, box: 0x2c7a68, ribbon: 0xf0c15a },
    { x: 0.10, z: 0.44, w: 0.22, h: 0.27, d: 0.20, rot: -0.16, box: 0xf0e6d2, ribbon: 0xc43c36 },
    { x: -0.42, z: -0.20, w: 0.2, h: 0.14, d: 0.2, rot: 0.6, box: 0x3b67b0, ribbon: 0xf4d48a },
  ];
  giftDefs.forEach((g) => {
    const gg = new THREE.Group();
    gg.position.set(g.x, g.h / 2 + 0.06, g.z);
    gg.rotation.y = g.rot;
    const bm = new THREE.MeshStandardMaterial({ color: g.box, roughness: 0.62, metalness: 0.05 });
    const box = new THREE.Mesh(giftGeo, bm);
    box.scale.set(g.w, g.h, g.d); box.castShadow = true; box.receiveShadow = true;
    gg.add(box);
    const rm = new THREE.MeshStandardMaterial({ color: g.ribbon, roughness: 0.38, metalness: 0.35 });
    const ribA = new THREE.Mesh(giftGeo, rm);
    ribA.scale.set(g.w * 0.16, g.h * 1.025, g.d * 1.04);
    ribA.position.y = 0.001;
    const ribB = new THREE.Mesh(giftGeo, rm);
    ribB.scale.set(g.w * 1.04, g.h * 1.025, g.d * 0.16);
    ribB.position.y = 0.001;
    const bowGeo = new THREE.TorusGeometry(0.052, 0.022, 5, 9);
    const bow1 = new THREE.Mesh(bowGeo, rm);
    bow1.position.set(0.045, g.h / 2 + 0.055, 0); bow1.rotation.y = 0.5;
    const bow2 = new THREE.Mesh(bowGeo, rm);
    bow2.position.set(-0.045, g.h / 2 + 0.055, 0); bow2.rotation.y = -0.5;
    gg.add(ribA, ribB, bow1, bow2);
    decor.add(gg);
  });

  return {
    group, tiers, tierMats, decor, treeLight, starPivot, starGlow,
    canopyBottom, canopyTop, topY,
    garlandBulbs: BULBS, garlandTurns: GARLAND_TURNS,
    baubles: baublesOnly, starToys: ornamentCount, ornaments: baublesOnly + ornamentCount,
    gifts: giftDefs.length,
  };
}

/* ── Snowman beside the Christmas tree (winter only) ───────────────────── */
function buildSnowman() {
  const S = SNOWMAN_POS;
  const group = new THREE.Group();
  group.name = 'Snowman';
  group.position.set(S.x, 0, S.z);
  group.rotation.y = S.rot;
  group.scale.setScalar(S.scale);
  group.visible = false;

  const snowMat = (hex) => new THREE.MeshStandardMaterial({
    color: hex, roughness: 0.92, metalness: 0.0, flatShading: true, envMapIntensity: 0.32,
  });
  const snowBottomMat = snowMat(0xe6eef6);
  const snowMidMat = snowMat(0xf3f8fc);
  const snowHeadMat = snowMat(0xfcfdff);
  const coalMat = new THREE.MeshStandardMaterial({ color: 0x1e252c, roughness: 0.55, metalness: 0.08, flatShading: true });
  const cheekMat = new THREE.MeshStandardMaterial({ color: 0xf1ab9f, roughness: 0.9, metalness: 0.0, flatShading: true });
  const carrotMat = new THREE.MeshStandardMaterial({ color: 0xf08a32, roughness: 0.7, metalness: 0.0, flatShading: true, emissive: 0x3a1702, emissiveIntensity: 0.22 });
  const twigMat = new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 0.9, metalness: 0.0, flatShading: true });
  const hatMat = new THREE.MeshStandardMaterial({ color: 0x27313a, roughness: 0.76, metalness: 0.06, flatShading: true, envMapIntensity: 0.45 });
  const scarfMat = new THREE.MeshStandardMaterial({ color: 0xc43c36, roughness: 0.78, metalness: 0.02, flatShading: true });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf0c35a, roughness: 0.36, metalness: 0.55, flatShading: true });
  const hollyMat = new THREE.MeshStandardMaterial({ color: 0x2e6b4d, roughness: 0.78, metalness: 0.0, flatShading: true });
  const berryMat = new THREE.MeshStandardMaterial({ color: 0xd93a34, roughness: 0.42, metalness: 0.04, flatShading: true });
  const ico1 = new THREE.IcosahedronGeometry(1, 1);
  const ico0 = new THREE.IcosahedronGeometry(1, 0);
  const dummy = new THREE.Object3D();

  // three faceted snowballs: bottom, torso, head
  const bottom = new THREE.Mesh(ico1, snowBottomMat);
  bottom.position.set(0, 0.265, 0);
  bottom.scale.set(0.31, 0.275, 0.30);
  const mid = new THREE.Mesh(ico1, snowMidMat);
  mid.position.set(0, 0.61, 0.008);
  mid.scale.set(0.23, 0.222, 0.225);
  const head = new THREE.Mesh(ico1, snowHeadMat);
  head.position.set(0, 0.94, 0);
  head.scale.set(0.175, 0.17, 0.168);
  [bottom, mid, head].forEach((m) => { m.castShadow = true; m.receiveShadow = true; group.add(m); });

  // soft low-poly snow mound under the feet
  const baseMound = new THREE.Mesh(ico0, snowBottomMat);
  baseMound.position.set(0.01, 0.035, 0.01);
  baseMound.scale.set(0.36, 0.065, 0.32);
  baseMound.rotation.y = 0.42;
  baseMound.receiveShadow = true;
  group.add(baseMound);

  // helper: surface z on the front of a snowball ellipsoid
  const frontZ = (ball, x, y, pad = 0) => {
    const q = 1 - (x / ball.sx) ** 2 - ((y - ball.cy) / ball.sy) ** 2;
    return ball.cz + ball.sz * Math.sqrt(Math.max(0.02, q)) + pad;
  };
  const B = {
    head: { cy: 0.94, cz: 0, sx: 0.175, sy: 0.17, sz: 0.168 },
    mid: { cy: 0.61, cz: 0.008, sx: 0.23, sy: 0.222, sz: 0.225 },
  };

  // coal details as ONE instanced mesh: two eyes, a dotted smile, three buttons
  const coalDefs = [];
  for (const sx of [-1, 1]) {
    const x = sx * 0.059, y = 0.981;
    coalDefs.push({ x, y, z: frontZ(B.head, x, y, -0.005), s: 0.021 });
  }
  const mouthCount = 5;
  for (let i = 0; i < mouthCount; i++) {
    const a = -0.78 + i * (1.56 / (mouthCount - 1));
    const x = Math.sin(a) * 0.064;
    const y = 0.887 + 0.020 * (1 - Math.cos(a));
    coalDefs.push({ x, y, z: frontZ(B.head, x, y, 0.001), s: 0.0115 });
  }
  for (const [y, s] of [[0.724, 0.025], [0.624, 0.024], [0.524, 0.022]]) {
    coalDefs.push({ x: 0, y, z: frontZ(B.mid, 0, y, 0.001), s });
  }
  const coal = new THREE.InstancedMesh(ico1, coalMat, coalDefs.length);
  coal.name = 'SnowmanCoal';
  coal.castShadow = false;
  coalDefs.forEach((d, i) => {
    dummy.position.set(d.x, d.y, d.z);
    dummy.rotation.set(i * 0.37, i * 0.61, 0);
    dummy.scale.setScalar(d.s);
    dummy.updateMatrix();
    coal.setMatrixAt(i, dummy.matrix);
  });
  coal.instanceMatrix.needsUpdate = true;
  group.add(coal);

  // rosy cheeks
  for (const sx of [-1, 1]) {
    const x = sx * 0.104, y = 0.906;
    const ch = new THREE.Mesh(ico1, cheekMat);
    ch.position.set(x, y, frontZ(B.head, x, y, -0.006));
    ch.scale.set(0.033, 0.022, 0.012);
    ch.rotation.z = sx * 0.18;
    group.add(ch);
  }

  // carrot nose pointing forward and slightly up
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.031, 0.155, 7, 1), carrotMat);
  nose.position.set(0, 0.942, 0.224);
  nose.rotation.x = Math.PI / 2 - 0.10;
  nose.rotation.z = 0.06;
  nose.castShadow = true;
  group.add(nose);

  // twig arms with little forked branches; local +Z is the front
  const twigGeo = new THREE.CylinderGeometry(0.62, 1, 1, 5, 1);
  const twigDefs = [
    // [ax, ay, az, bx, by, bz, base radius]
    [-0.195, 0.69, 0.025, -0.475, 0.845, 0.045, 0.021],
    [-0.385, 0.79, 0.04, -0.425, 0.985, 0.025, 0.013],
    [-0.425, 0.81, 0.04, -0.575, 0.76, 0.065, 0.012],
    [0.195, 0.68, 0.025, 0.465, 0.825, 0.055, 0.021],
    [0.375, 0.77, 0.05, 0.455, 0.965, 0.03, 0.013],
    [0.415, 0.795, 0.05, 0.565, 0.86, 0.085, 0.012],
  ];
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  twigDefs.forEach(([ax, ay, az, bx, by, bz, r0]) => {
    _a.set(ax, ay, az); _b.set(bx, by, bz); _d.copy(_b).sub(_a);
    const len = _d.length();
    const m = new THREE.Mesh(twigGeo, twigMat);
    m.position.copy(_a).add(_b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(UP, _d.normalize());
    m.scale.set(r0, len, r0);
    m.castShadow = true;
    group.add(m);
  });

  // chunky red scarf: a ring around the neck + gold pin-stripe + hanging tail
  const scarfWrap = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.038, 6, 16), scarfMat);
  scarfWrap.name = 'SnowmanScarf';
  scarfWrap.rotation.x = Math.PI / 2;
  scarfWrap.position.set(0, 0.797, 0.008);
  scarfWrap.scale.set(1.06, 1.04, 1.0);
  scarfWrap.castShadow = true;
  group.add(scarfWrap);
  const scarfTrim = new THREE.Mesh(new THREE.TorusGeometry(0.181, 0.011, 5, 16), goldMat);
  scarfTrim.rotation.x = Math.PI / 2;
  scarfTrim.position.set(0, 0.797, 0.008);
  scarfTrim.scale.set(1.06, 1.04, 1.0);
  group.add(scarfTrim);
  const tail = new THREE.Group();
  tail.name = 'SnowmanScarfTail';
  tail.position.set(0.132, 0.668, 0.224);
  tail.rotation.set(0.06, 0.08, -0.17);
  const tailMain = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.25, 0.042), scarfMat);
  tailMain.castShadow = true;
  const tailStripe = new THREE.Mesh(new THREE.BoxGeometry(0.094, 0.048, 0.046), goldMat);
  tailStripe.position.y = -0.074;
  const tailTip = new THREE.Mesh(new THREE.BoxGeometry(0.094, 0.024, 0.046), scarfMat);
  tailTip.position.y = -0.123;
  tail.add(tailMain, tailStripe, tailTip);
  group.add(tail);

  // top hat with red band, gold buckle, holly sprig and settled snow
  const hat = new THREE.Group();
  hat.name = 'SnowmanHat';
  hat.position.set(0, 1.102, 0);
  hat.rotation.set(0.055, 0.05, -0.095);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.248, 0.265, 0.038, 10, 1), hatMat);
  brim.position.y = 0.012;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.192, 0.235, 9, 1), hatMat);
  crown.position.y = 0.143;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.181, 0.198, 0.060, 9, 1), scarfMat);
  band.position.y = 0.048;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.066, 0.018), goldMat);
  buckle.position.set(0, 0.048, 0.196);
  const buckleIn = new THREE.Mesh(new THREE.BoxGeometry(0.043, 0.036, 0.024), hatMat);
  buckleIn.position.set(0, 0.048, 0.201);
  const hatSnow = new THREE.Mesh(ico1, snowHeadMat);
  hatSnow.name = 'SnowmanHatSnow';
  hatSnow.position.set(0.004, 0.263, -0.004);
  hatSnow.scale.set(0.158, 0.042, 0.150);
  hatSnow.rotation.y = 0.3;
  [brim, crown, band, buckle, buckleIn, hatSnow].forEach((m) => { m.castShadow = m !== hatSnow; m.receiveShadow = m === hatSnow; hat.add(m); });
  // holly sprig on the band, left/front side
  for (const [x, y, z, rz, ry] of [[-0.112, 0.095, 0.15, 0.7, 0.25], [-0.075, 0.105, 0.158, -0.55, 0.15]]) {
    const leaf = new THREE.Mesh(ico1, hollyMat);
    leaf.position.set(x, y, z);
    leaf.scale.set(0.064, 0.021, 0.032);
    leaf.rotation.set(0.1, ry, rz);
    hat.add(leaf);
  }
  [[-0.095, 0.075, 0.165], [-0.072, 0.072, 0.176], [-0.096, 0.061, 0.169]].forEach(([x, y, z]) => {
    const berry = new THREE.Mesh(ico0, berryMat);
    berry.position.set(x, y, z);
    berry.scale.setScalar(0.017);
    hat.add(berry);
  });
  group.add(hat);

  const parts = {
    snowballs: 3, baseMound: 1, coalDots: coalDefs.length, eyes: 2, mouthDots: mouthCount, buttons: 3,
    cheeks: 2, carrotNose: 1, twigs: twigDefs.length, scarfWrap: 1, scarfTrim: 1, scarfTail: 3,
    hat: 1, hatSnow: 1, hollyLeaves: 2, hollyBerries: 3,
  };
  return { group, parts, height: +(1.415 * S.scale).toFixed(2), scale: S.scale };
}

/* ── Winter factory ─────────────────────────────────────────────────────── */
export function createWinter({
  scene, forestGroup, groundMat, renderer = null, conifers = [], deciduous = [], rocks = [], pineTiers = [],
}) {
  let enabled = false;
  const summerMap = groundMat.map;
  const snowMap = snowGroundTexture();
  snowMap.anisotropy = Math.min(8, (renderer && renderer.capabilities && renderer.capabilities.getMaxAnisotropy()) || 8);

  // ── the small tree by the campfire ──────────────────────────────────────
  const tree = buildTree();
  forestGroup.add(tree.group);

  // ── the snowman standing beside the tree (winter only) ─────────────────
  const snowman = buildSnowman();
  forestGroup.add(snowman.group);

  // ── snow caps on the conifer tiers (instanced, 4 draw calls) ────────────
  forestGroup.updateMatrixWorld(true);
  const snowCapMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.88, metalness: 0.0, flatShading: true, envMapIntensity: 0.3,
  });
  const capPalette = [0xf6fafc, 0xeaf2f9, 0xffffff, 0xdde9f4, 0xf0f6fb];
  const capGroup = new THREE.Group();
  capGroup.name = 'SnowCaps';
  const unitCone = new THREE.ConeGeometry(1, 1, 7, 1);
  const tmpM = new THREE.Matrix4();
  const tmpLocal = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpV = new THREE.Vector3();
  const tmpS = new THREE.Vector3();
  const capCol = new THREE.Color();
  let capInstances = 0;
  if (conifers.length && pineTiers.length) {
    for (let tierIdx = 0; tierIdx < pineTiers.length; tierIdx++) {
      const tier = pineTiers[tierIdx];
      const inst = new THREE.InstancedMesh(unitCone, snowCapMat, conifers.length);
      inst.name = 'SnowCapTier' + tierIdx;
      inst.castShadow = false;
      inst.receiveShadow = false;
      inst.frustumCulled = false;
      for (let k = 0; k < conifers.length; k++) {
        const conifer = conifers[k];
        tmpV.set(0, tier.y + tier.h * 0.34, 0);
        tmpQ.identity();
        // white cap drooping over the upper part of each green tier
        tmpS.set(tier.r * 0.72, tier.h * 0.58, tier.r * 0.72);
        tmpLocal.compose(tmpV, tmpQ, tmpS);
        tmpM.multiplyMatrices(conifer.matrixWorld, tmpLocal);
        inst.setMatrixAt(k, tmpM);
        capCol.setHex(capPalette[(k + tierIdx * 2) % capPalette.length]);
        inst.setColorAt(k, capCol);
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      capGroup.add(inst);
      capInstances += conifers.length;
    }
  }
  forestGroup.add(capGroup);

  // ── bare branches of the deciduous trees (winter only, 1 draw call) ────
  let bareBranches = null;
  let bareSnow = null;
  let branchCount = 0;
  let branchSnowCount = 0;
  if (deciduous.length) {
    forestGroup.updateMatrixWorld(true);
    const unitBranch = new THREE.CylinderGeometry(0.5, 1, 1, 5, 1);
    const branchMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.95, metalness: 0, flatShading: true, envMapIntensity: 0.2,
    });
    const mats = [];
    const colors = [];
    const barkCols = [0x4a392d, 0x554236, 0x41332a, 0x4e3d31];
    const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _dir = new THREE.Vector3();
    const _mid = new THREE.Vector3(), _scl = new THREE.Vector3();
    const _q = new THREE.Quaternion(), _local = new THREE.Matrix4();
    const UP = new THREE.Vector3(0, 1, 0);
    const snowMats = [];
    const snowCols = [];
    const snowPalette = [0xf4f8fc, 0xe9f1f8, 0xffffff, 0xe0ebf4];
    const _wa = new THREE.Vector3(), _wb = new THREE.Vector3();
    const _sd = new THREE.Vector3(), _sm = new THREE.Vector3(), _su = new THREE.Vector3();
    const _sx = new THREE.Vector3(), _sz = new THREE.Vector3(), _ws = new THREE.Vector3();
    const _basis = new THREE.Matrix4(), _sq = new THREE.Quaternion(), _ss = new THREE.Vector3();
    deciduous.forEach((tree, k) => {
      tree.getWorldScale(_ws);
      const avgScale = (_ws.x + _ws.z) * 0.5;
      const segs = bareBranchSegments(k);
      for (let si = 0; si < segs.length; si++) {
        const seg = segs[si];
        _a.set(seg[0], seg[1], seg[2]);
        _b.set(seg[3], seg[4], seg[5]);
        _dir.copy(_b).sub(_a);
        const len = _dir.length();
        if (len < 0.01) continue;
        _dir.normalize();
        _mid.copy(_a).add(_b).multiplyScalar(0.5);
        _q.setFromUnitVectors(UP, _dir);
        _scl.set(seg[6], len, seg[6]);
        _local.compose(_mid, _q, _scl);
        mats.push(new THREE.Matrix4().multiplyMatrices(tree.matrixWorld, _local));
        colors.push(barkCols[(k + mats.length) % barkCols.length]);

        // More snow ("snow clouds"): EVERY limb now carries at least one
        // clump — thin twigs get one small soft cap, while the thicker boughs
        // (r >= 0.085) get TWO overlapping cloud puffs along the segment,
        // forming a fuller white cover.  Dark bark stays visible underneath.
        const rad = seg[6];
        const isThick = rad >= 0.085;
        _wa.set(seg[0], seg[1], seg[2]).applyMatrix4(tree.matrixWorld);
        _wb.set(seg[3], seg[4], seg[5]).applyMatrix4(tree.matrixWorld);
        _sd.copy(_wb).sub(_wa);
        const lenW = _sd.length();
        if (lenW > 0.08) {
          const rW = rad * avgScale;
          _sd.normalize();
          // build a basis with local Y along the branch and local Z as close
          // to world-up as possible, then lift each lump onto the top side
          _sz.copy(UP).addScaledVector(_sd, -_sd.dot(UP));
          if (_sz.lengthSq() < 0.04) _sz.set(0, 0, 1);
          _sz.normalize();
          _sx.crossVectors(_sd, _sz).normalize();
          _su.crossVectors(_sx, _sd).normalize();
          // local X = _sx, local Y = branch, local Z = _su (up-ish)
          _basis.makeBasis(_sx, _sd, _su);
          _sq.setFromRotationMatrix(_basis);
          const along = isThick ? [0.31, 0.69] : [0.5];
          for (let pi = 0; pi < along.length; pi++) {
            const tt = along[pi];
            _sm.copy(_wa).addScaledVector(_sd, lenW * tt);
            if (isThick) {
              _sm.y += rW * 0.94;
              _ss.set(rW * 1.72, lenW * 0.42, rW * 1.18);
            } else {
              _sm.y += rW * 0.88;
              _ss.set(rW * 2.05, Math.max(lenW * 0.52, rW * 1.1), rW * 1.30);
            }
            snowMats.push(new THREE.Matrix4().compose(_sm, _sq, _ss));
            snowCols.push(snowPalette[(k + si * 2 + pi) % snowPalette.length]);
          }
        }
      }
    });
    bareBranches = new THREE.InstancedMesh(unitBranch, branchMat, mats.length);
    bareBranches.name = 'DeciduousBareBranches';
    bareBranches.castShadow = true;
    bareBranches.receiveShadow = false;
    bareBranches.frustumCulled = false;
    bareBranches.visible = false;
    const bc = new THREE.Color();
    mats.forEach((m, i) => {
      bareBranches.setMatrixAt(i, m);
      bareBranches.setColorAt(i, bc.setHex(colors[i]));
    });
    bareBranches.instanceMatrix.needsUpdate = true;
    if (bareBranches.instanceColor) bareBranches.instanceColor.needsUpdate = true;
    forestGroup.add(bareBranches);
    branchCount = mats.length;
    if (snowMats.length) {
      const snowGeo = new THREE.IcosahedronGeometry(1, 1);
      const snowMat = new THREE.MeshStandardMaterial({
        color: 0xffffff, roughness: 0.9, metalness: 0, flatShading: true, envMapIntensity: 0.34,
      });
      bareSnow = new THREE.InstancedMesh(snowGeo, snowMat, snowMats.length);
      bareSnow.name = 'DeciduousBranchSnow';
      bareSnow.castShadow = false;
      bareSnow.receiveShadow = true;
      bareSnow.frustumCulled = false;
      bareSnow.visible = false;
      const sc = new THREE.Color();
      snowMats.forEach((m, i) => {
        bareSnow.setMatrixAt(i, m);
        bareSnow.setColorAt(i, sc.setHex(snowCols[i]));
      });
      bareSnow.instanceMatrix.needsUpdate = true;
      if (bareSnow.instanceColor) bareSnow.instanceColor.needsUpdate = true;
      forestGroup.add(bareSnow);
      branchSnowCount = snowMats.length;
    }
  }

  // ── snow caps on the low-poly rocks ─────────────────────────────────────
  const rockCapMat = new THREE.MeshStandardMaterial({
    color: 0xf1f6fa, roughness: 0.9, metalness: 0, flatShading: true, envMapIntensity: 0.3,
  });
  const rockCapGeo = new THREE.DodecahedronGeometry(0.6, 0);
  const rockCaps = [];
  rocks.forEach((rock) => {
    const cap = new THREE.Mesh(rockCapGeo, rockCapMat);
    cap.position.set(0, 0.42, 0);
    cap.scale.set(0.82, 0.36, 0.82);
    cap.rotation.set(0.1, 0.3, -0.08);
    cap.visible = false;
    rock.add(cap);
    rockCaps.push(cap);
  });

  // ── snow blanket mound, snow drifts around the clearing ─────────────────
  const groundSnowGroup = new THREE.Group();
  groundSnowGroup.name = 'SnowDrifts';
  const pileGeo = new THREE.DodecahedronGeometry(1, 1);
  const pileMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.92, metalness: 0.0, flatShading: true, envMapIntensity: 0.28,
  });
  // Small, low snowdrifts tucked into free pockets at the clearing edge and
  // in a few gaps between paths.  None covers the bird flock's pecking/
  // landing spots (rear-right glade, z -7..-2.3) or any animal spawn; every
  // drift is also registered as a navigation obstacle (driftObstacles), so
  // hares, the goose and landing birds keep out of them.
  const piles = [
    // [x, z, radiusX, height, radiusZ, yaw]
    [5.00, 4.15, 0.56, 0.17, 0.80, 0.35],   // front-right foreground
    // Camper axes in this scene: +x is the nose, the LEFT (no-door) flank is
    // -z.  The two small drifts on the left flank were removed on request:
    // rear-left (-4.35, -3.25) and front-left (4.55, -3.85).  The left flank
    // and nose stay open; the small rear-right drift below and the larger
    // outer snowbanks remain.
    [-4.35, 3.10, 0.46, 0.13, 0.66, -0.40], // small rear-right bank behind the camper
    [-2.25, 4.80, 0.48, 0.13, 0.68, 0.20],  // near foreground, left of centre
    [6.35, 4.10, 0.54, 0.16, 0.78, -0.30],  // right foreground edge
    [8.10, 1.35, 0.76, 0.22, 1.05, 0.25],   // outer right snowbank
    [7.35, -2.35, 0.74, 0.21, 1.05, -0.30], // outer rear-right
    [-6.35, 2.90, 0.78, 0.22, 1.08, 0.35],  // outer left-front
    [-6.25, -3.75, 0.80, 0.23, 1.10, 0.30], // outer left-rear
    [0.95, -8.15, 0.86, 0.23, 1.18, 0.05],  // behind the bird flock, by the trees
    [8.85, 0.15, 0.70, 0.21, 1.00, -0.15],  // far right rim
  ];
  const driftObstacles = piles.map(([x, z, sx, sy, sz, rot]) => ({
    // conservative circle around the low-poly ellipsoid footprint + margin
    x, z, r: Math.max(sx, sz) * 0.92, kind: 'drift',
  }));
  const pileInst = new THREE.InstancedMesh(pileGeo, pileMat, piles.length);
  pileInst.name = 'SnowPiles';
  pileInst.receiveShadow = true;
  pileInst.frustumCulled = false;
  const dummy = new THREE.Object3D();
  piles.forEach(([x, z, sx, sy, sz, rot], i) => {
    dummy.position.set(x, sy * 0.35, z);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    pileInst.setMatrixAt(i, dummy.matrix);
    capCol.setHex(i % 3 === 0 ? 0xf8fbfd : i % 3 === 1 ? 0xe9f1f8 : 0xf0f6fb);
    pileInst.setColorAt(i, capCol);
  });
  pileInst.instanceMatrix.needsUpdate = true;
  if (pileInst.instanceColor) pileInst.instanceColor.needsUpdate = true;
  groundSnowGroup.add(pileInst);

  // snow pillow on the tree stump beside the fire
  const stumpSnow = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.31, 0.055, 9, 1), snowCapMat);
  stumpSnow.position.set(4.40, 0.484, 3.10);
  stumpSnow.rotation.y = 0.35;
  stumpSnow.receiveShadow = true;
  stumpSnow.visible = false;
  forestGroup.add(stumpSnow);
  scene.add(groundSnowGroup);

  // ── falling snowflakes ──────────────────────────────────────────────────
  const FLAKES = 1050;
  const flakeGeo = new THREE.BufferGeometry();
  const flakePos = new Float32Array(FLAKES * 3);
  const flakeSeed = new Float32Array(FLAKES * 4);
  const fr = rng(424242);
  for (let i = 0; i < FLAKES; i++) {
    flakeSeed[i * 4] = (fr() * 2 - 1) * 11.5;      // x
    flakeSeed[i * 4 + 1] = fr() * 7.6;              // base y
    flakeSeed[i * 4 + 2] = (fr() * 2 - 1) * 10.5;   // z
    flakeSeed[i * 4 + 3] = 0.42 + fr() * 0.72;      // nominal speed
    flakePos[i * 3] = flakeSeed[i * 4];
    flakePos[i * 3 + 1] = flakeSeed[i * 4 + 1];
    flakePos[i * 3 + 2] = flakeSeed[i * 4 + 2];
  }
  flakeGeo.setAttribute('position', new THREE.BufferAttribute(flakePos, 3));
  const flakeMat = new THREE.PointsMaterial({
    map: DOT_TEX, color: 0xffffff, size: 0.095, sizeAttenuation: true, transparent: true,
    opacity: 0.86, depthWrite: false, blending: THREE.NormalBlending, toneMapped: false, fog: false,
  });
  const snowflakes = new THREE.Points(flakeGeo, flakeMat);
  snowflakes.name = 'Snowfall';
  snowflakes.frustumCulled = false;
  snowflakes.visible = false;
  scene.add(snowflakes);

  // a few larger, softer nearby flakes for depth
  const NEAR = 90;
  const nearGeo = new THREE.BufferGeometry();
  const nearPos = new Float32Array(NEAR * 3);
  const nearSeed = new Float32Array(NEAR * 4);
  for (let i = 0; i < NEAR; i++) {
    nearSeed[i * 4] = (fr() * 2 - 1) * 8.8;
    nearSeed[i * 4 + 1] = fr() * 6.8;
    nearSeed[i * 4 + 2] = (fr() * 2 - 1) * 7.8;
    nearSeed[i * 4 + 3] = 0.7 + fr() * 0.6;
    nearPos[i * 3] = nearSeed[i * 4];
    nearPos[i * 3 + 1] = nearSeed[i * 4 + 1];
    nearPos[i * 3 + 2] = nearSeed[i * 4 + 2];
  }
  nearGeo.setAttribute('position', new THREE.BufferAttribute(nearPos, 3));
  const nearMat = new THREE.PointsMaterial({
    map: DOT_TEX, color: 0xffffff, size: 0.21, sizeAttenuation: true, transparent: true,
    opacity: 0.55, depthWrite: false, blending: THREE.NormalBlending, toneMapped: false, fog: false,
  });
  const nearFlakes = new THREE.Points(nearGeo, nearMat);
  nearFlakes.name = 'SnowfallNear';
  nearFlakes.frustumCulled = false;
  nearFlakes.visible = false;
  scene.add(nearFlakes);

  /* ── Fading animal footprints in the snow ─────────────────────────────── */
  // One dynamic mesh (vertex-coloured RGBA triangles) draws every print; each
  // print is born where a walking animal's feet cross a step distance and
  // slowly fades to transparent over its lifetime (hare 9.5 s, goose 12 s,
  // birds 6.5 s).  Penguins stand still, so they only leave prints if moved.
  const trackShapes = footprintShapes();
  const MAX_TRACKS = 260;
  const MAX_TRACK_TRIS = 18; // hare = 16 tris; webbed = 14; bird = 3
  const TRACK_CFG = {
    hare: { shape: 'hare', spacing: 0.31, life: 9.5, size: 1.16, alpha: 0.86, lateral: 0, back: 0.075, jitter: 0.07 },
    goose: { shape: 'goose', spacing: 0.35, life: 12.0, size: 1.26, alpha: 0.86, lateral: 0.066, back: 0.06, jitter: 0.03 },
    penguin: { shape: 'goose', spacing: 0.30, life: 11.0, size: 1.20, alpha: 0.82, lateral: 0.064, back: 0.05, jitter: 0 },
    birds: { shape: 'bird', spacing: 0.085, life: 6.5, size: 1.06, alpha: 0.72, lateral: 0.024, back: 0.015, jitter: 0.16 },
  };
  const trackPos = new Float32Array(MAX_TRACKS * MAX_TRACK_TRIS * 3 * 3);
  const trackCol = new Float32Array(MAX_TRACKS * MAX_TRACK_TRIS * 3 * 4);
  const trackGeo = new THREE.BufferGeometry();
  const trackPosAttr = new THREE.BufferAttribute(trackPos, 3).setUsage(THREE.DynamicDrawUsage);
  const trackColAttr = new THREE.BufferAttribute(trackCol, 4).setUsage(THREE.DynamicDrawUsage);
  trackGeo.setAttribute('position', trackPosAttr);
  trackGeo.setAttribute('color', trackColAttr);
  trackGeo.setDrawRange(0, 0);
  const trackMat = new THREE.MeshBasicMaterial({
    color: 0xffffff, vertexColors: true, transparent: true, depthWrite: false,
    toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    // footprint triangles are generated in local X/Z; DoubleSide keeps them
    // visible from every orbit angle (viewed from above the winding can flip)
    side: THREE.DoubleSide,
  });
  const trackMesh = new THREE.Mesh(trackGeo, trackMat);
  trackMesh.name = 'AnimalTracks';
  trackMesh.frustumCulled = false;
  trackMesh.renderOrder = 3;
  trackMesh.visible = false;
  forestGroup.add(trackMesh);
  // Persistent cloven-hoof prints of the roof goat, pressed into the snow
  // blanket on the camper roof (world x/z/y supplied by the goat).  They do
  // not fade; they hide in summer (no snow), with «Лес выкл.» and reappear
  // with winter / the forest.
  const MAX_ROOF_MARKS = 24;
  const ROOF_TRIS = 28; // 8 + 8 + 6 + 6 triangles in the cloven-hoof shape
  const roofPos = new Float32Array(MAX_ROOF_MARKS * ROOF_TRIS * 3 * 3);
  const roofCol = new Float32Array(MAX_ROOF_MARKS * ROOF_TRIS * 3 * 4);
  const roofGeo = new THREE.BufferGeometry();
  const roofPosAttr = new THREE.BufferAttribute(roofPos, 3).setUsage(THREE.DynamicDrawUsage);
  const roofColAttr = new THREE.BufferAttribute(roofCol, 4).setUsage(THREE.DynamicDrawUsage);
  roofGeo.setAttribute('position', roofPosAttr);
  roofGeo.setAttribute('color', roofColAttr);
  roofGeo.setDrawRange(0, 0);
  const roofMesh = new THREE.Mesh(roofGeo, trackMat);
  roofMesh.name = 'GoatHoofprints';
  roofMesh.frustumCulled = false;
  roofMesh.renderOrder = 4;
  roofMesh.visible = false;
  forestGroup.add(roofMesh);
  const TRACK_RGB = new THREE.Color(0x2f4359);
  let trackMarks = [];
  let roofMarks = [];
  let roofActive = false;
  // Actual snow-surface height under each roof print, found by casting a ray
  // straight down onto the current wrapper's CamperSnowRoof meshes.  The
  // decals are drawn on this measured surface (+1.2 cm) instead of hovering
  // at the old fixed heights above the drifts.
  const ROOF_DECAL_LIFT = 0.012;
  const roofDecalY = new Map();
  const _roofRay = new THREE.Raycaster();
  const _roofDown = new THREE.Vector3(0, -1, 0);
  const _roofOrigin = new THREE.Vector3();
  const trackState = new Map();
  let trackClock = 0;
  let trackActive = true;

  function trackFade(mark, age) {
    const f = Math.max(0, 1 - age / mark.life);
    // gradual fade: still readable halfway, clearly weaker by ~75 %, gone at life
    return mark.alpha * Math.pow(f, 0.82);
  }
  function clearTracks() {
    trackMarks = [];
    trackState.clear();
    trackGeo.setDrawRange(0, 0);
    trackMesh.visible = false;
    roofMesh.visible = false;
    roofActive = false;
    trackActive = false;
    roofDecalY.clear();
  }
  function collectRoofMarks(animals) {
    if (!animals) return [];
    for (const a of animals) {
      if (a.kind === 'goat' && a.hoofprints && a.hoofprints.length) return a.hoofprints;
    }
    return [];
  }
  function updateRoofTracks(animals, active) {
    roofMarks = collectRoofMarks(animals);
    roofActive = !!(enabled && active && roofMarks.length);
    if (!roofActive) { roofMesh.visible = false; return; }
    // The active wrapper's snow roof is the only CamperSnowRoof in the scene
    // (cached wrappers are detached).  It carries all ico-blob drifts; a
    // downward ray per print gives the real faceted snow top under it.
    const roofMeshes = [];
    const snowRoof = scene.getObjectByName('CamperSnowRoof');
    if (snowRoof) {
      snowRoof.updateWorldMatrix(true, true);
      snowRoof.traverse((o) => { if (o.isMesh && o.visible) roofMeshes.push(o); });
    }
    roofDecalY.clear();
    let vt = 0;
    const maxVerts = roofPos.length / 3;
    const tris = trackShapes.goat;
    for (const m of roofMarks) {
      const c = Math.cos(m.yaw), s = Math.sin(m.yaw);
      let dy = m.y;
      if (roofMeshes.length) {
        _roofOrigin.set(m.x, 6.0, m.z);
        _roofRay.set(_roofOrigin, _roofDown);
        _roofRay.far = 8.0;
        const hits = _roofRay.intersectObjects(roofMeshes, false);
        if (hits.length) dy = hits[0].point.y + ROOF_DECAL_LIFT;
      }
      roofDecalY.set(m.id, dy);
      for (const tri of tris) {
        for (const pt of tri) {
          if (vt >= maxVerts) break;
          const lx = pt[0], ly = pt[1];
          roofPos[vt * 3] = m.x + (lx * c + ly * s) * m.size;
          roofPos[vt * 3 + 1] = dy;
          roofPos[vt * 3 + 2] = m.z + (-lx * s + ly * c) * m.size;
          roofCol[vt * 4] = TRACK_RGB.r;
          roofCol[vt * 4 + 1] = TRACK_RGB.g;
          roofCol[vt * 4 + 2] = TRACK_RGB.b;
          roofCol[vt * 4 + 3] = m.alpha;
          vt++;
        }
      }
    }
    if (vt > 0) {
      roofGeo.setDrawRange(0, vt);
      roofPosAttr.needsUpdate = true;
      roofColAttr.needsUpdate = true;
      roofMesh.visible = true;
    } else {
      roofMesh.visible = false;
    }
  }
  function updateTracks(dt, animals, active) {
    trackActive = !!active;
    updateRoofTracks(animals, active);
    if (!enabled || !active || !animals || !animals.length) {
      if (trackMarks.length || trackState.size) clearTracks();
      trackMesh.visible = false;
      roofMesh.visible = false;
      return;
    }
    trackClock += dt;
    for (const a of animals) {
      const cfg = TRACK_CFG[a.kind];
      if (!cfg) continue;
      let allowed = true;
      if (a.kind === 'hare') allowed = !(a.reactT > 0 || a.pairT > 0);
      else if (a.kind === 'birds') allowed = !(a.flyT > 0 || a.group.position.y > 0.16);
      else if (a.kind === 'penguin') allowed = !(a.reactT > 0);
      else if (a.kind === 'goose') allowed = a.mode === 'patrol' || a.mode === 'chase';
      const x = a.x, z = a.z;
      let st = trackState.get(a.id);
      if (!st) { trackState.set(a.id, { x, z, acc: 0, step: 0 }); continue; }
      const dx = x - st.x, dz = z - st.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.95) { st.x = x; st.z = z; st.acc = 0; continue; } // teleport / landing jump
      if (!allowed) { st.x = x; st.z = z; st.acc = 0; continue; }
      if (d < 1e-4) continue;
      const heading = Math.atan2(dx, dz);
      let fromLast = st.acc;
      let total = st.acc + d;
      while (total >= cfg.spacing) {
        const needed = cfg.spacing - fromLast;
        const u = Math.min(1, needed / d);
        const mx = st.x + dx * u, mz = st.z + dz * u;
        const side = (st.step & 1) ? 1 : -1;
        st.step += 1;
        trackMarks.push({
          kind: a.kind, shape: cfg.shape,
          x: mx - Math.sin(heading) * cfg.back,
          z: mz - Math.cos(heading) * cfg.back,
          yaw: heading + side * cfg.jitter,
          side, lateral: cfg.lateral,
          born: trackClock, life: cfg.life, size: cfg.size, alpha: cfg.alpha,
        });
        if (trackMarks.length > MAX_TRACKS) trackMarks.shift();
        fromLast += needed;
        total -= cfg.spacing;
      }
      st.acc = total;
      st.x = x; st.z = z;
    }
    // retire prints whose life has elapsed
    for (let i = trackMarks.length - 1; i >= 0; i--) {
      if (trackClock - trackMarks[i].born >= trackMarks[i].life) trackMarks.splice(i, 1);
    }
    // repack all live prints into the single dynamic mesh
    let vt = 0;
    const maxVerts = trackPos.length / 3;
    for (const m of trackMarks) {
      const age = trackClock - m.born;
      if (age < 0 || age >= m.life) continue;
      const alpha = trackFade(m, age);
      if (alpha <= 0.002) continue;
      const tris = trackShapes[m.shape];
      const c = Math.cos(m.yaw), s = Math.sin(m.yaw);
      for (const tri of tris) {
        for (const pt of tri) {
          if (vt >= maxVerts) break;
          const lx = pt[0] + m.side * m.lateral;
          const ly = pt[1];
          trackPos[vt * 3] = m.x + (lx * c + ly * s) * m.size;
          trackPos[vt * 3 + 1] = 0.018;
          trackPos[vt * 3 + 2] = m.z + (-lx * s + ly * c) * m.size;
          trackCol[vt * 4] = TRACK_RGB.r;
          trackCol[vt * 4 + 1] = TRACK_RGB.g;
          trackCol[vt * 4 + 2] = TRACK_RGB.b;
          trackCol[vt * 4 + 3] = alpha;
          vt++;
        }
      }
    }
    if (vt > 0) {
      trackGeo.setDrawRange(0, vt);
      trackPosAttr.needsUpdate = true;
      trackColAttr.needsUpdate = true;
      trackMesh.visible = true;
    } else {
      trackMesh.visible = false;
    }
  }

  function setEnabled(on) {
    enabled = !!on;
    if (!enabled) clearTracks();
    else trackMesh.visible = false;
    // ground: snow map vs summer meadow map
    groundMat.map = enabled ? snowMap : summerMap;
    groundMat.roughness = enabled ? 0.9 : 1.0;
    groundMat.needsUpdate = true;

    // tree: decorations appear only in winter, plain fir in summer
    tree.decor.visible = enabled;
    tree.treeLight.intensity = enabled ? 1.85 : 0;
    tree.tierMats.forEach((m) => m.color.setHex(enabled ? m.userData.winterColor : m.userData.summerColor));
    tree.starGlow.visible = enabled;
    snowman.group.visible = enabled;

    capGroup.visible = enabled;
    if (bareBranches) bareBranches.visible = enabled;
    if (bareSnow) bareSnow.visible = enabled;
    stumpSnow.visible = enabled;
    rockCaps.forEach((c) => { c.visible = enabled; });
    groundSnowGroup.visible = enabled;
    snowflakes.visible = enabled;
    nearFlakes.visible = enabled;
  }

  function update(t, dt = 0.016, animals = null, active = true) {
    if (!enabled) return;
    // slow, calm snowfall with gentle sideways drift; deterministic in t
    const p = flakeGeo.attributes.position.array;
    const span = 7.6;
    for (let i = 0; i < FLAKES; i++) {
      const s = i * 4;
      const x0 = flakeSeed[s], y0 = flakeSeed[s + 1], z0 = flakeSeed[s + 2], sp = flakeSeed[s + 3];
      const ph = i * 0.73;
      p[i * 3] = x0 + Math.sin(t * 0.55 + ph) * 0.42 + t * 0.06 * ((i % 5) - 2);
      p[i * 3 + 1] = ((y0 - t * sp) % span + span) % span;
      p[i * 3 + 2] = z0 + Math.cos(t * 0.44 + ph * 1.3) * 0.34 + t * 0.035 * ((i % 3) - 1);
    }
    flakeGeo.attributes.position.needsUpdate = true;
    const np = nearGeo.attributes.position.array;
    const nSpan = 6.8;
    for (let i = 0; i < NEAR; i++) {
      const s = i * 4;
      const x0 = nearSeed[s], y0 = nearSeed[s + 1], z0 = nearSeed[s + 2], sp = nearSeed[s + 3];
      const ph = i * 1.37;
      np[i * 3] = x0 + Math.sin(t * 0.7 + ph) * 0.55;
      np[i * 3 + 1] = ((y0 - t * sp * 1.15) % nSpan + nSpan) % nSpan;
      np[i * 3 + 2] = z0 + Math.cos(t * 0.58 + ph) * 0.42;
    }
    nearGeo.attributes.position.needsUpdate = true;
    // gentle garland twinkle / star shimmer
    const starPulse = 1 + 0.08 * Math.sin(t * 2.6);
    tree.starGlow.scale.set(1.05 * starPulse, 1.05 * starPulse, 1);
    if (tree.starPivot) tree.starPivot.rotation.y = 0.25 + Math.sin(t * 0.7) * 0.22;
    tree.treeLight.intensity = 1.78 + 0.12 * Math.sin(t * 2.1) + 0.06 * Math.sin(t * 5.3 + 0.7);
    updateTracks(dt, animals, active);
  }

  function debug() {
    return {
      season: enabled ? 'winter' : 'summer',
      tree: {
        x: TREE_POS.x, z: TREE_POS.z, scale: TREE_POS.scale,
        height: +(tree.topY * TREE_POS.scale + 0.2).toFixed(2),
        trunkToStar: +(tree.topY * TREE_POS.scale).toFixed(2),
        decorated: enabled && tree.decor.visible,
        tiers: tree.tiers.length,
        garlandBulbs: tree.garlandBulbs,
        garlandTurns: tree.garlandTurns,
        baubles: tree.baubles,
        starToys: tree.starToys,
        ornaments: tree.ornaments,
        gifts: tree.gifts,
        star: true,
        starFlipped: !!(tree.starPivot && Math.abs(tree.starPivot.rotation.z - Math.PI) < 1e-4),
        lightsOn: enabled,
        lightIntensity: +tree.treeLight.intensity.toFixed(2),
      },
      snowman: (() => {
        snowman.group.updateWorldMatrix(true, true);
        const b = new THREE.Box3().setFromObject(snowman.group);
        const r = (n) => +n.toFixed(2);
        return {
          x: SNOWMAN_POS.x, z: SNOWMAN_POS.z, rot: SNOWMAN_POS.rot, scale: SNOWMAN_POS.scale,
          height: snowman.height,
          visible: !!(enabled && snowman.group.visible && (!snowman.group.parent || snowman.group.parent.visible)),
          parts: snowman.parts,
          bounds: { min: [r(b.min.x), r(b.min.y), r(b.min.z)], max: [r(b.max.x), r(b.max.y), r(b.max.z)] },
        };
      })(),
      snow: {
        falling: enabled && snowflakes.visible,
        flakes: FLAKES + NEAR,
        drifts: piles.length,
        driftList: piles.map(([x, z, sx, sy, sz, rot], i) => ({
          x, z, sx, sy, sz, rot, r: +driftObstacles[i].r.toFixed(3),
        })),
        rockCaps: rockCaps.length,
        coniferCaps: capInstances,
        ground: enabled ? 'snow' : 'summer',
      },
      bare: {
        branches: branchCount,
        snowClumps: branchSnowCount,
        snowVisible: !!(bareSnow && bareSnow.visible),
        visible: !!(bareBranches && bareBranches.visible),
        trees: deciduous.length,
      },
      tracks: (() => {
        const roofCount = roofActive ? roofMarks.length : 0;
        const kinds = { hare: 0, goose: 0, penguin: 0, birds: 0, goat: roofCount };
        let oldest = 0;
        for (const m of trackMarks) { kinds[m.kind] = (kinds[m.kind] || 0) + 1; oldest = Math.max(oldest, trackClock - m.born); }
        const samples = trackMarks.slice(-4).map((m) => {
          const age = trackClock - m.born;
          return {
            kind: m.kind, x: +m.x.toFixed(2), z: +m.z.toFixed(2), yaw: +m.yaw.toFixed(2),
            age: +age.toFixed(2), life: m.life, alpha: +trackFade(m, age).toFixed(3),
          };
        });
        return {
          active: trackMarks.length, max: MAX_TRACKS, meshVisible: trackMesh.visible,
          kinds, oldestAge: +oldest.toFixed(2), maxLife: 12,
          lifetimes: { hare: 9.5, goose: 12, penguin: 11, birds: 6.5, goat: 'persistent' },
          auto: trackActive, samples,
          hoofprints: {
            marks: roofCount, meshVisible: roofMesh.visible, persistent: true,
            roof: roofMarks.filter((m) => m.place !== 'ground').length,
            ground: roofMarks.filter((m) => m.place === 'ground').length,
            trail: roofMarks.filter((m) => m.place === 'trail').length,
            hoof: roofMarks.filter((m) => m.place === 'hoof').length,
            groundTrail: roofMarks.filter((m) => m.place === 'ground').length,
            samples: roofMarks.slice(0, 3).map((m) => ({
              id: m.id, x: +m.x.toFixed(3), z: +m.z.toFixed(3), y: +m.y.toFixed(3),
              yaw: +m.yaw.toFixed(3), place: m.place, alpha: +m.alpha.toFixed(2),
              surfaceY: +(m.y - (m.place === 'ground' ? 0.006 : 0.045)).toFixed(3),
              decalY: roofDecalY.has(m.id) ? +roofDecalY.get(m.id).toFixed(3) : null,
            })),
            decalLift: ROOF_DECAL_LIFT,
            decalRange: roofDecalY.size
              ? { min: +Math.min(...roofDecalY.values()).toFixed(3), max: +Math.max(...roofDecalY.values()).toFixed(3) }
              : null,
          },
        };
      })(),
    };
  }

  // Project the tree silhouette into viewport pixels (used by QA for
  // visibility/overlap checks on phones/desktop; harmless in production).
  const _v = new THREE.Vector3();
  function screenBounds(camera) {
    const W = window.innerWidth, H = window.innerHeight;
    tree.group.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    const project = (x, y, z) => {
      _v.set(x, y, z);
      tree.group.localToWorld(_v);
      _v.project(camera);
      return [Math.round((_v.x * 0.5 + 0.5) * W), Math.round((0.5 - _v.y * 0.5) * H)];
    };
    const base = project(0, 0, 0);
    const star = project(0, tree.topY, 0);
    const top = project(0, tree.topY + 0.22, 0);
    const corners = [
      project(-0.68, 0.48, 0), project(0.68, 0.48, 0),
      project(0, 0.48, 0.68), project(0, 0.48, -0.68),
      project(0, tree.canopyTop, 0),
    ];
    const xs = corners.map((p) => p[0]), ys = corners.map((p) => p[1]);
    return {
      base, star, top,
      bounds: {
        left: Math.min(...xs), right: Math.max(...xs),
        top: Math.min(top[1], ...ys), bottom: base[1],
      },
      viewport: [W, H],
      inViewport: base[0] > 0 && base[0] < W && base[1] > 0 && base[1] <= H
        && Math.min(...xs) >= 0 && Math.max(...xs) <= W && Math.min(top[1], ...ys) >= 0,
    };
  }

  return {
    setEnabled, update, debug, screenBounds,
    driftObstacles,
    _tree: tree, _treePos: TREE_POS,
    _snowman: snowman.group,
    _bare: bareBranches,
    _bareSnow: bareSnow,
    _snow: { flakes: snowflakes, near: nearFlakes, flakeGeo, nearGeo, capGroup, groundSnowGroup, stumpSnow, rockCaps, pileInst, driftObstacles },
    _tracks: {
      mesh: trackMesh, getMarks: () => trackMarks, getClock: () => trackClock,
      getActive: () => trackActive, alphaOf: (m) => trackFade(m, trackClock - m.born),
      roofMesh, getRoofMarks: () => roofMarks, getRoofActive: () => roofActive,
    },
  };
}
