/* ==========================================================================
   Shpitz WOLF / PETSUN — лесные обитатели
   Low-poly interactive fauna for the schematic meadow: 2 deer (hind + fawn),
   1 fox, 3 hares and a small flock of 3 birds.  Everything is procedural
   (three.js primitives, flat-shaded like the forest) and reacts to clicks /
   taps on the animal, or to the "Обитатели леса" chips in the HUD.

   API: createFauna({ scene, camera, canvas, isActive, onPick, tipEl, tipNameEl })
        → { group, animals, counts, interact(kind, source), update(t, dt),
            screenPositions(), clearHover() }
   ========================================================================== */
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const sstep = (x, a, b) => smooth((x - a) / (b - a));
const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
const lerp = (a, b, k) => a + (b - a) * k;
const lerpAngle = (a, b, k) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * k;
};
const angleTo = (x, z, tx, tz) => Math.atan2(-(tz - z), tx - x);
const rand = (seed) => {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/* ── Materials & shared low-poly geometry ─────────────────────────────── */
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({
  color, roughness: 0.87, metalness: 0, flatShading: true, envMapIntensity: 0.22, ...extra,
});
const M = {
  eye: std(0x17130f, { roughness: 0.26 }),
  glint: std(0xfff7e4, { roughness: 0.2 }),
  // deer
  deerBody: std(0xa96c3f), deerDark: std(0x875632), deerLight: std(0xefdfc4),
  deerMuzzle: std(0xc9a27a), deerEar: std(0xe9c9a6), antler: std(0xdcc69e), hoof: std(0x2d2520),
  fawnBody: std(0xc28c5a), fawnDark: std(0xa77345), fawnLight: std(0xf4e8d0),
  // fox
  fox: std(0xd16d33), foxDeep: std(0xb85525), foxCream: std(0xf3e7d3), foxDark: std(0x3b2a20),
  foxNose: std(0x1e1714, { roughness: 0.32 }),
  // hare
  hare: std(0xb6a486), hareDark: std(0x8f7d63), hareCream: std(0xf2e8d2), hareEar: std(0xe4b9a5),
  hareNose: std(0x7a5850),
  // birds
  birdBody: [std(0xb98a52), std(0x7d94a3), std(0xc87945)],
  birdWing: [std(0x8e6538), std(0x5a6f7e), std(0x9c572e)],
  birdCream: std(0xf2e6d0), beak: std(0xe0a043), birdFoot: std(0x5b4030),
  // white goose
  gooseWhite: std(0xf6f2e7), gooseCream: std(0xece6d8), gooseWing: std(0xe6e0d2),
  gooseBill: std(0xe58d33), gooseBillDark: std(0xc57322), gooseFoot: std(0xe08a36),
};

const GEO = {
  ico: new THREE.IcosahedronGeometry(1, 0),
  ico1: new THREE.IcosahedronGeometry(1, 1),
  sph: new THREE.SphereGeometry(1, 8, 6),
  taper: new THREE.CylinderGeometry(0.6, 1, 1, 5, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 6, 1),
  cone4: new THREE.ConeGeometry(1, 1, 4, 1),
  cone6: new THREE.ConeGeometry(1, 1, 6, 1),
};

function part(parent, geo, mat, x, y, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.set(rx, ry, rz);
  m.castShadow = cast;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}

function rod(parent, a, b, r0, r1, mat) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const dir = new THREE.Vector3().subVectors(vb, va);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(r1, r0, len, 5, 1);
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(va).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(UP, dir.normalize());
  m.castShadow = false;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}

/* ── Deer (hind + fawn) ───────────────────────────────────────────────── */
function buildDeer(fawn) {
  const root = new THREE.Group();
  const bob = new THREE.Group();
  root.add(bob);
  const body = fawn ? M.fawnBody : M.deerBody;
  const dark = fawn ? M.fawnDark : M.deerDark;

  // torso, chest, rump, belly
  part(bob, GEO.ico1, body, 0, 0.92, 0, 0.58, 0.34, 0.31);
  part(bob, GEO.ico, body, 0.35, 0.93, 0, 0.35, 0.35, 0.30);
  part(bob, GEO.ico, body, -0.36, 0.92, 0, 0.35, 0.33, 0.30);
  part(bob, GEO.ico, dark, 0.03, 1.155, 0, 0.42, 0.075, 0.15, 0, 0, 0, false);
  part(bob, GEO.ico, M.deerLight, 0.05, 0.735, 0, 0.38, 0.15, 0.24, 0, 0, 0, false);
  part(bob, GEO.ico, M.deerLight, -0.585, 0.925, 0, 0.14, 0.21, 0.20, 0, 0, 0, false);

  // tail tuft
  const tail = new THREE.Group();
  tail.position.set(-0.62, 0.99, 0);
  bob.add(tail);
  part(tail, GEO.ico, M.deerLight, -0.055, -0.055, 0, 0.085, 0.15, 0.085, 0, 0, 0.32);

  // neck + head
  const neck = new THREE.Group();
  neck.position.set(0.40, 1.00, 0);
  bob.add(neck);
  part(neck, GEO.ico1, body, 0.0, 0.25, 0, 0.205, 0.33, 0.19, 0, 0, -0.08);
  part(neck, GEO.ico, M.deerLight, 0.105, 0.27, 0, 0.10, 0.21, 0.145, 0, 0, 0.08, false);

  const head = new THREE.Group();
  head.position.set(0, 0.52, 0);
  neck.add(head);
  part(head, GEO.ico1, body, 0.04, 0.02, 0, 0.215, 0.185, 0.172);
  part(head, GEO.ico, dark, -0.015, 0.11, 0, 0.16, 0.095, 0.15, 0, 0, 0.1, false);
  part(head, GEO.ico, M.deerMuzzle, 0.245, -0.03, 0, 0.175, 0.118, 0.11);
  part(head, GEO.ico, M.deerLight, 0.235, -0.105, 0, 0.105, 0.05, 0.085, 0, 0, 0, false);
  part(head, GEO.sph, M.hoof, 0.405, -0.035, 0, 0.058, 0.047, 0.058, 0, 0, 0, false);
  for (const s of [-1, 1]) {
    part(head, GEO.sph, M.eye, 0.155, 0.075, s * 0.145, 0.035, 0.041, 0.024, 0, 0, 0, false);
    part(head, GEO.sph, M.glint, 0.132, 0.088, s * 0.165, 0.010, 0.012, 0.008, 0, 0, 0, false);
  }

  const ears = [];
  for (const s of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(0.0, 0.15, s * 0.12);
    head.add(ear);
    part(ear, GEO.ico, body, -0.01, 0.13, 0, 0.062, 0.18, 0.038, 0, 0, -0.12);
    part(ear, GEO.ico, M.deerEar, 0.028, 0.125, s * 0.012, 0.038, 0.125, 0.022, 0, 0, -0.12, false);
    ear.rotation.x = s * 0.5;
    ear.rotation.z = -0.2;
    ears.push({ g: ear, s });
  }

  if (!fawn) {
    // branching antlers (5-sided rods), mirrored in Z
    for (const s of [-1, 1]) {
      rod(head, [-0.015, 0.16, s * 0.075], [-0.035, 0.33, s * 0.155], 0.027, 0.021, M.antler);
      rod(head, [-0.035, 0.33, s * 0.155], [-0.12, 0.50, s * 0.235], 0.021, 0.012, M.antler);
      rod(head, [-0.03, 0.275, s * 0.13], [0.085, 0.40, s * 0.215], 0.019, 0.010, M.antler);
      rod(head, [-0.08, 0.41, s * 0.195], [0.01, 0.535, s * 0.27], 0.016, 0.009, M.antler);
      rod(head, [-0.105, 0.46, s * 0.22], [-0.19, 0.55, s * 0.285], 0.016, 0.009, M.antler);
    }
  } else {
    // cream dapples on back and flanks
    const spots = [
      [-0.30, 1.175, -0.07], [-0.14, 1.225, 0.06], [0.05, 1.215, -0.06], [0.23, 1.16, 0.08],
      [-0.22, 1.04, 0.275], [0.03, 1.02, 0.295], [0.14, 1.035, 0.285],
      [-0.22, 1.03, -0.275], [0.04, 1.025, -0.29], [0.18, 1.04, -0.27],
    ];
    for (const [x, y, z] of spots) {
      part(bob, GEO.sph, M.fawnLight, x, y, z, 0.052, 0.026, 0.045, 0, 0, 0, false);
    }
  }

  // legs: pivot at y=0.68, hoof bottoms reach the ground
  const legs = [];
  for (const front of [true, false]) {
    for (const s of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(front ? 0.36 : -0.40, 0.68, s * (front ? 0.185 : 0.205));
      bob.add(leg);
      part(leg, GEO.taper, front ? body : dark, 0, -0.13, 0, 0.075, 0.29, 0.075);
      part(leg, GEO.taper, M.deerDark, 0, -0.44, 0, 0.05, 0.32, 0.052, 0, 0, 0, true);
      part(leg, GEO.cyl, M.hoof, 0, -0.628, 0, 0.053, 0.10, 0.061);
      legs.push({ g: leg, front, s });
    }
  }
  for (const s of [-1, 1]) {
    part(bob, GEO.ico, body, -0.39, 0.74, s * 0.18, 0.19, 0.25, 0.14);
    part(bob, GEO.ico, body, 0.34, 0.84, s * 0.17, 0.16, 0.21, 0.13, 0, 0, 0, false);
  }
  return { root, bob, neck, head, ears, tail, legs, fawn };
}

