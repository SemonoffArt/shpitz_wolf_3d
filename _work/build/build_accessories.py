"""Detachable accessories: UseRoof awning cassette and rear bike rack."""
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


# ===========================================================================
# REAR BIKE RACK (folded / stowed, as in the user's rear photo)
# ===========================================================================
def _rack_bolt(name, coll, x, y, z, r=0.006, mat="Chrome_Dull"):
    return bolt(name, (x, y, z), r, 0.006, material(mat), coll, axis="X", sides=12, bevel=0.0015)


def build_bike_rack(coll):
    objs = []
    galv = material("Steel_Galvanized")
    galvd = material("Steel_Galvanized_Dark")
    black = material("Steel_Black")
    pblack = material("Plastic_BlackTrim")
    chrome = material("Chrome_Dull")

    # --- outer vertical galvanised uprights
    for sign, lab in ((-1, "R"), (1, "L")):
        y = sign * 0.735
        objs.append(cube_obj(f"BikeRack_OuterUpright_{lab}", (0.013, 0.047, 1.245), loc=(-0.061, y, 1.730),
                             mat=galv, coll=coll, bevel=0.006, segs=3))
        # top hook/bend toward the body
        objs.append(cube_obj(f"BikeRack_OuterTopHook_{lab}", (0.040, 0.060, 0.022), loc=(-0.045, y, 2.350),
                             mat=galv, coll=coll, bevel=0.006, segs=2))
        objs.append(cube_obj(f"BikeRack_OuterTopPad_{lab}", (0.020, 0.070, 0.042), loc=(-0.022, y, 2.350),
                             mat=pblack, coll=coll, bevel=0.008, segs=3))
        # bottom foot plates + mounting bolts
        objs.append(cube_obj(f"BikeRack_OuterFoot_{lab}", (0.032, 0.085, 0.030), loc=(-0.030, y, 1.116),
                             mat=galv, coll=coll, bevel=0.007, segs=2))
        for bi, zz in enumerate((1.135, 1.56, 1.84, 2.13, 2.31)):
            objs.append(_rack_bolt(f"BikeRack_OuterBolt_{lab}{bi+1}", coll, -0.071, y + (0.010 if bi % 2 else -0.010), zz))
        # an extended lower strap with slots
        objs.append(cube_obj(f"BikeRack_OuterLowerStrap_{lab}", (0.011, 0.033, 0.250), loc=(-0.061, y + sign * 0.004, 1.245),
                             mat=galvd, coll=coll, bevel=0.005, segs=2))
        for bi, zz in enumerate((1.16, 1.25, 1.34)):
            objs.append(cube_obj(f"BikeRack_OuterStrapSlot_{lab}{bi+1}", (0.003, 0.012, 0.028), loc=(-0.068, y + sign * 0.004, zz),
                                 mat=material("Rubber_Matte"), coll=coll, bevel=0.004, segs=2))
        # black rubber pads behind the bolts
        for bi, zz in enumerate((1.60, 1.90, 2.20)):
            objs.append(cube_obj(f"BikeRack_OuterPad_{lab}{bi+1}", (0.008, 0.060, 0.055), loc=(-0.035, y, zz),
                                 mat=pblack, coll=coll, bevel=0.007, segs=2))

    # --- inner shorter uprights
    for sign, lab in ((-1, "R"), (1, "L")):
        y = sign * 0.415
        # mounted only ABOVE the panoramic rear window (mapped z ~1.93..2.33)
        objs.append(cube_obj(f"BikeRack_InnerUpright_{lab}", (0.013, 0.042, 0.410), loc=(-0.079, y, 2.140),
                             mat=galv, coll=coll, bevel=0.005, segs=3))
        objs.append(cube_obj(f"BikeRack_InnerTopHook_{lab}", (0.036, 0.050, 0.024), loc=(-0.060, y, 2.345),
                             mat=galvd, coll=coll, bevel=0.006, segs=2))
        objs.append(cube_obj(f"BikeRack_InnerFoot_{lab}", (0.030, 0.060, 0.024), loc=(-0.058, y, 1.944),
                             mat=galv, coll=coll, bevel=0.006, segs=2))
        for bi, zz in enumerate((1.98, 2.11, 2.26, 2.33)):
            objs.append(_rack_bolt(f"BikeRack_InnerBolt_{lab}{bi+1}", coll, -0.086, y + (0.008 if bi % 2 else -0.008), zz))
            objs.append(_rack_bolt(f"BikeRack_InnerFootBolt_{lab}{bi+1}", coll, -0.028, y + (0.012 if bi % 2 else -0.012), 1.945, r=0.007))

    # --- black horizontal rails
    rails = [
        ("Top", 2.290, -0.094, 1.460, 0.040, 0.036),
        ("Middle", 2.138, -0.091, 1.420, 0.034, 0.032),
        ("Lower", 2.002, -0.086, 1.360, 0.028, 0.026),
    ]
    for name, z, x, length, hx, hz in rails:
        objs.append(cube_obj(f"BikeRack_{name}Rail", (hx, length, hz), loc=(x, 0.0, z), mat=black, coll=coll,
                             bevel=0.010, segs=3))
        # end caps
        for k, y in enumerate((-length / 2, length / 2)):
            objs.append(cube_obj(f"BikeRack_{name}RailEnd_{k+1}", (hx * 0.86, 0.024, hz * 0.86),
                                 loc=(x, y, z), mat=material("Plastic_Charcoal"), coll=coll, bevel=0.007, segs=3))
        # little rivets along the bar
        for k, y in enumerate((-0.43, -0.31, -0.06, 0.12, 0.34, 0.46)):
            if abs(y) > length / 2 - 0.04:
                continue
            objs.append(cylinder_obj(f"BikeRack_{name}RailRivet_{k+1}", 0.0055, 0.004, loc=(x - hx / 2 - 0.001, y, z),
                                     rot=(0, radians(90), 0), mat=chrome, coll=coll, vertices=12, bevel=0.0015, segs=2))

    # --- silver tie-down / mounting strap plates across the bottom bar
    objs.append(cube_obj("BikeRack_LowerCrossStrap", (0.012, 0.240, 0.048), loc=(-0.079, 0.0, 1.972),
                         mat=galvd, coll=coll, bevel=0.005, segs=2))
    for k, y in enumerate((-0.072, 0.072)):
        objs.append(_rack_bolt(f"BikeRack_LowerStrapBolt_{k+1}", coll, -0.087, y, 1.972, r=0.008))

    # --- diagonal bike-clamp arms with black grips and clamp blocks
    arms = [
        ((-0.620, 2.008, -0.135), (0.140, 2.322, -0.146), "A"),
        ((-0.380, 2.022, -0.130), (0.300, 2.285, -0.154), "B"),
        ((0.360, 2.082, -0.133), (0.620, 2.300, -0.143), "C"),
    ]
    for p1, p2, lab in arms:
        v1 = Vector((p1[2], p1[0], p1[1]))
        v2 = Vector((p2[2], p2[0], p2[1]))
        objs.append(rod_between(f"BikeRack_ClampArm_{lab}", v1, v2, 0.0115, black, coll, vertices=16, bevel=0.002))
        # clamp block near the upper end
        top = v1.lerp(v2, 0.90)
        objs.append(cube_obj(f"BikeRack_ClampBlock_{lab}", (0.042, 0.062, 0.050), loc=(top.x, top.y, top.z),
                             mat=pblack, coll=coll, bevel=0.010, segs=3))
        objs.append(cylinder_obj(f"BikeRack_ClampKnob_{lab}", 0.024, 0.050, loc=(top.x - 0.010, top.y + 0.046, top.z + 0.010),
                                 rot=(radians(90), 0, 0), mat=black, coll=coll, vertices=24, bevel=0.007, segs=3))
        # pivot block at the lower end
        bot = v1
        objs.append(cube_obj(f"BikeRack_ClampPivot_{lab}", (0.046, 0.055, 0.050), loc=(bot.x, bot.y, bot.z),
                             mat=galvd, coll=coll, bevel=0.009, segs=3))
        objs.append(_rack_bolt(f"BikeRack_ClampPivotBolt_{lab}", coll, bot.x - 0.028, bot.y, bot.z, r=0.009))

    # --- central lockable clamp / vertical tie rod
    v1 = Vector((-0.119, -0.058, 2.108))
    v2 = Vector((-0.145, -0.025, 2.352))
    objs.append(rod_between("BikeRack_CentreRod", v1, v2, 0.010, black, coll, vertices=16, bevel=0.002))
    objs.append(cube_obj("BikeRack_CentreClampBase", (0.044, 0.060, 0.044), loc=(-0.123, -0.062, 2.112), mat=pblack, coll=coll,
                         bevel=0.010, segs=3))
    objs.append(cube_obj("BikeRack_CentreClampHead", (0.048, 0.060, 0.052), loc=(-0.143, -0.024, 2.342), mat=pblack, coll=coll,
                         bevel=0.011, segs=3))
    objs.append(cylinder_obj("BikeRack_CentreKnob", 0.022, 0.052, loc=(-0.152, 0.004, 2.370), rot=(radians(90), 0, 0),
                             mat=black, coll=coll, vertices=24, bevel=0.007, segs=3))
    # a rubber T-handle sticking to the left as in the reference
    objs.append(rod_between("BikeRack_CentreTBar", (-0.147, -0.04, 2.388), (-0.147, 0.09, 2.388), 0.012, black, coll,
                            vertices=16, bevel=0.003))
    objs.append(cylinder_obj("BikeRack_CentreTGrip", 0.021, 0.072, loc=(-0.147, 0.09, 2.388), rot=(radians(90), 0, 0),
                             mat=pblack, coll=coll, vertices=24, bevel=0.008, segs=3))

    # --- lower mounting latch brackets (two, below the window)
    for sign, lab in ((-1, "R"), (1, "L")):
        y = sign * 0.405
        objs.append(cube_obj(f"BikeRack_LowerLatchPlate_{lab}", (0.030, 0.068, 0.104), loc=(-0.027, y, 1.118),
                             mat=galv, coll=coll, bevel=0.007, segs=3))
        objs.append(cube_obj(f"BikeRack_LowerLatchArm_{lab}", (0.028, 0.046, 0.095), loc=(-0.055, y, 1.166),
                             rot=(0, radians(-14), 0), mat=galvd, coll=coll, bevel=0.007, segs=3))
        objs.append(cylinder_obj(f"BikeRack_LowerLatchKnob_{lab}", 0.023, 0.042, loc=(-0.083, y, 1.196),
                                 rot=(0, radians(90), 0), mat=pblack, coll=coll, vertices=24, bevel=0.007, segs=3))
        for k, (dy, dz) in enumerate(((-0.038, 1.085), (0.038, 1.085), (0.0, 1.155))):
            objs.append(_rack_bolt(f"BikeRack_LowerPlateBolt_{lab}{k+1}", coll, -0.034, y + dy, dz, r=0.0065))

    return objs


def build_all(colls):
    build_awning(colls["awning"])
    rack_objs = build_bike_rack(colls["rack"])
    # Compact the folded rack slightly vertically so it mounts on the flatter mid/upper
    # rear panel (below the strongly rolled roof shoulder), then wrap it to the curved skin.
    remap_rear_surface_objects(rack_objs, z_remap=lambda z: 1.100 + (z - 1.070) * 0.96)
