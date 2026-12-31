/* ==========================================================================
   Shpitz WOLF / PETSUN — лесные обитатели
   Low-poly interactive fauna for the schematic meadow: 3 hares, a small
   flock of 3 birds, a pair of penguins and a white goose that patrols the
   forest edge and chases the hares / birds it notices (it ignores the
   penguins).  Everything is procedural (three.js
   primitives, flat-shaded like the forest) and reacts to direct clicks /
   taps on the animal in the scene (no HUD strip).  Hares roam the clearing
   around the camper; when two free hares meet they briefly mate and then
   keep roaming.

   Ground animals (hares, goose, landing/grounded birds, the two static
   penguins) are also moving obstacles for one another: the step follower
   steers around their bodies, every step is swept against them, and landing
   / click-hop / pair-exit spots are reserved until they are used.  A mating
   pair is the only intentional overlap.

   API: createFauna({ scene, camera, canvas, isActive, onPick, onEvent,
                     obstacles, tipEl, tipNameEl })
        → { group, animals, counts, interact(kind, source), update(t, dt),
            screenPositions(), clearHover(), ... }
   ========================================================================== */
import * as THREE from 'three';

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
  // penguins (two birds standing side by side on the meadow)
  penguinDark: std(0x1c252d), penguinBlue: std(0x2a3742), penguinWhite: std(0xf4eee0),
  penguinCream: std(0xe6ddc9), penguinGold: std(0xf2c14e), penguinOrange: std(0xf29a34),
  penguinOrangeDark: std(0xc97824),
  // Goat on the snowy roof — GINGER / RUSSET domestic-goat coat (per request
  // "сделай козу рыжей"): warm ginger-orange body (#c96a2a), darker auburn
  // saddle/shoulders (#97451d), soft cream belly, beard and blaze (#f2d8b3),
  // matte russet legs (#874519), bone horns (#d4b98c) with umber ridges/tips.
  // Still a natural matte coat: NO emissive heat; the only metal on the animal
  // is its silver right-front hoof (below).
  goatCoat: std(0xc96a2a, { roughness: 0.78, emissiveIntensity: 0 }),
  goatCoatDark: std(0x97451d, { roughness: 0.82, emissiveIntensity: 0 }),
  goatCream: std(0xf2d8b3, { roughness: 0.8, emissiveIntensity: 0 }),
  goatLeg: std(0x874519, { roughness: 0.8, emissiveIntensity: 0 }),
  goatHoof: std(0x30231b, { roughness: 0.5 }),
  // the goat's right FRONT hoof is silver (bright metal).  emissiveIntensity is
  // driven from 0 to full in updateGoat: only while it paws out coins it lights
  // up like the fir-tree star (warm-white bloom + point light).
  goatHoofSilver: std(0xd9dee6, { metalness: 0.88, roughness: 0.22, envMapIntensity: 1.7, emissive: 0xffd27a, emissiveIntensity: 0 }),
  goatHorn: std(0xd4b98c, { roughness: 0.55, metalness: 0.05, emissiveIntensity: 0 }),
  goatHornRidge: std(0xab8757, { roughness: 0.6 }),
  goatHornTip: std(0x5a4634, { roughness: 0.55 }),
  goatNose: std(0x3b2b22), goatEar: std(0xd28f62, { roughness: 0.72, emissiveIntensity: 0 }),
  // SUMMER HEDGEHOG (lives under the camper, pokes its sniffing snout out):
  // warm brown coat, tan face/muzzle, dark little nose, shiny eyes, pale ears;
  // the spiny mantle uses three alternating warm-brown tones.
  hedgehogCoat: std(0x6f5138, { roughness: 0.88, envMapIntensity: 0.32 }),
  hedgehogCoatDark: std(0x54402c, { roughness: 0.9, envMapIntensity: 0.3 }),
  hedgehogBelly: std(0xc7a780, { roughness: 0.86, envMapIntensity: 0.34 }),
  hedgehogFace: std(0xcba77f, { roughness: 0.82, envMapIntensity: 0.42 }),
  hedgehogMuzzle: std(0xe9cfa9, { roughness: 0.8, envMapIntensity: 0.45 }),
  hedgehogEar: std(0x98704d, { roughness: 0.85, envMapIntensity: 0.35 }),
  hedgehogEarInner: std(0xd8ab8d, { roughness: 0.82 }),
  hedgehogNose: std(0x2b1d16, { roughness: 0.3 }),
  hedgehogEye: std(0x120d0a, { roughness: 0.22 }),
  hedgehogPaw: std(0x4d3726, { roughness: 0.8 }),
  hedgehogSpine: [std(0x463121, { roughness: 0.86, envMapIntensity: 0.35 }), std(0x6c4e34, { roughness: 0.84, envMapIntensity: 0.38 }), std(0x9b744d, { roughness: 0.82, envMapIntensity: 0.42 })],
};

// Seasonal hare coats: warm brown/tan in summer, Arctic white in winter (the
// default web mode).  Only the hare materials are recoloured; eyes/nose/ears
// keep their tiny accents, and the summer colours return with «Лето».
const HARE_COAT = {
  summer: { hare: 0xb6a486, hareDark: 0x8f7d63, hareCream: 0xf2e8d2, hareEar: 0xe4b9a5, hareNose: 0x7a5850 },
  winter: { hare: 0xf1efe8, hareDark: 0xcdd6da, hareCream: 0xfdfcf8, hareEar: 0xecd6cf, hareNose: 0x8c7578 },
};
let hareWinter = false;
function applyHareCoat(on) {
  hareWinter = !!on;
  const coat = hareWinter ? HARE_COAT.winter : HARE_COAT.summer;
  for (const key of Object.keys(coat)) M[key].color.setHex(coat[key]);
}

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
    // roaming around the clearing + pair-mating state
    roamTarget: null, roamPause: 0.35 + rng() * 0.7, roamSpeed: 0.64 + rng() * 0.24,
    roamStuck: 0, hopPhase: rng() * Math.PI * 2,
    route: null, routeGoal: null, routeIdx: 1, replanT: 0,
    roamRescues: 0, roamAnchorX: opts.x, roamAnchorZ: opts.z, roamAnchorT: 0, roamAnchorTarget: null,
    fleeTarget: null, fleePlanT: 0, fleeAnchorX: opts.x, fleeAnchorZ: opts.z, fleeAnchorT: 0, fleeRescues: 0,
    pairT: 0, pairDur: 1.9, pairWith: null, pairRole: null, pairCool: 2.2 + rng() * 3.0,
    pairStartX: opts.x, pairStartZ: opts.z, pairStartYaw: 0,
    pairMountX: opts.x, pairMountZ: opts.z, pairExitX: opts.x, pairExitZ: opts.z,
    pairYaw: 0, pairFaceYaw: 0, pairExitYaw: 0,
    hitLift: 0.30, hitRadius: 0.38, ringRadius: 0.40,
  };
  a.yaw = angleTo(a.x, a.z, 0, 0) + (rng() - 0.5) * 0.5;
  rig.root.position.set(a.x, 0, a.z);
  rig.root.rotation.y = a.yaw;
  return a;
}

// A short quick hop after a click: a safe point 0.8..1.6 m from the hare.
function pickHareTarget(a, nav) {
  for (let i = 0; i < 24; i++) {
    const ang = a.rng() * Math.PI * 2;
    const rad = 0.85 + a.rng() * 0.75;
    const x = a.x + Math.cos(ang) * rad;
    const z = a.z + Math.sin(ang) * rad;
    if (nav && nav.safe(x, z, 0.30) && nav.lineClear(a.x, a.z, x, z, 0.30)
        && (!nav.hopClear || nav.hopClear(a, x, z))) return { x, z };
  }
  return { x: a.x, z: a.z };
}

// Next roaming goal: mostly on the meadow ring around the camper (r≈3.2..8.1),
// with a social bias toward another roaming hare so pairs actually meet.
function pickRoamTarget(a, nav, hares) {
  const others = (hares || []).filter((b) => b !== a && b.kind === 'hare' && b.fleeT <= 0 && b.pairT <= 0);
  if (others.length && a.rng() < 0.6) {
    const o = others[Math.floor(a.rng() * others.length)];
    for (let i = 0; i < 20; i++) {
      const ang = a.rng() * Math.PI * 2;
      const rad = 0.62 + a.rng() * 0.78;
      const x = o.x + Math.cos(ang) * rad, z = o.z + Math.sin(ang) * rad;
      if (nav.safe(x, z, 0.32) && Math.hypot(x - a.x, z - a.z) > 0.9
          && nav.crowdPointFree(a, x, z, false)) return { x, z };
    }
  }
  for (let i = 0; i < 40; i++) {
    const ang = a.rng() * Math.PI * 2;
    const rad = 3.2 + a.rng() * 4.95;
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
    if (nav.safe(x, z, 0.32) && Math.hypot(x - a.x, z - a.z) > 1.2
        && nav.crowdPointFree(a, x, z, false)) return { x, z };
  }
  return pickHareTarget(a, nav);
}

function updateHare(a, t, dt, camera, nav, hares) {
  const r = a.rig;
  if (a.pairCool > 0) a.pairCool = Math.max(0, a.pairCool - dt);
  if (a.pairT > 0) a.pairT = Math.max(0, a.pairT - dt);
  const fleeing = a.fleeT > 0 && a.fleeSource && a.fleeSource.target === a && a.fleeSource.mode === 'chase';
  if (fleeing) {
    if (a.reactT > 0) a.reactT = 0;
    if (!a.wasFleeing) {
      // A fresh chase: escape routing owns a.route/a.routeGoal now.
      a.roamTarget = null; a.route = null; a.routeGoal = null; a.replanT = 0;
      a.fleeTarget = null; a.fleePlanT = 0;
      a.fleeAnchorX = a.x; a.fleeAnchorZ = a.z; a.fleeAnchorT = 0;
    }
    a.wasFleeing = true;
    // Path-planned escape at the same generous 0.30 clearance as roaming,
    // so a chased hare rounds the camper corners and snowdrifts instead of
    // freezing in a corner when the goose blocks the only opening.
    const step = nav.escape(a, a.fleeSource, a.fleeSpeed, dt, 0.30);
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
    a.roamTarget = null; a.roamPause = 0.15; a.route = null; a.routeGoal = null;
    a.roamAnchorTarget = null; a.roamAnchorT = 0;
    a.fleeTarget = null; a.fleeAnchorT = 0;
  }
  // ── Brief mating: one hare mounts the other from behind, quick bucking,
  //    little hearts above the pair; both are stationary for ~1.9 s. ──────
  if (a.pairT > 0 && a.pairWith) {
    const pd = a.pairDur || 1.9;
    const k = clamp01(1 - a.pairT / pd);
    const buck = Math.abs(Math.sin((k - 0.18) * Math.PI * 2 * 4.5));
    if (a.pairRole === 'mountee') {
      a.group.position.set(a.x, 0.008 * Math.sin(t * 14 + a.seed), a.z);
      a.yaw = lerpAngle(a.yaw, a.pairFaceYaw, damp(6, dt));
      a.group.rotation.y = a.yaw;
      r.bob.position.y = -0.028 + 0.014 * Math.sin(t * 17 + a.seed);
      r.bob.rotation.z = -0.05 + 0.03 * Math.sin(t * 15);
      r.bob.rotation.x = 0.03 * Math.sin(t * 12);
      r.head.rotation.z = -0.12 + 0.05 * Math.sin(t * 13);
      for (const ear of r.ears) {
        ear.g.rotation.x = ear.s * 0.10;
        ear.g.rotation.z = -0.45 + 0.04 * Math.sin(t * 11 + ear.s);
      }
    } else {
      let x, y, z, yaw;
      if (k < 0.18) {
        const u = sstep(k, 0, 0.18);
        x = lerp(a.pairStartX, a.pairMountX, u);
        z = lerp(a.pairStartZ, a.pairMountZ, u);
        y = 0.14 * Math.sin(u * Math.PI);
        yaw = lerpAngle(a.pairStartYaw, a.pairYaw, u);
      } else if (k < 0.86) {
        x = a.pairMountX; z = a.pairMountZ;
        y = 0.205 + 0.028 * buck;
        yaw = a.pairYaw;
      } else {
        const u = sstep(k, 0.86, 1);
        x = lerp(a.pairMountX, a.pairExitX, u);
        z = lerp(a.pairMountZ, a.pairExitZ, u);
        y = 0.205 * (1 - u) + 0.11 * Math.sin(u * Math.PI);
        yaw = lerpAngle(a.pairYaw, a.pairExitYaw, u);
      }
      a.x = x; a.z = z; a.yaw = yaw;
      a.group.position.set(x, y, z);
      a.group.rotation.y = yaw;
      const onTop = k >= 0.18 && k < 0.86;
      r.bob.position.y = 0.012 * buck;
      r.bob.rotation.z = onTop ? -0.26 + 0.10 * Math.sin((k - 0.18) * Math.PI * 2 * 4.5) : (k < 0.18 ? -0.05 : 0.06);
      r.bob.rotation.x = onTop ? 0.03 * Math.sin(t * 22) : 0;
      r.head.rotation.z = onTop ? 0.24 + 0.05 * Math.sin(t * 20) : 0.05;
      for (const ear of r.ears) {
        ear.g.rotation.x = ear.s * (onTop ? 0.06 : 0.15);
        ear.g.rotation.z = onTop ? -0.50 : -0.30;
      }
    }
    return;
  }
  const reacting = a.reactT > 0;
  const k = reacting ? 1 - a.reactT / a.reactDur : 0;
  let targetYaw = a.yaw;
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
  } else if (a.roamTarget && !nav.crowdPointFree(a, a.roamTarget.x, a.roamTarget.z, false)) {
    // If another animal has settled on (or is about to use) our roaming goal,
    // do not push against its buffer until the watchdog fires: drop the goal
    // and let the pause branch choose a fresh, currently reachable one next
    // frame.  (An approaching mate still triggers the pair logic before this
    // point.)
    a.roamTarget = null; a.route = null; a.routeGoal = null;
    a.roamStuck = 0; a.roamAnchorTarget = null; a.roamAnchorT = 0; a.roamPause = 0;
    a.group.position.set(a.x, 0, a.z);
    targetYaw = angleTo(a.x, a.z, camera.position.x, camera.position.z);
  } else if (a.roamTarget) {
    if (a.roamAnchorTarget !== a.roamTarget) {
      a.roamAnchorTarget = a.roamTarget;
      a.roamAnchorX = a.x; a.roamAnchorZ = a.z; a.roamAnchorT = 0;
    }
    const px = a.x, pz = a.z;
    // hopping walk to the next roaming point (route avoids camper, rocks, bushes)
    const step = nav.follow(a, a.roamTarget.x, a.roamTarget.z, a.roamSpeed, dt, 0.12, 0.30, 0.05, 999);
    if (step.moved && Math.hypot(a.x - px, a.z - pz) > 1e-5) {
      a.roamStuck = 0;
      a.hopPhase += dt * (7.0 + a.roamSpeed * 4.2);
      const air = Math.abs(Math.sin(a.hopPhase));
      a.group.position.set(a.x, 0.185 * air + 0.01, a.z);
      targetYaw = Math.atan2(-step.dz, step.dx);
      r.bob.position.y = 0.016 * air + 0.008 * Math.sin(t * 2.0 + a.seed);
      r.bob.rotation.z = -0.12 * air;
      r.bob.rotation.x = 0.025 * Math.sin(a.hopPhase);
      r.head.rotation.z = 0.10 * air;
      for (const ear of r.ears) {
        ear.g.rotation.x = ear.s * (0.12 + 0.05 * air);
        ear.g.rotation.z = -0.28 + 0.10 * air + 0.05 * Math.sin(a.hopPhase + a.seed);
      }
    } else {
      a.roamStuck = (a.roamStuck || 0) + dt;
      const arrived = step.arrived || Math.hypot(a.roamTarget.x - a.x, a.roamTarget.z - a.z) < 0.22;
      a.group.position.set(a.x, 0, a.z);
      if (arrived || a.roamStuck > 1.1) {
        a.roamTarget = null; a.route = null; a.routeGoal = null; a.roamStuck = 0;
        a.roamAnchorTarget = null; a.roamAnchorT = 0;
        a.roamPause = 0.35 + a.rng() * 0.85;
      }
    }
    // Watchdog on REAL displacement, not just `moved`: a corner oscillation
    // moves a few millimetres every frame (so step.moved stayed true and
    // roamStuck stayed 0) while the hare hovered at the camper corner for
    // minutes.  If it has not covered 0.16 m in 0.9 s, replace the route with
    // a direct, line-clear hop to a nearby safe point.
    if (a.roamTarget) {
      a.roamAnchorT = (a.roamAnchorT || 0) + dt;
      if (a.roamAnchorT >= 0.9) {
        const net = Math.hypot(a.x - a.roamAnchorX, a.z - a.roamAnchorZ);
        if (!step.arrived && net < 0.16) {
          a.roamRescues = (a.roamRescues || 0) + 1;
          a.roamStuck = Math.max(a.roamStuck || 0, 1.11);
          a.route = null; a.routeGoal = null; a.replanT = 0;
          const nt = pickHareTarget(a, nav);
          a.roamTarget = { x: nt.x, z: nt.z };
          a.roamAnchorTarget = a.roamTarget;
        }
        a.roamAnchorX = a.x; a.roamAnchorZ = a.z; a.roamAnchorT = 0;
      }
    }
  } else {
    // pause between trips: nibble, look around, tiny idle hop
    if (a.roamPause > 0) a.roamPause -= dt;
    if (a.roamPause > 0) {
      const littleHop = 0.055 * Math.pow(Math.abs(Math.sin(t * 2.0 + a.seed * 1.7)), 8);
      a.group.position.set(a.x, littleHop, a.z);
      targetYaw = angleTo(a.x, a.z, camera.position.x, camera.position.z) + Math.sin(t * 0.6 + a.seed) * 0.38;
      const peck = Math.pow(Math.max(0, Math.sin(t * 1.6 + a.seed * 2.6)), 4);
      r.bob.position.y = -0.022 * peck + 0.012 * Math.sin(t * 1.9 + a.seed);
      r.bob.rotation.z = 0.05 * Math.sin(t * 1.1 + a.seed) - 0.09 * peck;
      r.bob.rotation.x = 0;
      r.head.rotation.z = -0.14 * peck + 0.08 * Math.sin(t * 0.9 + a.seed);
      for (const ear of r.ears) {
        const twitch = Math.pow(Math.max(0, Math.sin(t * 2.3 + a.seed * 4 + ear.s)), 5);
        ear.g.rotation.x = ear.s * (0.16 + 0.04 * Math.sin(t * 1.4 + a.seed + ear.s));
        ear.g.rotation.z = -0.20 + 0.05 * twitch + 0.03 * Math.sin(t * 0.8 + a.seed);
      }
    } else {
      a.roamTarget = pickRoamTarget(a, nav, hares);
      a.route = null; a.routeGoal = null; a.roamStuck = 0;
    }
  }
  a.yaw = lerpAngle(a.yaw, targetYaw, damp(reacting ? 8 : (a.roamTarget ? 7.5 : 2.8), dt));
  a.group.rotation.y = a.yaw;
  a.group.position.x = a.x;
  a.group.position.z = a.z;
}

/* ── Penguins: a pair by the campfire on the camper side, facing the flames ─ */
// Stylised low-poly penguins (dark back, cream belly, golden neck patches,
// orange bill and webbed feet).  They stay planted next to each other, sway
// and look around; a click makes the greeted one bow and clap its flippers.
// The goose deliberately ignores them (they are not its prey).
function buildPenguin() {
  const root = new THREE.Group();
  const bob = new THREE.Group();
  root.add(bob);

  // webbed feet + short legs
  for (const s of [-1, 1]) {
    part(bob, GEO.ico, M.penguinOrange, 0.09, 0.034, s * 0.115, 0.12, 0.032, 0.077);
    part(bob, GEO.ico, M.penguinOrangeDark, -0.02, 0.11, s * 0.105, 0.048, 0.09, 0.052, 0, 0, s * 0.1, false);
  }

  // upright body: dark back / sides, white belly and breast
  part(bob, GEO.ico1, M.penguinDark, -0.04, 0.66, 0, 0.285, 0.43, 0.235);
  part(bob, GEO.ico, M.penguinBlue, -0.12, 0.70, 0, 0.245, 0.36, 0.20, 0, 0, 0, false);
  part(bob, GEO.ico1, M.penguinWhite, 0.125, 0.58, 0, 0.205, 0.345, 0.185);
  part(bob, GEO.ico, M.penguinWhite, 0.10, 0.88, 0, 0.155, 0.17, 0.16, 0, 0, 0, false);
  // golden shoulder patches (emperor-like)
  for (const s of [-1, 1]) {
    part(bob, GEO.ico, M.penguinGold, 0.05, 0.86, s * 0.176, 0.075, 0.145, 0.05, 0, 0, s * 0.30, false);
  }
  // short wedge tail pointing back
  part(bob, GEO.cone4, M.penguinDark, -0.31, 0.28, 0, 0.075, 0.22, 0.055, 0, 0, Math.PI / 2 + 0.25);

  // head with white cheeks, golden neck, eyes and a two-part orange bill
  const head = new THREE.Group();
  head.position.set(0.055, 1.055, 0);
  bob.add(head);
  part(head, GEO.ico1, M.penguinDark, 0, 0, 0, 0.19, 0.175, 0.18);
  part(head, GEO.ico, M.penguinBlue, 0.02, 0.06, 0, 0.17, 0.11, 0.155, 0, 0, 0, false);
  for (const s of [-1, 1]) {
    part(head, GEO.ico, M.penguinGold, 0.025, -0.075, s * 0.135, 0.085, 0.075, 0.042, 0, 0, s * 0.25, false);
    part(head, GEO.ico, M.penguinWhite, 0.105, -0.015, s * 0.078, 0.08, 0.086, 0.058);
    part(head, GEO.ico, M.penguinDark, 0.156, 0.025, s * 0.097, 0.03, 0.034, 0.033, 0, 0, 0, false);
    part(head, GEO.ico, M.penguinWhite, 0.168, 0.036, s * 0.105, 0.009, 0.010, 0.010, 0, 0, 0, false);
  }
  part(head, GEO.cone4, M.penguinOrange, 0.225, 0.012, 0, 0.046, 0.15, 0.052, 0, 0, -Math.PI / 2);
  part(head, GEO.cone4, M.penguinOrangeDark, 0.208, -0.036, 0, 0.036, 0.115, 0.038, 0, 0, -Math.PI / 2 - 0.10, false);

  // flippers hang along the flanks; on greeting they swing outward and clap
  const flippers = [];
  for (const s of [-1, 1]) {
    const g = new THREE.Group();
    g.position.set(-0.01, 0.79, s * 0.225);
    bob.add(g);
    part(g, GEO.ico, M.penguinDark, -0.02, -0.22, s * 0.045, 0.075, 0.29, 0.045, 0, 0, -s * 0.15);
    part(g, GEO.ico, M.penguinBlue, -0.03, -0.27, s * 0.055, 0.045, 0.21, 0.03, 0, 0, -s * 0.15, false);
    flippers.push({ g, s });
  }
  return { root, bob, head, flippers };
}