function makeDeer(opts) {
  const rig = buildDeer(!!opts.fawn);
  const scale = opts.scale || (opts.fawn ? 0.64 : 1.0);
  rig.root.scale.setScalar(scale);
  rig.root.position.set(opts.x, 0, opts.z);
  rig.root.rotation.y = opts.yaw;
  const a = {
    id: opts.id, kind: 'deer', tipName: opts.fawn ? 'Оленёнок' : 'Олень',
    acc: opts.fawn ? 'оленёнка' : 'оленя', vp: opts.fawn ? 'оленёнком' : 'оленем',
    group: rig.root, rig, fawn: !!opts.fawn, x: opts.x, z: opts.z,
    homeX: opts.x, homeZ: opts.z, fleeT: 0, fleeSource: null, fleePhase: opts.seed || 0,
    fleeSpeed: opts.fawn ? 1.28 : 1.52,
    yawBase: opts.yaw, yaw: opts.yaw, seed: opts.seed, graze: 0,
    reactT: 0, reactDur: opts.reactDur || (opts.fawn ? 1.8 : 2.1),
    hop: opts.hop || (opts.fawn ? 0.42 : 0.34),
    hitLift: (opts.fawn ? 0.60 : 0.92), hitRadius: (opts.fawn ? 0.56 : 0.76),
    ringRadius: (opts.fawn ? 0.44 : 0.72),
  };
  rig.bob.rotation.z = 0;
  return a;
}

function updateDeer(a, t, dt, camera, nav) {
  const r = a.rig;
  const fleeing = a.fleeT > 0 && a.fleeSource && a.fleeSource.target === a && a.fleeSource.mode === 'chase';
  if (fleeing) {
    if (a.reactT > 0) a.reactT = 0;
    const step = nav.away(a.x, a.z, a.fleeSource.x, a.fleeSource.z, a.fleeSpeed, dt, a.fawn ? 0.32 : 0.36, a.seed);
    a.x = step.x; a.z = step.z; a.homeX = a.x; a.homeZ = a.z;
    a.fleePhase += dt * (a.fawn ? 11.5 : 9.4);
    const air = Math.abs(Math.sin(a.fleePhase));
    a.graze += (0 - a.graze) * damp(9, dt);
    a.group.position.set(a.x, (a.fawn ? 0.11 : 0.15) * air, a.z);
    const face = step.moved ? Math.atan2(-step.dz, step.dx) : angleTo(a.x, a.z, a.fleeSource.x, a.fleeSource.z);
    a.yaw = lerpAngle(a.yaw, face, damp(10, dt));
    a.group.rotation.y = a.yaw;
    r.neck.rotation.z = -0.20 + Math.sin(t * 5.5 + a.seed) * 0.05;
    r.head.rotation.z = 0.30;
    r.head.rotation.y = Math.sin(t * 2.1 + a.seed) * 0.10;
    r.bob.position.y = 0.02 * air;
    r.bob.rotation.z = 0.13 * air;
    for (const leg of r.legs) leg.g.rotation.z = leg.front ? air * 0.55 : -air * 0.50;
    r.tail.rotation.z = 0.50 + Math.sin(t * 11 + a.seed) * 0.22;
    r.tail.rotation.y = 0;
    for (const ear of r.ears) {
      ear.g.rotation.x = ear.s * 0.30;
      ear.g.rotation.z = -0.04 + 0.04 * Math.sin(t * 7 + ear.s);
    }
    return;
  }
  const reacting = a.reactT > 0;
  const k = reacting ? 1 - a.reactT / a.reactDur : 0;
  const wave = Math.sin(t * 0.24 + a.seed * 7.3);
  const gTarget = reacting ? 0 : sstep(wave, 0.02, 0.58) * (a.fawn ? 0.82 : 1);
  a.graze += (gTarget - a.graze) * damp(2.2, dt);
  const alert = reacting ? sstep(k, 0, 0.22) * (1 - sstep(k, 0.78, 1)) : 0;

  const neckBase = -0.50 - 1.45 * a.graze;
  r.neck.rotation.z = neckBase + alert * (-0.15 - neckBase) + Math.sin(t * 0.9 + a.seed) * 0.015;
  const headBase = 0.48 + 0.48 * a.graze;
  r.head.rotation.z = headBase + alert * (0.36 - headBase)
    + Math.sin(t * 1.2 + a.seed) * 0.02 + alert * Math.sin(k * Math.PI * 6) * 0.045;
  r.head.rotation.y = reacting ? alert * Math.sin(t * 0.9 + a.seed) * 0.10 : Math.sin(t * 0.33 + a.seed * 3) * 0.12;

  r.bob.position.y = -0.04 * a.graze + 0.012 * Math.sin(t * 1.5 + a.seed);
  const hopPulse = Math.abs(Math.sin(k * Math.PI * (a.fawn ? 2.5 : 2)));
  const hop = reacting ? a.hop * hopPulse * (1 - sstep(k, 0.9, 1)) : 0;
  a.group.position.set(a.x, hop, a.z);
  const air = reacting ? Math.abs(Math.sin(k * Math.PI * 2)) : 0;
  r.bob.rotation.z = air * 0.10;

  let targetYaw = a.yawBase + Math.sin(t * 0.21 + a.seed * 2) * 0.07;
  if (reacting) targetYaw = angleTo(a.x, a.z, camera.position.x, camera.position.z) - (a.fawn ? 0.3 : 0.18);
  a.yaw = lerpAngle(a.yaw, targetYaw, damp(reacting ? 8 : 1.4, dt));
  a.group.rotation.y = a.yaw;

  for (const leg of r.legs) {
    if (leg.front) leg.g.rotation.z = air * 0.48 + a.graze * 0.035;
    else leg.g.rotation.z = -air * 0.42 + (leg.s > 0 ? 0.04 : -0.02) * Math.sin(t * 1.1 + a.seed);
  }
  r.tail.rotation.z = 0.35 + Math.sin(t * 2.1 + a.seed) * 0.14 + (reacting ? Math.sin(t * 16) * 0.38 : 0);
  r.tail.rotation.y = Math.sin(t * 1.7 + a.seed) * 0.25;
  for (const ear of r.ears) {
    const s = ear.s;
    ear.g.rotation.x = s * (0.5 - alert * 0.20 + 0.07 * Math.sin(t * 1.8 + a.seed + s));
    ear.g.rotation.z = -0.2 + alert * 0.16 + 0.06 * Math.max(0, Math.sin(t * 0.8 + a.seed * 3)) * Math.sin(t * 5 + s);
  }
}

/* ── Fox ──────────────────────────────────────────────────────────────── */
function buildFox() {
  const root = new THREE.Group();
  const bob = new THREE.Group();
  root.add(bob);

  part(bob, GEO.ico1, M.fox, 0, 0.36, 0, 0.41, 0.23, 0.21);
  part(bob, GEO.ico, M.fox, 0.25, 0.37, 0, 0.20, 0.21, 0.19);
  part(bob, GEO.ico, M.foxDeep, -0.03, 0.525, -0.03, 0.30, 0.06, 0.14, 0, 0, 0, false);
  part(bob, GEO.ico, M.foxCream, 0.03, 0.265, 0, 0.28, 0.12, 0.17, 0, 0, 0, false);
  part(bob, GEO.ico, M.foxCream, 0.255, 0.33, 0, 0.16, 0.175, 0.17, 0, 0, 0, false);
  for (const s of [-1, 1]) part(bob, GEO.ico, M.fox, -0.25, 0.34, s * 0.13, 0.16, 0.17, 0.12);

  const head = new THREE.Group();
  head.position.set(0.39, 0.44, 0);
  bob.add(head);
  part(head, GEO.ico1, M.fox, 0, 0.03, 0, 0.17, 0.15, 0.145);
  for (const s of [-1, 1]) part(head, GEO.ico, M.foxCream, 0.045, -0.045, s * 0.10, 0.09, 0.085, 0.072, 0, 0, 0, false);
  part(head, GEO.ico, M.foxCream, 0.205, -0.015, 0, 0.145, 0.085, 0.085);
  part(head, GEO.sph, M.foxNose, 0.34, 0.005, 0, 0.040, 0.032, 0.038, 0, 0, 0, false);
  for (const s of [-1, 1]) {
    part(head, GEO.sph, M.eye, 0.10, 0.065, s * 0.112, 0.028, 0.034, 0.022, 0, 0, 0, false);
    part(head, GEO.sph, M.glint, 0.086, 0.078, s * 0.128, 0.008, 0.010, 0.007, 0, 0, 0, false);
  }
  const ears = [];
  for (const s of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(-0.01, 0.14, s * 0.085);
    head.add(ear);
    part(ear, GEO.cone4, M.foxDeep, 0, 0.07, 0, 0.075, 0.17, 0.055);
    part(ear, GEO.cone4, M.foxDark, 0.012, 0.05, s * 0.012, 0.043, 0.105, 0.030, 0, 0, 0, false);
    ear.rotation.x = s * 0.28;
    ear.rotation.z = -0.08;
    ears.push({ g: ear, s });
  }

  const legs = [];
  for (const front of [true, false]) {
    for (const s of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(front ? 0.25 : -0.27, 0.27, s * (front ? 0.10 : 0.115));
      bob.add(leg);
      part(leg, GEO.taper, M.fox, 0, -0.06, 0, 0.05, 0.14, 0.05);
      part(leg, GEO.taper, M.foxDark, 0, -0.185, 0, 0.032, 0.13, 0.032);
      part(leg, GEO.ico, M.foxDark, 0, -0.242, 0, 0.042, 0.03, 0.048);
      legs.push({ g: leg, front, s });
    }
  }

  const tail = new THREE.Group();
  tail.position.set(-0.36, 0.40, 0);
  bob.add(tail);
  part(tail, GEO.ico, M.fox, -0.09, 0.04, 0, 0.20, 0.11, 0.11, 0, 0, 0.10);
  part(tail, GEO.ico, M.fox, -0.25, 0.11, 0, 0.19, 0.125, 0.115, 0, 0, 0.28);
  part(tail, GEO.ico, M.fox, -0.38, 0.20, 0, 0.145, 0.12, 0.105, 0, 0, 0.60);
  part(tail, GEO.ico, M.foxCream, -0.46, 0.275, 0, 0.095, 0.085, 0.085, 0, 0, 0.70, false);
  return { root, bob, head, ears, tail, legs };
}

