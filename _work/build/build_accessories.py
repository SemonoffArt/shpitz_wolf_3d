"""Detachable accessories: UseRoof awning cassette (rear bike rack removed per customer request)."""
from __future__ import annotations

import math
from math import cos, sin, pi, radians, sqrt

import bpy
from mathutils import Vector

from wolf_common import (
    MATS, Z_TOP, add_bevel, add_weighted_normals, clamp, cube_obj, cylinder_obj, lathe_obj, lerp,
    material, new_mesh_obj, recalc_normals, shade_smooth, smoothstep, srgb, sweep_tube, text_on_surface,
)
from build_under import beam_between, bolt, remap_rear_surface_objects, rod_between


# ===========================================================================
# AWNING / USE ROOF
# ===========================================================================
AWN_X0, AWN_X1 = 0.190, 2.620
AWN_YC = -1.085      # cassette mounted on the right side wall (y=-1.000), not on the roof
AWN_ZC = 2.405
AWN_A = 0.105
AWN_B = 0.086


def _awn_t(x):
    return clamp((x - AWN_X0) / (AWN_X1 - AWN_X0))


def awn_scale(x):
    t = _awn_t(x)
    e = min(t, 1.0 - t) / 0.060
    return 0.60 + 0.40 * smoothstep(e)


def awn_radii(x):
    s = awn_scale(x)
    return AWN_A * s, AWN_B * s


def _awn_env(t):
    return (sin(pi * t) ** 0.35) if 0.0 < t < 1.0 else 0.0


def _awn_wr(t, th):
    env = _awn_env(t)
    return 1.0 + env * (0.036 * sin(10.5 * pi * t + 2.2 * sin(th) + 1.0 * cos(th))
                        + 0.019 * sin(24.0 * pi * t - 3.0 * th + 0.4)
                        + 0.010 * sin(46.0 * pi * t + 5.0 * th))


def awn_ring_point(x, th, scale=1.0):
    """Actual point on the wrinkled bag surface at station x, angle th."""
    t = _awn_t(x)
    a, b = awn_radii(x)
    env = _awn_env(t)
    w = _awn_wr(t, th)
    xx = x + 0.0025 * env * sin(6.0 * th + 21.0 * t)
    yy = AWN_YC + a * cos(th) * w * scale + 0.0025 * env * sin(8.0 * t + 2.0 * th)
    zz = AWN_ZC + b * sin(th) * w * scale + 0.0020 * env * sin(12.0 * t + th)
    return Vector((xx, yy, zz))


def awn_outer_y(x, z):
    """Approximate (unwrinkled) outer side (-Y) of the awning bag at world x, z."""
    a, b = awn_radii(x)
    q = clamp(abs((z - AWN_ZC) / b), 0.0, 0.9999)
    return AWN_YC - a * (1.0 - q**4) ** 0.25


def awn_side_mapper(cx, cz):
    def m(u, v, d):
        x = cx + u
        z = cz + v
        y = awn_outer_y(x, z) - d - 0.001
        return (x, y, z)
    return m