function makePenguin(o) {
  const rig = buildPenguin();
  rig.root.scale.setScalar(o.scale || 0.86);
  const a = {
    id: o.id, kind: 'penguin', tipName: 'Пингвин', group: rig.root, rig,
    seed: o.seed || 0, x: o.x, z: o.z, baseYaw: o.yaw, yaw: o.yaw, lookBias: o.lookBias || 0,
    homeX: o.x, homeZ: o.z, reactT: 0, reactDur: 1.75, reactCount: 0,
    hitLift: 0.52, hitRadius: 0.52, ringRadius: 0.56, partner: null,
  };
  rig.root.position.set(a.x, 0, a.z);
  rig.root.rotation.y = a.yaw;
  return a;
}

function updatePenguin(a, t, dt, camera) {
  const r = a.rig;
  const reacting = a.reactT > 0;
  const k = reacting ? 1 - a.reactT / a.reactDur : 0;
  const env = reacting ? sstep(k, 0, 0.15) * (1 - sstep(k, 0.80, 1)) : 0;
  // the partner gives a tiny approving nod while the other is bowing
  const palT = a.partner && a.partner.reactT > 0 ? a.partner.reactT / a.partner.reactDur : 0;
  const pal = palT > 0 ? Math.sin(Math.min(1, palT) * Math.PI) : 0;
  // Kept planted side by side; only a small shy sway, a happy bow and a hop.
  const yaw = a.baseYaw + (reacting ? 0.10 * Math.sin(k * Math.PI * 2) * env : 0.035 * Math.sin(t * 0.5 + a.seed * 2.1));
  a.yaw = lerpAngle(a.yaw, yaw, damp(reacting ? 8 : 2.4, dt));
  a.group.rotation.y = a.yaw;
  const hop = reacting ? 0.09 * Math.pow(Math.abs(Math.sin(k * Math.PI * 3)), 1.4) * env : 0;
  a.group.position.set(a.x, hop, a.z);
  r.bob.position.y = 0.010 * Math.sin(t * 1.8 + a.seed * 2.4);
  r.bob.rotation.z = reacting
    ? -0.17 * env + 0.055 * Math.sin(k * Math.PI * 8) * env
    : 0.024 * Math.sin(t * 0.9 + a.seed * 2.2);
  r.bob.rotation.x = reacting ? 0.045 * Math.sin(k * Math.PI * 8) * env : 0.014 * Math.sin(t * 0.7 + a.seed);
  r.bob.rotation.y = reacting ? 0.06 * Math.sin(k * Math.PI * 4) * env : 0.022 * Math.sin(t * 0.6 + a.seed * 1.6);
  // Idle: look around a little, with a bias toward the neighbour/camera.
  r.head.rotation.y = reacting
    ? Math.sin(k * Math.PI * 4) * 0.16 * env
    : Math.sin(t * 0.42 + a.seed * 2.3) * 0.19 + a.lookBias * 0.55;
  r.head.rotation.z = reacting
    ? -0.21 * env - 0.15 * Math.abs(Math.sin(k * Math.PI * 6)) * env
    : 0.032 * Math.sin(t * 0.6 + a.seed * 1.2);
  r.head.rotation.x = reacting
    ? 0.12 * Math.sin(k * Math.PI * 8) * env
    : 0.05 * Math.sin(t * 0.5 + a.seed * 1.7);
  r.head.position.y = 1.055 + (reacting ? 0.012 * Math.abs(Math.sin(k * Math.PI * 3)) * env : 0.006 * Math.sin(t * 1.3 + a.seed));
  if (pal > 0 && !reacting) {
    r.head.rotation.z += -0.09 * pal * Math.abs(Math.sin(t * 7.5));
    r.head.position.y += 0.014 * pal * Math.max(0, Math.sin(t * 7.5));
  }
  for (const w of r.flippers) {
    const idle = 0.10 + 0.035 * Math.sin(t * 1.3 + a.seed * 2.8 + w.s);
    // happy applause: quick outward flaps, plus a small happy flutter at idle
    const flap = reacting ? env * (0.88 * Math.pow(Math.abs(Math.sin(k * Math.PI * 10)), 0.7) + 0.22) : 0;
    w.g.rotation.x = w.s * (idle + flap);
    w.g.rotation.z = w.s * (-0.06 + (reacting ? 0.10 * Math.sin(k * Math.PI * 10) * env : 0));
  }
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

function updateBird(a, t, dt, camera, nav) {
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
    // A pecking bird's tiny drift must not push it into another animal (or
    // into a spot reserved for a landing bird): it simply stays put instead.
    if (!nav || !nav.crowdPointFree || nav.crowdPointFree(a, ix, iz, false)) {
      a.x += (ix - a.x) * damp(2.5, dt);
      a.z += (iz - a.z) * damp(2.5, dt);
    }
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

/* ── White goose: patrols the forest edge, chases birds it sees and joins
      any love scene it can spot (hares are chased ONLY while pairT > 0) ── */
const GOOSE_AUTO_VISION = 4.7;   // birds: old forward cone / close all-round
const GOOSE_MANUAL_VISION = 6.2; // birds: click-call search radius
const GOOSE_LOVE_VISION = 18.0;  // mating hares: whole clearing (radius ~8.9 m), 360°
const GOOSE_LOOP = [
  [1.55, -5.45], [0.15, -7.00], [-2.60, -7.15], [-5.30, -5.45], [-7.20, -2.60],
  [-7.60, 0.60], [-6.60, 3.60], [-4.00, 5.90], [-0.80, 7.10], [2.70, 6.70],
  [5.70, 5.20], [7.40, 2.40], [7.90, -0.80], [6.90, -3.90], [4.80, -5.70],
];
// The goose is ~1.1 m long and its body radius is 0.62 m, so static obstacles
// need the same pad — not the hares' 0.28–0.30 m.  With the old 0.28 m pad the
// patrol squeezed past the big rock opposite the door (0.94, 6.20) with only
// ~0.27 m between the obstacle circle and the goose's centre, leaving its
// rear/tail visually pressed against the rock.  Use this pad for settling
// patrol waypoints and for both patrol and chase routing around static props.
const GOOSE_STATIC_PAD = 0.62;
const GOOSE_NAMES = {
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
  const startWp = opts.wpIdx == null ? 1 : opts.wpIdx;
  const g = {
    id: 'goose-1', kind: 'goose', tipName: 'Гусь', acc: 'гуся', vp: 'гусём',
    group: rig.root, rig, seed: opts.seed || 0.42,
    x: opts.x, z: opts.z, yaw: 0, homeX: opts.x, homeZ: opts.z,
    mode: 'patrol', target: null, chasePoint: null,
    alertT: 0, chaseT: 0, honkT: 0, cooldown: 0, senseTimer: 0.95,
    wpIdx: startWp, stuck: 0, walkPhase: 0, wpRescues: 0,
    wpWatchIdx: startWp, wpWatchX: opts.x, wpWatchZ: opts.z, wpWatchT: 0,
    route: null, routeGoal: null, routeIdx: 1, replanT: 0,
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
/* ── Goat on the snowy roof of the camper ───────────────────────────────
   A stocky low-poly ginger-russet goat with a cream beard and blaze and two
   ridged horns that curl up and back.  It is 25% larger than the first lid
   version (scale 1.125), stands on the roof snow near the rear-centre of the
   camper and faces the CAMPFIRE: calm breathing, tail sway and ear flicks; every
   ~7-11.5 s it makes the same three little hops it used to make on the trunk
   lid; once a minute it paws the roof snow with its silver front-right hoof and
   gold currency coins fly out and land in front of the camper; clicking it makes
   its horned head swing threateningly for a moment. */
let _silverHoofGlowTex = null;
// Warm-white star burst used by the silver right-front hoof while it paws out
// coins (same visual language as the glowing star on the decorated fir:
// bright core + long rays + soft golden halo, additive, un-tonemapped).
function getSilverHoofGlowTex() {
  if (_silverHoofGlowTex) return _silverHoofGlowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,252,1)');
  gr.addColorStop(0.12, 'rgba(255,246,214,0.98)');
  gr.addColorStop(0.28, 'rgba(255,218,138,0.68)');
  gr.addColorStop(0.56, 'rgba(255,190,92,0.24)');
  gr.addColorStop(1, 'rgba(255,180,80,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  g.globalCompositeOperation = 'lighter';
  const ray = (angle, len, width, alpha) => {
    g.save(); g.translate(64, 64); g.rotate(angle);
    const lg = g.createLinearGradient(-len, 0, len, 0);
    lg.addColorStop(0, 'rgba(255,240,200,0)');
    lg.addColorStop(0.5, `rgba(255,255,246,${alpha})`);
    lg.addColorStop(1, 'rgba(255,240,200,0)');
    g.fillStyle = lg;
    g.beginPath(); g.moveTo(-len, 0); g.lineTo(0, -width); g.lineTo(len, 0); g.lineTo(0, width); g.closePath(); g.fill();
    g.restore();
  };
  ray(0, 62, 4.6, 0.95); ray(Math.PI / 2, 62, 4.6, 0.95);
  ray(Math.PI / 4, 44, 3.0, 0.66); ray(-Math.PI / 4, 44, 3.0, 0.66);
  g.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const rad = i % 2 ? 10 : 27;
    g.lineTo(64 + Math.cos(a) * rad, 64 + Math.sin(a) * rad);
  }
  g.closePath();
  g.fillStyle = 'rgba(255,255,248,0.98)';
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _silverHoofGlowTex = tex;
  return tex;
}

function buildGoat() {
  const root = new THREE.Group();
  root.name = 'GoatOnRoof';
  const bob = new THREE.Group();
  bob.position.y = 0.50;
  root.add(bob);

  // barrel + chest/rump: red fiery coat, ember saddle, golden-cream belly
  part(bob, GEO.ico, M.goatCoat, -0.01, 0.035, 0, 0.30, 0.185, 0.165);
  part(bob, GEO.ico, M.goatCoat, 0.155, 0.045, 0, 0.185, 0.168, 0.154);
  part(bob, GEO.ico, M.goatCoat, -0.175, 0.045, 0, 0.18, 0.168, 0.148);
  part(bob, GEO.ico, M.goatCoatDark, -0.01, 0.132, 0, 0.225, 0.075, 0.105);
  part(bob, GEO.ico, M.goatCream, 0.025, -0.065, 0, 0.235, 0.095, 0.118, 0, 0, 0, false);
  part(bob, GEO.ico, M.goatCoatDark, 0.19, 0.04, 0, 0.115, 0.14, 0.148); // dark shoulder shawl
  part(bob, GEO.ico, M.goatCream, 0.235, 0.015, 0, 0.085, 0.115, 0.095, 0, 0, -0.2, false); // chest ruff

  // four low-poly legs pivoted at the hips so they can tuck in a jump/stomp
  const legs = [];
  for (const [x, z, front, s] of [[0.19, 0.095, true, 1], [0.19, -0.095, true, -1], [-0.19, 0.095, false, 1], [-0.19, -0.095, false, -1]]) {
    const g = new THREE.Group();
    g.position.set(x, 0.40, z);
    root.add(g);
    part(g, GEO.ico, M.goatCoat, 0, -0.085, 0, 0.072, 0.15, 0.062);
    part(g, GEO.cyl, M.goatLeg, 0, -0.245, 0, 0.044, 0.21, 0.042);
    // right front leg (front === true, s === +1 -> +z = goat's right side) gets
    // the silver hoof; the other three keep the dark horn-coloured hoof.
    part(g, GEO.ico, front && s === 1 ? M.goatHoofSilver : M.goatHoof, 0.012, -0.36, 0, 0.058, 0.042, 0.056)
      .name = front && s === 1 ? 'GoatHoof_RightFront_Silver' : `GoatHoof_${front ? 'Front' : 'Rear'}_${s === 1 ? 'Right' : 'Left'}`;
    legs.push({ g, front, s });
  }
  // Star-like glow for the silver right-front hoof (hidden until it paws out
  // coins; updateGoat drives opacity/scale/emissive/point-light every frame).
  const silverLeg = legs.find((L) => L.front && L.s === 1);
  const hoofGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: getSilverHoofGlowTex(), color: 0xfff1cf, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, toneMapped: false,
  }));
  hoofGlow.name = 'GoatSilverHoofGlow';
  hoofGlow.position.set(0.012, -0.355, 0.05);
  hoofGlow.scale.setScalar(0.02);
  hoofGlow.visible = false;
  hoofGlow.renderOrder = 12;
  silverLeg.g.add(hoofGlow);
  const hoofGlowLight = new THREE.PointLight(0xffe1a4, 0, 2.8, 1.8);
  hoofGlowLight.name = 'GoatSilverHoofLight';
  hoofGlowLight.position.set(0.012, -0.34, 0.11);
  silverLeg.g.add(hoofGlowLight);

  // tail: short upright tuft with a pale tip, wagged with the head-butt
  const tail = new THREE.Group();
  tail.position.set(-0.305, 0.105, 0);
  bob.add(tail);
  part(tail, GEO.ico, M.goatCoat, -0.015, -0.02, 0, 0.05, 0.105, 0.048);
  part(tail, GEO.ico, M.goatCream, -0.025, -0.085, 0, 0.042, 0.055, 0.04, 0, 0, 0, false);

  // head pivot at the top of the neck; all threatening head/horn swings rotate here
  const headPivot = new THREE.Group();
  headPivot.position.set(0.24, 0.16, 0);
  bob.add(headPivot);
  part(headPivot, GEO.ico, M.goatCoat, -0.025, -0.055, 0, 0.105, 0.155, 0.10, 0, 0, 0.28);
  part(headPivot, GEO.ico, M.goatCoat, 0.075, 0.065, 0, 0.14, 0.125, 0.108);
  part(headPivot, GEO.ico, M.goatCoatDark, 0.095, 0.135, 0, 0.085, 0.062, 0.078);
  part(headPivot, GEO.ico, M.goatCream, 0.195, 0.01, 0, 0.098, 0.078, 0.076);
  part(headPivot, GEO.ico, M.goatCream, 0.125, 0.105, 0, 0.052, 0.048, 0.03, 0, 0, 0, false); // blaze
  part(headPivot, GEO.ico, M.goatNose, 0.282, 0.008, 0, 0.034, 0.028, 0.043);
  part(headPivot, GEO.ico, M.goatLeg, 0.235, -0.048, 0, 0.05, 0.026, 0.055, 0, 0, 0.15, false);
  // beard hanging from the chin
  part(headPivot, GEO.cone4, M.goatCream, 0.198, -0.108, 0, 0.052, 0.135, 0.048, 0, 0, Math.PI, true);
  part(headPivot, GEO.ico, M.goatCream, 0.198, -0.055, 0, 0.045, 0.048, 0.042, 0, 0, 0, false);
  // eyes + glints on both sides of the head
  for (const s of [-1, 1]) {
    part(headPivot, GEO.sph, M.eye, 0.145, 0.082, s * 0.089, 0.025, 0.029, 0.021, 0, 0, 0, false);
    part(headPivot, GEO.sph, M.glint, 0.132, 0.094, s * 0.104, 0.008, 0.009, 0.006, 0, 0, 0, false);
  }
  // ears: drooping leaf shapes that flick sideways
  const ears = [];
  for (const s of [-1, 1]) {
    const g = new THREE.Group();
    g.position.set(0.035, 0.09, s * 0.085);
    g.rotation.x = s * 0.42;
    g.rotation.z = -0.18;
    headPivot.add(g);
    part(g, GEO.ico, M.goatCoat, 0.01, 0.005, s * 0.06, 0.044, 0.038, 0.095);
    part(g, GEO.ico, M.goatEar, 0.018, 0.008, s * 0.07, 0.03, 0.026, 0.07, 0, 0, 0, false);
    ears.push({ g, s, restX: s * 0.42, restZ: -0.18 });
  }
  // pair of pale ridged horns curling up and back; butting swings them hard
  for (const s of [-1, 1]) {
    const A = new THREE.Vector3(0.03, 0.135, s * 0.064);
    const B = new THREE.Vector3(0.125, 0.405, s * 0.205);
    const C = new THREE.Vector3(-0.295, 0.155, s * 0.12);
    const N = 7;
    let prev = A.clone();
    for (let i = 1; i <= N; i++) {
      const u = i / N, w = 1 - u;
      const p = new THREE.Vector3(
        w * w * A.x + 2 * w * u * B.x + u * u * C.x,
        w * w * A.y + 2 * w * u * B.y + u * u * C.y,
        w * w * A.z + 2 * w * u * B.z + u * u * C.z,
      );
      const r0 = lerp(0.05, 0.011, (i - 1) / N), r1 = lerp(0.05, 0.011, i / N);
      const dir = new THREE.Vector3().subVectors(p, prev);
      const len = dir.length();
      const mat = i === N ? M.goatHornTip : (i % 2 === 0 ? M.goatHorn : M.goatHornRidge);
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(r1 * 1.06, r0, len * 1.08, 5, 1), mat);
      seg.position.copy(prev).addScaledVector(dir, 0.5);
      seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      seg.castShadow = true;
      seg.receiveShadow = false;
      headPivot.add(seg);
      prev = p;
    }
  }
  return { root, bob, headPivot, legs, tail, ears, silverLeg, hoofGlow, hoofGlowLight };
}

// The decorated New Year fir (must match TREE_POS in winter.js) and the goat's
// stance on the snow blanket of the camper roof.  The goat stands near the
// rear-centre of the roof (x≈-1.00, z≈-0.12), turned to look at the fir; the
// rearward spot keeps it clear of the top action buttons on 1024-wide screens.
const XMAS_TREE = { x: 3.30, z: 0.46 };
// The goat now watches the CAMPFIRE (world 3.15, 2.60) rather than the fir.
const CAMPFIRE = { x: 3.15, z: 2.60 };
const GOAT_ROOF = { x: -1.00, z: -0.12, scale: 1.125, baseYWinter: 2.664, baseYSummer: 2.471 };
const GOAT_FIRE_YAW = Math.atan2(-(CAMPFIRE.z - GOAT_ROOF.z), CAMPFIRE.x - GOAT_ROOF.x);

// Persistent cloven-hoof prints left by the goat in the snow, ONLY on the
// camper roof (the foreground ground trail next to the penguins / camper was
// removed on request).  Coordinates are world x/z.  Prints 1-3 form the short
// trail across the rear roof to the stance; prints 4-7 sit under the four
// hooves; y is the measured CamperSnowRoof surface + a ~4.5 cm decal lift.
// winter.js renders them as dark persistent decals (hidden in summer / when
// the forest is off).
function makeGoatHoofprints(yaw) {
  // footprint convention: local x = lateral, local y = forward (toward fire)
  const heading = Math.atan2(Math.cos(yaw), -Math.sin(yaw));
  // Prints are generated from the goat's CURRENT heading (it faces the
  // campfire): four hoof prints sit exactly under the four hooves plus ONE
  // short trail print just behind the stance.  The outermost pair of trail
  // prints (the two that ran to the rear edge of the snow cushion and looked
  // as if they hung in the air) was removed on request — 5 roof prints total.
  // (y is only a fallback; winter.js ray-casts each decal onto the actual snow.)
  const sc = 1.125, gx = GOAT_ROOF.x, gz = GOAT_ROOF.z;
  const fwd = [Math.cos(yaw), -Math.sin(yaw)];
  const right = [Math.sin(yaw), Math.cos(yaw)];
  const raw = [];
  // one short trail print just behind the goat: [distance back, lateral offset, toe brush]
  // (the far pair at d=0.60 / 0.84 was removed: it reached the rear edge and hovered)
  for (const [d, off, brush] of [[0.36, 0.11, 0.07]]) {
    raw.push({ p: [gx - fwd[0] * d + right[0] * off, gz - fwd[1] * d + right[1] * off], y: 2.66, size: 1.39, alpha: 0.90, brush, place: 'trail' });
  }
  // four planted hooves, in the same order as the leg rig (FR, FL, RR, RL)
  for (const [lx, lz, brush] of [[0.19, 0.095, 0.05], [0.19, -0.095, -0.05], [-0.19, 0.095, 0.03], [-0.19, -0.095, -0.03]]) {
    raw.push({
      p: [gx + (lx * fwd[0] + lz * right[0]) * sc, gz + (lx * fwd[1] + lz * right[1]) * sc],
      y: 2.66, size: 1.46, alpha: 0.94, brush, place: 'hoof',
    });
  }
  return raw.map((r, i) => ({
    id: `goat-print-${i + 1}`, kind: 'goat', shape: 'goat', x: r.p[0], z: r.p[1], y: r.y,
    yaw: heading + r.brush,
    size: r.size, alpha: r.alpha, place: r.place, persistent: true,
  }));
}

function makeGoat(opts = {}) {
  const rig = buildGoat();
  const scale = opts.scale || GOAT_ROOF.scale;
  rig.root.scale.setScalar(scale);
  const seed = opts.seed == null ? 0.58 : opts.seed;
  const rng = rand(seed * 9973 + 17);
  const gx = opts.x == null ? GOAT_ROOF.x : opts.x, gz = opts.z == null ? GOAT_ROOF.z : opts.z;
  // face the campfire: model +x is forward, yaw = atan2(-dz, dx)
  const yaw = opts.yaw == null ? Math.atan2(-(CAMPFIRE.z - gz), CAMPFIRE.x - gx) : opts.yaw;
  // world position under the front-right hoof (model +z = goat's right side):
  // strikes land here and the coins burst out from under this hoof.
  const fx = 0.19 * scale, fz = 0.095 * scale;
  const kick = {
    x: gx + fx * Math.cos(yaw) + fz * Math.sin(yaw),
    z: gz - fx * Math.sin(yaw) + fz * Math.cos(yaw),
  };
  const a = {
    id: opts.id || 'goat-1', kind: 'goat', tipName: 'Коза', group: rig.root, rig,
    homeX: gx, homeZ: gz, x: gx, z: gz, scale, fire: { x: CAMPFIRE.x, z: CAMPFIRE.z }, tree: { x: CAMPFIRE.x, z: CAMPFIRE.z },
    // hoof line: snowy roof cap ≈2.67 m in winter; bare roof ≈2.47 m in summer
    baseY: opts.baseY == null ? GOAT_ROOF.baseYSummer : opts.baseY, yaw, seed, rng: rng,
    buttT: 0, buttDur: 1.10, buttSeed: 0, clickButts: 0, reactCount: 0, buttSource: null,
    headYaw: 0, headPitch: 0.055, y: opts.baseY == null ? GOAT_ROOF.baseYSummer : opts.baseY,
    hitLift: 0.56, hitRadius: 0.52, ringRadius: 0.34,
    hoofprints: makeGoatHoofprints(yaw),
    kick: { x: +kick.x.toFixed(3), z: +kick.z.toFixed(3) },
    coinRoot: new THREE.Group(), coins: [],
    coinDur: GOAT_COIN_DURATION, coinImpacts: GOAT_COIN_IMPACTS.slice(),
    coinPeriod: GOAT_COIN_PERIOD, coinT: 0, coinNext: 0,
    coinWaitT: GOAT_COIN_FIRST_MIN + rng() * GOAT_COIN_FIRST_SPAN,
    coinEvents: 0, coinStrikes: 0, coinTotal: 0, coinSymbols: {}, kickLift: 0,
    // calm periodic hops (same three-hop jump as on the trunk lid)
    jumpT: 0, jumpDur: 1.15, hops: 3, jumpY: 0, autoJumps: 0, jumpWaitT: 2.2 + rng() * 1.6,
  };
  a.coinRoot.name = 'GoatCoins';
  a.y = a.baseY;
  a.group.position.set(a.x, a.baseY, a.z);
  a.group.rotation.y = a.yaw;
  return a;
}