function makeFox(opts) {
  const rig = buildFox();
  rig.root.scale.setScalar(opts.scale || 1.05);
  const a = {
    id: 'fox-1', kind: 'fox', tipName: 'Лиса', group: rig.root, rig,
    acc: 'лису', vp: 'лисой',
    path: { cx: opts.cx, cz: opts.cz, rx: opts.rx, rz: opts.rz, w: opts.w, phase: opts.phase },
    ang: opts.phase, x: 0, z: 0, yaw: 0, seed: opts.seed,
    homeX: 0, homeZ: 0, fleeT: 0, fleeSource: null, fleePhase: 0.4, wasFleeing: false,
    reactT: 0, reactDur: 1.9, hop: 0.17,
    hitLift: 0.42, hitRadius: 0.56, ringRadius: 0.58,
  };
  a.x = opts.cx + opts.rx * Math.cos(a.ang);
  a.z = opts.cz + opts.rz * Math.sin(a.ang);
  a.yaw = Math.atan2(-opts.rz * Math.cos(a.ang), -opts.rx * Math.sin(a.ang));
  rig.root.position.set(a.x, 0, a.z);
  rig.root.rotation.y = a.yaw;
  return a;
}

function updateFox(a, t, dt, camera, nav) {
  const r = a.rig, p = a.path;
  const fleeing = a.fleeT > 0 && a.fleeSource && a.fleeSource.target === a && a.fleeSource.mode === 'chase';
  if (fleeing) {
    if (a.reactT > 0) a.reactT = 0;
    a.wasFleeing = true;
    const step = nav.away(a.x, a.z, a.fleeSource.x, a.fleeSource.z, 1.86, dt, 0.26, a.seed);
    a.x = step.x; a.z = step.z;
    a.homeX = a.x; a.homeZ = a.z;
    a.fleePhase += dt * 15;
    const bound = Math.abs(Math.sin(a.fleePhase));
    a.group.position.set(a.x, 0.06 * bound, a.z);
    const face = step.moved ? Math.atan2(-step.dz, step.dx) : angleTo(a.x, a.z, a.fleeSource.x, a.fleeSource.z);
    a.yaw = lerpAngle(a.yaw, face, damp(11, dt));
    a.group.rotation.y = a.yaw;
    r.bob.position.y = 0.02 * bound;
    r.bob.rotation.z = 0.055 * Math.sin(a.fleePhase * 2);
    r.bob.rotation.x = 0.03 * Math.sin(a.fleePhase);
    r.tail.rotation.y = Math.sin(t * 13 + a.seed) * 0.25;
    r.tail.rotation.z = 0.03;
    r.head.rotation.z = -0.10;
    r.head.rotation.y = Math.sin(t * 2.5 + a.seed) * 0.06;
    for (const leg of r.legs) {
      const phase = (leg.s > 0 ? 0 : Math.PI) + (leg.front ? 0 : Math.PI);
      leg.g.rotation.z = Math.sin(a.fleePhase + phase) * 0.62;
    }
    for (const ear of r.ears) {
      ear.g.rotation.x = ear.s * 0.10;
      ear.g.rotation.z = -0.32;
    }
    return;
  }
  if (a.wasFleeing) {
    a.wasFleeing = false;
    p.cx = a.x; p.cz = a.z; a.ang = 0;
  }
  const reacting = a.reactT > 0;
  const k = reacting ? 1 - a.reactT / a.reactDur : 0;
  let trot = 0;
  if (!reacting) {
    a.ang += p.w * dt;
    const tx = p.cx + p.rx * Math.cos(a.ang);
    const tz = p.cz + p.rz * Math.sin(a.ang);
    const step = nav.toward(a.x, a.z, tx, tz, 0.95, dt, 0.24);
    a.x = step.x; a.z = step.z;
    a.homeX = a.x; a.homeZ = a.z;
    trot = step.moved ? 1 : 0.25;
  }
  const vx = -p.rx * Math.sin(a.ang), vz = p.rz * Math.cos(a.ang);
  let targetYaw = Math.atan2(-vz, vx);
  if (!reacting && trot === 1) {
    const tx = p.cx + p.rx * Math.cos(a.ang), tz = p.cz + p.rz * Math.sin(a.ang);
    targetYaw = angleTo(a.x, a.z, tx, tz);
  }
  if (reacting) targetYaw = angleTo(a.x, a.z, camera.position.x, camera.position.z) + 0.16;
  a.yaw = lerpAngle(a.yaw, targetYaw, damp(reacting ? 8 : 6, dt));
  a.group.rotation.y = a.yaw;
  a.group.position.x = a.x;
  a.group.position.z = a.z;

  const alert = reacting ? sstep(k, 0, 0.2) * (1 - sstep(k, 0.8, 1)) : 0;
  const air = reacting ? Math.abs(Math.sin(k * Math.PI * 2)) : 0;
  a.group.position.y = reacting ? a.hop * air * (1 - sstep(k, 0.9, 1)) : 0;

  r.bob.position.y = reacting
    ? 0.015 * Math.sin(t * 2.2 + a.seed)
    : 0.035 * Math.abs(Math.sin(a.ang * 4 + a.seed)) * trot + 0.012 * Math.sin(t * 1.7 + a.seed);
  r.bob.rotation.z = reacting ? 0.06 * Math.sin(k * Math.PI * 4) : 0.025 * Math.sin(a.ang * 8 + a.seed) * trot;
  r.bob.rotation.x = reacting ? 0 : 0.045 * Math.sin(a.ang * 4 + a.seed) * trot;

  r.tail.rotation.y = reacting
    ? Math.sin(t * 15) * 0.62 * alert + Math.sin(t * 3.2 + a.seed) * 0.2
    : Math.sin(t * 3.4 + a.seed * 2) * 0.28 + Math.sin(a.ang * 4 + a.seed) * 0.16;
  r.tail.rotation.z = reacting ? 0.14 + alert * 0.26 : 0.10 + 0.07 * Math.sin(t * 2.1 + a.seed);
  r.head.rotation.z = reacting ? -0.16 * alert + 0.05 * Math.sin(t * 9) * alert
    : -0.03 + 0.06 * Math.sin(t * 2.3 + a.seed) + 0.03 * Math.sin(a.ang * 8);
  r.head.rotation.y = reacting ? Math.sin(t * 0.8 + a.seed) * 0.10 * alert : Math.sin(t * 0.9 + a.seed) * 0.08;

  for (const leg of r.legs) {
    if (reacting) {
      leg.g.rotation.z = leg.front ? air * 0.42 : -air * 0.36;
    } else {
      const phase = (leg.s > 0 ? 0 : Math.PI) + (leg.front ? 0 : Math.PI);
      leg.g.rotation.z = Math.sin(a.ang * 4 + phase) * 0.42 * trot;
    }
  }
  for (const ear of r.ears) {
    ear.g.rotation.x = ear.s * (0.28 + 0.05 * Math.sin(t * 2.1 + a.seed + ear.s) + alert * 0.05);
    ear.g.rotation.z = -0.08 + 0.05 * Math.sin(t * 1.3 + a.seed);
  }
}

/* ── Hares ────────────────────────────────────────────────────────────── */
function buildHare() {
  const root = new THREE.Group();
  const bob = new THREE.Group();
  root.add(bob);

  part(bob, GEO.ico, M.hare, 0, 0.22, 0, 0.21, 0.19, 0.165);
  part(bob, GEO.ico, M.hareDark, -0.085, 0.19, 0, 0.15, 0.17, 0.145);
  part(bob, GEO.ico, M.hare, 0.125, 0.235, 0, 0.135, 0.155, 0.125);
  part(bob, GEO.ico, M.hareCream, 0.04, 0.12, 0, 0.145, 0.075, 0.115, 0, 0, 0, false);

  const head = new THREE.Group();
  head.position.set(0.195, 0.345, 0);
  bob.add(head);
  part(head, GEO.ico, M.hare, 0, 0.02, 0, 0.115, 0.105, 0.10);
  part(head, GEO.ico, M.hareCream, 0.085, -0.025, 0, 0.072, 0.058, 0.066, 0, 0, 0, false);
  part(head, GEO.sph, M.hareNose, 0.155, -0.015, 0, 0.026, 0.022, 0.026, 0, 0, 0, false);
  for (const s of [-1, 1]) {
    part(head, GEO.sph, M.eye, 0.065, 0.035, s * 0.070, 0.023, 0.027, 0.018, 0, 0, 0, false);
    part(head, GEO.sph, M.glint, 0.055, 0.045, s * 0.084, 0.007, 0.008, 0.005, 0, 0, 0, false);
  }

  const ears = [];
  for (const s of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(0.055, 0.075, s * 0.042);
    head.add(ear);
    part(ear, GEO.ico, M.hare, 0, 0.12, 0, 0.043, 0.16, 0.028, 0, 0, -0.10);
    part(ear, GEO.ico, M.hareEar, 0.02, 0.12, 0, 0.024, 0.13, 0.016, 0, 0, -0.10, false);
    ear.rotation.x = s * 0.16;
    ear.rotation.z = -0.20;
    ears.push({ g: ear, s });
  }

  for (const s of [-1, 1]) {
    part(bob, GEO.ico, M.hare, -0.085, 0.16, s * 0.10, 0.135, 0.16, 0.085, 0, 0, 0, true);
    part(bob, GEO.ico, M.hare, -0.105, 0.065, s * 0.115, 0.145, 0.055, 0.052, 0, 0, 0, false);
    part(bob, GEO.ico, M.hareDark, -0.17, 0.042, s * 0.115, 0.06, 0.032, 0.048, 0, 0, 0, false);
    part(bob, GEO.ico, M.hare, 0.13, 0.085, s * 0.062, 0.043, 0.085, 0.038, 0, 0, 0.08, false);
    part(bob, GEO.ico, M.hareCream, 0.132, 0.028, s * 0.062, 0.038, 0.035, 0.034, 0, 0, 0, false);
  }
  part(bob, GEO.ico, M.hareCream, -0.215, 0.23, 0, 0.065, 0.06, 0.06, 0, 0, 0, false);
  return { root, bob, head, ears };
}