def build_awning(coll):
    objs = []
    NX, NT = 116, 48
    verts = []
    ring_idx = []
    for ix in range(NX + 1):
        t = ix / NX
        x = lerp(AWN_X0, AWN_X1, t)
        a, b = awn_radii(x)
        env = _awn_env(t)
        ring = []
        for it in range(NT):
            th = 2 * pi * it / NT
            # gentle soft-bag wrinkles, mostly longitudinal with twisting folds
            wr = _awn_wr(t, th)
            xx = x + 0.0025 * env * sin(6.0 * th + 21.0 * t)
            yy = AWN_YC + a * cos(th) * wr + 0.0025 * env * sin(8.0 * t + 2.0 * th)
            zz = AWN_ZC + b * sin(th) * wr + 0.0020 * env * sin(12.0 * t + th)
            ring.append(len(verts))
            verts.append((xx, yy, zz))
        ring_idx.append(ring)
    faces = []
    for ix in range(NX):
        r0, r1 = ring_idx[ix], ring_idx[ix + 1]
        for it in range(NT):
            jt = (it + 1) % NT
            faces.append((r0[it], r0[jt], r1[jt], r1[it]))
    # end caps (slightly pillowed with one inner ring each)
    for end, is_front in ((0, False), (1, True)):
        bnd = ring_idx[end]
        x = AWN_X1 if is_front else AWN_X0
        a, b = awn_radii(x)
        sgn = 1 if is_front else -1
        cidx = len(verts)
        verts.append((x, AWN_YC, AWN_ZC))
        inner = []
        for it in range(NT):
            th = 2 * pi * it / NT
            inner.append(len(verts))
            verts.append((x + sgn * 0.008, AWN_YC + 0.56 * a * cos(th), AWN_ZC + 0.56 * b * sin(th)))
        for it in range(NT):
            jt = (it + 1) % NT
            faces.append((bnd[it], bnd[jt], inner[jt], inner[it]))
            faces.append((inner[it], inner[jt], cidx))
    bag = new_mesh_obj("Awning_UseRoof_Bag", verts, faces, coll, mat=material("Awning_Fabric"), smooth=True)
    recalc_normals(bag)
    objs.append(bag)

    # dark hem / seam along the outer lower edge of the bag
    for k, (dfy, dfz) in enumerate(((0.72, -0.70), (0.34, -0.93))):
        pts = []
        for i in range(70):
            x = lerp(AWN_X0 + 0.06, AWN_X1 - 0.06, i / 69)
            a, b = awn_radii(x)
            pts.append((x, AWN_YC - a * dfy - 0.002, AWN_ZC + b * dfz - 0.002))
        objs.append(sweep_tube(f"Awning_Hem_{k+1}", pts, 0.0048 if k == 0 else 0.0036,
                               material("Awning_Fabric_Dark"), coll, sides=8, closed=False, caps=True))

    # folded end hems (slightly darker fabric collars) - thin dark bands at the two ends
    for end, is_front in ((0, False), (1, True)):
        bx = AWN_X1 - 0.055 if is_front else AWN_X0 + 0.055
        pts = [awn_ring_point(bx, 2 * pi * i / 56, scale=1.018) for i in range(56)]
        objs.append(sweep_tube(f"Awning_EndHem_{'Front' if is_front else 'Rear'}", pts, 0.0055,
                               material("Awning_Fabric_Dark"), coll, sides=10, closed=True, caps=False))

    # Mounting hardware is installed BEHIND the cassette cover ("крепление
    # маркизы за чехлом"): the brackets and short support studs sit between
    # the right wall and the bag and are hidden by the bag in every exterior
    # view.  Nothing is exposed below the awning.
    for k, ax in enumerate((0.36, 2.45)):
        p_wall = Vector((ax, -1.001, 2.405))
        p_mid = Vector((ax, -1.036, 2.405))
        p_core = Vector((ax, AWN_YC + 0.006, AWN_ZC))
        objs.append(sweep_tube(f"Awning_SupportArm_{k+1}",
                               [p_wall, p_mid, p_core], 0.013, material("Steel_Black"), coll,
                               sides=12, closed=False, caps=True))
        # mounting plate bolted to the right side wall, hidden behind the bag
        objs.append(cube_obj(f"Awning_SideBracket_{k+1}", (0.100, 0.014, 0.086), loc=(ax, -1.004, 2.405),
                             mat=material("Plastic_Charcoal"), coll=coll, bevel=0.010, segs=3))
        objs.append(cube_obj(f"Awning_SideBracketFoot_{k+1}", (0.120, 0.014, 0.026), loc=(ax, -1.004, 2.362),
                             mat=material("Steel_Dark"), coll=coll, bevel=0.007, segs=2))
        objs.append(bolt(f"Awning_SideBracketBolt_{k+1}", (ax, -1.014, 2.405), 0.013, 0.010,
                         material("Chrome_Dull"), coll, axis="Y", sides=6, bevel=0.002))
    # "UseRoof" printed logo, following the curved outer face near the front end
    mp = awn_side_mapper(2.270, AWN_ZC)
    logo = text_on_surface("Awning_UseRoof_Logo", "UseRoof", "segoeuiz.ttf", 0.087, mp,
                           center_u=0.0, center_v=0.0, depth=0.0002, mat=material("UseRoof_Ink"), coll=coll,
                           extrude=0.0012, bevel=0.0002, spacing=0.96)
    objs.append(logo)
    return objs


def build_all(colls):
    # Rear bike rack (117 parts) removed completely per the customer request;
    # only the awning cassette remains here.
    build_awning(colls["awning"])