// Clicking the goat briefly makes it swing its horned head threateningly; it
// stays planted on the roof.  Clicking also cancels a coin-pawing burst that
// is still in progress (coins already in the air finish their arc).
function triggerGoatButt(a, source = 'click') {
  if (!a || !a.group || !a.group.visible) return false;
  if (a.coinT > 0) {
    a.coinT = 0;
    a.coinWaitT = a.coinPeriod - a.coinDur;
  }
  if (a.jumpT > 0) {
    // clicking a hopping goat stops the hop and puts its hooves back on the roof
    a.jumpT = 0; a.jumpY = 0; a.y = a.baseY;
    a.group.position.set(a.x, a.baseY, a.z);
    a.jumpWaitT = 6.0 + a.rng() * 3.0;
  }
  a.buttT = a.buttDur;
  a.buttSeed = a.rng() * Math.PI * 2;
  a.buttSource = source;
  a.reactCount += 1;
  if (source === 'click') a.clickButts += 1;
  return true;
}

/* ── Gold currency coins kicked out by the goat's front-right silver hoof ──
   Once a minute (first burst 8-12 s after load, then one burst every 60 s
   measured from burst start) the goat paws the roof snow eight times over
   3.10 seconds with its front-right hoof; the strikes release 1-2 gold coins
   each (1 + 2 + 2 + 2 + 2 + 2 + 2 + 1 = 14, exactly twice the old 7-coin burst
   over twice the old 1.55-second duration).
   Every coin carries a printed currency face on BOTH sides: $ (dollar),
   € (euro), ¥ (Chinese yuan) or ₽ (ruble) — cycling through the four designs.
   Coins arc from under the hoof, land on the open snow in front of the camper
   (screen-visible above the paint dock), lie flat with their symbol readable
   for 30 seconds after touchdown (27.5 s hold + 2.5 s smooth fade), then
   disappear.  Livery-only: no HUD/currency state is changed. */
const GOAT_COIN_PERIOD = 60; // one coin-pawing burst per minute
const GOAT_COIN_FIRST_MIN = 8.0, GOAT_COIN_FIRST_SPAN = 4.0;
const GOAT_COIN_DURATION = 3.10; // twice the original 1.55 s pawing burst
const GOAT_COIN_IMPACTS = [0.24, 0.60, 0.96, 1.32, 1.68, 2.04, 2.40, 2.76]; // eight strikes, 0.36 s apart
const GOAT_COIN_PAYOUT = [1, 2, 2, 2, 2, 2, 2, 1]; // 14 coins per burst (was 7)
const GOAT_COIN_HOLD = 27.5; // seconds lying on the snow before fading starts
const GOAT_COIN_FADE = 2.5;  // smooth fade-out
const GOAT_COIN_LIFETIME = GOAT_COIN_HOLD + GOAT_COIN_FADE; // 30 s after landing
const GOAT_COIN_SYMBOLS = ['$', '€', '¥', '₽'];
const GOAT_COIN_CURRENCY = { '$': 'dollar', '€': 'euro', '¥': 'yuan', '₽': 'ruble' };
let _goatCoinTextures = null;
function getGoatCoinTextures() {
  if (_goatCoinTextures) return _goatCoinTextures;
  const make = (sym) => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const cx = 128, cy = 128;
    // warm struck-gold disc
    let gr = g.createRadialGradient(88, 70, 10, cx, cy, 126);
    gr.addColorStop(0, '#fff6cf'); gr.addColorStop(0.32, '#ffe08a');
    gr.addColorStop(0.68, '#eab84b'); gr.addColorStop(0.9, '#c8922c'); gr.addColorStop(1, '#8e6117');
    g.beginPath(); g.arc(cx, cy, 124, 0, Math.PI * 2); g.fillStyle = gr; g.fill();
    // raised rim
    g.lineWidth = 10; g.strokeStyle = '#9a6a1f';
    g.beginPath(); g.arc(cx, cy, 117, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 3; g.strokeStyle = 'rgba(255,246,210,0.85)';
    g.beginPath(); g.arc(cx, cy, 110, 0, Math.PI * 2); g.stroke();
    // beaded border
    for (let i = 0; i < 28; i++) {
      const a = i / 28 * Math.PI * 2;
      g.beginPath(); g.arc(cx + Math.cos(a) * 98, cy + Math.sin(a) * 98, 2.8, 0, Math.PI * 2);
      g.fillStyle = 'rgba(120,78,20,0.55)'; g.fill();
    }
    // recessed field
    const gr2 = g.createRadialGradient(104, 100, 6, cx, cy, 86);
    gr2.addColorStop(0, '#fff5c8'); gr2.addColorStop(0.6, '#ffe08a'); gr2.addColorStop(1, '#e0ad48');
    g.beginPath(); g.arc(cx, cy, 82, 0, Math.PI * 2); g.fillStyle = gr2; g.fill();
    g.lineWidth = 3; g.strokeStyle = 'rgba(134,88,26,0.6)'; g.stroke();
    // embossed currency glyph, scaled to stay inside the field
    g.font = '900 150px Arial, "Segoe UI Symbol", "DejaVu Sans", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const m = g.measureText(sym), fit = Math.min(1, 138 / Math.max(1, m.width));
    g.save(); g.translate(cx, cy + 5); g.scale(fit, fit);
    g.lineWidth = 10; g.strokeStyle = 'rgba(255,247,214,0.75)'; g.strokeText(sym, 0, 0);
    g.fillStyle = '#4a2a04'; g.fillText(sym, 0, 0);
    g.fillStyle = 'rgba(255,235,175,0.25)'; g.fillText(sym, -1.6, -1.6);
    g.restore();
    // top-left glint
    g.strokeStyle = 'rgba(255,255,245,0.30)'; g.lineWidth = 6;
    g.beginPath(); g.arc(cx, cy, 108, Math.PI * 1.08, Math.PI * 1.42); g.stroke();
    return c;
  };
  _goatCoinTextures = {};
  for (const sym of GOAT_COIN_SYMBOLS) {
    const tex = new THREE.CanvasTexture(make(sym));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    _goatCoinTextures[sym] = tex;
  }
  return _goatCoinTextures;
}
let _goatCoinKit = null;
function goatCoinKit() {
  if (_goatCoinKit) return _goatCoinKit;
  const mk = (color, extra) => new THREE.MeshStandardMaterial({
    color, metalness: 0.72, roughness: 0.30, emissive: 0x5c3a05, emissiveIntensity: 0.32,
    flatShading: true, transparent: true, ...extra,
  });
  const gold = mk(0xf2bf4f);
  const goldRim = mk(0xd9a338, { metalness: 0.78, roughness: 0.28 });
  const face = mk(0xffe193, { metalness: 0.55, roughness: 0.28, emissiveIntensity: 0.34 });
  const outer = new THREE.CylinderGeometry(0.070, 0.070, 0.012, 18, 1);
  const inner = new THREE.CylinderGeometry(0.055, 0.055, 0.026, 16, 1);
  const disc = new THREE.CircleGeometry(0.058, 28);
  _goatCoinKit = { gold, goldRim, face, outer, inner, disc };
  return _goatCoinKit;
}

function spawnGoatCoin(a) {
  const root = a.coinRoot;
  if (!root) return null;
  const K = goatCoinKit(), rng = a.rng;
  const sym = GOAT_COIN_SYMBOLS[a.coinTotal % GOAT_COIN_SYMBOLS.length];
  const tex = getGoatCoinTextures()[sym];
  // per-coin material clones so each coin fades independently after landing
  const gm = K.goldRim.clone(), fm = K.face.clone();
  const fF = new THREE.MeshStandardMaterial({
    map: tex, transparent: true, metalness: 0.42, roughness: 0.36,
    emissive: 0x4a2e06, emissiveIntensity: 0.30, side: THREE.FrontSide,
  });
  const fB = fF.clone();
  const g = new THREE.Group();
  const rim = new THREE.Mesh(K.outer, gm); rim.rotation.x = Math.PI / 2; g.add(rim);
  const core = new THREE.Mesh(K.inner, fm); core.rotation.x = Math.PI / 2; g.add(core);
  // printed currency face on both sides (front +z, back -z)
  const faceF = new THREE.Mesh(K.disc, fF); faceF.position.z = 0.0148; g.add(faceF);
  const faceB = new THREE.Mesh(K.disc, fB); faceB.position.z = -0.0148; faceB.rotation.y = Math.PI; g.add(faceB);
  root.add(g);
  const r1 = rng(), r2 = rng(), r3 = rng(), r4 = rng(), r5 = rng(), r6 = rng();
  // burst from the snow directly under the front-right hoof
  const sx = a.kick.x + (r1 - 0.5) * 0.06;
  const sz = a.kick.z + (r2 - 0.5) * 0.06;
  const sy = a.baseY + 0.035 + r3 * 0.03;
  g.position.set(sx, sy, sz);
  // target: open snow in front of the camper, visible above the paint dock
  const tx = 0.40 + rng() * 1.55, tz = 1.42 + rng() * 0.60;
  const gy = 0.062; // lying flat on the snow
  const T = 1.28 + r4 * 0.30; // flight time
  const G = 6.1;
  const vx = (tx - sx) / T, vz = (tz - sz) / T;
  const vy = (gy - sy + 0.5 * G * T * T) / T;
  const coin = {
    g, mats: [gm, fm, fF, fB], symbol: sym, currency: GOAT_COIN_CURRENCY[sym],
    x: sx, y: sy, z: sz, sx, sy, sz, vx, vy0: vy, vz, gy, G,
    age: 0, T, landed: false, landAge: 0, hold: GOAT_COIN_HOLD, fadeDur: GOAT_COIN_FADE,
    rotY: r5 * Math.PI * 2, spinY: 8.5 + r6 * 6.5, tilt: (rng() - 0.5) * 0.5,
    landedYaw: (rng() - 0.5) * 0.6, scale: 0.92 + rng() * 0.16, tx, tz,
  };
  g.scale.setScalar(coin.scale);
  g.rotation.set(coin.tilt, coin.rotY, 0);
  a.coins.push(coin);
  a.coinTotal += 1;
  a.coinSymbols[sym] = (a.coinSymbols[sym] || 0) + 1;
  return coin;
}

function updateGoatCoins(a, dt) {
  for (let i = a.coins.length - 1; i >= 0; i--) {
    const c = a.coins[i];
    if (!c.landed) {
      c.age += dt;
      // analytic ballistic arc (stable even when a software-WebGL frame runs long)
      const t = Math.min(c.age, c.T);
      c.x = c.sx + c.vx * t;
      c.z = c.sz + c.vz * t;
      c.y = c.sy + c.vy0 * t - 0.5 * c.G * t * t;
      c.g.position.set(c.x, c.y, c.z);
      // tumbling upright coin: spins around its vertical axis, wobbling sideways
      c.g.rotation.set(c.tilt * Math.cos(c.age * 4.2), c.rotY + c.spinY * c.age, c.tilt * Math.sin(c.age * 3.4));
      if (c.age >= c.T) {
        // touch down on the snow exactly at the ballistic target; lie flat with the face up
        c.landed = true; c.landAge = 0;
        c.x = c.tx; c.z = c.tz; c.y = c.gy;
        c.g.position.set(c.x, c.y, c.z);
        // Lie FLAT face-up with the currency glyph readable: YXZ applies the
        // heading around world Y first, then tips the disc face-up.  (Plain
        // XYZ with x=-90 and a yaw rolled the coin on edge, hiding the symbol.)
        c.g.rotation.order = 'YXZ';
        c.g.rotation.set(-Math.PI / 2, c.landedYaw, 0);
      }
    } else {
      c.landAge += dt;
      const op = clamp01(1 - (c.landAge - c.hold) / c.fadeDur);
      for (const m of c.mats) m.opacity = op;
      if (op <= 0) {
        a.coinRoot.remove(c.g);
        for (const m of c.mats) m.dispose();
        a.coins.splice(i, 1);
      }
    }
  }
}

function updateGoat(a, t, dt) {
  if (!a.group.visible) return;
  const r = a.rig;
  if (a.buttT > 0) a.buttT = Math.max(0, a.buttT - dt);
  if (a.jumpT > 0) a.jumpT = Math.max(0, a.jumpT - dt);

  // Coin-pawing scheduler: one burst per minute (60 s between burst starts;
  // the first burst comes 8-12 s after load so visitors get to see it).
  if (a.buttT > 0) {
    if (a.coinT > 0) { a.coinT = 0; a.coinWaitT = a.coinPeriod - a.coinDur; }
  } else if (a.coinT > 0) {
    a.coinT = Math.max(0, a.coinT - dt);
    const el = a.coinDur - a.coinT;
    while (a.coinNext < a.coinImpacts.length && el >= a.coinImpacts[a.coinNext]) {
      a.coinNext += 1;
      a.coinStrikes += 1;
      const n = GOAT_COIN_PAYOUT[a.coinStrikes - 1]; // 1+2+2+2+2+2+2+1 = 14 coins per burst
      for (let j = 0; j < n; j++) spawnGoatCoin(a);
    }
    if (a.coinT <= 0) a.coinWaitT = a.coinPeriod - a.coinDur;
  } else {
    a.coinWaitT -= dt;
    // do not start pawing in the middle of a hop; it begins right after landing
    if (a.coinWaitT <= 0 && a.jumpT <= 0) {
      a.coinT = a.coinDur; a.coinNext = 0; a.coinStrikes = 0; a.coinEvents += 1;
    }
  }
  updateGoatCoins(a, dt);

  // Periodic hops: the same three little hops the goat used to make on the
  // trunk lid, now on the roof; it returns to looking at the fir between hops.
  if (a.buttT <= 0 && a.coinT <= 0 && a.jumpT <= 0) {
    a.jumpWaitT -= dt;
    if (a.jumpWaitT <= 0) {
      a.jumpT = a.jumpDur;
      a.jumpY = 0;
      a.autoJumps += 1;
      a.jumpWaitT = 7.0 + a.rng() * 4.5;
    }
  }

  // Envelope + lift curve of the pawing front-right hoof for the active burst.
  let coinEnv = 0, coinRaise = 0;
  if (a.coinT > 0 && a.buttT <= 0) {
    const el = a.coinDur - a.coinT;
    coinEnv = Math.min(1, el / 0.10) * Math.min(1, (a.coinDur - el) / 0.14);
    for (const tk of a.coinImpacts) {
      let rr = 0;
      if (el >= tk - 0.30 && el < tk - 0.15) rr = (el - (tk - 0.30)) / 0.15;
      else if (el >= tk - 0.15 && el < tk - 0.045) rr = 1;
      else if (el >= tk - 0.045 && el < tk) rr = 1 - (el - (tk - 0.045)) / 0.045;
      else if (el >= tk && el < tk + 0.10) rr = 0.12 * (1 - (el - tk) / 0.10);
      if (rr > coinRaise) coinRaise = rr;
    }
  }
  a.kickLift = coinRaise;

  // Hop curve (three sine arcs, 0.383 s each, 1.15 s total).
  let hop = 0, jumpY = 0, jumpK = 0, jumpFrac = 0;
  if (a.jumpT > 0 && a.buttT <= 0) {
    jumpK = clamp01(1 - a.jumpT / a.jumpDur);
    const cyc = jumpK * (a.hops || 3);
    jumpFrac = cyc % 1;
    hop = Math.sin(Math.PI * jumpFrac);
    jumpY = 0.17 * hop;
  }

  let env = 0, lift = 0;
  let hy = 0, hz = 0.055, bz = 0, bx = 0, by = 0, ty = 0, tz = 0.10;
  if (a.buttT > 0) {
    const k = clamp01(1 - a.buttT / a.buttDur);
    env = Math.min(1, k * 9) * Math.min(1, (1 - k) * 4.5);
    const ph = t * 25 + a.buttSeed;
    // violent side-to-side horn swings with a downward threatening lunge
    hy = Math.sin(ph) * 0.72 * env * (0.72 + 0.28 * Math.sin(ph * 0.47));
    hz = (0.055 - 0.34 * env) + Math.sin(ph * 0.82 + 0.6) * 0.20 * env;
    bz = (-0.045 + 0.10 * Math.sin(ph * 0.72 + 1.1)) * env;
    by = -0.015 * env + 0.012 * Math.sin(ph * 0.9) * env;
    bx = 0.04 * Math.sin(ph * 0.5 + 0.4) * env;
    ty = Math.sin(ph * 1.8) * 0.55 * env;
    tz = 0.10 + 0.30 * env;
    lift = Math.max(0, Math.sin(ph * 1.0)) * env;
  } else if (a.jumpT > 0) {
    // same hop body/head/tail language as the trunk-lid goat
    hy = Math.sin(jumpK * Math.PI * 2) * 0.12;
    hz = 0.03 + 0.16 * hop;
    bx = 0.10 * Math.sin(Math.PI * 2 * jumpFrac) * hop;
    bz = 0.10 * Math.cos(Math.PI * 2 * jumpFrac) * hop;
    by = 0.012 * hop;
    ty = Math.sin(jumpK * Math.PI * 8) * 0.45 * hop;
    tz = 0.14 + 0.35 * hop;
    for (const L of r.legs) {
      L.g.rotation.z = (L.front ? -1 : 1) * 0.62 * hop;
      L.g.rotation.x = (L.s > 0 ? -1 : 1) * 0.08 * hop;
    }
  } else {
    // calm stance, gazing at the decorated fir: breathing, soft head sway,
    // occasional ear flicks and a slow tail wag; feet stay planted on the roof,
    // except the front-right hoof during a coin-pawing burst.
    const idle = t * 1.15 + a.seed * 1.7;
    hy = Math.sin(idle) * 0.055 - 0.11 * coinEnv;
    hz = 0.055 + Math.sin(idle * 0.73 + 0.4) * 0.025 + 0.075 * coinEnv;
    bz = 0.008 * Math.sin(t * 0.55 + a.seed) - 0.028 * coinEnv;
    bx = 0.016 * coinEnv;
    by = 0.006 * Math.sin(idle * 0.85) - 0.008 * coinEnv;
    ty = Math.sin(t * 1.55 + a.seed) * 0.22 + 0.24 * coinEnv;
    tz = 0.10 + 0.10 * Math.sin(t * 1.05) + 0.05 * coinEnv;
    for (const L of r.legs) { L.g.rotation.z = 0; L.g.rotation.x = 0; }
  }
  if (a.buttT > 0) {
    for (const L of r.legs) {
      if (L.front) L.g.rotation.z = -0.38 * lift * (L.s > 0 ? 1 : -0.55) + 0.012 * Math.sin(t * 19 + L.s) * env;
      else L.g.rotation.z = 0.05 * Math.sin(t * 17 + L.s) * env;
      L.g.rotation.x = 0;
    }
  } else if (a.jumpT > 0) {
    // leg tuck is applied in the hop branch above
  } else if (coinRaise > 0 || coinEnv > 0) {
    // ONLY the front-right hoof (front leg, s = +1) paws the roof snow
    for (const L of r.legs) {
      if (L.front && L.s > 0) {
        L.g.rotation.z = 0.72 * coinRaise;
        L.g.rotation.x = -0.22 * coinRaise;
      }
    }
  }

  // Silver right-front hoof: while it is busy pawing coins out, it ignites
  // like the star on the fir tree — the metal itself goes emissive and a
  // star-burst sprite + warm point light pulse with every strike.  At rest
  // (and during hops / horn butts) the glow is completely off.
  {
    const burst = (a.coinT > 0 && a.buttT <= 0) ? coinEnv : 0;
    const glowK = clamp01(burst * (0.78 + 0.42 * coinRaise));
    const flick = 0.86 + 0.14 * Math.sin(t * 19.0) * Math.sin(t * 7.3 + 0.6);
    M.goatHoofSilver.emissiveIntensity = glowK * (2.2 + 1.3 * coinRaise) * flick;
    if (r.hoofGlow) {
      r.hoofGlow.visible = glowK > 0.012;
      r.hoofGlow.material.opacity = glowK * 0.98 * flick;
      r.hoofGlow.scale.setScalar(glowK > 0.012 ? 0.30 + 0.18 * coinRaise + 0.03 * Math.sin(t * 23.0) : 0.02);
    }
    if (r.hoofGlowLight) r.hoofGlowLight.intensity = glowK * (2.6 + 1.8 * coinRaise) * flick;
    a.hoofGlowK = glowK;
  }
  const kd = damp(22, dt);
  a.headYaw += (hy - a.headYaw) * kd;
  a.headPitch += (hz - a.headPitch) * kd;
  r.headPivot.rotation.y = a.headYaw;
  r.headPivot.rotation.z = a.headPitch;
  r.bob.rotation.z = bz; r.bob.rotation.x = bx;
  r.bob.rotation.y = 0.012 * Math.sin(t * 0.5 + a.seed) * (a.buttT > 0 || a.jumpT > 0 ? 0 : 1);
  r.bob.position.y = 0.50 + by;
  r.tail.rotation.x = ty; r.tail.rotation.z = tz;
  for (const e of r.ears) {
    const flick = Math.pow(Math.max(0, Math.sin(t * 0.85 + a.seed * 2 + e.s * 1.9)), 14);
    e.g.rotation.x = e.restX + (a.buttT > 0 ? 0.34 * env : a.jumpT > 0 ? -0.35 * hop : 0.05 * Math.sin(t * 2.2 + a.seed * 2 + e.s) + 0.26 * flick);
    e.g.rotation.z = e.restZ + (a.buttT > 0 ? -0.35 * env : 0.04 * Math.sin(t * 1.4 + e.s) + 0.09 * flick);
  }
  a.jumpY = jumpY;
  a.y = a.baseY + jumpY;
  a.group.position.set(a.x, a.y, a.z);
  a.group.rotation.y = a.yaw + (a.buttT > 0 ? 0.05 * env * Math.sin(t * 25 + a.buttSeed * 0.5) : 0);
}


/* ── HEDGEHOG: a summer-only little dweller under the camper ─────────────
   Requested for the summer scene: «ёжик, копошащийся под прицепом и иногда
   высовывающий свою мордочку (с разных сторон) из-под него и принюхиваясь».
   A low-poly ginger-brown hedgehog with a spiny dome lives underneath the
   caravan (ground clearance ≈0.33 m, body top ≈0.30 m incl. spines).  It
   scuttles between four under-body spots, then pokes its whole head + snout
   out from under one flank (right-front, left-rear, right-rear, left-front),
   lifts its nose and sniffs (nose bobs up/down, head scans left/right, ears
   and front paws twitch), retreats and scurries to another side.  Portals use
   world coordinates shared by both models: body sides z=+0.8725 (right/door
   flank in the web scene) and z=-1.1275 (left flank); the wheel arch spans
   x≈-1.04…-0.37, so portals at x=+0.34 (in front of the wheel) and x=-1.56
   (behind it) are clear of both wheels on WOLF and GROSS.  Hidden in winter
   (no hedgehog on the snow), shown/reset by setWinter(false). */