const LAND_SPOTS = [
  [1.15, -6.35], [1.55, -6.55], [0.90, -6.65], [2.10, -5.55], [0.50, -6.75],
  [2.30, -4.95], [2.05, -2.35], [2.45, -2.55], [1.35, -6.90], [2.15, -6.15],
];

function makeHare(opts) {
  const rig = buildHare();
  rig.root.scale.setScalar(opts.scale || 1.0);
  const rng = rand(opts.seed * 9973 + 11);
  const a = {
    id: opts.id, kind: 'hare', tipName: 'Заяц', group: rig.root, rig,
    acc: 'зайца', vp: 'зайцем',
    homeX: opts.x, homeZ: opts.z, x: opts.x, z: opts.z, yaw: 0, seed: opts.seed, rng,
    jumpFrom: { x: opts.x, z: opts.z }, jumpTo: { x: opts.x, z: opts.z },
    fleeT: 0, fleeSource: null, fleePhase: 0, fleeSpeed: 1.28, wasFleeing: false,
    reactT: 0, reactDur: 1.5, hop: 0.56,
    hitLift: 0.30, hitRadius: 0.38, ringRadius: 0.40,
  };
  a.yaw = angleTo(a.x, a.z, 6, 6) + 0.2;
  rig.root.position.set(a.x, 0, a.z);
  rig.root.rotation.y = a.yaw;
  return a;
}

function pickHareTarget(a, nav) {
  for (let i = 0; i < 16; i++) {
    const ang = a.rng() * Math.PI * 2;
    const rad = 0.68 + a.rng() * 0.66;
    const x = a.homeX + Math.cos(ang) * rad;
    const z = a.homeZ + Math.sin(ang) * rad;
    if (!nav || nav.safe(x, z, 0.26)) return { x, z };
  }
  return { x: a.homeX, z: a.homeZ };
}

function updateHare(a, t, dt, camera, nav) {
  const r = a.rig;
  const fleeing = a.fleeT > 0 && a.fleeSource && a.fleeSource.target === a && a.fleeSource.mode === 'chase';
  if (fleeing) {
    if (a.reactT > 0) a.reactT = 0;
    a.wasFleeing = true;
    const step = nav.away(a.x, a.z, a.fleeSource.x, a.fleeSource.z, a.fleeSpeed, dt, 0.24, a.seed);
    a.x = step.x; a.z = step.z;
    a.homeX = a.x; a.homeZ = a.z;
    a.fleePhase += dt * 11.2;
    const air = Math.abs(Math.sin(a.fleePhase));
    a.group.position.set(a.x, 0.34 * air, a.z);
    const face = step.moved ? Math.atan2(-step.dz, step.dx) : angleTo(a.x, a.z, a.fleeSource.x, a.fleeSource.z);
    a.yaw = lerpAngle(a.yaw, face, damp(11, dt));
    a.group.rotation.y = a.yaw;
    r.bob.position.y = 0.02 * air;
    r.bob.rotation.z = -0.16 * air;
    r.head.rotation.z = 0.14 * air;
    for (const ear of r.ears) {
      ear.g.rotation.x = ear.s * 0.08;
      ear.g.rotation.z = -0.55 + 0.10 * air;
    }
    return;
  }
  if (a.wasFleeing) {
    a.wasFleeing = false;
    a.homeX = a.x; a.homeZ = a.z;
  }
  const reacting = a.reactT > 0;
  const k = reacting ? 1 - a.reactT / a.reactDur : 0;
  let targetYaw;
  if (reacting) {
    const mv = sstep(k, 0.0, 0.86);
    a.x = lerp(a.jumpFrom.x, a.jumpTo.x, mv);
    a.z = lerp(a.jumpFrom.z, a.jumpTo.z, mv);
    const air = Math.abs(Math.sin(k * Math.PI * 2));
    a.group.position.set(a.x, a.hop * air * (1 - 0.15 * sstep(k, 0.9, 1)), a.z);
    targetYaw = angleTo(a.jumpFrom.x, a.jumpFrom.z, a.jumpTo.x, a.jumpTo.z);
    r.bob.position.y = 0.02 * air;
    r.bob.rotation.z = -0.14 * air;
    r.head.rotation.z = 0.16 * air;
    for (const ear of r.ears) {
      ear.g.rotation.x = ear.s * 0.10;
      ear.g.rotation.z = -0.50 + 0.12 * air;
    }
  } else {
    const idx = a.homeX + Math.cos(t * 0.32 + a.seed * 2.1) * 0.24;
    const idz = a.homeZ + Math.sin(t * 0.32 + a.seed * 2.1) * 0.20;
    a.x += (idx - a.x) * damp(3.2, dt);
    a.z += (idz - a.z) * damp(3.2, dt);
    const littleHop = 0.055 * Math.pow(Math.abs(Math.sin(t * 2.0 + a.seed * 1.7)), 8);
    a.group.position.set(a.x, littleHop, a.z);
    targetYaw = angleTo(a.x, a.z, camera.position.x, camera.position.z) + Math.sin(t * 0.6 + a.seed) * 0.38;
    const peck = Math.pow(Math.max(0, Math.sin(t * 1.6 + a.seed * 2.6)), 4);
    r.bob.position.y = -0.022 * peck + 0.012 * Math.sin(t * 1.9 + a.seed);
    r.bob.rotation.z = 0.05 * Math.sin(t * 1.1 + a.seed) - 0.09 * peck;
    r.head.rotation.z = -0.14 * peck + 0.08 * Math.sin(t * 0.9 + a.seed);
    for (const ear of r.ears) {
      const twitch = Math.pow(Math.max(0, Math.sin(t * 2.3 + a.seed * 4 + ear.s)), 5);
      ear.g.rotation.x = ear.s * (0.16 + 0.04 * Math.sin(t * 1.4 + a.seed + ear.s));
      ear.g.rotation.z = -0.20 + 0.05 * twitch + 0.03 * Math.sin(t * 0.8 + a.seed);
    }
  }
  a.yaw = lerpAngle(a.yaw, targetYaw, damp(reacting ? 8 : 2.8, dt));
  a.group.rotation.y = a.yaw;
}

/* ── Birds ────────────────────────────────────────────────────────────── */
function buildBird(i) {
  const root = new THREE.Group();
  const bob = new THREE.Group();
  root.add(bob);
  const body = M.birdBody[i % M.birdBody.length];
  const wingMat = M.birdWing[i % M.birdWing.length];
  part(bob, GEO.ico1, body, 0, 0.115, 0, 0.105, 0.088, 0.078);
  part(bob, GEO.ico, M.birdCream, 0.025, 0.09, 0, 0.075, 0.055, 0.066, 0, 0, 0, false);
  part(bob, GEO.ico, body, 0.078, 0.185, 0, 0.065, 0.062, 0.060);
  part(bob, GEO.ico, M.birdCream, 0.075, 0.158, 0, 0.050, 0.035, 0.055, 0, 0, 0, false);
  part(bob, GEO.cone4, M.beak, 0.157, 0.18, 0, 0.032, 0.07, 0.03, 0, 0, -Math.PI / 2, false);
  part(bob, GEO.ico, wingMat, -0.105, 0.12, 0, 0.075, 0.022, 0.055, 0, 0, 0.25, false);
  for (const s of [-1, 1]) {
    part(bob, GEO.sph, M.eye, 0.102, 0.2, s * 0.045, 0.014, 0.015, 0.011, 0, 0, 0, false);
    part(bob, GEO.cyl, M.birdFoot, 0.02, 0.025, s * 0.028, 0.009, 0.05, 0.009, 0, 0, 0, false);
  }
  const wings = [];
  for (const s of [-1, 1]) {
    const wing = new THREE.Group();
    wing.position.set(0.0, 0.15, s * 0.06);
    bob.add(wing);
    part(wing, GEO.ico, wingMat, 0, 0, s * 0.078, 0.080, 0.018, 0.108, 0, 0, 0, false);
    wing.rotation.x = -s * 0.12;
    wings.push({ g: wing, s });
  }
  return { root, bob, wings };
}

function makeBird(i, spot) {
  const rig = buildBird(i);
  rig.root.scale.setScalar(1.16);
  const a = {
    id: `bird-${i + 1}`, kind: 'birds', tipName: 'Птица', group: rig.root, rig,
    acc: 'птиц', vp: 'птицами',
    seed: 0.7 + i * 1.9, baseYaw: (i % 2 ? 1 : -1) * 0.7 + (i - 1) * 0.35,
    homeX: spot[0], homeZ: spot[1], x: spot[0], z: spot[1], yaw: 0,
    reactT: 0, flyT: 0, flyDur: 3.6, flightSlot: i, flightStartA: 0, flockX: 1.05, flockZ: -5.9, flockR: 1.6,
    takeoffX: 0, takeoffZ: 0, landX: spot[0], landZ: spot[1], landYaw: 0,
    hitLift: 0.20, hitRadius: 0.34, ringRadius: 0.28, spotIndex: i,
  };
  a.yaw = angleTo(a.x, a.z, 6, 6) * 0.3;
  rig.root.position.set(a.x, 0, a.z);
  rig.root.rotation.y = a.yaw;
  return a;
}

