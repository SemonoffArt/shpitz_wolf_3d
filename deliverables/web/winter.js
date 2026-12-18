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

/* ── Winter factory ─────────────────────────────────────────────────────── */
export function createWinter({
  scene, forestGroup, groundMat, renderer = null, conifers = [], rocks = [], pineTiers = [],
}) {
  let enabled = false;
  const summerMap = groundMat.map;
  const snowMap = snowGroundTexture();
  snowMap.anisotropy = Math.min(8, (renderer && renderer.capabilities && renderer.capabilities.getMaxAnisotropy()) || 8);

  // ── the small tree by the campfire ──────────────────────────────────────
  const tree = buildTree();
  forestGroup.add(tree.group);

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
  const piles = [
    [-5.9, 3.7, 1.05, 0.26, 1.9, 0.30], [-6.8, -2.3, 0.82, 0.22, 2.6, -0.40],
    [6.1, -2.8, 0.95, 0.25, 2.2, 0.20], [6.9, 3.4, 0.78, 0.22, 2.7, -0.30],
    [-3.8, -5.0, 0.88, 0.23, 2.2, 0.15], [3.0, -5.9, 1.0, 0.26, 2.5, 0.35],
    [-1.0, 5.4, 0.72, 0.20, 2.3, 0.10], [5.4, 4.9, 0.76, 0.20, 2.0, 0.40],
    [-7.3, 1.0, 0.8, 0.22, 2.8, 0.20], [1.6, -6.8, 0.9, 0.24, 2.4, -0.25],
    [-4.4, -3.9, 0.58, 0.16, 2.2, 0.15], [4.5, -4.2, 0.6, 0.17, 2.3, 0.25],
    [-2.2, 6.4, 0.66, 0.18, 2.4, -0.1], [6.2, -5.2, 0.7, 0.2, 2.2, 0.3],
  ];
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
  stumpSnow.position.set(3.85, 0.484, 3.30);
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

  function setEnabled(on) {
    enabled = !!on;
    // ground: snow map vs summer meadow map
    groundMat.map = enabled ? snowMap : summerMap;
    groundMat.roughness = enabled ? 0.9 : 1.0;
    groundMat.needsUpdate = true;

    // tree: decorations appear only in winter, plain fir in summer
    tree.decor.visible = enabled;
    tree.treeLight.intensity = enabled ? 1.85 : 0;
    tree.tierMats.forEach((m) => m.color.setHex(enabled ? m.userData.winterColor : m.userData.summerColor));
    tree.starGlow.visible = enabled;

    capGroup.visible = enabled;
    stumpSnow.visible = enabled;
    rockCaps.forEach((c) => { c.visible = enabled; });
    groundSnowGroup.visible = enabled;
    snowflakes.visible = enabled;
    nearFlakes.visible = enabled;
  }

  function update(t) {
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
        lightsOn: enabled,
        lightIntensity: +tree.treeLight.intensity.toFixed(2),
      },
      snow: {
        falling: enabled && snowflakes.visible,
        flakes: FLAKES + NEAR,
        drifts: piles.length,
        rockCaps: rockCaps.length,
        coniferCaps: capInstances,
        ground: enabled ? 'snow' : 'summer',
      },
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
    _tree: tree, _treePos: TREE_POS,
    _snow: { flakes: snowflakes, near: nearFlakes, flakeGeo, nearGeo, capGroup, groundSnowGroup, stumpSnow, rockCaps, pileInst },
  };
}