const HEDGE_EDGE_R = 0.8725, HEDGE_EDGE_L = -1.1275;
const HEDGE_PEEK_INSET = 0.16; // body centre inside the flank when peeking
const HEDGE_PORTALS = [
  { key: 'right-front', x: 0.34, side: 1 },   // home-camera side, in front of the wheel
  { key: 'left-rear', x: -1.56, side: -1 },   // opposite flank, behind the wheel
  { key: 'right-rear', x: -1.56, side: 1 },   // right flank, behind the wheel
  { key: 'left-front', x: 0.34, side: -1 },   // left flank, in front of the wheel
];
const HEDGE_START = { x: 0.20, z: 0.40 };
const HEDGE_FIRST_DELAY = 0.35;
const HEDGE_PEEK_DUR = [4.2, 4.0, 4.4, 3.9];
const HEDGE_IDLE_DELAY = [0.55, 0.8, 0.6, 0.9];
const HEDGE_CURL_DUR = 4.55, HEDGE_CURL_IN = 0.34, HEDGE_CURL_HOLD = 4.15, HEDGE_CURL_OUT = 0.40;
const HEDGE_CURL_OUTSHIFT = 0.34; // rolls out from under the flank while curling
const HEDGE_UP = new THREE.Vector3(0, 1, 0);

function buildHedgehog() {
  const root = new THREE.Group();
  root.name = 'Hedgehog';
  const bob = new THREE.Group();
  root.add(bob);
  // Normal body / mantle live in `core` so they can shrink & tuck away when
  // the hedgehog curls up; head and paws stay separate for tucking too.
  const core = new THREE.Group();
  core.name = 'HedgehogCore';
  bob.add(core);
  // stocky dome body (local +x = nose direction, +y = up)
  part(core, GEO.ico, M.hedgehogCoat, 0, 0.128, 0, 0.185, 0.104, 0.138);
  part(core, GEO.ico, M.hedgehogBelly, 0.012, 0.083, 0, 0.160, 0.072, 0.115, 0, 0, 0, false);
  part(core, GEO.ico, M.hedgehogCoatDark, -0.105, 0.155, 0, 0.125, 0.098, 0.120);
  const tail = part(core, GEO.ico, M.hedgehogCoatDark, -0.205, 0.105, 0, 0.044, 0.036, 0.048);

  // Spiny mantle: little five-sided cones over the upper/back dome, swept
  // backwards, in three alternating warm-brown tones.  The front/lower face
  // sector is left open so the head can poke out; every spike casts a shadow.
  const spGeo = new THREE.ConeGeometry(1, 1, 5, 1);
  const srng = rand(0x51a7);
  const rings = [[-8, 14], [8, 16], [24, 16], [40, 15], [56, 12], [71, 8], [83, 4]];
  rings.forEach(([latDeg, count], ri) => {
    const lat = latDeg * Math.PI / 180;
    for (let i = 0; i < count; i++) {
      const lon = (i + (ri % 2) * 0.5) / count * Math.PI * 2;
      const nx = Math.cos(lat) * Math.cos(lon), nz = Math.cos(lat) * Math.sin(lon), ny = Math.sin(lat);
      if (nx > 0.52 && latDeg < 44) continue;          // face opening
      if (latDeg < 8 && nx > 0.05) continue;           // cheeks/chin stay soft
      const px = 0.192 * nx, py = 0.140 + 0.112 * ny, pz = 0.145 * nz;
      const dir = new THREE.Vector3(nx / 0.192 - 0.30, ny / 0.112 * 0.72 + 0.10, nz / 0.145).normalize();
      const len = 0.060 + srng() * 0.032, rad = 0.020 + srng() * 0.008;
      const spike = new THREE.Mesh(spGeo, M.hedgehogSpine[(ri + i) % 3]);
      spike.position.set(px + dir.x * len * 0.42, py + dir.y * len * 0.42, pz + dir.z * len * 0.42);
      spike.scale.set(rad, len, rad);
      spike.quaternion.setFromUnitVectors(HEDGE_UP, dir);
      spike.castShadow = true; spike.receiveShadow = false;
      core.add(spike);
    }
  });

  // Head group (position/rotation animated for rooting, peeking & sniffing).
  const head = new THREE.Group();
  head.position.set(0.160, 0.125, 0);
  bob.add(head);
  part(head, GEO.ico, M.hedgehogFace, -0.002, 0.012, 0, 0.080, 0.078, 0.082);
  part(head, GEO.ico, M.hedgehogBelly, 0.012, -0.030, 0, 0.060, 0.044, 0.060, 0, 0, 0, false);
  // little rounded ears (outer + inner)
  const earL = part(head, GEO.ico, M.hedgehogEar, -0.004, 0.088, 0.063, 0.032, 0.039, 0.022, 0, 0.25, 0.2);
  const earR = part(head, GEO.ico, M.hedgehogEar, -0.004, 0.088, -0.063, 0.032, 0.039, 0.022, 0, -0.25, 0.2);
  part(head, GEO.ico, M.hedgehogEarInner, 0.010, 0.088, 0.068, 0.018, 0.023, 0.011, 0, 0.25, 0.2, false);
  part(head, GEO.ico, M.hedgehogEarInner, 0.010, 0.088, -0.068, 0.018, 0.023, 0.011, 0, -0.25, 0.2, false);
  earL.userData.baseS = earL.scale.clone(); earR.userData.baseS = earR.scale.clone();
  // shiny black eyes with a tiny warm glint
  part(head, GEO.ico, M.hedgehogEye, 0.048, 0.043, 0.061, 0.017, 0.018, 0.015);
  part(head, GEO.ico, M.hedgehogEye, 0.048, 0.043, -0.061, 0.017, 0.018, 0.015);
  part(head, GEO.ico, M.glint, 0.054, 0.050, 0.066, 0.0055, 0.0055, 0.0055, 0, 0, 0, false);
  part(head, GEO.ico, M.glint, 0.054, 0.050, -0.066, 0.0055, 0.0055, 0.0055, 0, 0, 0, false);
  // soft cheeks
  part(head, GEO.ico, M.hedgehogMuzzle, 0.038, -0.024, 0.043, 0.043, 0.038, 0.030, 0, 0, 0, false);
  part(head, GEO.ico, M.hedgehogMuzzle, 0.038, -0.024, -0.043, 0.043, 0.038, 0.030, 0, 0, 0, false);
  // snout subgroup: tapered mobile muzzle + dark wet-looking nose button
  const snout = new THREE.Group();
  snout.position.set(0.040, -0.008, 0);
  head.add(snout);
  part(snout, GEO.cone6, M.hedgehogMuzzle, 0.052, 0.0, 0, 0.056, 0.145, 0.060, 0, 0, -Math.PI / 2);
  const nose = part(snout, GEO.ico, M.hedgehogNose, 0.128, 0.004, 0, 0.027, 0.024, 0.030);
  // four tiny paws (front pair = positive local x; animated on scurry/peek)
  const paws = [];
  for (const [px, pz] of [[0.105, 0.074], [0.105, -0.074], [-0.105, 0.074], [-0.105, -0.074]]) {
    const p = part(bob, GEO.ico, M.hedgehogPaw, px, 0.026, pz, 0.040, 0.026, 0.030);
    p.userData.baseX = px; p.userData.baseZ = pz; p.userData.baseS = p.scale.clone();
    paws.push(p);
  }
  // ── Curled ball form: a full 360° spiny sphere (hidden until clicked). ──
  // On click the normal dome/head/paws tuck inside while this radial mantle
  // grows from the ground into a tight spiky ball; it rocks in place for ~2 s,
  // then uncurls and scuttles back under the camper.
  const ball = new THREE.Group();
  ball.name = 'HedgehogBall';
  ball.visible = false;
  ball.scale.setScalar(0.0001);
  bob.add(ball);
  part(ball, GEO.ico, M.hedgehogCoatDark, 0, 0, 0, 0.165, 0.150, 0.160, 0, 0, 0, true);
  const brng = rand(0xba11);
  const ballRings = [[-28, 9], [-10, 12], [8, 14], [26, 14], [44, 12], [60, 10], [74, 7], [86, 3]];
  ballRings.forEach(([latDeg, count], ri) => {
    const lat = latDeg * Math.PI / 180;
    for (let i = 0; i < count; i++) {
      const lon = (i + (ri % 2) * 0.5) / count * Math.PI * 2;
      const nx = Math.cos(lat) * Math.cos(lon), nz = Math.cos(lat) * Math.sin(lon), ny = Math.sin(lat);
      const pos = new THREE.Vector3(0.165 * nx, 0.150 * ny, 0.160 * nz);
      const dir = new THREE.Vector3(nx / 0.165, ny / 0.150, nz / 0.160).normalize();
      const len = 0.065 + brng() * 0.022, rad = 0.022 + brng() * 0.007;
      const spike = new THREE.Mesh(spGeo, M.hedgehogSpine[(ri + i) % 3]);
      spike.position.copy(pos).addScaledVector(dir, len * 0.42);
      spike.scale.set(rad, len, rad);
      spike.quaternion.setFromUnitVectors(HEDGE_UP, dir);
      spike.castShadow = true; spike.receiveShadow = false;
      ball.add(spike);
    }
  });
  return { root, bob, core, ball, head, snout, nose, earL, earR, paws, tail };
}

function hedgehogPose(a, t) {
  const r = a.rig, peek = a.peek, walking = a.phase === 'scurry';
  const curl = a.curlK || 0, open = 1 - curl;
  const react = a.reactT > 0 ? Math.min(1, a.reactT / 0.4) : 0;
  const sniff = Math.sin(t * 8.2 + 0.4) + 0.45 * Math.sin(t * 16.7);
  // scurry: quick little waddle & body bob; idle/root: gentle breathing.
  // All normal wiggle fades as the animal curls tight into its ball.
  r.bob.position.y = (walking ? 0.008 * Math.abs(Math.sin(t * 26)) : 0.004 + 0.003 * Math.sin(t * 4.2 + a.seed)) * open;
  r.bob.rotation.z = (walking ? 0.028 * Math.sin(t * 26) : 0.012 * Math.sin(t * 4.2 + 0.5)) * open;
  r.bob.rotation.x = (walking ? 0.022 * Math.sin(t * 13) : 0.0) * open;
  // head: under the camper it roots low and sniffs; at a portal it stretches
  // forward and up, scans left/right and bobs its nose as if smelling the air.
  // When curling it dives back/down into the body (nose tucked under).
  const rootLow = a.phase === 'idle' ? (-0.26 + 0.07 * Math.sin(t * 3.1 + a.seed * 2)) : (walking ? -0.10 : 0);
  const hx = 0.160 + peek * (0.076 + 0.016 * Math.sin(t * 7.3) + 0.042 * react * Math.sin(t * 19));
  const hy = 0.125 + peek * (0.068 + 0.012 * Math.sin(t * 9.6)) - (1 - peek) * 0.012;
  const hz = peek * (0.010 * Math.sin(t * 4.4)) + (1 - peek) * (walking ? 0.020 * Math.sin(t * 13) : 0.030 * Math.sin(t * 2.1));
  const hyaw = peek * (0.24 * Math.sin(t * 2.6 + 0.5) + 0.10 * Math.sin(t * 7.6)) + (1 - peek) * (walking ? 0.12 * Math.sin(t * 6.3) : 0.24 * Math.sin(t * 1.9 + 0.8));
  const hroll = (1 - peek) * rootLow + peek * (0.045 + 0.155 * sniff + 0.16 * react * Math.sin(t * 22));
  const hpitch = peek * (0.050 * Math.sin(t * 5.1)) + (1 - peek) * 0.040 * Math.sin(t * 3.7);
  r.head.position.set(lerp(hx, 0.030, curl), lerp(hy, 0.086, curl), lerp(hz, 0.0, curl));
  r.head.rotation.y = hyaw * open;
  r.head.rotation.z = lerp(hroll, -1.18, curl);
  r.head.rotation.x = lerp(hpitch, 0.08, curl);
  r.head.scale.setScalar(1 - 0.58 * curl);
  r.snout.position.x = 0.040 - 0.028 * curl;
  r.snout.rotation.y = (peek * (0.105 * Math.sin(t * 12.1)) + 0.040 * Math.sin(t * 4.5)) * open;
  r.snout.rotation.z = lerp(peek * (0.085 * Math.sin(t * 10.3 + 0.8)), 0.95, curl);
  r.snout.scale.setScalar(1 - 0.42 * curl);
  const nk = 1 + peek * 0.10 * Math.sin(t * 14.5) * open + react * 0.08 * Math.sin(t * 24) * open;
  r.nose.scale.set(0.027 * nk, 0.024 * nk, 0.030 * nk);
  r.earL.rotation.x = (0.24 * Math.sin(t * 7.9) + react * 0.25 * Math.sin(t * 21)) * open;
  r.earR.rotation.x = (0.24 * Math.sin(t * 7.9 + 0.7) - react * 0.25 * Math.sin(t * 21)) * open;
  r.earL.scale.copy(r.earL.userData.baseS).multiplyScalar(1 - 0.66 * curl);
  r.earR.scale.copy(r.earR.userData.baseS).multiplyScalar(1 - 0.66 * curl);
  // normal dome/spines shrink & sink inside the growing ball
  r.core.scale.setScalar(1 - 0.44 * curl);
  r.core.position.y = -0.012 * curl;
  for (let i = 0; i < r.paws.length; i++) {
    const p = r.paws[i], bx = p.userData.baseX, bz = p.userData.baseZ;
    const front = bx > 0, side = bz > 0 ? 1 : -1;
    let px, py, pz;
    if (walking) {
      const ph = t * 26 + (front ? 0 : Math.PI) + (side > 0 ? 0 : Math.PI);
      px = bx + 0.020 * Math.sin(ph); py = 0.026 + 0.013 * Math.max(0, Math.sin(ph)); pz = bz;
    } else if (peek > 0.05 && front) {
      const ph = t * 9.5 + (side > 0 ? 0 : Math.PI);
      px = bx + 0.016 * peek + 0.007 * Math.sin(t * 7 + side); py = 0.026 + 0.010 * peek * Math.max(0, Math.sin(ph)); pz = bz + 0.010 * peek * side;
    } else {
      px = bx; py = 0.026 + 0.002 * Math.sin(t * 4 + i); pz = bz;
    }
    // tucked tight against the belly (hidden inside the spiny ball)
    p.position.set(lerp(px, bx * 0.30 + 0.010, curl), lerp(py, 0.062, curl), lerp(pz, bz * 0.26, curl));
    p.scale.copy(p.userData.baseS).multiplyScalar(1 - 0.68 * curl);
  }
  r.tail.rotation.y = (0.30 * Math.sin(t * 6) + 0.20 * react * Math.sin(t * 18)) * open;
  // the curled ball: grows from the floor, rocks gently in place, shrinks away
  // while the head/paws pop back out for the retreat under the camper.
  const sf = curl * 1.04;
  if (sf > 0.002) {
    const ct = a.curlT || 0;
    const env = Math.sin(Math.PI * clamp01(ct / HEDGE_CURL_DUR));
    r.ball.visible = true;
    r.ball.scale.setScalar(sf);
    r.ball.position.set(0, 0.155 * sf + 0.004 * Math.abs(Math.sin(ct * 8.5)) * curl, 0);
    r.ball.rotation.z = 0.20 * Math.sin(ct * 6.6) * env;
    r.ball.rotation.x = 0.055 * Math.sin(ct * 9.4) * env;
  } else {
    r.ball.visible = false;
    r.ball.scale.setScalar(0.0001);
    r.ball.position.set(0, 0, 0);
    r.ball.rotation.set(0, 0, 0);
  }
}

function makeHedgehog(opts = {}) {
  const rig = buildHedgehog();
  const a = {
    id: 'hedgehog-1', kind: 'hedgehog', tipName: 'Ёжик', group: rig.root, rig,
    seed: 0.37, x: HEDGE_START.x, z: HEDGE_START.z, yaw: 0,
    homeX: HEDGE_START.x, homeZ: HEDGE_START.z,
    phase: 'idle', phaseT: HEDGE_FIRST_DELAY, portalIdx: -1, portal: null, portalKey: null,
    targetX: 0, targetZ: 0, targetYaw: 0, scurrySpeed: 0.62,
    peek: 0, peekAmt: 0, sniffT: 0, sniffCycles: 0, sniffsTotal: 0, curlT: 0, curlK: 0, peeks: 0, peeksByPortal: {},
    hitLift: 0.14, hitRadius: 0.25, ringRadius: 0.30,
    hitX: HEDGE_START.x + 0.30, hitY: 0.145, hitZ: HEDGE_START.z,
    reactT: 0, reactDur: 1.05, reactCount: 0, visible: false,
  };
  a.group.position.set(a.x, 0, a.z);
  a.group.rotation.y = 0;
  a.group.visible = false;
  hedgehogPose(a, 0);
  return a;
}

function resetHedgehog(a, visible) {
  a.x = HEDGE_START.x; a.z = HEDGE_START.z; a.yaw = 0;
  a.phase = 'idle'; a.phaseT = HEDGE_FIRST_DELAY; a.portalIdx = -1; a.portal = null; a.portalKey = null;
  a.targetX = 0; a.targetZ = 0; a.targetYaw = 0;
  a.peek = 0; a.peekAmt = 0; a.sniffT = 0; a.sniffCycles = 0; a.sniffsTotal = 0; a.curlT = 0; a.curlK = 0; a.peeks = 0; a.peeksByPortal = {};
  a.reactT = 0; a.reactCount = 0;
  a.visible = !!visible;
  a.group.visible = !!visible;
  a.group.position.set(a.x, 0, a.z);
  a.group.rotation.y = 0;
  const fwdX = 1, fwdZ = 0;
  a.hitX = a.x + fwdX * 0.30; a.hitY = 0.145; a.hitZ = a.z + fwdZ * 0.30;
  hedgehogPose(a, 0);
}

function updateHedgehog(a, t, dt) {
  if (!a.visible) return;
  if (a.phase !== 'curl') a.curlK = 0;
  if (a.phase === 'idle') {
    a.phaseT -= dt;
    a.peek = Math.max(0, a.peek - dt * 5);
    if (a.phaseT <= 0) {
      // cycle right-front → left-rear → right-rear → left-front: each peek
      // comes from another side and another place under the camper
      a.portalIdx = (a.portalIdx + 1) % HEDGE_PORTALS.length;
      const p = HEDGE_PORTALS[a.portalIdx];
      a.portal = p; a.portalKey = p.key;
      a.targetX = p.x;
      a.targetZ = p.side > 0 ? HEDGE_EDGE_R - HEDGE_PEEK_INSET : HEDGE_EDGE_L + HEDGE_PEEK_INSET;
      a.targetYaw = p.side > 0 ? -Math.PI / 2 : Math.PI / 2; // nose faces out of that flank
      a.phase = 'scurry'; a.phaseT = 0;
    }
  } else if (a.phase === 'scurry') {
    a.phaseT += dt;
    a.peek = 0;
    const dx = a.targetX - a.x, dz = a.targetZ - a.z, d = Math.hypot(dx, dz);
    const step = a.scurrySpeed * dt;
    if (d <= step + 0.006) {
      a.x = a.targetX; a.z = a.targetZ; a.yaw = a.targetYaw;
      a.phase = 'peek'; a.phaseT = 0; a.peek = 0; a.sniffT = 0; a.sniffCycles = 0; a.peeks += 1;
      a.peeksByPortal[a.portal.key] = (a.peeksByPortal[a.portal.key] || 0) + 1;
    } else {
      a.x += dx / d * step; a.z += dz / d * step;
      a.yaw = lerpAngle(a.yaw, Math.atan2(-dz, dx), damp(12, dt));
    }
  } else if (a.phase === 'peek') {
    a.phaseT += dt;
    const dur = HEDGE_PEEK_DUR[a.portalIdx] || 4.0;
    a.peek = smooth(clamp01(a.phaseT / 0.42));
    a.sniffT += dt;
    const cyc = Math.floor(a.sniffT / 0.55); // one sniff cycle ≈0.55 s
    if (cyc > a.sniffCycles) { a.sniffsTotal += cyc - a.sniffCycles; a.sniffCycles = cyc; }
    if (a.phaseT >= dur) { a.phase = 'retreat'; a.phaseT = 0; }
  } else if (a.phase === 'curl') {
    // Clicked: tuck into the spiky ball (rolls a little way out from under
    // the flank), stay curled & rock gently, then uncurl for the retreat.
    a.phaseT += dt; a.curlT += dt; a.peek = 1; a.sniffT = 0;
    const kIn = smooth(clamp01(a.curlT / HEDGE_CURL_IN));
    const kOut = 1 - smooth(clamp01((a.curlT - HEDGE_CURL_HOLD) / HEDGE_CURL_OUT));
    a.curlK = kIn * kOut;
    if (a.curlT >= HEDGE_CURL_DUR) { a.curlK = 0; a.phase = 'retreat'; a.phaseT = 0; }
  } else { // retreat
    a.phaseT += dt;
    a.peek = 1 - smooth(clamp01(a.phaseT / 0.36));
    if (a.phaseT >= 0.36) { a.peek = 0; a.phase = 'idle'; a.phaseT = HEDGE_IDLE_DELAY[a.portalIdx] || 0.7; }
  }
  const fwdX = Math.cos(a.yaw), fwdZ = -Math.sin(a.yaw);
  const outShift = HEDGE_CURL_OUTSHIFT * a.curlK;
  a.group.position.set(a.x + fwdX * outShift, 0, a.z + fwdZ * outShift);
  a.group.rotation.y = a.yaw;
  a.peekAmt = a.peek;
  const reach = (0.30 + 0.07 * a.peek) * (1 - a.curlK) + HEDGE_CURL_OUTSHIFT * a.curlK;
  a.hitX = a.x + fwdX * reach;
  a.hitY = 0.145 + 0.06 * a.peek * (1 - a.curlK) + 0.065 * a.curlK;
  a.hitZ = a.z + fwdZ * reach;
  hedgehogPose(a, t);
}