function updateBird(a, t, dt, camera) {
  const r = a.rig, g = a.group;
  if (a.flyT > 0) {
    a.flyT = Math.max(0, a.flyT - dt);
    const k = 1 - a.flyT / a.flyDur;
    const takeW = sstep(k, 0, 0.22);
    const landW = sstep(k, 0.80, 1);
    const orbit = a.flightStartA + k * Math.PI * 3.0 + a.flightSlot * 0.55;
    const rad = a.flockR * (0.45 + 0.55 * sstep(k, 0, 0.25));
    const orbX = a.flockX + Math.cos(orbit) * rad;
    const orbZ = a.flockZ + Math.sin(orbit) * rad * 0.82;
    let px = lerp(a.takeoffX, orbX, takeW);
    let pz = lerp(a.takeoffZ, orbZ, takeW);
    px = lerp(px, a.landX, landW);
    pz = lerp(pz, a.landZ, landW);
    const climb = sstep(k, 0, 0.2) * (1 - sstep(k, 0.80, 1));
    const alt = (1.35 + a.flightSlot * 0.32) * climb + 0.18 * Math.sin(k * Math.PI * 4 + a.flightSlot);
    g.position.set(px, Math.max(0, alt), pz);

    const tangentYaw = Math.atan2(-Math.cos(orbit), -Math.sin(orbit));
    let ty = tangentYaw;
    if (landW > 0.05) ty = lerpAngle(tangentYaw, a.landYaw, sstep(landW, 0.15, 1));
    a.yaw = lerpAngle(a.yaw, ty, damp(7, dt));
    g.rotation.y = a.yaw;

    const flap = Math.sin(t * 27 + a.flightSlot * 1.7) * (0.35 + 0.65 * climb);
    for (const w of r.wings) w.g.rotation.x = -w.s * (0.10 + flap);
    r.bob.rotation.z = 0.04 * Math.sin(t * 1.3 + a.seed) + 0.05 * climb;
    r.bob.rotation.x = 0.14 * climb;
    r.bob.position.y = 0;

    if (a.flyT <= 0) {
      a.homeX = a.landX; a.homeZ = a.landZ;
      a.x = a.landX; a.z = a.landZ; a.yaw = a.landYaw;
      g.position.set(a.x, 0, a.z);
      g.rotation.y = a.yaw;
      r.bob.rotation.x = 0; r.bob.rotation.z = 0;
    }
  } else {
    const ix = a.homeX + Math.sin(t * 0.35 + a.seed) * 0.10;
    const iz = a.homeZ + Math.cos(t * 0.28 + a.seed * 1.4) * 0.09;
    a.x += (ix - a.x) * damp(2.5, dt);
    a.z += (iz - a.z) * damp(2.5, dt);
    const peck = Math.pow(Math.max(0, Math.sin(t * 2.4 + a.seed * 3)), 3);
    const hop = 0.035 * Math.pow(Math.abs(Math.sin(t * 3.5 + a.seed)), 7);
    g.position.set(a.x, hop, a.z);
    const camYaw = angleTo(a.x, a.z, camera.position.x, camera.position.z);
    const ty = camYaw * 0.25 + a.baseYaw * 0.75 + Math.sin(t * 0.6 + a.seed) * 0.28;
    a.yaw = lerpAngle(a.yaw, ty, damp(2.0, dt));
    g.rotation.y = a.yaw;
    r.bob.rotation.z = -0.34 * peck + 0.03 * Math.sin(t * 1.4 + a.seed);
    r.bob.rotation.x = 0;
    r.bob.position.y = -0.018 * peck;
    for (const w of r.wings) w.g.rotation.x = -w.s * (0.12 + 0.03 * Math.sin(t * 2.2 + a.seed));
    r.bob.rotation.y = 0.08 * Math.sin(t * 1.1 + a.seed);
  }
}

/* ── White goose: patrols the forest edge and chases animals it sees ───── */
const GOOSE_LOOP = [
  [1.55, -5.45], [0.15, -7.00], [-2.60, -7.15], [-5.30, -5.45], [-7.20, -2.60],
  [-7.60, 0.60], [-6.60, 3.60], [-4.00, 5.90], [-0.80, 7.10], [2.70, 6.70],
  [5.70, 5.20], [7.40, 2.40], [7.90, -0.80], [6.90, -3.90], [4.80, -5.70],
];
const GOOSE_NAMES = {
  deer: (a) => (a.fawn ? ['оленёнка', 'ним'] : ['оленя', 'ним']),
  fox: () => ['лису', 'ней'],
  hare: () => ['зайца', 'ним'],
  birds: () => ['птиц', 'ними'],
};
function gooseMessage(a) {
  const [acc, pron] = (GOOSE_NAMES[a.kind] || GOOSE_NAMES.hare)(a);
  return { acc, pron, chase: `Гусь увидел ${acc} и погнался за ${pron}!` };
}

function buildGoose() {
  const root = new THREE.Group();
  const bob = new THREE.Group();
  root.add(bob);

  // plump white body, breast and pale belly
  part(bob, GEO.ico1, M.gooseWhite, 0, 0.44, 0, 0.46, 0.27, 0.25);
  part(bob, GEO.ico, M.gooseWhite, 0.26, 0.48, 0, 0.23, 0.25, 0.23);
  part(bob, GEO.ico, M.gooseCream, -0.02, 0.315, 0, 0.36, 0.115, 0.21, 0, 0, 0, false);

  // wings: folded along the flanks at rest, spread & flapping when angry
  const wings = [];
  for (const s of [-1, 1]) {
    const wing = new THREE.Group();
    wing.position.set(0.0, 0.52, s * 0.17);
    bob.add(wing);
    part(wing, GEO.ico, M.gooseWing, -0.04, 0, s * 0.12, 0.32, 0.055, 0.19, 0, 0, -0.08);
    part(wing, GEO.ico, M.gooseCream, -0.16, 0.005, s * 0.19, 0.14, 0.045, 0.10, 0, 0, -0.10, false);
    wing.rotation.x = s * 0.95;
    wings.push({ g: wing, s });
  }

  // tail fan
  const tail = new THREE.Group();
  tail.position.set(-0.42, 0.50, 0);
  bob.add(tail);
  part(tail, GEO.ico, M.gooseWhite, -0.08, 0.04, 0, 0.16, 0.11, 0.13, 0, 0, 0.35);
  part(tail, GEO.ico, M.gooseWing, -0.16, 0.08, 0, 0.10, 0.075, 0.10, 0, 0, 0.45, false);

  // long neck (S-curve) and head with orange bill
  const neck = new THREE.Group();
  neck.position.set(0.32, 0.54, 0);
  bob.add(neck);
  part(neck, GEO.ico1, M.gooseWhite, 0, 0.13, 0, 0.105, 0.20, 0.10);
  part(neck, GEO.ico, M.gooseWhite, 0.025, 0.30, 0, 0.09, 0.17, 0.085, 0, 0, -0.15);
  part(neck, GEO.ico, M.gooseWhite, 0.06, 0.45, 0, 0.078, 0.15, 0.075, 0, 0, -0.15);
  const head = new THREE.Group();
  head.position.set(0.085, 0.55, 0);
  neck.add(head);
  part(head, GEO.ico1, M.gooseWhite, 0, 0.02, 0, 0.105, 0.092, 0.085);
  part(head, GEO.ico, M.gooseCream, 0.02, -0.025, 0, 0.085, 0.06, 0.075, 0, 0, 0, false);
  part(head, GEO.ico, M.gooseBillDark, 0.075, 0.045, 0, 0.03, 0.035, 0.035, 0, 0, 0, false);
  part(head, GEO.cone4, M.gooseBill, 0.145, 0.005, 0, 0.052, 0.15, 0.043, 0, 0, -Math.PI / 2);
  part(head, GEO.cone4, M.gooseBillDark, 0.13, -0.032, 0, 0.040, 0.13, 0.032, 0, 0, -Math.PI / 2 + 0.05, false);
  for (const s of [-1, 1]) {
    part(head, GEO.sph, M.eye, 0.055, 0.045, s * 0.068, 0.020, 0.022, 0.016, 0, 0, 0, false);
    part(head, GEO.sph, M.glint, 0.048, 0.052, s * 0.079, 0.007, 0.008, 0.005, 0, 0, 0, false);
  }

  // orange legs and webbed feet
  const legs = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(0.03, 0.17, s * 0.10);
    bob.add(leg);
    part(leg, GEO.taper, M.gooseFoot, 0, -0.055, 0, 0.030, 0.13, 0.030);
    part(leg, GEO.ico, M.gooseFoot, 0.045, -0.125, s * 0.012, 0.085, 0.026, 0.065, 0, 0, 0, false);
    legs.push({ g: leg, s });
  }
  return { root, bob, neck, head, wings, legs, tail };
}

function makeGoose(opts) {
  const rig = buildGoose();
  rig.root.scale.setScalar(0.88);
  const g = {
    id: 'goose-1', kind: 'goose', tipName: 'Гусь', acc: 'гуся', vp: 'гусём',
    group: rig.root, rig, seed: opts.seed || 0.42,
    x: opts.x, z: opts.z, yaw: 0, homeX: opts.x, homeZ: opts.z,
    mode: 'patrol', target: null, chasePoint: null,
    alertT: 0, chaseT: 0, honkT: 0, cooldown: 0, senseTimer: 0.95,
    wpIdx: opts.wpIdx == null ? 1 : opts.wpIdx, stuck: 0, walkPhase: 0,
    speed: 0.92, runSpeed: 1.92, chaseDur: 5.2, reactT: 0,
    hitLift: 0.50, hitRadius: 0.50, ringRadius: 0.50,
  };
  const wp = GOOSE_LOOP[g.wpIdx];
  g.yaw = angleTo(g.x, g.z, wp[0], wp[1]);
  rig.root.position.set(g.x, 0, g.z);
  rig.root.rotation.y = g.yaw;
  return g;
}