export function createFauna({ scene, camera, canvas, isActive, onPick, onEvent, obstacles = [], tipEl, tipNameEl }) {
  const group = new THREE.Group();
  group.name = 'ForestFauna';
  scene.add(group);

  const animals = [];
  let autoSense = true;

  // ── Living bodies are obstacles too ────────────────────────────────────
  // The static navigation grid knows the camper, rocks, trees, bushes and
  // snowdrifts, but animals used to ignore each other and could walk straight
  // through one another.  Every ground animal now carries a body radius and
  // is treated as a moving obstacle by each swept step.
  // CROWD_BUFFER is a little air on top of the touching distance.  Flying
  // birds are excluded in the air, but their landing place is reserved from
  // take-off until touchdown so nobody can be sitting there.
  const GROUND_BODY_RADIUS = { hare: 0.28, goose: 0.62, birds: 0.16, penguin: 0.32 };
  const CROWD_BUFFER = 0.10;

  function crowdObstacles(self) {
    const out = [];
    for (const a of animals) {
      if (a === self) continue;
      if (a.kind === 'birds') {
        if (a.flyT > 0) {
          if (Number.isFinite(a.landX) && Number.isFinite(a.landZ)) {
            out.push({ kind: 'birds', x: a.landX, z: a.landZ, ref: a, virtual: 'landing' });
          }
        } else out.push(a);
      } else if (a.kind === 'hare' || a.kind === 'goose' || a.kind === 'penguin') {
        out.push(a);
      }
    }
    for (const a of animals) {
      if (a === self || a.kind !== 'hare') continue;
      // Reserve a clicking hare's landing point and the mount's exit point
      // while a pair is busy, so a third animal cannot wander into them.
      if (a.reactT > 0 && a.jumpTo) out.push({ kind: 'hare', x: a.jumpTo.x, z: a.jumpTo.z, ref: a, virtual: 'hop' });
      if (a.pairT > 0 && a.pairRole === 'mount' && Number.isFinite(a.pairExitX)) {
        out.push({ kind: 'hare', x: a.pairExitX, z: a.pairExitZ, ref: a, virtual: 'exit' });
      }
    }
    return out;
  }

  // Touching distance between two bodies, plus the soft buffer (unless only
  // the hard, never-cross body distance is requested).  A mating pair is the
  // only pair allowed to overlap; a goose pursuing its current target may
  // close the extra buffer but still never its body distance.
  function crowdGap(self, other, hard = false) {
    if (!self || !other || other === self) return 0;
    const rs = GROUND_BODY_RADIUS[self.kind] || 0;
    const ro = GROUND_BODY_RADIUS[other.kind] || 0;
    if (!rs || !ro) return 0;
    const ref = other.ref || null;
    const partner = (ref && self.pairT > 0 && self.pairWith === ref)
      || (other.pairT > 0 && other.pairWith === self);
    if (partner) return 0;
    const chasing = (self.kind === 'goose' && self.mode === 'chase'
        && self.target && self.target === (ref || other))
      || (other.kind === 'goose' && other.mode === 'chase' && other.target === self);
    return rs + ro + ((hard || chasing) ? 0 : CROWD_BUFFER);
  }

  function segDist2(px, pz, ax, az, bx, bz) {
    const abx = bx - ax, abz = bz - az;
    const l2 = abx * abx + abz * abz;
    const t = l2 > 1e-12 ? Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / l2)) : 0;
    const dx = px - (ax + abx * t), dz = pz - (az + abz * t);
    return dx * dx + dz * dz;
  }

  function crowdBlocker(self, ax, az, bx, bz, hard = false, ignoreRefs = null) {
    for (const o of crowdObstacles(self)) {
      if (ignoreRefs && ignoreRefs.includes(o.ref)) continue;
      const gap = crowdGap(self, o, hard);
      if (gap <= 0) continue;
      if (segDist2(o.x, o.z, ax, az, bx, bz) < gap * gap - 1e-7) return o;
    }
    return null;
  }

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
    // Dynamic-crowd predicates layered on top of the static `safe` map.
    crowdPointFree(self, x, z, hard = false, ignoreRefs = null) {
      return !crowdBlocker(self, x, z, x, z, hard, ignoreRefs);
    },
    crowdSegmentClear(self, ax, az, bx, bz, hard = false, ignoreRefs = null) {
      return !crowdBlocker(self, ax, az, bx, bz, hard, ignoreRefs);
    },
    // A click-hop is a short straight leap: its landing point and the whole
    // chord must be free of other animals.  If the hare already starts inside
    // a soft buffer (e.g. an externally placed test animal), fall back to the
    // hard, non-overlapping clearance instead of refusing every hop.
    hopClear(self, x, z) {
      if (this.crowdPointFree(self, x, z, false)
          && this.crowdSegmentClear(self, self.x, self.z, x, z, false)) return true;
      const startedInsideSoft = !this.crowdPointFree(self, self.x, self.z, false);
      return startedInsideSoft
        && this.crowdPointFree(self, x, z, true)
        && this.crowdSegmentClear(self, self.x, self.z, x, z, true);
    },
    // Try a desired ground displacement.  Straight ahead is preferred; if
    // another animal (or a static corner) is in the way, the heading turns
    // to the same side first (so two head-on animals pass each other cleanly)
    // and progressively tries the other side and shorter steps.  Every
    // accepted segment is swept against every body, so a large frame step
    // cannot tunnel through somebody.
    crowdMove(self, x, z, vx, vz, pad = 0.28) {
      const len = Math.hypot(vx, vz);
      if (len < 1e-6) return { x, z, dx: 0, dz: 0, moved: false };
      // Pair exits / click hops / debug placements can leave an animal on a
      // spot that is legal for a slightly smaller pad than the route follower
      // uses.  Do not freeze there forever: while escaping, accept the current
      // effective clearance (never a smaller one) until the normal pad fits.
      let movePad = pad;
      if (!this.safe(x, z, pad)) {
        movePad = pad;
        while (movePad > 0.10 && !this.safe(x, z, movePad)) movePad -= 0.02;
      }
      const base = Math.atan2(vz, vx);
      const startedInsideSoft = !this.crowdPointFree(self, x, z, false);
      const pref = self.crowdBias || 1;
      // Keep the chosen side: try every turn to that side (up to a full
      // U-turn) before considering the opposite side.  Interleaving left/right
      // small turns made two animals meeting head-on flip sides each frame and
      // dance in place at a soft boundary.
      const around = [0, 0.32, 0.64, 1.0, 1.38, 1.8, 2.25, 2.7, Math.PI];
      const angles = around.map((off) => pref * off);
      for (let k = 1; k < around.length - 1; k++) angles.push(-pref * around[k]);
      const directCrowdBlocked = !this.crowdSegmentClear(
        self, x, z, x + Math.cos(base) * len, z + Math.sin(base) * len, startedInsideSoft);
      // Prefer the airy soft clearance.  If a tight corner / a cluster of
      // bodies leaves no soft-safe move at all, fall back to the hard body
      // distance so nobody freezes; bodies still never overlap.
      const clearModes = startedInsideSoft ? [true] : [false, true];
      for (const hardOnly of clearModes) {
        for (const scale of [1, 0.7, 0.45, 0.25]) {
          for (const off of angles) {
            const a = base + off;
            const ca = Math.cos(a), sa = Math.sin(a);
            const nx = x + ca * len * scale, nz = z + sa * len * scale;
            if (!this.safe(nx, nz, movePad)) continue;
            if (!this.crowdSegmentClear(self, x, z, nx, nz, hardOnly)) continue;
            if (hardOnly && !startedInsideSoft) self.crowdSqueezes = (self.crowdSqueezes || 0) + 1;
            if (Math.abs(off) > 1e-6) {
              self.crowdBias = off > 0 ? 1 : -1;
              if (directCrowdBlocked) self.crowdDetours = (self.crowdDetours || 0) + 1;
            }
            return { x: nx, z: nz, dx: ca, dz: sa, moved: true, scale, turn: off };
          }
        }
      }
      // Safety net: if an animal somehow starts already inside another body
      // (e.g. a coarse frame right at a pair exit or a QA placement), normal
      // swept candidates are all rejected because the segment's own start is
      // invalid.  Allow a short step that measurably reduces the overlap.
      if (!this.crowdPointFree(self, x, z, true)) {
        const obs = crowdObstacles(self);
        let px = 0, pz = 0, oldPen = 0;
        for (const o of obs) {
          const gap = crowdGap(self, o, true);
          if (gap <= 0) continue;
          const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz);
          const pen = gap - d;
          if (pen > 0) {
            oldPen += pen * pen; px += (dx / Math.max(d, 1e-4)) * pen; pz += (dz / Math.max(d, 1e-4)) * pen;
          }
        }
        if (oldPen > 0 && Math.hypot(px, pz) > 1e-6) {
          const pb = Math.atan2(pz, px);
          const offs = [0, -0.35, 0.35, -0.7, 0.7, -1.1, 1.1, -1.6, 1.6, 2.2, -2.2, Math.PI];
          const escLen = Math.min(len, 0.12);
          for (const off of offs) {
            const a = pb + off, ca = Math.cos(a), sa = Math.sin(a);
            const nx = x + ca * escLen, nz = z + sa * escLen;
            if (!this.safe(nx, nz, movePad)) continue;
            let newPen = 0;
            for (const o of obs) {
              const gap = crowdGap(self, o, true);
              if (gap <= 0) continue;
              const d = Math.hypot(nx - o.x, nz - o.z);
              if (d < gap) newPen += (gap - d) * (gap - d);
            }
            if (newPen < oldPen - 1e-8) {
              self.crowdOverlapEscapes = (self.crowdOverlapEscapes || 0) + 1;
              return { x: nx, z: nz, dx: ca, dz: sa, moved: true, scale: 1, turn: 0, overlapEscape: true };
            }
          }
        }
      }
      self.crowdMoveFails = (self.crowdMoveFails || 0) + 1;
      return { x, z, dx: 0, dz: 0, moved: false };
    },
    toward(x, z, tx, tz, speed, dt, pad = 0.24, stopDist = 0, self = null) {
      let dx = tx - x, dz = tz - z;
      const d0 = Math.hypot(dx, dz);
      if (d0 < 1e-4 || d0 <= stopDist + 1e-4) return { x, z, dx: 0, dz: 0, moved: false };
      dx /= d0; dz /= d0;
      const step = Math.min(d0 - stopDist, speed * dt);
      if (self) return this.crowdMove(self, x, z, dx * step, dz * step, pad);
      for (const o of [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35, 1.8, -1.8, 2.45, -2.45]) {
        const ca = Math.cos(o), sa = Math.sin(o);
        const ux = dx * ca - dz * sa, uz = dx * sa + dz * ca;
        const nx = x + ux * step, nz = z + uz * step;
        if (this.safe(nx, nz, pad)) return { x: nx, z: nz, dx: ux, dz: uz, moved: true };
      }
      return { x, z, dx, dz, moved: false };
    },
    away(x, z, gx, gz, speed, dt, pad, seed = 0, self = null) {
      let dx = x - gx, dz = z - gz;
      const d = Math.hypot(dx, dz);
      if (d < 1e-3) {
        dx = Math.cos(seed * 7.3 + 1.2);
        dz = Math.sin(seed * 7.3 + 1.2);
      } else {
        dx /= d; dz /= d;
      }
      const step = speed * dt;
      if (self) return this.crowdMove(self, x, z, dx * step, dz * step, pad);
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
    // ── Obstacle-aware routing (A* on a small grid) ─────────────────────
    // The goose and the roaming hares follow these routes, so a rock, bush,
    // tree trunk or the camper never becomes a dead end they keep bumping into.
    _buildPathGrid(pad = 0.28) {
      if (!this._pathGrids) this._pathGrids = new Map();
      const key = pad.toFixed(3);
      if (this._pathGrids.has(key)) return this._pathGrids.get(key);
      const R = 8.65, step = 0.25, n = Math.ceil((R * 2) / step) + 1;
      const free = new Uint8Array(n * n);
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          if (this.safe(-R + i * step, -R + j * step, pad)) free[j * n + i] = 1;
        }
      }
      const grid = { R, step, n, free, pad };
      this._pathGrids.set(key, grid);
      return grid;
    },
    lineClear(ax, az, bx, bz, pad = 0.28) {
      const d = Math.hypot(bx - ax, bz - az);
      const steps = Math.max(1, Math.ceil(d / 0.11));
      for (let i = 1; i < steps; i++) {
        const k = i / steps;
        if (!this.safe(ax + (bx - ax) * k, az + (bz - az) * k, pad)) return false;
      }
      return true;
    },
    // The route planner/mover needs finer sampling than the old 0.11 m probe:
    // at the inflated camper corners a 0.11 m probe can jump completely over a
    // short inside sliver, accepting a "clear" connector/diagonal that the
    // goose's 0.015 m movement steps then refuse.  Keep lineClear() for the
    // legacy local selection checks and use the 0.02 m probe for routing.
    lineClearFine(ax, az, bx, bz, pad = 0.28) {
      const d = Math.hypot(bx - ax, bz - az);
      const steps = Math.max(1, Math.ceil(d / 0.02));
      for (let i = 1; i < steps; i++) {
        const k = i / steps;
        if (!this.safe(ax + (bx - ax) * k, az + (bz - az) * k, pad)) return false;
      }
      // A straight line can clip a very short sliver of the axis-aligned
      // inflated camper between two 0.02 m probe samples.  Reject any positive
      // length of the segment inside the rectangle analytically.
      const x0 = -2.7 - pad, x1 = 4.15 + pad, z0 = -1.8 - pad, z1 = 1.8 + pad;
      const dx = bx - ax, dz = bz - az;
      let t0 = 0, t1 = 1, hit = true;
      for (const [pp, qq] of [[-dx, ax - x0], [dx, x1 - ax], [-dz, az - z0], [dz, z1 - az]]) {
        if (Math.abs(pp) < 1e-12) { if (qq <= 0) { hit = false; break; } continue; }
        const r = qq / pp;
        if (pp < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r);
        if (t0 >= t1) { hit = false; break; }
      }
      if (hit && t1 - t0 > 1e-9) {
        const tm = (t0 + t1) * 0.5, mx = ax + dx * tm, mz = az + dz * tm;
        if (mx > x0 && mx < x1 && mz > z0 && mz < z1) return false;
      }
      return true;
    },
    // The grid is built with the SAME pad as the route follower.  Previously a
    // single 0.28 grid was reused for the hares' 0.30 follow steps: shortcuts
    // could shave a corner at 0.28..0.30 m, the follower rejected them, and at
    // the camper's rear-left / front-left corners it fell into a replan loop
    // (the old 0.14 m waypoint switch also let hares cut across the inflated
    // corner).  Separate grids + tighter waypoint switching keep paths legal.
    nearestCell(x, z, pad = 0.28) {
      const g = this._buildPathGrid(pad);
      const { n, R, step, free } = g;
      const ci = Math.min(n - 1, Math.max(0, Math.round((x + R) / step)));
      const cj = Math.min(n - 1, Math.max(0, Math.round((z + R) / step)));
      if (free[cj * n + ci]) return [ci, cj];
      let best = null, bd = Infinity;
      for (let rad = 1; rad <= 9; rad++) {
        for (let dj = -rad; dj <= rad; dj++) {
          for (let di = -rad; di <= rad; di++) {
            if (Math.max(Math.abs(di), Math.abs(dj)) !== rad) continue;
            const i = ci + di, j = cj + dj;
            if (i < 0 || j < 0 || i >= n || j >= n || !free[j * n + i]) continue;
            const dd = di * di + dj * dj;
            if (dd < bd) { bd = dd; best = [i, j]; }
          }
        }
        if (best) return best;
      }
      return null;
    },
    // A start/goal point can sit on the boundary of the inflated camper, e.g.
    // right beside its right-rear corner.  nearestCell() may then snap to a
    // free grid cell on the other side of that corner, and the straight
    // connector from the exact start to that cell cuts through the forbidden
    // corner.  The follower cannot walk that first segment: it slides, curls
    // back and oscillates in place while `moved` stays true.  Prefer the
    // nearest free cell that is actually reachable in a straight line from the
    // start point; ring-by-ring search keeps the original nearestCell() result
    // as the fallback when the start itself is already in a blocked pocket.
    nearestReachableCell(x, z, pad = 0.28) {
      const g = this._buildPathGrid(pad);
      const { n, R, step, free } = g;
      if (!this.safe(x, z, pad)) return null;
      const ci = Math.min(n - 1, Math.max(0, Math.round((x + R) / step)));
      const cj = Math.min(n - 1, Math.max(0, Math.round((z + R) / step)));
      for (let rad = 0; rad <= 9; rad++) {
        let best = null, bd = Infinity;
        for (let dj = -rad; dj <= rad; dj++) {
          for (let di = -rad; di <= rad; di++) {
            if (Math.max(Math.abs(di), Math.abs(dj)) !== rad) continue;
            const i = ci + di, j = cj + dj;
            if (i < 0 || j < 0 || i >= n || j >= n || !free[j * n + i]) continue;
            const px = -R + i * step, pz = -R + j * step;
            const dd = (px - x) * (px - x) + (pz - z) * (pz - z);
            if (dd >= bd - 1e-12) continue;
            if (!this.lineClearFine(x, z, px, pz, pad)) continue;
            best = [i, j]; bd = dd;
          }
        }
        if (best) return best;
      }
      return null;
    },
    simplifyPath(pts, pad) {
      if (pts.length <= 2) return pts;
      const out = [pts[0]];
      let i = 0;
      while (i < pts.length - 1) {
        let j = pts.length - 1;
        while (j > i + 1 && !(pad > 0.5
          ? this.lineClearFine(pts[i].x, pts[i].z, pts[j].x, pts[j].z, pad)
          : this.lineClear(pts[i].x, pts[i].z, pts[j].x, pts[j].z, pad))) j--;
        out.push(pts[j]);
        i = j;
      }
      return out;
    },
    planRoute(sx, sz, tx, tz, pad = 0.28) {
      // The goose's large 0.62 m body pad needs 0.02 m connectors and an
      // analytic camper-corner rejection; the smaller hare pads keep their
      // previously validated coarse routing unchanged.
      const fine = pad > 0.5;
      const directGoal = this.safe(tx, tz, pad);
      const clearLine = (ax, az, bx, bz) => fine ? this.lineClearFine(ax, az, bx, bz, pad) : this.lineClear(ax, az, bx, bz, pad);
      if (clearLine(sx, sz, tx, tz)) return [{ x: sx, z: sz }, { x: tx, z: tz }];
      const g = this._buildPathGrid(pad);
      const { n, R, step, free } = g;
      const gc = this.nearestCell(tx, tz, pad);
      let sc = this.nearestCell(sx, sz, pad);
      if (!sc || !gc) return null;
      if (fine && (!this.safe(sx, sz, pad) || !this.lineClearFine(sx, sz, -R + sc[0] * step, -R + sc[1] * step, pad))) {
        const reachable = this.nearestReachableCell(sx, sz, pad);
        if (reachable) sc = reachable;
      }
      const si = sc[0] + sc[1] * n, gi = gc[0] + gc[1] * n;
      const N = n * n;
      const gScore = new Float32Array(N).fill(Infinity);
      const fScore = new Float32Array(N).fill(Infinity);
      const came = new Int32Array(N).fill(-1);
      const closed = new Uint8Array(N);
      const heap = [];
      const push = (idx) => {
        heap.push(idx);
        let k = heap.length - 1;
        while (k > 0) {
          const p = (k - 1) >> 1;
          if (fScore[heap[p]] <= fScore[heap[k]]) break;
          [heap[p], heap[k]] = [heap[k], heap[p]];
          k = p;
        }
      };
      const pop = () => {
        const top = heap[0], last = heap.pop();
        if (heap.length) {
          heap[0] = last;
          let k = 0;
          for (;;) {
            let l = k * 2 + 1, r = l + 1, m = k;
            if (l < heap.length && fScore[heap[l]] < fScore[heap[m]]) m = l;
            if (r < heap.length && fScore[heap[r]] < fScore[heap[m]]) m = r;
            if (m === k) break;
            [heap[k], heap[m]] = [heap[m], heap[k]];
            k = m;
          }
        }
        return top;
      };
      const heur = (i) => {
        const dx = Math.abs((i % n) - gc[0]), dz = Math.abs(((i / n) | 0) - gc[1]);
        return (dx + dz) + (Math.SQRT2 - 2) * Math.min(dx, dz);
      };
      gScore[si] = 0; fScore[si] = heur(si); push(si);
      const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
      let found = si === gi;
      while (heap.length) {
        const cur = pop();
        if (closed[cur]) continue;
        closed[cur] = 1;
        if (cur === gi) { found = true; break; }
        const ci = cur % n, cj = (cur / n) | 0;
        for (const [dx, dz, cost] of DIRS) {
          const ni = ci + dx, nj = cj + dz;
          if (ni < 0 || nj < 0 || ni >= n || nj >= n) continue;
          const nIdx = nj * n + ni;
          if (!free[nIdx] || closed[nIdx]) continue;
          if (dx && dz && (!free[cj * n + ni] || !free[nj * n + ci])) continue;
          const tent = gScore[cur] + cost;
          if (tent < gScore[nIdx] - 1e-6) {
            came[nIdx] = cur; gScore[nIdx] = tent; fScore[nIdx] = tent + heur(nIdx); push(nIdx);
          }
        }
      }
      if (!found) return null;
      const cells = [];
      for (let cur = gi; cur !== -1; cur = came[cur]) {
        cells.push(cur);
        if (cur === si) break;
      }
      cells.reverse();
      const pts = [{ x: sx, z: sz }];
      let lastX = sx, lastZ = sz;
      for (const idx of cells) {
        const p = { x: -R + (idx % n) * step, z: -R + ((idx / n) | 0) * step };
        if (Math.hypot(p.x - lastX, p.z - lastZ) > 0.06) { pts.push(p); lastX = p.x; lastZ = p.z; }
      }
      if (directGoal && clearLine(lastX, lastZ, tx, tz)) {
        if (Math.hypot(tx - lastX, tz - lastZ) > 0.06) pts.push({ x: tx, z: tz });
      }
      return this.simplifyPath(pts, pad);
    },
  };

  // Follow a planned route at `speed` toward (goalX, goalZ); returns the actual
  // step direction.  The A* route stays purely about static obstacles (so
  // corner-aware paths and their timing are unchanged); other living bodies
  // are handled locally by the swept crowd-aware stepper, which slides around
  // them at full speed, keeps its chosen side while blocked and never enters
  // another body.
  function followRoute(ent, goalX, goalZ, speed, dt, stopDist, pad, replanDist, replanEvery) {
    const dGoal = Math.hypot(goalX - ent.x, goalZ - ent.z);
    if (dGoal <= stopDist + 1e-4) return { moved: false, dx: 0, dz: 0, arrived: true };
    ent.replanT = (ent.replanT == null ? 0 : ent.replanT) - dt;
    const goalMoved = !ent.routeGoal || Math.hypot(goalX - ent.routeGoal.x, goalZ - ent.routeGoal.z) > replanDist;
    if (!ent.route || !ent.route.length || goalMoved || ent.replanT <= 0) {
      let r = nav.planRoute(ent.x, ent.z, goalX, goalZ, pad);
      if (!r || r.length < 2) r = [{ x: ent.x, z: ent.z }, { x: goalX, z: goalZ }];
      ent.route = r; ent.routeIdx = 1;
      ent.routeGoal = { x: goalX, z: goalZ };
      ent.replanT = replanEvery;
    }
    let target = ent.route[ent.routeIdx] || ent.route[ent.route.length - 1];
    let guard = 0;
    // Only switch to the next waypoint when we are close AND the direct line
    // to it is clear with the actual follow pad.  The old fixed 0.14 m switch
    // let a hare cut a corner cell early, step into the inflated camper corner,
    // then bounce between replan and the greedy fallback forever.
    while (ent.routeIdx < ent.route.length - 1 && guard++ < 32) {
      const nxt = ent.route[ent.routeIdx + 1];
      const dCur = Math.hypot(target.x - ent.x, target.z - ent.z);
      if (dCur < 0.055 || (dCur < 0.34 && (pad > 0.5
        ? nav.lineClearFine(ent.x, ent.z, nxt.x, nxt.z, pad)
        : nav.lineClear(ent.x, ent.z, nxt.x, nxt.z, pad)))) {
        ent.routeIdx += 1;
        target = nxt;
      } else break;
    }
    let dx = target.x - ent.x, dz = target.z - ent.z;
    const d = Math.hypot(dx, dz);
    if (d < 1e-4) return { moved: false, dx: 0, dz: 0 };
    dx /= d; dz /= d;
    let stepLen = Math.min(speed * dt, d);
    if (stopDist > 0 && dGoal < 1.25) stepLen = Math.min(stepLen, Math.max(0, dGoal - stopDist));
    if (stepLen <= 1e-4) return { moved: false, dx: 0, dz: 0, arrived: dGoal <= stopDist + 0.02 };
    const nx = ent.x + dx * stepLen, nz = ent.z + dz * stepLen;
    if (nav.safe(nx, nz, pad) && nav.crowdSegmentClear(ent, ent.x, ent.z, nx, nz, false)) {
      ent.x = nx; ent.z = nz;
      return { moved: true, dx, dz };
    }
    // Static corner (or an animal directly on the next step): slide around
    // with the same swept, crowd-aware stepper, first toward the waypoint and
    // then toward the goal.  The time budget is spent in small sub-steps, so a
    // slow-rendering device (large dt) still advances at the normal speed
    // instead of crawling at a fraction of it while detouring.  Other animals
    // never alter the static A* route.
    const staticBlocked = !nav.safe(nx, nz, pad);
    let budget = speed * dt;
    let movedAny = false, outDx = 0, outDz = 0;
    const goals = [target, { x: goalX, z: goalZ }];
    for (let sub = 0; sub < 12 && budget > 1e-4; sub++) {
      let stepped = false;
      for (let gi = 0; gi < goals.length; gi++) {
        if (!goals[gi]) continue;
        const gx = goals[gi].x - ent.x, gz = goals[gi].z - ent.z;
        const gd = Math.hypot(gx, gz);
        const gapToStop = gi === goals.length - 1 ? stopDist : 0;
        const len = Math.min(budget, speed * 0.12, gd - gapToStop);
        if (len <= 1e-4) continue;
        const st = nav.crowdMove(ent, ent.x, ent.z, gx / gd * len, gz / gd * len, pad);
        if (st.moved) {
          if (!movedAny) { outDx = st.dx; outDz = st.dz; movedAny = true; }
          ent.x = st.x; ent.z = st.z;
          budget -= len;
          stepped = true;
          break;
        }
      }
      if (!stepped) break;
    }
    if (movedAny) {
      if (staticBlocked) ent.replanT = Math.min(ent.replanT, 0.12);
      return { moved: true, dx: outDx, dz: outDz };
    }
    if (staticBlocked) { ent.route = null; ent.routeGoal = null; ent.replanT = 0; }
    ent.crowdBlockedFrames = (ent.crowdBlockedFrames || 0) + 1;
    ent.crowdBlockedInfo = {
      x: ent.x, z: ent.z, goalX, goalZ, target: target ? { x: target.x, z: target.z } : null,
    };
    return { moved: false, dx: 0, dz: 0 };
  }
  nav.follow = followRoute;

  // ── Hare escape routing ──────────────────────────────────────────────────
  // Fleeing used to be a purely greedy "step directly away from the goose"
  // (14 local headings).  In a pocket formed by the camper nose, the fir and
  // the left-side snowdrifts all those headings hit an obstacle while the
  // goose stood in the only opening, so the hare froze in the corner.  Pick a
  // reachable safe point FURTHER from the goose and follow an A* path to it,
  // keeping the greedy step only as a last-resort fallback.
  nav.chooseEscape = function (ent, threat, pad = 0.30) {
    const bx = ent.x, bz = ent.z;
    const away = Math.atan2(bz - threat.z, bx - threat.x);
    const curD = Math.hypot(bx - threat.x, bz - threat.z);
    const radii = [2.4, 1.7, 1.1];
    // Only flee into the half-plane away from the threat.  A point behind
    // the goose (offs beyond ±90°) made a cornered hare try to orbit around
    // the pursuer: the goose turned with it and both circled in place until
    // the watchdog fired.  Sideways targets still let it curve along a
    // boundary or around a neighbour.
    const offs = [0, 0.38, -0.38, 0.76, -0.76, 1.12, -1.12, 1.42, -1.42];
    let best = null;
    for (const r of radii) {
      for (const off of offs) {
        const a = away + off;
        const tx = bx + Math.cos(a) * r, tz = bz + Math.sin(a) * r;
        if (!nav.safe(tx, tz, 0.34) || Math.hypot(tx, tz) > 8.55) continue;
        if (!nav.crowdPointFree(ent, tx, tz, false)) continue;
        const dtg = Math.hypot(tx - threat.x, tz - threat.z);
        if (dtg < curD + 0.30) continue; // the goal must really gain ground
        const route = nav.planRoute(bx, bz, tx, tz, pad);
        if (!route || route.length < 2) continue;
        let near = Infinity, len = 0, px = bx, pz = bz;
        for (const p of route) {
          near = Math.min(near, Math.hypot(p.x - threat.x, p.z - threat.z));
          len += Math.hypot(p.x - px, p.z - pz); px = p.x; pz = p.z;
        }
        const score = dtg - 0.30 * len + 0.55 * Math.min(near, 1.6) + 0.10 * r;
        if (!best || score > best.score) best = { x: tx, z: tz, route, score, threatDist: dtg, near: +near.toFixed(2), len: +len.toFixed(2) };
        // A direct escape away from the goose is already ideal — no need to
        // plan 40 more routes on this frame.
        if (off === 0 && r === radii[0] && near > 1.3) return best;
      }
    }
    return best;
  };

  nav.escape = function (ent, threat, speed, dt, pad = 0.30) {
    ent.fleePlanT = (ent.fleePlanT == null ? 0 : ent.fleePlanT) - dt;
    const ft = ent.fleeTarget;
    const targetBad = !ft || !nav.safe(ft.x, ft.z, 0.34)
      || !nav.crowdPointFree(ent, ft.x, ft.z, false)
      || Math.hypot(ft.x - threat.x, ft.z - threat.z) < 1.25
      || Math.hypot(ft.x - ent.x, ft.z - ent.z) < 0.30;
    // Commit to the chosen escape target until it is reached, becomes unsafe,
    // or the goose gets within 1.25 m of it.  Re-picking whenever the goose
    // closed 0.15 m made a hare flip between left/right targets in the open
    // and jitter in place; the old 0.55 s replan did the same.
    if (targetBad || !ent.route || !ent.route.length) {
      const pick = nav.chooseEscape(ent, threat, pad);
      if (pick) {
        ent.fleeTarget = { x: pick.x, z: pick.z };
        ent.fleePlanT = 0.9;
        ent.route = pick.route; ent.routeIdx = 1;
        ent.routeGoal = { x: pick.x, z: pick.z }; ent.replanT = 0.45;
      } else {
        ent.fleeTarget = null; ent.fleePlanT = 0.22;
        ent.route = null; ent.routeGoal = null;
      }
    }
    let step = { x: ent.x, z: ent.z, dx: 0, dz: 0, moved: false };
    if (ent.fleeTarget) {
      step = followRoute(ent, ent.fleeTarget.x, ent.fleeTarget.z, speed, dt, 0.05, pad, 0.6, 0.45);
      // followRoute updates ent.x/z in place and returns only the direction;
      // expose x/z even when the step was refused (updateHare assigns step.x
      // and step.z unconditionally while fleeing).
      if (step.x === undefined) {
        step = { x: ent.x, z: ent.z, dx: step.dx || 0, dz: step.dz || 0, moved: !!step.moved, arrived: !!step.arrived };
      }
      if (!step.moved) {
        // Last resort (no route / reached target): jump away greedily for a
        // frame, then let the next frame plan a fresh escape route.
        const g = nav.away(ent.x, ent.z, threat.x, threat.z, speed, dt, pad, ent.seed || 0, ent);
        if (g.moved) { ent.x = g.x; ent.z = g.z; step = g; }
        ent.fleeTarget = null; ent.fleePlanT = 0.2;
        ent.route = null; ent.routeGoal = null;
      }
    } else {
      const g = nav.away(ent.x, ent.z, threat.x, threat.z, speed, dt, pad, ent.seed || 0, ent);
      if (g.moved) { ent.x = g.x; ent.z = g.z; step = g; }
    }
    if (step.x === undefined) step = { ...step, x: ent.x, z: ent.z, dx: step.dx || 0, dz: step.dz || 0 };
    // Real-displacement watchdog: `moved` alone can hide an oscillation, so
    // drop the plan if the hare has not actually travelled 0.14 m in 0.75 s.
    ent.fleeAnchorT = (ent.fleeAnchorT == null ? 0 : ent.fleeAnchorT) + dt;
    if (ent.fleeAnchorT >= 0.75) {
      const net = Math.hypot(ent.x - (ent.fleeAnchorX == null ? ent.x : ent.fleeAnchorX), ent.z - (ent.fleeAnchorZ == null ? ent.z : ent.fleeAnchorZ));
      if (ent.fleeAnchorX != null && net < 0.14) {
        ent.fleeRescues = (ent.fleeRescues || 0) + 1;
        ent.fleeTarget = null; ent.route = null; ent.routeGoal = null;
        ent.fleePlanT = 0; ent.replanT = 0;
      }
      ent.fleeAnchorX = ent.x; ent.fleeAnchorZ = ent.z; ent.fleeAnchorT = 0;
    }
    return step;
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

  // Hares start on different sides of the clearing (rear-right, right-front
  // and the left forest edge) and roam all around the camper; the bird flock
  // and the white goose start at the rear-right clearing edge.  hare-1 starts
  // 0.9 m further left than before so its body is clear of the three birds and
  // of the goose at t=0 (the old 1.15,-6.0 was inside their body radii).
  const h1 = settle(0.25, -5.85, 0.30);
  const h2 = settle(6.2, 2.9, 0.30);
  const h3 = settle(-7.4, 4.2, 0.30);
  animals.push(makeHare({ id: 'hare-1', x: h1.x, z: h1.z, seed: 0.31 }));
  animals.push(makeHare({ id: 'hare-2', x: h2.x, z: h2.z, seed: 1.42 }));
  animals.push(makeHare({ id: 'hare-3', x: h3.x, z: h3.z, seed: 2.63 }));
  // Two penguins stand very close together on a short arc around the
  // campfire (fire at 3.15, 2.60): one on the left/front flank, one on the
  // right/front flank in front of the lower fir, both facing the flames.
  // Follow-up requests moved them from 2.09 m apart to 1.31 m and now to
  // ~0.90 m apart (arc ≈45°), centres still ~1.20 / 1.16 m from the fire
  // and clear of the fir (~1.03 m to its centre); both stay visible beside
  // the desktop dock in the home view.  They are static props for
  // the flock, standing outside the fire ring rather than on the nav grid;
  // the goose ignores them.
  const FIRE = { x: 3.15, z: 2.60 };
  const p1 = { x: 2.54, z: 1.57 }; // left/front flank, r≈1.20 m from the fire
  const p2 = { x: 3.44, z: 1.48 }; // right/front flank, r≈1.16 m, in front of the fir
  // fauna convention: local +X is forward; yaw = atan2(-dz, dx) toward the fire
  const yaw1 = Math.atan2(-(FIRE.z - p1.z), FIRE.x - p1.x);
  const yaw2 = Math.atan2(-(FIRE.z - p2.z), FIRE.x - p2.x);
  const penguin1 = makePenguin({ id: 'penguin-1', x: p1.x, z: p1.z, yaw: yaw1, scale: 0.88, seed: 0.71, lookBias: 0.04 });
  const penguin2 = makePenguin({ id: 'penguin-2', x: p2.x, z: p2.z, yaw: yaw2, scale: 0.79, seed: 1.93, lookBias: -0.04 });
  penguin1.partner = penguin2; penguin2.partner = penguin1;
  animals.push(penguin1, penguin2);
  const birdSpots = [[1.15, -6.35], [1.55, -6.55], [0.9, -6.65]];
  for (let i = 0; i < 3; i++) {
    const b = settle(birdSpots[i][0], birdSpots[i][1], 0.2);
    animals.push(makeBird(i, [b.x, b.z]));
  }
  const g0 = settle(1.55, -5.45, GOOSE_STATIC_PAD);
  // Keep every patrol waypoint clear of rocks / bushes / the camper; the
  // route planner then goes around whatever lies between two waypoints.
  for (let i = 0; i < GOOSE_LOOP.length; i++) {
    const [lx, lz] = GOOSE_LOOP[i];
    if (!nav.safe(lx, lz, GOOSE_STATIC_PAD)) {
      const s = settle(lx, lz, GOOSE_STATIC_PAD);
      GOOSE_LOOP[i] = [s.x, s.z];
    }
  }
  const goose = makeGoose({ x: g0.x, z: g0.z, wpIdx: 1, seed: 0.42 });
  animals.push(goose);
  // Goat on the snowy roof of the camper, 25% larger than the first lid
  // version (scale 1.125): stands looking toward the decorated New Year fir
  // at (3.30; 0.46), hoof line 2.668 m on the winter roof snow / 2.475 m on
  // the bare roof in summer; its persistent cloven prints are rendered by
  // winter.js across the roof snow.
  const goat = makeGoat({
    id: 'goat-1', x: GOAT_ROOF.x, z: GOAT_ROOF.z,
    baseY: hareWinter ? GOAT_ROOF.baseYWinter : GOAT_ROOF.baseYSummer,
    seed: 0.58, scale: GOAT_ROOF.scale,
  });
  animals.push(goat);
  group.add(goat.coinRoot); // gold coins animate in forest space, hide with the forest
  // Summer-only hedgehog that fusses about UNDER the camper and now and then
  // pokes its sniffing nose out from under a flank (hidden in winter).
  const hedgehog = makeHedgehog();
  animals.push(hedgehog);
  for (const a of animals) { group.add(a.group); a.reactCount = 0; }

  const counts = { hare: 0, penguin: 0, birds: 0, goose: 0, goat: 0, hedgehog: 0 };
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

  // ── Hare roaming & brief mating (mount + little hearts), then roam on ──
  const hares = animals.filter((a) => a.kind === 'hare');
  const goats = animals.filter((a) => a.kind === 'goat');
  let boxVisible = true; // trunk toggle state (debug only; roof goat is independent)
  const PAIR_DUR = 1.9;
  let pairCount = 0;
  // «Love» (web UI switch, ON by default = green chip with a red heart):
  // while true hares may mate as before; when switched OFF (white chip with a
  // crossed-out heart) no new mating scene starts, any scene in progress is
  // cancelled immediately and the floating hearts are removed; roaming,
  // hopping and the goose chase are untouched.
  let love = true;
  const heartFx = [];
  const heartShape = new THREE.Shape();
  heartShape.moveTo(0, 0.28);
  heartShape.bezierCurveTo(-0.02, 0.45, -0.22, 0.56, -0.36, 0.36);
  heartShape.bezierCurveTo(-0.54, 0.12, -0.22, -0.12, 0, -0.34);
  heartShape.bezierCurveTo(0.22, -0.12, 0.54, 0.12, 0.36, 0.36);
  heartShape.bezierCurveTo(0.22, 0.56, 0.02, 0.45, 0, 0.28);
  const heartGeo = new THREE.ExtrudeGeometry(heartShape, { depth: 0.09, bevelEnabled: false, curveSegments: 5 });
  heartGeo.center();
  const heartMat = new THREE.MeshStandardMaterial({
    color: 0xe86d82, roughness: 0.52, metalness: 0, flatShading: true,
    emissive: 0x5a1420, emissiveIntensity: 0.38,
  });

  function spawnHeart(x, z, scale = 1) {
    const m = new THREE.Mesh(heartGeo, heartMat);
    const y = 0.74 + Math.random() * 0.13;
    m.position.set(x + (Math.random() - 0.5) * 0.24, y, z + (Math.random() - 0.5) * 0.24);
    m.quaternion.copy(camera.quaternion);
    const s = (0.145 + Math.random() * 0.06) * scale;
    m.scale.setScalar(s);
    m.userData = { base: s, life: 1.25, max: 1.25, vy: 0.50 + Math.random() * 0.22, phase: Math.random() * 6.28 };
    group.add(m);
    heartFx.push(m);
  }
  function spawnHearts(a, b, n = 1) {
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
    for (let i = 0; i < n; i++) spawnHeart(mx, mz);
  }
  function updateHearts(dt, t) {
    for (let i = heartFx.length - 1; i >= 0; i--) {
      const h = heartFx[i], u = h.userData;
      u.life -= dt;
      if (u.life <= 0) { group.remove(h); heartFx.splice(i, 1); continue; }
      const k = 1 - u.life / u.max;
      h.position.y += u.vy * dt;
      h.position.x += Math.sin(t * 2.4 + u.phase) * 0.10 * dt;
      h.quaternion.copy(camera.quaternion);
      h.scale.setScalar(u.base * (0.55 + 0.65 * Math.min(1, k * 4)) * (0.75 + 0.25 * Math.min(1, (1 - k) * 3)));
    }
  }
  function clearHearts() {
    for (const h of heartFx) group.remove(h);
    heartFx.length = 0;
  }

  function mountSetup(mountee, mount) {
    const fwX = Math.cos(mountee.yaw), fwZ = -Math.sin(mountee.yaw);
    const sx = -fwZ, sz = fwX;
    // After the scene ends the mount must stand clear of the mountee again
    // (body distance + soft buffer + a small reserve) and of every third
    // animal, including its reserved exit / landing points.
    const exitGap = 2 * GROUND_BODY_RADIUS.hare + CROWD_BUFFER + 0.02;
    for (const back of [0.34, 0.42, 0.28]) {
      for (const side of [0, 0.20, -0.20, 0.36, -0.36]) {
        const mx = mountee.x - fwX * back + sx * side, mz = mountee.z - fwZ * back + sz * side;
        if (!nav.safe(mx, mz, 0.30)) continue;
        if (!nav.crowdPointFree(mountee, mx, mz, false, [mount])) continue;
        for (const ex of [0.48, 0.36, 0.24, 0.58]) {
          for (const es of [0, 0.30, -0.30, 0.50, -0.50]) {
            const exX = mx - fwX * ex + sx * es, exZ = mz - fwZ * ex + sz * es;
            if (!nav.safe(exX, exZ, 0.30)) continue;
            if (Math.hypot(exX - mountee.x, exZ - mountee.z) < exitGap) continue;
            if (!nav.crowdPointFree(mountee, exX, exZ, false, [mount])) continue;
            return { mx, mz, exX, exZ };
          }
        }
      }
    }
    return null;
  }

  function startHarePair(a, b) {
    if (!love || a.pairT > 0 || b.pairT > 0) return false;
    let mount = a, mountee = b;
    let setup = mountSetup(mountee, mount);
    if (!setup) { mount = b; mountee = a; setup = mountSetup(mountee, mount); }
    if (!setup) {
      a.pairCool = Math.max(a.pairCool, 1.6); b.pairCool = Math.max(b.pairCool, 1.6);
      return false;
    }
    pairCount += 1;
    mount.pairT = mountee.pairT = PAIR_DUR;
    mount.pairDur = mountee.pairDur = PAIR_DUR;
    mount.pairWith = mountee; mountee.pairWith = mount;
    mount.pairRole = 'mount'; mountee.pairRole = 'mountee';
    mount.pairStartX = mount.x; mount.pairStartZ = mount.z; mount.pairStartYaw = mount.yaw;
    mount.pairMountX = setup.mx; mount.pairMountZ = setup.mz;
    mount.pairExitX = setup.exX; mount.pairExitZ = setup.exZ;
    mount.pairYaw = mountee.yaw;
    mount.pairExitYaw = mountee.yaw;
    mountee.pairFaceYaw = mountee.yaw;
    mount.pairHeartT = 0.22;
    for (const h of [mount, mountee]) {
      h.route = null; h.routeGoal = null; h.roamTarget = null; h.roamStuck = 0;
      h.reactT = 0; h.fleeT = 0;
    }
    mount.pairCool = 10 + mount.rng() * 4;
    mountee.pairCool = 10 + mountee.rng() * 4;
    spawnHearts(mount, mountee, 2);
    return true;
  }

  function endHarePair(h) {
    const other = h.pairWith;
    if (!other) { h.pairT = 0; h.pairRole = null; return; }
    const mount = h.pairRole === 'mount' ? h : other;
    for (const x of [h, other]) {
      x.pairT = 0; x.pairWith = null; x.pairRole = null;
      x.route = null; x.routeGoal = null; x.roamTarget = null; x.roamStuck = 0;
      x.roamPause = 0.30 + x.rng() * 0.55;
    }
    if (mount) {
      let tx = mount.pairExitX, tz = mount.pairExitZ;
      let clear = nav.safe(tx, tz, 0.30) && nav.crowdPointFree(mount, tx, tz, false);
      if (!clear) {
        // A cancelled pair (Love off / goose alert) can end before the mount
        // danced out to the reserved exit; pick the nearest clear point now.
        for (let ring = 1; ring <= 24 && !clear; ring++) {
          for (let k = 0; k < 24 && !clear; k++) {
            const a = k * Math.PI / 12 + ring * 0.41;
            const nx = mount.x + Math.cos(a) * 0.25 * ring;
            const nz = mount.z + Math.sin(a) * 0.25 * ring;
            if (nav.safe(nx, nz, 0.30) && nav.lineClear(mount.x, mount.z, nx, nz, 0.24)
                && nav.crowdPointFree(mount, nx, nz, false)) {
              tx = nx; tz = nz; clear = true;
            }
          }
        }
      }
      if (clear) { mount.x = tx; mount.z = tz; }
      mount.group.position.y = 0;
    }
  }

  function setLove(on) {
    love = !!on;
    if (!love) {
      // Cancel every active scene at once (the loop is safe: endHarePair
      // clears pairWith on both partners) and drop all little hearts.
      for (const h of hares) {
        if (h.pairT > 0 || h.pairWith) endHarePair(h);
      }
      clearHearts();
    }
    return love;
  }

  // «Кофр» (boxParts) hides the GKA trunk on the drawbar.  The goat now stands
  // on the camper roof, so the trunk toggle no longer hides it; only the
  // debug flag follows the box state (hoofprints stay in the roof snow).
  function setBoxVisible(on) {
    boxVisible = !!on;
    return boxVisible;
  }

  function updateHarePairs(dt) {
    // A goose chase interrupts a mating pair.  Close the scene through the
    // normal exit (mount steps to the reserved clear spot) instead of merely
    // clearing the flags while the mount still sits on top of the mountee —
    // otherwise the two would start fleeing overlapped.  The chase target
    // keeps its fleeT and runs; the partner resumes roaming after a pause.
    // Both get the short "interrupted" cooldown (3 s) instead of the full one.
    for (const h of hares) {
      if (h.pairWith && h.fleeT > 0) {
        const other = h.pairWith;
        endHarePair(h);
        h.pairCool = Math.max(h.pairCool, 3.0);
        if (other) other.pairCool = Math.max(other.pairCool, 3.0);
      }
    }
    for (const h of hares) {
      if (h.pairWith && h.pairT <= 0) endHarePair(h);
    }
    for (const h of hares) {
      if (love && h.pairT > 0 && h.pairRole === 'mount' && h.pairWith) {
        h.pairHeartT -= dt;
        if (h.pairHeartT <= 0) {
          h.pairHeartT = 0.25;
          const k = 1 - h.pairT / h.pairDur;
          if (k > 0.20 && k < 0.86) spawnHearts(h, h.pairWith, 1);
        }
      }
    }
    // New encounters: swept relative motion, so a fast frame step can't skip
    // two hares meeting head-on.  Only free, cooled-down hares pair up.
    if (love && goose.mode === 'patrol') {
      outer: for (let i = 0; i < hares.length; i++) {
        const a = hares[i];
        if (a.pairT > 0 || a.reactT > 0 || a.fleeT > 0 || a.pairCool > 0) continue;
        for (let j = i + 1; j < hares.length; j++) {
          const b = hares[j];
          if (b.pairT > 0 || b.reactT > 0 || b.fleeT > 0 || b.pairCool > 0) continue;
          const ax0 = a.prevX == null ? a.x : a.prevX, az0 = a.prevZ == null ? a.z : a.prevZ;
          const bx0 = b.prevX == null ? b.x : b.prevX, bz0 = b.prevZ == null ? b.z : b.prevZ;
          const rx0 = ax0 - bx0, rz0 = az0 - bz0;
          const rdx = (a.x - b.x) - rx0, rdz = (a.z - b.z) - rz0;
          const dd = rdx * rdx + rdz * rdz;
          const u = dd > 1e-9 ? Math.max(0, Math.min(1, -(rx0 * rdx + rz0 * rdz) / dd)) : 0;
          const close = Math.hypot(rx0 + rdx * u, rz0 + rdz * u);
          if (close < 0.72 && Math.hypot(a.x - b.x, a.z - b.z) < 1.25) {
            if (startHarePair(a, b)) break outer;
          }
        }
      }
    }
    for (const h of hares) { h.prevX = h.x; h.prevZ = h.z; }
  }

  let hoverAnimal = null;
  let focusAnimal = null;
  let flightCount = 0;
  // Any ground animal that comes this close to a pecking/landed bird lifts the
  // whole flock (not only the goose and not only a direct click).
  const BIRD_FLUSH_RADIUS = 1.75;
  const BIRD_LAND_SEP = 0.95; // hard minimum spacing between landing points
  let birdFlushCooldown = 0;
  let birdFlushCount = 0;
  const birdFlushes = [];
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
      if (a.kind === 'hedgehog') {
        // only the poking-out head/nose is clickable, never the hidden body
        if (a.peek <= 0.2) continue;
        _center.set(a.hitX, a.hitY, a.hitZ);
      } else {
        _center.set(a.group.position.x, a.group.position.y + a.hitLift, a.group.position.z);
      }
      // never greet an animal seen "through" the camper
      const camDist = _center.distanceTo(camera.position);
      _ray.origin.copy(camera.position);
      _ray.direction.copy(_center).sub(camera.position).normalize();
      if (a.kind === 'goat') {
        // The goat stands on the roof snow above the camper silhouette; the
        // broad camper occluder envelope includes the roof region and would
        // always reject it.  Allow picking from the front hemisphere only
        // (home and front-side views); from behind the camper it stays hidden.
        if (camera.position.x <= 0.20) continue;
      } else if (a.kind === 'hedgehog') {
        // the peeking snout/face is physically outside the flank already
      } else {
        let blocked = false;
        for (const box of _occluders) {
          if (_ray.intersectsBox(box)) {
            const bh = _ray.intersectBox(box, _hit);
            if (bh && _hit.distanceTo(camera.position) < camDist - a.hitRadius * 0.4) { blocked = true; break; }
          }
        }
        if (blocked) continue;
      }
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
    if (a.pairT > 0) return;
    a.reactT = a.reactDur;
    a.reactCount += 1;
    if (a.kind === 'hare') {
      const target = pickHareTarget(a, nav);
      a.jumpFrom = { x: a.x, z: a.z };
      a.jumpTo = target;
      a.homeX = target.x;
      a.homeZ = target.z;
      a.roamTarget = null; a.route = null; a.routeGoal = null; a.roamPause = 0.1;
    }
  }

  // Is a ground point at (x,z) visible from the CURRENT camera, on screen in
  // the clear central area and not hidden behind the caravan?  Uses the same
  // camper occluders as pick(); landing slots outside this test hid the flock
  // behind the caravan (click/hover failed).  Restores camera matrices itself.
  function birdLandingVisible(x, z) {
    camera.updateMatrixWorld();
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    _center.set(x, 0.24, z); // ~body centre on the ground (hitLift 0.20 + hop)
    _v.copy(_center).project(camera);
    if (_v.z > 1 || Math.abs(_v.x) > 0.9 || Math.abs(_v.y) > 0.86) return false;
    const sx = (_v.x * 0.5 + 0.5) * w, sy = (-_v.y * 0.5 + 0.5) * h;
    if (sx < 40 || sx > w - 40 || sy < 170 || sy > h - 80) return false;
    _ray.origin.copy(camera.position);
    _ray.direction.copy(_center).sub(camera.position).normalize();
    const camDist = camera.position.distanceTo(_center);
    for (const box of _occluders) {
      if (_ray.intersectBox(box, _hit) && _hit.distanceTo(camera.position) < camDist - 0.35) return false;
    }
    return true;
  }

  function startBirdFlight() {
    const birds = animals.filter((a) => a.kind === 'birds');
    if (birds.some((b) => b.flyT > 0)) return false;
    flightCount += 1;
    const cx = birds.reduce((s, b) => s + b.homeX, 0) / birds.length;
    const cz = birds.reduce((s, b) => s + b.homeZ, 0) / birds.length;
    // Plan THREE DIFFERENT landing places before assigning them to birds.
    // The old per-bird "first clear-enough LAND_SPOT" let all three pick the
    // same point when the glade was crowded, so they landed in a pile on top
    // of each other.  Instead sample a small safe grid on the visible front-
    // left glade (1.0..3.1 x -6.9..-4.5), keep only points that are safe at
    // 0.30 m AND visible from the CURRENT camera (not behind the caravan, on
    // screen clear of the HUD), then evaluate every 3-point combination.
    // Pairwise landing distance and clearance from every ground animal are the
    // hard requirements: a spaced triple whose three spots are all clear of
    // hares / goose / penguins beats everything; then spaced triples with more
    // free spots, visibility, extra separation, raw clearance and closeness to
    // the flock centre break ties.  While flying, each landing spot is also a
    // virtual obstacle for ground animals, so nobody wanders into it before
    // touchdown.  Result: three birds land ~1.2-1.6 m apart, never on top of
    // another animal, and remain clickable/hoverable where they sit.
    const cands = [];
    const scout = birds[0];
    // The full safe grid is kept even where the current camera hides a point:
    // in a narrow view (or a tight crop) the visible subset alone may not
    // contain three visible spots >=0.95 m apart, and spacing must win over hiding a
    // bird.  Each candidate is tagged `vis` (visible from the current camera);
    // a visibility bonus makes an all-visible spaced triple preferred whenever
    // one exists, while the wider pool guarantees no overlapping landings.
    for (let xi = 0; xi <= 6; xi++) {
      const x = +(1.0 + xi * 0.35).toFixed(2);
      for (let zi = 0; zi <= 8; zi++) {
        const z = +(-6.9 + zi * 0.30).toFixed(2);
        if (!nav.safe(x, z, 0.30)) continue;
        const crowdOk = nav.crowdPointFree(scout, x, z, false);
        let clear = Infinity;
        for (const o of animals) {
          if (o.kind === 'birds') continue;
          clear = Math.min(clear, Math.hypot(o.x - x, o.z - z));
        }
        cands.push({ idx: 100 + xi * 10 + zi, x, z, clear, crowdOk, vis: birdLandingVisible(x, z) });
      }
    }
    // Fallback for unusual camera angles / tiny viewports with <3 visible grid
    // points: the visible LAND_SPOTS pool, settled safe and deduplicated.
    if (cands.length < 3) {
      for (const idx of [1, 3, 5, 8, 9]) {
        const p = settle(LAND_SPOTS[idx][0], LAND_SPOTS[idx][1], 0.28);
        if (cands.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 0.05)) continue;
        const crowdOk = nav.crowdPointFree(scout, p.x, p.z, false);
        let clear = Infinity;
        for (const o of animals) {
          if (o.kind === 'birds') continue;
          clear = Math.min(clear, Math.hypot(o.x - p.x, o.z - p.z));
        }
        cands.push({ idx, x: p.x, z: p.z, clear, crowdOk, vis: birdLandingVisible(p.x, p.z) });
      }
    }
    let plan = null;
    for (let a = 0; a < cands.length - 2; a++) {
      for (let b = a + 1; b < cands.length - 1; b++) {
        for (let c = b + 1; c < cands.length; c++) {
          const combo = [cands[a], cands[b], cands[c]];
          let minSep = Infinity;
          for (let u = 0; u < 3; u++) for (let v = u + 1; v < 3; v++) {
            minSep = Math.min(minSep, Math.hypot(combo[u].x - combo[v].x, combo[u].z - combo[v].z));
          }
          const minClear = Math.min(...combo.map((q) => q.clear));
          const avgClear = combo.reduce((s, q) => s + q.clear, 0) / 3;
          const centerD = combo.reduce((s, q) => s + Math.hypot(q.x - cx, q.z - cz), 0);
          // Lexicographic priorities encoded in one score:
          //   1) spaced AND clear of all other ground animals (100000);
          //   2) a hard minimum spacing >= 0.95 m between landing points,
          //      otherwise as close to it as possible;
          //   3) as many of the three spots as possible clear of other
          //      animals (no landing on a passing hare / goose / penguin);
          //   4) visibility and pickability from the current camera;
          //   5) extra pairwise distance, raw clearance and closeness to the
          //      flock centre as small tie-breakers.
          const visCount = combo.reduce((s, q) => s + (q.vis ? 1 : 0), 0);
          const crowdCount = combo.reduce((s, q) => s + (q.crowdOk ? 1 : 0), 0);
          const spaced = minSep >= BIRD_LAND_SEP;
          const allGood = spaced && crowdCount === 3;
          const score = (allGood ? 100000 : 0)
            + (spaced ? 10000 : Math.min(minSep, BIRD_LAND_SEP) * 5000)
            + crowdCount * 1000
            + 100 * visCount + 10 * Math.min(minSep, 1.3)
            + 0.10 * Math.min(minClear, 2.3) + 0.03 * Math.min(avgClear, 3) - 0.01 * centerD;
          if (!plan || score > plan.score) {
            plan = { score, combo, minSep: +minSep.toFixed(3), minClear: +minClear.toFixed(2), crowdClear: crowdCount };
          }
        }
      }
    }
    const slots = plan ? plan.combo : cands.slice(0, 3);

    birds.forEach((b, i) => {
      b.takeoffX = b.x; b.takeoffZ = b.z;
      b.flockX = cx; b.flockZ = cz;
      b.flockR = 1.55 + 0.27 * i;
      b.flightSlot = i;
      b.flightStartA = 1.2 + i * 2.1 + flightCount * 0.55;
      b.flyDur = 3.6;
      b.flyT = b.flyDur;
      // Rotate the assignment with flightCount so every bird gets a different
      // slot and consecutive flights vary which bird goes where.
      const slot = slots[(i + flightCount) % slots.length];
      b.spotIndex = slot.idx;
      b.landingClear = +slot.clear.toFixed(2);
      b.landingCrowdClear = !!slot.crowdOk;
      b.landX = slot.x;
      b.landZ = slot.z;
      b.landYaw = angleTo(b.landX, b.landZ, camera.position.x, camera.position.z) * 0.55 + (i - 1) * 0.35;
    });
    return true;
  }

  // Every bird is a sentinel for the whole flock: if ANY other animal (hare,
  // goose, penguin — not just the goose that chases birds) comes within
  // BIRD_FLUSH_RADIUS of any grounded bird, the flock takes off together.
  // Driven by autoSense, so manual/photo QA with setAuto(false) keeps birds
  // calm and clickable.  A short take-off cooldown prevents double triggers.
  function updateBirdFlush(dt) {
    if (birdFlushCooldown > 0) birdFlushCooldown = Math.max(0, birdFlushCooldown - dt);
    if (!autoSense || birdFlushCooldown > 0) return;
    const birds = animals.filter((a) => a.kind === 'birds');
    if (!birds.length || birds.some((b) => b.flyT > 0)) return;
    let hit = null;
    for (const b of birds) {
      for (const a of animals) {
          // The goat stays up on the camper roof; only ground animals (hare,
          // goose, penguin) approaching a sitting bird lift the flock.
        if (a === b || a.kind === 'birds' || a.kind === 'goat') continue;
        const d = Math.hypot(a.x - b.x, a.z - b.z);
        if (d <= BIRD_FLUSH_RADIUS && (!hit || d < hit.dist)) hit = { a, b, dist: d };
      }
    }
    if (!hit) return;
    if (!startBirdFlight()) return;
    birdFlushCooldown = 0.9;
    birdFlushCount += 1;
    birdFlushes.push({
      by: hit.a.kind, id: hit.a.id, dist: +hit.dist.toFixed(2), radius: BIRD_FLUSH_RADIUS,
      birds: birds.map((b) => b.id), at: Date.now(),
    });
    if (birdFlushes.length > 60) birdFlushes.shift();
  }

  /* ── Goose AI: patrol → spot animal → alert → chase → cool down ───────
     Hares are eligible as targets ONLY while their mating scene is active
     (pairT > 0).  Such a love scene is noticed from up to 18 m (more than the
     clearing diameter) and in every direction, still blocked by the camper.
     Ordinary roaming hares are ignored completely (even at point-blank
     range).  Bird spotting/chasing keeps its previous rules and ranges, but
     a visible love scene takes priority over birds. */
  function findGooseTarget(g, wide) {
    const fx = Math.cos(g.yaw), fz = -Math.sin(g.yaw);
    let love = null, loveScore = Infinity;
    let other = null, otherScore = Infinity;
    for (const a of animals) {
      if (a === g) continue;
      if (a.kind !== 'hare' && a.kind !== 'birds') continue; // the goose ignores the penguins
      if (a.fleeT > 0) continue;
      const dx = a.x - g.x, dz = a.z - g.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.05) continue;
      if (a.kind === 'hare') {
        if (!(a.pairT > 0)) continue; // ordinary roaming hares are invisible to the goose
        if (d > GOOSE_LOVE_VISION) continue;
        if (nav.visionBlocked(g.x, g.z, a.x, a.z)) continue;
        if (d < loveScore) { loveScore = d; love = a; }
      } else {
        if (a.flyT > 0) continue;
        const range = wide ? GOOSE_MANUAL_VISION : GOOSE_AUTO_VISION;
        if (d > range) continue;
        if (!wide && d > 1.05) {
          const dot = (dx * fx + dz * fz) / d;
          if (dot < Math.cos(1.12)) continue; // ~±64° field of view
        }
        if (nav.visionBlocked(g.x, g.z, a.x, a.z)) continue;
        if (d < otherScore) { otherScore = d; other = a; }
      }
    }
    // A love scene in sight wins over any nearby bird.
    return love || other;
  }

  function startGooseAlert(g, target, manual) {
    g.mode = 'alert';
    g.alertT = manual ? 0.26 : 0.42;
    g.target = target;
    g.chasePoint = null;
    g.honkT = Math.max(g.honkT, manual ? 0.8 : 0.32);
    g.senseTimer = 0.2;
    g.stuck = 0;
    g.route = null; g.routeGoal = null;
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
    g.route = null; g.routeGoal = null;
    let best = 0, bd = 1e9;
    GOOSE_LOOP.forEach((p, i) => {
      const d = (p[0] - g.x) ** 2 + (p[1] - g.z) ** 2;
      if (d < bd) { bd = d; best = i; }
    });
    g.wpIdx = (best + 1) % GOOSE_LOOP.length;
    g.wpWatchIdx = g.wpIdx; g.wpWatchX = g.x; g.wpWatchZ = g.z; g.wpWatchT = 0;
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
    g.route = null; g.routeGoal = null;
    g.wpWatchIdx = g.wpIdx; g.wpWatchX = g.x; g.wpWatchZ = g.z; g.wpWatchT = 0;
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
      if (g.honkT > 0) { g.wpWatchIdx = g.wpIdx; g.wpWatchX = g.x; g.wpWatchZ = g.z; g.wpWatchT = 0; }
      if (g.mode === 'patrol' && g.honkT <= 0) {
        const wp = GOOSE_LOOP[g.wpIdx];
        const d = Math.hypot(wp[0] - g.x, wp[1] - g.z);
        if (d < 0.6) {
          g.wpIdx = (g.wpIdx + 1) % GOOSE_LOOP.length;
          g.route = null; g.routeGoal = null;
          g.stuck = 0;
          g.wpWatchIdx = g.wpIdx; g.wpWatchX = g.x; g.wpWatchZ = g.z; g.wpWatchT = 0;
        } else {
          const step = followRoute(g, wp[0], wp[1], g.speed, dt, 0.12, GOOSE_STATIC_PAD, 0.01, 99);
          g.stuck = step.moved ? 0 : g.stuck + dt;
          if (g.stuck > 1.2) {
            g.wpIdx = (g.wpIdx + 1) % GOOSE_LOOP.length;
            g.route = null; g.routeGoal = null; g.stuck = 0;
            g.wpWatchIdx = g.wpIdx; g.wpWatchX = g.x; g.wpWatchZ = g.z; g.wpWatchT = 0;
          } else {
            // Real-displacement watchdog: followRoute().moved stays true while
            // the goose micro-slides back and forth against an inflated corner.
            // If it has not gained 0.18 m in 1.0 s, advance to the next patrol
            // point instead of idling there forever (the same idea as the
            // hares' roam/flee watchdogs).
            if (g.wpWatchIdx !== g.wpIdx) {
              g.wpWatchIdx = g.wpIdx; g.wpWatchX = g.x; g.wpWatchZ = g.z; g.wpWatchT = 0;
            }
            g.wpWatchT += dt;
            if (g.wpWatchT >= 1.0) {
              const net = Math.hypot(g.x - g.wpWatchX, g.z - g.wpWatchZ);
              if (net < 0.18) {
                g.wpRescues = (g.wpRescues || 0) + 1;
                g.wpIdx = (g.wpIdx + 1) % GOOSE_LOOP.length;
                g.route = null; g.routeGoal = null; g.stuck = 0;
                g.wpWatchIdx = g.wpIdx; g.wpWatchX = g.x; g.wpWatchZ = g.z; g.wpWatchT = 0;
              } else {
                g.wpWatchX = g.x; g.wpWatchZ = g.z; g.wpWatchT = 0;
              }
            }
          }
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
        minD = 0.62;
      } else {
        tx = g.chasePoint.x; tz = g.chasePoint.z;
        minD = 0.72;
      }
      const d = Math.hypot(tx - g.x, tz - g.z);
      const face = angleTo(g.x, g.z, tx, tz);
      if (d > minD) {
        const step = followRoute(g, tx, tz, g.runSpeed, dt, minD, GOOSE_STATIC_PAD, 0.55, 0.4);
        if (!step.moved && !step.arrived) {
          g.stuck += dt;
          if (g.stuck > 1.0) { g.route = null; g.routeGoal = null; g.replanT = 0; g.stuck = 0; }
        } else {
          g.stuck = 0;
        }
        g.yaw = lerpAngle(g.yaw, step.moved ? Math.atan2(-step.dz, step.dx) : face, damp(step.moved ? 10 : 6, dt));
        speed = step.moved ? g.runSpeed : 0;
      } else {
        g.route = null; g.routeGoal = null;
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
    if (kind === 'hedgehog') {
      const target = source || list[0];
      if (!target || !target.visible) return null;
      if (target.peek > 0.2) {
        target.reactT = target.reactDur; target.reactCount += 1; focusAnimal = target;
        // Click: immediately tuck into the curled spiny ball (rolls slightly
        // out from under the flank), rock there for ~2 s, then uncurl and
        // scurry back under the camper.  Clicking again while curled restarts it.
        target.phase = 'curl'; target.phaseT = 0; target.curlT = 0; target.curlK = 0; target.peek = 1;
        return { message: 'Ёжик свернулся в колючий клубок и замер', triggered: true, curl: true };
      }
      return { message: 'Ёжик сопит под прицепом — подождите, пока он высунет нос', triggered: false };
    }
    if (kind === 'goat') {
      // Clicking the goat (or debug interact('goat')) makes it shake its
      // horned head threateningly; the box-toggle hides it completely.
      const target = source || list[0];
      const triggered = triggerGoatButt(target, 'click');
      focusAnimal = target;
      return { message: triggered ? 'Коза угрожающе мотает рогатой головой' : 'Коза не в настроении бодаться', triggered };
    }
    if (kind === 'hare') {
      if (source && source.pairT > 0) return { message: 'Зайцы заняты друг другом — не мешайте!' };
      // A direct click greets exactly that hare; the debug `interact('hare')`
      // (no source) greets the whole trio.
      for (const a of (source ? [source] : list)) reactAnimal(a);
      focusAnimal = source || list[0];
      const name = source ? source.tipName : null;
      return { message: name ? 'Зайчонок подпрыгнул и стрельнул в сторону — только уши мелькнули' : 'Зайцы подпрыгнули и стрельнули в стороны — только уши мелькнули' };
    }
    if (kind === 'penguin') {
      // The pair stays side by side: only the clicked penguin bows and claps,
      // while its partner gives a small approving nod.
      for (const a of (source ? [source] : list)) reactAnimal(a);
      focusAnimal = source || list[0];
      return { message: source
        ? 'Пингвин поклонился и захлопал ластами — второй одобрительно кивнул'
        : 'Пингвины раскланялись и захлопали ластами' };
    }
    for (const a of list) reactAnimal(a);
    focusAnimal = source || list[0];
    return null;
  }

  function update(t, dt) {
    if (!isActive()) {
      abortGoose(goose);
      clearHearts();
      for (const h of hares) {
        if (h.pairT > 0 || h.pairWith) endHarePair(h);
        h.reactT = 0; h.fleeT = 0; h.fleeSource = null;
        h.route = null; h.routeGoal = null; h.roamTarget = null; h.roamStuck = 0; h.roamPause = 0;
      }
      for (const g of goats) {
        g.buttT = 0; g.headYaw = 0; g.headPitch = 0.055;
        g.jumpT = 0; g.jumpY = 0; g.autoJumps = 0; g.jumpWaitT = 2.2 + g.rng() * 1.6;
        g.coinT = 0; g.coinNext = 0; g.kickLift = 0; g.coinWaitT = 8.0 + g.rng() * 4.0;
        for (const c of g.coins) { g.coinRoot.remove(c.g); for (const m of c.mats) m.dispose(); }
        g.coins.length = 0;
        g.rig.bob.position.y = 0.50; g.rig.bob.rotation.set(0, 0, 0);
        g.rig.headPivot.rotation.set(0, 0.055, 0);
        g.rig.legs.forEach((L) => { L.g.rotation.x = 0; L.g.rotation.z = 0; });
        g.y = g.baseY;
        g.group.position.set(g.x, g.baseY, g.z);
        g.group.rotation.y = g.yaw;
      }
      for (const a of animals) {
        if (a.kind === 'penguin') a.reactT = 0;
        if (a.kind === 'birds') {
          if (a.flyT > 0) {
            // finish an interrupted flight on the planned landing spot
            a.x = a.landX; a.z = a.landZ; a.homeX = a.landX; a.homeZ = a.landZ; a.yaw = a.landYaw;
            a.group.position.set(a.x, 0, a.z); a.group.rotation.y = a.yaw;
          }
          a.flyT = 0; a.reactT = 0;
        }
      }
      birdFlushCooldown = 0;
      hoverAnimal = null; focusAnimal = null;
      return;
    }
    for (const a of animals) {
      if (a.kind === 'goose') continue;
      if (a.reactT > 0) a.reactT = Math.max(0, a.reactT - dt);
      if (a.fleeT > 0) a.fleeT = Math.max(0, a.fleeT - dt);
      if (a.kind === 'goat') updateGoat(a, t, dt);
      else if (a.kind === 'hedgehog') updateHedgehog(a, t, dt);
      else if (a.kind === 'hare') updateHare(a, t, dt, camera, nav, hares);
      else if (a.kind === 'penguin') updatePenguin(a, t, dt, camera);
      else updateBird(a, t, dt, camera, nav);
    }
    updateHarePairs(dt);
    updateHearts(dt, t);
    updateGoose(goose, t, dt);
    updateBirdFlush(dt);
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
    // The hedgehog appears in the pickable/hover list only while its head is
    // actually poking out from under the camper (peek > 0.2); at other times it
    // is just a glimpse under the floor and must not steal clicks from the car.
    return animals.filter((a) => a.group.visible && (a.kind !== 'hedgehog' || a.peek > 0.2)).map((a) => {
      if (a.kind === 'hedgehog') _v.set(a.hitX, a.hitY, a.hitZ);
      else _v.set(a.group.position.x, a.group.position.y + a.hitLift, a.group.position.z);
      _v.project(camera);
      const x = Math.round((_v.x * 0.5 + 0.5) * w);
      const y = Math.round((-_v.y * 0.5 + 0.5) * h);
      return {
        id: a.id, kind: a.kind, name: a.tipName, x, y,
        onScreen: _v.z < 1 && Math.abs(_v.x) < 0.96 && Math.abs(_v.y) < 0.92,
        reacting: a.kind === 'goat' ? a.buttT > 0 : (a.kind === 'hedgehog' ? (a.reactT > 0 || a.phase === 'curl') : (a.reactT > 0 || a.flyT > 0 || a.fleeT > 0 || a.pairT > 0)),
        pairing: a.pairT > 0,
      };
    });
  }

  // QA / debugging helpers: a fixed-step deterministic runner (the page can be
  // frozen with __fauna.hold(true), then advanced in software-only steps) and
  // readable copies of the routing state.  They do not affect normal play.
  function hareDebug() {
    const r = (n) => +n.toFixed(3);
    const pt = (p) => (p ? { x: r(p.x), z: r(p.z) } : null);
    const pts = (arr) => (arr ? arr.map(pt) : null);
    return hares.map((a) => ({
      id: a.id, x: r(a.x), z: r(a.z), yaw: +a.yaw.toFixed(2),
      safe: nav.safe(a.x, a.z, 0.30),
      roam: !!a.roamTarget, roamStuck: +(a.roamStuck || 0).toFixed(2),
      roamPause: +(a.roamPause || 0).toFixed(2), roamSpeed: +a.roamSpeed.toFixed(2),
      target: pt(a.roamTarget), route: pts(a.route), routeIdx: a.routeIdx,
      routeGoal: pt(a.routeGoal), replanT: +(a.replanT || 0).toFixed(2),
      pairT: +(a.pairT || 0).toFixed(2), reactT: +(a.reactT || 0).toFixed(2),
      fleeT: +(a.fleeT || 0).toFixed(2), wasFleeing: !!a.wasFleeing,
      fleeTarget: pt(a.fleeTarget), fleeRoute: pts(a.fleeRoute),
      fleeSource: a.fleeSource ? a.fleeSource.id : null,
      roamRescues: a.roamRescues || 0, fleeRescues: a.fleeRescues || 0,
      crowdDetours: a.crowdDetours || 0, crowdBias: a.crowdBias || 1,
      crowdMoveFails: a.crowdMoveFails || 0, crowdBlockedFrames: a.crowdBlockedFrames || 0,
      crowdBlockedInfo: a.crowdBlockedInfo || null,
    }));
  }

  function crowdDebug() {
    const r = (n) => +n.toFixed(3);
    const reservations = [];
    for (const a of animals) {
      if (a.kind === 'birds' && a.flyT > 0) {
        reservations.push({ id: a.id, type: 'landing', x: r(a.landX), z: r(a.landZ) });
      } else if (a.kind === 'hare') {
        if (a.reactT > 0 && a.jumpTo) reservations.push({ id: a.id, type: 'hop', x: r(a.jumpTo.x), z: r(a.jumpTo.z) });
        if (a.pairT > 0 && a.pairRole === 'mount') reservations.push({ id: a.id, type: 'exit', x: r(a.pairExitX), z: r(a.pairExitZ) });
      }
    }
    return {
      radii: { ...GROUND_BODY_RADIUS }, buffer: CROWD_BUFFER,
      reservations,
      animals: animals.filter((a) => GROUND_BODY_RADIUS[a.kind]).map((a) => ({
        id: a.id, kind: a.kind, x: r(a.x), z: r(a.z), radius: GROUND_BODY_RADIUS[a.kind],
        grounded: a.kind !== 'birds' || !(a.flyT > 0),
        flying: a.kind === 'birds' && a.flyT > 0,
        landing: a.kind === 'birds' && a.flyT > 0 ? { x: r(a.landX), z: r(a.landZ) } : null,
        flyT: +(a.flyT || 0).toFixed(2), reactT: +(a.reactT || 0).toFixed(2),
        fleeT: +(a.fleeT || 0).toFixed(2), pairT: +(a.pairT || 0).toFixed(2),
        pairWith: a.pairWith ? a.pairWith.id : null, pairRole: a.pairRole || null,
        mode: a.mode || null, target: a.target ? a.target.id : null,
        detours: a.crowdDetours || 0, bias: a.crowdBias || 1,
      })),
    };
  }

  function birdDebug() {
    return animals.filter((a) => a.kind === 'birds').map((a) => ({
      id: a.id, x: +a.x.toFixed(3), z: +a.z.toFixed(3),
      homeX: +a.homeX.toFixed(3), homeZ: +a.homeZ.toFixed(3),
      flyT: +a.flyT.toFixed(2), reactT: +(a.reactT || 0).toFixed(2),
      landX: +a.landX.toFixed(3), landZ: +a.landZ.toFixed(3),
      spotIndex: a.spotIndex, landingClear: a.landingClear == null ? null : a.landingClear,
      landingCrowdClear: a.landingCrowdClear == null ? null : !!a.landingCrowdClear,
      flying: a.flyT > 0, y: +a.group.position.y.toFixed(2),
    }));
  }

  function goatDebug() {
    return goats.map((a) => {
      const want = Math.atan2(-(a.fire.z - a.z), a.fire.x - a.x);
      const err = Math.atan2(Math.sin(a.yaw - want), Math.cos(a.yaw - want));
      return {
        id: a.id, x: +a.x.toFixed(3), z: +a.z.toFixed(3), y: +a.y.toFixed(3),
        baseY: +a.baseY.toFixed(3), yaw: +a.yaw.toFixed(4), yawToFire: +want.toFixed(4), yawToTree: +want.toFixed(4),
        facingError: +err.toFixed(4), fire: { ...a.fire }, tree: { ...a.fire }, scale: a.scale,
        visible: a.group.visible, boxVisible, standing: true,
        buttT: +a.buttT.toFixed(2), clickButts: a.clickButts, reactCount: a.reactCount,
        autoButts: 0, autoJumps: a.autoJumps, jumpT: +a.jumpT.toFixed(3), jumpY: +a.jumpY.toFixed(3),
        jumpDur: a.jumpDur, hops: a.hops, jumpWaitT: +a.jumpWaitT.toFixed(2),
        headYaw: +a.headYaw.toFixed(3), headPitch: +a.headPitch.toFixed(3),
        hitLift: a.hitLift, hitRadius: a.hitRadius,
        kickFoot: { ...a.kick },
        coinPeriod: a.coinPeriod, coinWaitT: +a.coinWaitT.toFixed(2), coinT: +a.coinT.toFixed(2), coinEvents: a.coinEvents,
        coinStrikes: a.coinStrikes, coinTotal: a.coinTotal, coinsAlive: a.coins.length,
        coinDur: a.coinDur, coinImpacts: [...a.coinImpacts], coinPayout: GOAT_COIN_PAYOUT.slice(), kickLift: +a.kickLift.toFixed(3),
        legs: a.rig.legs.map((L) => ({ front: L.front, s: L.s, z: +L.g.rotation.z.toFixed(3), x: +L.g.rotation.x.toFixed(4) })),
        hooves: a.rig.legs.map((L) => {
          const m = L.g.children[2];
          const mat = m && m.material;
          return {
            front: L.front, s: L.s, name: m ? m.name : null,
            color: mat && mat.color ? '#' + mat.color.getHexString() : null,
            metalness: mat && mat.metalness != null ? +mat.metalness.toFixed(2) : null,
            isSilver: !!(mat && mat.metalness >= 0.5 && mat.color && mat.color.r > 0.6 && mat.color.b > 0.6),
          };
        }),
        palette: {
          coat: '#' + M.goatCoat.color.getHexString(),
          coatEmissive: '#' + M.goatCoat.emissive.getHexString(),
          coatEmissiveIntensity: +M.goatCoat.emissiveIntensity.toFixed(2),
          coatDark: '#' + M.goatCoatDark.color.getHexString(),
          cream: '#' + M.goatCream.color.getHexString(),
          horn: '#' + M.goatHorn.color.getHexString(),
          leg: '#' + M.goatLeg.color.getHexString(),
          silverHoofColor: '#' + M.goatHoofSilver.color.getHexString(),
        },
        silverHoofGlow: {
          active: !!(a.rig.hoofGlow && a.rig.hoofGlow.visible),
          opacity: a.rig.hoofGlow ? +a.rig.hoofGlow.material.opacity.toFixed(3) : 0,
          scale: a.rig.hoofGlow ? +a.rig.hoofGlow.scale.x.toFixed(3) : 0,
          light: a.rig.hoofGlowLight ? +a.rig.hoofGlowLight.intensity.toFixed(3) : 0,
          emissiveIntensity: +M.goatHoofSilver.emissiveIntensity.toFixed(3),
          glowK: +(a.hoofGlowK || 0).toFixed(3),
          coinT: +a.coinT.toFixed(3),
        },
        coinSymbols: { ...a.coinSymbols }, coinLifetime: GOAT_COIN_LIFETIME, coinHold: GOAT_COIN_HOLD, coinFade: GOAT_COIN_FADE,
        coins: a.coins.map((c) => ({
          x: +c.x.toFixed(3), y: +c.y.toFixed(3), z: +c.z.toFixed(3), age: +c.age.toFixed(2),
          symbol: c.symbol, currency: c.currency, landed: c.landed, landAge: c.landAge ? +c.landAge.toFixed(2) : 0,
          hold: c.hold, fadeDur: c.fadeDur,
          opacity: c.landed ? +(clamp01(1 - (c.landAge - c.hold) / c.fadeDur)).toFixed(3) : 1,
          tx: +c.tx.toFixed(3), tz: +c.tz.toFixed(3), gy: c.gy,
          vx: +c.vx.toFixed(2), vy0: +c.vy0.toFixed(2), vz: +c.vz.toFixed(2), T: +c.T.toFixed(2),
        })),
        hoofprints: {
          count: a.hoofprints.length,
          trail: a.hoofprints.filter((p) => p.place === 'trail').length,
          hoof: a.hoofprints.filter((p) => p.place === 'hoof').length,
          ground: a.hoofprints.filter((p) => p.place === 'ground').length,
          marks: a.hoofprints.map((p) => ({ id: p.id, x: p.x, z: p.z, y: p.y, yaw: +p.yaw.toFixed(3), place: p.place })),
        },
      };
    });
  }

  function hedgehogDebug() {
    const a = hedgehog;
    a.group.updateWorldMatrix(true, true);
    const nw = a.rig.nose.getWorldPosition(new THREE.Vector3());
    const hw = a.rig.head.getWorldPosition(new THREE.Vector3());
    const bw = a.rig.ball.getWorldPosition(new THREE.Vector3());
    const r = (n) => +n.toFixed(3);
    return [{
      id: a.id, kind: 'hedgehog', name: a.tipName, visible: !!(a.visible && a.group.visible),
      phase: a.phase, phaseT: r(a.phaseT), portal: a.portal ? a.portal.key : null, portalIdx: a.portalIdx,
      x: r(a.x), z: r(a.z), yaw: r(a.yaw), peek: r(a.peek), peeks: a.peeks, peeksByPortal: { ...a.peeksByPortal },
      sniffT: r(a.sniffT), sniffs: a.sniffsTotal, sniffCyclesNow: a.sniffCycles, reactT: r(a.reactT), reactCount: a.reactCount,
      curlT: r(a.curlT), curlK: r(a.curlK), ballVisible: a.rig.ball.visible, ballScale: r(a.rig.ball.scale.x), ball: { x: r(bw.x), y: r(bw.y), z: r(bw.z) },
      coreScale: r(a.rig.core.scale.x), headScale: r(a.rig.head.scale.x), headRoll: r(a.rig.head.rotation.z), pawScale: r(a.rig.paws[0].scale.x), pawY: r(a.rig.paws[0].position.y), earScale: r(a.rig.earL.scale.x),
      ballRot: { z: r(a.rig.ball.rotation.z), x: r(a.rig.ball.rotation.x) },
      ballKids: a.rig.ball.children.length, ballBox: (() => { const bb = new THREE.Box3().setFromObject(a.rig.ball); return { min: [r(bb.min.x), r(bb.min.y), r(bb.min.z)], max: [r(bb.max.x), r(bb.max.y), r(bb.max.z)], size: [r(bb.max.x - bb.min.x), r(bb.max.y - bb.min.y), r(bb.max.z - bb.min.z)] }; })(),
      coreBox: (() => { const bb = new THREE.Box3().setFromObject(a.rig.core); return { size: [r(bb.max.x - bb.min.x), r(bb.max.y - bb.min.y), r(bb.max.z - bb.min.z)] }; })(),
      childBoxes: a.rig.bob.children.map((c) => { const bb = new THREE.Box3().setFromObject(c); return { n: c.name || c.type, kids: c.children.length, vis: c.visible, size: [r(bb.max.x - bb.min.x), r(bb.max.y - bb.min.y), r(bb.max.z - bb.min.z)] }; }),
      rootBox: (() => { const bb = new THREE.Box3().setFromObject(a.group); return { size: [r(bb.max.x - bb.min.x), r(bb.max.y - bb.min.y), r(bb.max.z - bb.min.z)] }; })(),
      hit: { x: r(a.hitX), y: r(a.hitY), z: r(a.hitZ) },
      head: { x: r(hw.x), y: r(hw.y), z: r(hw.z) },
      nose: { x: r(nw.x), y: r(nw.y), z: r(nw.z) },
      headPos: { x: r(a.rig.head.position.x), y: r(a.rig.head.position.y), z: r(a.rig.head.position.z) },
      headRot: { y: r(a.rig.head.rotation.y), z: r(a.rig.head.rotation.z) },
      bobY: r(a.rig.bob.position.y),
      bodyInsideCamper: a.x > -2.08 && a.x < 0.70 && a.z > HEDGE_EDGE_L - 0.03 && a.z < HEDGE_EDGE_R + 0.03,
      noseOutsideFlank: nw.z > HEDGE_EDGE_R + 0.05 || nw.z < HEDGE_EDGE_L - 0.05,
    }];
  }

  // Test-only placement: move a named animal to a safe arbitrary point without
  // touching its species' animation.  Used by deterministic QA probes.
  function placeAnimal(id, x, z, wpIdx = null) {
    const a = animals.find((q) => q.id === id);
    if (!a) return null;
    a.x = x; a.z = z; a.homeX = x; a.homeZ = z;
    if (a.kind === 'hare') {
      a.roamTarget = null; a.route = null; a.routeGoal = null; a.replanT = 0;
      a.fleeT = 0; a.fleeSource = null; a.fleeTarget = null; a.fleeRoute = null;
      a.pairT = 0; a.reactT = 0; a.roamStuck = 0; a.wasFleeing = false;
    } else if (a.kind === 'birds') {
      a.flyT = 0; a.reactT = 0; a.landX = x; a.landZ = z;
    } else if (a.kind === 'goose') {
      a.route = null; a.routeGoal = null; a.stuck = 0; a.senseTimer = 0.16;
      // QA-only: optionally place the goose on a specific patrol leg.  Used by
      // goose_rear_corner_qa to start exactly in the right-rear corner pocket.
      if (wpIdx != null && Number.isFinite(wpIdx)) {
        const k = ((Math.round(wpIdx) % GOOSE_LOOP.length) + GOOSE_LOOP.length) % GOOSE_LOOP.length;
        a.wpIdx = k; a.mode = 'patrol'; a.target = null; a.chasePoint = null;
        a.alertT = 0; a.chaseT = 0; a.honkT = 0; a.cooldown = 0; a.reactT = 0;
        a.wpRescues = 0; a.stuck = 0;
        a.wpWatchIdx = k; a.wpWatchX = x; a.wpWatchZ = z; a.wpWatchT = 0;
      }
    } else if (a.kind === 'hedgehog') {
      a.phase = 'idle'; a.phaseT = 0.05; a.portalIdx = -1; a.peek = 0; a.reactT = 0; a.curlT = 0; a.curlK = 0;
    }
    a.group.position.x = x; a.group.position.z = z;
    return { id: a.id, x, z };
  }

  // Test-only route override: send a roaming hare to an explicit safe point so
  // deterministic QA can stage a blocker on the straight line between them.
  function setHareTarget(id, x, z) {
    const a = hares.find((h) => h.id === id);
    if (!a) return null;
    a.reactT = 0; a.fleeT = 0; a.fleeSource = null; a.wasFleeing = false;
    a.pairT = 0; a.pairWith = null; a.pairRole = null;
    a.roamTarget = { x, z }; a.roamPause = 0; a.roamStuck = 0;
    a.route = null; a.routeGoal = null; a.replanT = 0;
    a.roamAnchorTarget = a.roamTarget;
    a.roamAnchorX = a.x; a.roamAnchorZ = a.z; a.roamAnchorT = 0;
    return { id: a.id, x, z };
  }

  return {
    group, animals, counts, interact, update, screenPositions, clearHover,
    hareDebug, birdDebug, goatDebug, hedgehogDebug, crowdDebug, placeAnimal, setHareTarget, setLove, setBoxVisible,
    // winter = white Arctic hare coats (default), summer = brown coats
    setWinter: (on) => {
      applyHareCoat(on);
      // The fiery goat is a WINTER-ONLY character (symbol of the coming year):
      // it stands on the roof snow at ≈2.67 m in winter and is completely
      // absent in the summer scene — hidden, not pickable, no prints, no
      // coins and no silver-hoof glow.  Winter restores it on the roof snow.
      for (const g of goats) {
        const winter = !!on;
        g.group.visible = winter;
        g.baseY = GOAT_ROOF.baseYWinter;
        g.jumpT = 0; g.jumpY = 0; g.buttT = 0;
        g.y = g.baseY;
        g.group.position.set(g.x, g.baseY, g.z);
        // reset the pawing schedule and clear any coins / glow left over
        g.coinT = 0; g.coinNext = 0; g.coinStrikes = 0; g.kickLift = 0; g.hoofGlowK = 0;
        g.coinWaitT = 8.0 + g.rng() * 4.0;
        for (const c of g.coins) { g.coinRoot.remove(c.g); for (const m of c.mats) m.dispose(); }
        g.coins.length = 0;
        M.goatHoofSilver.emissiveIntensity = 0;
        if (g.rig.hoofGlow) { g.rig.hoofGlow.visible = false; g.rig.hoofGlow.material.opacity = 0; g.rig.hoofGlow.scale.setScalar(0.02); }
        if (g.rig.hoofGlowLight) g.rig.hoofGlowLight.intensity = 0;
        if (!winter) {
          g.rig.bob.position.y = 0.50;
          g.rig.bob.rotation.set(0, 0, 0);
          g.rig.headPivot.rotation.set(0, 0.055, 0);
          g.rig.legs.forEach((L) => { L.g.rotation.x = 0; L.g.rotation.z = 0; });
        }
      }
      // Summer-only hedgehog under the camper: shown & reset in summer, hidden
      // (and not pickable) in winter.  It is never on the snow.
      resetHedgehog(hedgehog, !on);
      if (on && (hoverAnimal === hedgehog || focusAnimal === hedgehog)) { hoverAnimal = null; focusAnimal = null; }
      if (!on) { hoverAnimal = null; focusAnimal = null; }
      return hareWinter;
    },
    harePalette: () => ({
      winter: hareWinter,
      colors: Object.fromEntries(Object.keys(HARE_COAT.winter).map((k) => [k, '#' + M[k].color.getHexString()])),
    }),
    setAuto: (on) => { autoSense = !!on; },
    gooseInfo: () => ({
      mode: goose.mode, x: +goose.x.toFixed(2), z: +goose.z.toFixed(2),
      target: goose.target ? goose.target.id : null, alertT: +goose.alertT.toFixed(2),
      targetX: goose.target && Number.isFinite(goose.target.x) ? +goose.target.x.toFixed(2) : null,
      targetKind: goose.target ? String(goose.target.kind) : null,
      chaseT: +goose.chaseT.toFixed(2), honkT: +goose.honkT.toFixed(2), cooldown: +goose.cooldown.toFixed(2),
      wp: goose.wpIdx, stuck: +goose.stuck.toFixed(2), routeLen: goose.route ? goose.route.length : 0,
      wpRescues: goose.wpRescues || 0,
      autoVision: GOOSE_AUTO_VISION, manualVision: GOOSE_MANUAL_VISION, loveVision: GOOSE_LOVE_VISION,
    }),
    navSafe: (x, z, pad = 0.2) => nav.safe(x, z, pad),
    routeTo: (sx, sz, tx, tz, pad = 0.28) => nav.planRoute(sx, sz, tx, tz, pad),
    gooseLoop: () => GOOSE_LOOP.map((p) => [+p[0].toFixed(2), +p[1].toFixed(2)]),
    birdFlushes: () => birdFlushes.slice(),
    birdFlushInfo: () => ({
      count: birdFlushCount, radius: BIRD_FLUSH_RADIUS, landSep: BIRD_LAND_SEP,
      cooldown: +birdFlushCooldown.toFixed(2),
      last: birdFlushes.length ? birdFlushes[birdFlushes.length - 1] : null,
    }),
    pickAt: (x, y) => { const a = pick(x, y); return a ? a.id : null; },
    events: () => gooseEvents.slice(),
    pairs: () => ({
      love,
      count: pairCount,
      hearts: heartFx.length,
      active: hares.filter((a) => a.pairT > 0).map((a) => ({
        id: a.id, role: a.pairRole, with: a.pairWith ? a.pairWith.id : null,
        t: +a.pairT.toFixed(2), cool: +a.pairCool.toFixed(1),
      })),
      cooldowns: hares.map((a) => +a.pairCool.toFixed(1)),
      positions: hares.map((a) => ({ id: a.id, x: +a.x.toFixed(2), z: +a.z.toFixed(2), roam: !!a.roamTarget })),
    }),
    get flying() { return animals.some((a) => a.kind === 'birds' && a.flyT > 0); },
    get focusId() { return focusAnimal ? focusAnimal.id : null; },
    get hoverId() { return hoverAnimal ? hoverAnimal.id : null; },
  };
}