/* ── Factory ──────────────────────────────────────────────────────────── */
export function createFauna({ scene, camera, canvas, isActive, onPick, onEvent, obstacles = [], tipEl, tipNameEl }) {
  const group = new THREE.Group();
  group.name = 'ForestFauna';
  scene.add(group);

  const animals = [];
  let autoSense = true;

  // Walkable ground: stay in the forest clearing edge, clear of the camper /
  // drawbar, campfire, fallen log, trees, bushes and rocks.
  const nav = {
    safe(x, z, pad = 0.25) {
      if (Math.hypot(x, z) > 8.9 - pad) return false;
      if (x > -2.7 - pad && x < 4.15 + pad && z > -1.8 - pad && z < 1.8 + pad) return false;
      if (Math.hypot(x - 3.15, z - 2.6) < 1.2 + pad) return false;
      if (Math.hypot(x + 6.87, z - 6.04) < 1.55 + pad) return false;
      for (const o of obstacles) {
        const dx = x - o.x, dz = z - o.z, rr = o.r + pad;
        if (dx * dx + dz * dz < rr * rr) return false;
      }
      return true;
    },
    toward(x, z, tx, tz, speed, dt, pad = 0.24, stopDist = 0) {
      let dx = tx - x, dz = tz - z;
      const d0 = Math.hypot(dx, dz);
      if (d0 < 1e-4 || d0 <= stopDist + 1e-4) return { x, z, dx: 0, dz: 0, moved: false };
      dx /= d0; dz /= d0;
      const step = Math.min(d0 - stopDist, speed * dt);
      for (const o of [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35, 1.8, -1.8, 2.45, -2.45]) {
        const ca = Math.cos(o), sa = Math.sin(o);
        const ux = dx * ca - dz * sa, uz = dx * sa + dz * ca;
        const nx = x + ux * step, nz = z + uz * step;
        if (this.safe(nx, nz, pad)) return { x: nx, z: nz, dx: ux, dz: uz, moved: true };
      }
      return { x, z, dx, dz, moved: false };
    },
    away(x, z, gx, gz, speed, dt, pad, seed = 0) {
      let dx = x - gx, dz = z - gz;
      const d = Math.hypot(dx, dz);
      if (d < 1e-3) {
        dx = Math.cos(seed * 7.3 + 1.2);
        dz = Math.sin(seed * 7.3 + 1.2);
      } else {
        dx /= d; dz /= d;
      }
      const step = speed * dt;
      const tw = Math.sin(seed * 31.7) * 0.22;
      for (const o of [0, 0.38, -0.38, 0.76, -0.76, 1.15, -1.15, 1.6, -1.6, 2.1, -2.1, 2.7, -2.7, Math.PI]) {
        const a = o + tw;
        const ca = Math.cos(a), sa = Math.sin(a);
        const ux = dx * ca - dz * sa, uz = dx * sa + dz * ca;
        const nx = x + ux * step, nz = z + uz * step;
        if (this.safe(nx, nz, pad)) return { x: nx, z: nz, dx: ux, dz: uz, moved: true };
      }
      return { x, z, dx: 0, dz: 0, moved: false };
    },
    visionBlocked(x1, z1, x2, z2) {
      // the camper itself blocks the goose's line of sight; smaller props do not
      for (let i = 1; i < 12; i++) {
        const k = i / 12;
        const x = x1 + (x2 - x1) * k, z = z1 + (z2 - z1) * k;
        if (x > -2.5 && x < 3.75 && z > -1.65 && z < 1.65) return true;
      }
      return false;
    },
  };

  function settle(x, z, pad = 0.3) {
    if (nav.safe(x, z, pad)) return { x, z };
    for (let ring = 1; ring <= 5; ring++) {
      for (let k = 0; k < 12; k++) {
        const a = k * Math.PI / 6 + ring * 0.37;
        const nx = x + Math.cos(a) * 0.42 * ring, nz = z + Math.sin(a) * 0.42 * ring;
        if (nav.safe(nx, nz, pad)) return { x: nx, z: nz };
      }
    }
    return { x, z };
  }

  // Distributed around the clearing / forest edge: deer pair + hare on the
  // left forest edge, fox on the right, another hare at the right-front;
  // hares / bird flock / goose start at the rear-right clearing edge.
  const d1 = settle(-6.25, 2.65, 0.45);
  const d2 = settle(-4.6, 3.4, 0.40);
  const f0 = settle(5.8, -3.4, 0.72);
  const h1 = settle(1.15, -6.0, 0.26);
  const h2 = settle(6.2, 2.9, 0.26);
  const h3 = settle(-7.4, 4.2, 0.26);
  animals.push(makeDeer({ id: 'deer-1', x: d1.x, z: d1.z, yaw: 0.32, seed: 0.37 }));
  animals.push(makeDeer({ id: 'deer-2', fawn: true, x: d2.x, z: d2.z, yaw: -0.25, seed: 1.74 }));
  animals.push(makeFox({ cx: f0.x, cz: f0.z, rx: 0.85, rz: 0.72, w: 0.46, phase: 2.4, seed: 0.58 }));
  animals.push(makeHare({ id: 'hare-1', x: h1.x, z: h1.z, seed: 0.31 }));
  animals.push(makeHare({ id: 'hare-2', x: h2.x, z: h2.z, seed: 1.42 }));
  animals.push(makeHare({ id: 'hare-3', x: h3.x, z: h3.z, seed: 2.63 }));
  const birdSpots = [[1.15, -6.35], [1.55, -6.55], [0.9, -6.65]];
  for (let i = 0; i < 3; i++) {
    const b = settle(birdSpots[i][0], birdSpots[i][1], 0.2);
    animals.push(makeBird(i, [b.x, b.z]));
  }
  const g0 = settle(1.55, -5.45, 0.3);
  const goose = makeGoose({ x: g0.x, z: g0.z, wpIdx: 1, seed: 0.42 });
  animals.push(goose);
  for (const a of animals) { group.add(a.group); a.reactCount = 0; }

  const counts = { deer: 0, fox: 0, hare: 0, birds: 0, goose: 0 };
  for (const a of animals) counts[a.kind] += 1;

  // hover marker: warm ring on the grass beneath the greeted / hovered animal
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.80, 1.0, 40),
    new THREE.MeshBasicMaterial({
      color: 0xffd27d, transparent: true, opacity: 0.72, side: THREE.DoubleSide,
      depthWrite: false, toneMapped: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.045;
  ring.renderOrder = 4;
  ring.visible = false;
  group.add(ring);

  let hoverAnimal = null;
  let focusAnimal = null;
  let flightCount = 0;
  let dragInfo = null;
  const _v = new THREE.Vector3();
  const _center = new THREE.Vector3();
  const _view = new THREE.Vector3();
  const _ray = new THREE.Ray();
  const _hit = new THREE.Vector3();
  // solid occluders used only for picking: the camper shell and the low box/drawbar
  const _occluders = [
    new THREE.Box3(new THREE.Vector3(-2.50, 0, -1.38), new THREE.Vector3(2.50, 2.56, 1.38)),
    new THREE.Box3(new THREE.Vector3(2.0, 0, -0.72), new THREE.Vector3(3.95, 0.95, 0.72)),
  ];

  // lightweight "goose diary" for QA / curious developers (not shown in the UI)
  const gooseEvents = [];
  function logGooseEvent(type, target, g, extra = {}) {
    gooseEvents.push({
      type, target: target ? target.id : null, auto: !!autoSense,
      tx: target ? +target.x.toFixed(2) : null, tz: target ? +target.z.toFixed(2) : null,
      gx: g ? +g.x.toFixed(2) : null, gz: g ? +g.z.toFixed(2) : null,
      t: Date.now(), ...extra,
    });
    if (gooseEvents.length > 70) gooseEvents.shift();
  }
  function gooseChaseEventTarget(g) {
    if (g.target) return g.target;
    if (g.chasePoint) return { id: 'birds', x: g.chasePoint.x, z: g.chasePoint.z };
    return null;
  }

  function setHover(a, x, y) {
    if (tipEl) {
      if (a) {
        if (tipNameEl) tipNameEl.textContent = a.tipName;
        tipEl.hidden = false;
        positionTip(x, y);
      } else {
        tipEl.hidden = true;
      }
    }
    if (a !== hoverAnimal) {
      hoverAnimal = a;
      canvas.style.cursor = a ? 'pointer' : '';
    }
  }

  function positionTip(x, y) {
    if (!tipEl) return;
    const w = tipEl.offsetWidth || 160;
    const h = tipEl.offsetHeight || 34;
    tipEl.style.left = Math.min(window.innerWidth - w - 10, Math.max(8, x + 16)) + 'px';
    tipEl.style.top = Math.min(window.innerHeight - h - 10, Math.max(8, y + 18)) + 'px';
  }

  function clearHover() {
    dragInfo = null;
    setHover(null);
  }

  function pick(clientX, clientY) {
    if (!isActive()) return null;
    camera.updateMatrixWorld();
    const r = canvas.getBoundingClientRect();
    if (clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom) return null;
    // Screen-space picking: project each animal's body centre and choose the
    // nearest centre inside its projected grab radius.  This is generous for
    // small / flying birds and resolves overlaps in favour of the animal
    // actually under the cursor (not merely the one nearest to the camera).
    const focal = (r.height / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    let best = null, bestScore = Infinity;
    for (const a of animals) {
      if (!a.group.visible) continue;
      _center.set(a.group.position.x, a.group.position.y + a.hitLift, a.group.position.z);
      // never greet an animal seen "through" the camper
      const camDist = _center.distanceTo(camera.position);
      _ray.origin.copy(camera.position);
      _ray.direction.copy(_center).sub(camera.position).normalize();
      let blocked = false;
      for (const box of _occluders) {
        if (_ray.intersectsBox(box)) {
          const bh = _ray.intersectBox(box, _hit);
          if (bh && _hit.distanceTo(camera.position) < camDist - a.hitRadius * 0.4) { blocked = true; break; }
        }
      }
      if (blocked) continue;
      _view.copy(_center).applyMatrix4(camera.matrixWorldInverse);
      const depth = -_view.z;
      if (depth <= 0.1) continue;
      _v.copy(_center).project(camera);
      if (_v.z >= 1 || _v.z <= -1) continue;
      const sx = r.left + (_v.x * 0.5 + 0.5) * r.width;
      const sy = r.top + (-_v.y * 0.5 + 0.5) * r.height;
      const rpx = Math.max(22, (a.hitRadius * focal / depth) * 0.76);
      const d = Math.hypot(clientX - sx, clientY - sy);
      if (d <= rpx) {
        const score = d / rpx;
        if (score < bestScore) { bestScore = score; best = a; }
      }
    }
    return best;
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!isActive()) return;
    const pressed = pick(e.clientX, e.clientY);
    dragInfo = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, moved: false, target: pressed };
    if (e.pointerType !== 'touch') {
      const a = pressed;
      setHover(a, e.clientX, e.clientY);
    }
  }, { passive: true });

  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    if (dragInfo) {
      if (Math.hypot(e.clientX - dragInfo.x, e.clientY - dragInfo.y) > 6) {
        dragInfo.moved = true;
        if (hoverAnimal) setHover(null);
        return;
      }
    }
    if (!isActive()) { if (hoverAnimal) setHover(null); return; }
    const a = pick(e.clientX, e.clientY);
    setHover(a, e.clientX, e.clientY);
  }, { passive: true });

  canvas.addEventListener('pointerup', (e) => {
    const d = dragInfo;
    dragInfo = null;
    if (!d || d.id !== e.pointerId) return;
    const moved = d.moved || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 7 || performance.now() - d.t > 650;
    if (moved || !isActive()) return;
    // Use the animal that was under the pointer at press time: it stays
    // consistent with the hover tip even while the animal is moving.
    const a = d.target;
    if (a) {
      focusAnimal = a;
      if (onPick) onPick(a.kind, a);
    }
  }, { passive: true });

  canvas.addEventListener('pointercancel', () => { dragInfo = null; }, { passive: true });
  canvas.addEventListener('pointerleave', () => {
    if (dragInfo) dragInfo.moved = true;
    setHover(null);
  }, { passive: true });

  function reactAnimal(a) {
    if (a.kind === 'birds' || a.kind === 'goose') return;
    if (a.fleeT > 0) return;
    if (a.reactT > 0) return;
    a.reactT = a.reactDur;
    a.reactCount += 1;
    if (a.kind === 'hare') {
      const target = pickHareTarget(a, nav);
      a.jumpFrom = { x: a.x, z: a.z };
      a.jumpTo = target;
      a.homeX = target.x;
      a.homeZ = target.z;
    }
  }

  function startBirdFlight() {
    const birds = animals.filter((a) => a.kind === 'birds');
    if (birds.some((b) => b.flyT > 0)) return false;
    flightCount += 1;
    const cx = birds.reduce((s, b) => s + b.homeX, 0) / birds.length;
    const cz = birds.reduce((s, b) => s + b.homeZ, 0) / birds.length;
    birds.forEach((b, i) => {
      b.takeoffX = b.x; b.takeoffZ = b.z;
      b.flockX = cx; b.flockZ = cz;
      b.flockR = 1.55 + 0.27 * i;
      b.flightSlot = i;
      b.flightStartA = 1.2 + i * 2.1 + flightCount * 0.55;
      b.flyDur = 3.6;
      b.flyT = b.flyDur;
      const spotIdx = (4 + flightCount * 3 + i * 3) % LAND_SPOTS.length;
      b.spotIndex = spotIdx;
      b.landX = LAND_SPOTS[spotIdx][0];
      b.landZ = LAND_SPOTS[spotIdx][1];
      b.landYaw = angleTo(b.landX, b.landZ, camera.position.x, camera.position.z) * 0.55 + (i - 1) * 0.35;
    });
    return true;
  }

  /* ── Goose AI: patrol → spot animal → alert → chase → cool down ─────── */
  function findGooseTarget(g, wide) {
    const fx = Math.cos(g.yaw), fz = -Math.sin(g.yaw);
    let best = null, bestScore = Infinity;
    for (const a of animals) {
      if (a === g) continue;
      if (a.kind === 'birds' && a.flyT > 0) continue;
      if (a.fleeT > 0) continue;
      const dx = a.x - g.x, dz = a.z - g.z;
      const d = Math.hypot(dx, dz);
      const range = wide ? 6.2 : 4.7;
      if (d > range || d < 0.05) continue;
      if (!wide && d > 1.05) {
        const dot = (dx * fx + dz * fz) / d;
        if (dot < Math.cos(1.12)) continue; // ~±64° field of view
      }
      if (nav.visionBlocked(g.x, g.z, a.x, a.z)) continue;
      let score = d + (a.kind === 'birds' ? 3.0 : 0) + (a.fawn ? 0.25 : 0) + (a.kind === 'fox' ? 0.2 : 0);
      if (score < bestScore) { bestScore = score; best = a; }
    }
    return best;
  }

  function startGooseAlert(g, target, manual) {
    g.mode = 'alert';
    g.alertT = manual ? 0.26 : 0.42;
    g.target = target;
    g.chasePoint = null;
    g.honkT = Math.max(g.honkT, manual ? 0.8 : 0.32);
    g.senseTimer = 0.2;
    g.stuck = 0;
    g.reactT = g.alertT + g.honkT;
    const evMsg = manual ? null : gooseMessage(target).chase;
    logGooseEvent('alert', target, g, { manual: !!manual, message: evMsg });
    if (!manual) {
      focusAnimal = g;
      if (onEvent) onEvent(evMsg);
    }
  }

  function beginGooseChase(g) {
    const evT = gooseChaseEventTarget(g);
    if (g.target && g.target.kind === 'birds') {
      const b = g.target;
      g.chasePoint = { x: b.x, z: b.z };
      g.target = null;
      startBirdFlight();
      g.mode = 'chase';
      g.chaseT = 1.95;
      g.stuck = 0;
      logGooseEvent('chase', evT, g);
    } else if (g.target) {
      g.mode = 'chase';
      g.chaseT = g.chaseDur;
      g.target.fleeT = g.chaseDur + 0.7;
      g.target.fleeSource = g;
      g.stuck = 0;
      logGooseEvent('chase', evT, g);
    } else {
      finishGooseChase(g);
    }
  }

  function finishGooseChase(g) {
    logGooseEvent('end', gooseChaseEventTarget(g), g);
    if (g.target) { g.target.fleeT = 0; g.target.fleeSource = null; }
    g.target = null;
    g.chasePoint = null;
    g.mode = 'patrol';
    g.alertT = 0; g.chaseT = 0; g.honkT = 0;
    g.reactT = 0;
    g.cooldown = 5.8;
    g.stuck = 0;
    let best = 0, bd = 1e9;
    GOOSE_LOOP.forEach((p, i) => {
      const d = (p[0] - g.x) ** 2 + (p[1] - g.z) ** 2;
      if (d < bd) { bd = d; best = i; }
    });
    g.wpIdx = (best + 1) % GOOSE_LOOP.length;
  }

  function abortGoose(g) {
    if (g.mode === 'alert' || g.mode === 'chase') logGooseEvent('abort', gooseChaseEventTarget(g), g);
    if (g.target) { g.target.fleeT = 0; g.target.fleeSource = null; }
    for (const a of animals) {
      if (a.fleeSource === g) { a.fleeT = 0; a.fleeSource = null; }
      if (a.kind !== 'birds' && a.kind !== 'goose') a.reactT = 0;
    }
    g.target = null; g.chasePoint = null; g.mode = 'patrol';
    g.alertT = 0; g.chaseT = 0; g.honkT = 0; g.cooldown = 1.2; g.stuck = 0; g.reactT = 0;
  }

  function updateGoose(g, t, dt) {
    const r = g.rig;
    if (g.cooldown > 0) g.cooldown = Math.max(0, g.cooldown - dt);
    if (g.honkT > 0) g.honkT = Math.max(0, g.honkT - dt);
    let speed = 0;
    let alertPose = 0, angry = 0;

    if (g.mode === 'patrol') {
      if (autoSense && g.cooldown <= 0 && g.honkT <= 0) {
        g.senseTimer -= dt;
        if (g.senseTimer <= 0) {
          g.senseTimer = 0.16;
          const target = findGooseTarget(g, false);
          if (target) startGooseAlert(g, target, false);
        }
      }
      if (g.mode === 'patrol' && g.honkT <= 0) {
        const wp = GOOSE_LOOP[g.wpIdx];
        const d = Math.hypot(wp[0] - g.x, wp[1] - g.z);
        if (d < 0.6) {
          g.wpIdx = (g.wpIdx + 1) % GOOSE_LOOP.length;
          g.stuck = 0;
        } else {
          const step = nav.toward(g.x, g.z, wp[0], wp[1], g.speed, dt, 0.26);
          g.x = step.x; g.z = step.z;
          g.stuck = step.moved ? 0 : g.stuck + dt;
          if (g.stuck > 1.3) { g.wpIdx = (g.wpIdx + 1) % GOOSE_LOOP.length; g.stuck = 0; }
          if (step.moved) {
            g.yaw = lerpAngle(g.yaw, Math.atan2(-step.dz, step.dx), damp(5, dt));
            speed = g.speed;
          }
        }
      }
    } else if (g.mode === 'alert') {
      g.alertT = Math.max(0, g.alertT - dt);
      const tx = g.target ? g.target.x : (g.chasePoint ? g.chasePoint.x : g.x + Math.cos(g.yaw));
      const tz = g.target ? g.target.z : (g.chasePoint ? g.chasePoint.z : g.z - Math.sin(g.yaw));
      g.yaw = lerpAngle(g.yaw, angleTo(g.x, g.z, tx, tz), damp(8, dt));
      alertPose = 1;
      if (g.alertT <= 0) beginGooseChase(g);
    } else if (g.mode === 'chase') {
      angry = 1;
      g.chaseT = Math.max(0, g.chaseT - dt);
      let tx, tz, minD;
      if (g.target) {
        tx = g.target.x; tz = g.target.z;
        minD = g.target.kind === 'fox' ? 0.74 : (g.target.fawn ? 0.58 : 0.62);
      } else {
        tx = g.chasePoint.x; tz = g.chasePoint.z;
        minD = 0.72;
      }
      const d = Math.hypot(tx - g.x, tz - g.z);
      const face = angleTo(g.x, g.z, tx, tz);
      if (d > minD) {
        const step = nav.toward(g.x, g.z, tx, tz, g.runSpeed, dt, 0.28, minD);
        g.x = step.x; g.z = step.z;
        g.stuck = step.moved ? 0 : g.stuck + dt;
        g.yaw = lerpAngle(g.yaw, face, damp(step.moved ? 10 : 6, dt));
        speed = step.moved ? g.runSpeed : 0;
      } else {
        g.yaw = lerpAngle(g.yaw, face, damp(8, dt));
      }
      if (g.chaseT <= 0) finishGooseChase(g);
    }

    g.reactT = g.alertT + g.chaseT + g.honkT;
    g.walkPhase += dt * (speed > 0 ? (3.0 + speed * 3.4) : 0);
    const wadd = Math.min(1, speed / 0.9);
    g.group.rotation.y = g.yaw;
    g.group.position.set(g.x, g.mode === 'chase' ? 0.028 * Math.abs(Math.sin(g.walkPhase)) : 0, g.z);
    r.bob.position.y = speed > 0
      ? Math.abs(Math.sin(g.walkPhase)) * 0.035 * wadd
      : 0.010 * Math.sin(t * 1.8 + g.seed);
    r.bob.rotation.x = (speed > 0 ? Math.sin(g.walkPhase) * 0.11 * wadd : 0) + (angry ? 0.055 : 0);
    r.bob.rotation.z = angry ? -0.07 * Math.sin(g.walkPhase * 0.5) : 0;

    for (const leg of r.legs) {
      const ph = leg.s > 0 ? 0 : Math.PI;
      const sw = angry ? 0.78 : 0.44;
      leg.g.rotation.z = speed > 0 ? Math.sin(g.walkPhase + ph) * sw : 0;
    }

    let neckZ = -0.12, headZ = 0.12;
    if (alertPose) { neckZ = -0.02 + Math.sin(t * 18) * 0.03; headZ = 0.02; }
    else if (angry) { neckZ = -0.82 + Math.sin(g.walkPhase * 2) * 0.06; headZ = 0.38; }
    if (g.honkT > 0) {
      const k = Math.min(1, g.honkT * 1.8);
      neckZ = lerp(neckZ, -0.24 + Math.sin(t * 22) * 0.08, k);
      headZ = lerp(headZ, 0.42 + Math.sin(t * 26) * 0.08, k);
    }
    r.neck.rotation.z = neckZ + (angry ? 0 : Math.sin(t * 2.2 + g.seed) * 0.03);
    r.head.rotation.z = headZ;
    r.head.rotation.y = angry ? Math.sin(t * 3 + g.seed) * 0.05 : Math.sin(t * 0.7 + g.seed) * 0.18;

    let spread = 0, flap = 0;
    if (alertPose) { spread = 0.55; flap = Math.sin(t * 22) * 0.18; }
    else if (angry) { spread = 1; flap = Math.sin(t * 20) * 0.55; }
    if (g.honkT > 0) { spread = Math.max(spread, 1); flap = Math.sin(t * 24) * 0.65; }
    for (const w of r.wings) {
      const folded = w.s * 0.95;
      const open = w.s * (0.05 + flap);
      w.g.rotation.x = lerp(folded, open, spread);
    }
    r.tail.rotation.y = Math.sin(t * (angry ? 10 : 2.4) + g.seed) * (angry ? 0.30 : 0.16);
    r.tail.rotation.z = 0.1 + Math.sin(t * 2 + g.seed) * 0.06 + (angry ? 0.15 : 0);
  }

  function callGoose(source) {
    const g = goose;
    g.honkT = Math.max(g.honkT, 1.15);
    g.reactT = Math.max(g.reactT || 0, g.honkT);
    focusAnimal = source || g;
    if (g.mode === 'alert' || g.mode === 'chase') {
      const t = g.target;
      return { message: t ? `Гусь уже гонится за ${gooseMessage(t).pron} — не отвлекайте!` : 'Гусь гонится за птицами — не отвлекайте!' };
    }
    const target = findGooseTarget(g, true);
    if (target) {
      startGooseAlert(g, target, true);
      return { message: gooseMessage(target).chase };
    }
    return { message: 'Гусь важно гогочет и хлопает крыльями' };
  }

  function interact(kind, source) {
    if (!isActive()) return null;
    const list = animals.filter((a) => a.kind === kind);
    if (!list.length) return null;
    if (kind === 'goose') return callGoose(source);
    if (kind === 'birds') {
      focusAnimal = source || list[0];
      const started = startBirdFlight();
      return { message: started ? 'Птицы вспорхнули и закружили над поляной' : 'Птицы уже кружат над поляной', started };
    }
    for (const a of list) reactAnimal(a);
    focusAnimal = source || list[0];
    const name = source ? source.tipName : null;
    if (kind === 'deer') {
      return { message: name === 'Оленёнок'
        ? 'Оленёнок подпрыгнул и смотрит на вас — олень рядом тоже насторожился'
        : 'Олени встрепенулись: подняли головы и смотрят на вас' };
    }
    if (kind === 'fox') return { message: 'Лиса навострила уши, подпрыгнула и вильнула хвостом' };
    if (kind === 'hare') return { message: name ? 'Зайчонок подпрыгнул и стрельнул в сторону — только уши мелькнули' : 'Зайцы подпрыгнули и стрельнули в стороны — только уши мелькнули' };
    return null;
  }

  function update(t, dt) {
    if (!isActive()) {
      abortGoose(goose);
      return;
    }
    for (const a of animals) {
      if (a.kind === 'goose') continue;
      if (a.reactT > 0) a.reactT = Math.max(0, a.reactT - dt);
      if (a.fleeT > 0) a.fleeT = Math.max(0, a.fleeT - dt);
      if (a.kind === 'deer') updateDeer(a, t, dt, camera, nav);
      else if (a.kind === 'fox') updateFox(a, t, dt, camera, nav);
      else if (a.kind === 'hare') updateHare(a, t, dt, camera, nav);
      else updateBird(a, t, dt, camera);
    }
    updateGoose(goose, t, dt);
    let focus = null;
    if (hoverAnimal) focus = hoverAnimal;
    else if (focusAnimal && (focusAnimal.reactT > 0 || focusAnimal.flyT > 0 || focusAnimal.fleeT > 0)) focus = focusAnimal;
    if (focus && focus.group.position.y < 0.6) {
      ring.visible = true;
      ring.position.x = focus.group.position.x;
      ring.position.z = focus.group.position.z;
      const pulse = 1 + 0.055 * Math.sin(t * 5.2);
      ring.scale.setScalar(focus.ringRadius * pulse);
      ring.material.opacity = 0.55 + 0.22 * Math.sin(t * 5.2);
    } else {
      ring.visible = false;
    }
  }

  function screenPositions() {
    camera.updateMatrixWorld();
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    return animals.map((a) => {
      _v.set(a.group.position.x, a.group.position.y + a.hitLift, a.group.position.z).project(camera);
      const x = Math.round((_v.x * 0.5 + 0.5) * w);
      const y = Math.round((-_v.y * 0.5 + 0.5) * h);
      return {
        id: a.id, kind: a.kind, name: a.tipName, x, y,
        onScreen: _v.z < 1 && Math.abs(_v.x) < 0.96 && Math.abs(_v.y) < 0.92,
        reacting: a.reactT > 0 || a.flyT > 0 || a.fleeT > 0,
      };
    });
  }

  return {
    group, animals, counts, interact, update, screenPositions, clearHover,
    setAuto: (on) => { autoSense = !!on; },
    gooseInfo: () => ({
      mode: goose.mode, x: +goose.x.toFixed(2), z: +goose.z.toFixed(2),
      target: goose.target ? goose.target.id : null, alertT: +goose.alertT.toFixed(2),
      chaseT: +goose.chaseT.toFixed(2), honkT: +goose.honkT.toFixed(2), cooldown: +goose.cooldown.toFixed(2),
    }),
    navSafe: (x, z) => nav.safe(x, z, 0.2),
    pickAt: (x, y) => { const a = pick(x, y); return a ? a.id : null; },
    events: () => gooseEvents.slice(),
    get flying() { return animals.some((a) => a.kind === 'birds' && a.flyT > 0); },
    get focusId() { return focusAnimal ? focusAnimal.id : null; },
    get hoverId() { return hoverAnimal ? hoverAnimal.id : null; },
  };
}
