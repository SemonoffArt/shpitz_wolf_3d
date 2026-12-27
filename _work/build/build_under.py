"""Running gear, chassis, A-frame, tow coupling, steadies, entry step and rear lights."""
from __future__ import annotations

import math
from math import cos, sin, pi, radians, sqrt
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

from wolf_common import (
    ARCH_CUT_R, MATS, TEXTURES, TIRE_R, TIRE_W, TOTAL_LENGTH,
    WHEEL_X, WHEEL_Y, WHEEL_Z, Z_BOTTOM, Z_TOP, _mat_nodes, add_bevel, add_weighted_normals,
    apply_modifier, cube_obj, cylinder_obj, get_collection, lathe_obj, lerp, link_obj,
    make_ring_solid, make_surface_panel, make_surface_ring, material, new_mesh_obj, recalc_normals,
    rounded_rect_contour, set_active, shade_smooth, smoothstep, srgb, sweep_profile, sweep_tube,
    torus_obj, side_y,
)


# ---------------------------------------------------------------------------
# Geometry helpers
# ---------------------------------------------------------------------------
def rod_between(name, p1, p2, radius, mat, coll, vertices=16, bevel=0.0, segs=2):
    p1, p2 = Vector(p1), Vector(p2)
    d = p2 - p1
    obj = cylinder_obj(name, radius, d.length, loc=(p1 + p2) * 0.5, mat=mat, coll=coll, vertices=vertices,
                       bevel=bevel, segs=segs)
    obj.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    return obj


def beam_between(name, p1, p2, width, height, mat, coll, bevel=0.006, segs=2, up=(0, 0, 1)):
    p1, p2 = Vector(p1), Vector(p2)
    d = p2 - p1
    x = d.normalized()
    upv = Vector(up)
    z = upv - x * upv.dot(x)
    if z.length < 1e-5:
        z = Vector((1, 0, 0)) - x * x.x
    z.normalize()
    y = z.cross(x).normalized()
    R = Matrix((x, y, z)).transposed()
    obj = cube_obj(name, (d.length, width, height), loc=(p1 + p2) * 0.5, mat=mat, coll=coll, bevel=bevel, segs=segs)
    obj.rotation_euler = R.to_euler()
    return obj


def bolt(name, loc, radius, depth, mat, coll, axis="Z", sides=6, bevel=0.0015):
    rot = {"Z": (0, 0, 0), "Y": (radians(90), 0, 0), "X": (0, radians(90), 0)}[axis]
    return cylinder_obj(name, radius, depth, loc=loc, rot=rot, mat=mat, coll=coll,
                        vertices=sides, bevel=bevel, segs=2)


def prism_xy(name, pts, z0, z1, mat, coll, bevel=0.0, segs=2):
    n = len(pts)
    verts = [(x, y, z0) for x, y in pts] + [(x, y, z1) for x, y in pts]
    faces = [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, n + j, n + i))
    obj = new_mesh_obj(name, verts, faces, coll, mat=mat, smooth=False)
    recalc_normals(obj)
    if bevel > 0:
        add_bevel(obj, bevel, segs, angle_deg=40)
        add_weighted_normals(obj)
    return obj


def prism_yz(name, pts, x0, x1, mat, coll, bevel=0.0, segs=2):
    """pts are (y, z); x0/x1 are inner/outer (more negative = outside rear)."""
    n = len(pts)
    verts = [(x0, y, z) for y, z in pts] + [(x1, y, z) for y, z in pts]
    faces = [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, n + j, n + i))
    obj = new_mesh_obj(name, verts, faces, coll, mat=mat, smooth=False)
    recalc_normals(obj)
    if bevel > 0:
        add_bevel(obj, bevel, segs, angle_deg=40)
        add_weighted_normals(obj)
    return obj


def textured_quad(name, mapper, u0, u1, v0, v1, d, mat, coll, nu=16, nv=5):
    """Textured patch mapped through mapper(u, v, d), subdivided so it follows a curved surface."""
    verts = []
    uvs = []
    for j in range(nv + 1):
        for i in range(nu + 1):
            uu = lerp(u0, u1, i / nu)
            vv = lerp(v0, v1, j / nv)
            verts.append(mapper(uu, vv, d))
            uvs.append((i / nu, j / nv))
    faces = []
    for j in range(nv):
        for i in range(nu):
            a = j * (nu + 1) + i
            b = a + 1
            c = a + nu + 2
            e = a + nu + 1
            faces.append((a, b, c, e))
    return new_mesh_obj(name, verts, faces, coll, mat=mat, smooth=True, uvs=uvs)


def texture_material(name, filename, fallback="#222222", roughness=0.6, metallic=0.0):
    if name not in MATS:
        MATS[name] = _mat_nodes(name, fallback, metallic=metallic, roughness=roughness,
                                texture=str(TEXTURES / filename))
    return MATS[name]


# ---------------------------------------------------------------------------
# Wheels and tyres
# ---------------------------------------------------------------------------
def tyre_profile():
    R = TIRE_R
    half = TIRE_W / 2
    # positive axial sidewall (from bead to shoulder)
    side = [(0.196, 0.086), (0.216, 0.093), (0.244, 0.101), (0.272, 0.104),
            (0.298, 0.101), (0.318, 0.095), (0.327, 0.086)]
    prof = list(side)
    grooves = [-0.060, -0.022, 0.021, 0.057]
    half_g = 0.0062
    # tread, sampled densely from +s to -s
    n = 85
    for i in range(n):
        s = lerp(0.074, -0.074, i / (n - 1))
        r = R - 0.0055 * (abs(s) / 0.074) ** 2
        if any(abs(s - g) < half_g for g in grooves):
            r -= 0.0095
        # small shoulder ribs
        if abs(abs(s) - 0.070) < 0.0015:
            r -= 0.004
        prof.append((r, s))
    prof += [(0.327, -0.086), (0.318, -0.095), (0.298, -0.101), (0.272, -0.104),
             (0.244, -0.101), (0.216, -0.093), (0.196, -0.086)]
    return prof


def build_wheel(name, sign, coll):
    objs = []
    origin = Vector((WHEEL_X, sign * WHEEL_Y, WHEEL_Z))
    axis = Vector((0, sign, 0))  # points outward from the trailer
    tire = lathe_obj(f"{name}_Tyre", tyre_profile(), origin, axis, material("Rubber_Tire"), coll, segments=112, smooth=True)
    objs.append(tire)

    rim_prof = [
        (0.0005, -0.068), (0.170, -0.070), (0.190, -0.058), (0.200, -0.042), (0.204, 0.018),
        (0.202, 0.044), (0.197, 0.058), (0.190, 0.065), (0.180, 0.061), (0.171, 0.052),
        (0.150, 0.046), (0.113, 0.048), (0.105, 0.052), (0.095, 0.060), (0.082, 0.073),
        (0.065, 0.084), (0.045, 0.092), (0.025, 0.096), (0.0005, 0.098),
    ]
    rim = lathe_obj(f"{name}_SteelRim", rim_prof, origin, axis, material("Wheel_Silver"), coll, segments=96, smooth=True)
    objs.append(rim)

    # 10 stamped holes around the dish
    hole_r = 0.137
    face_h = 0.0475
    for i in range(10):
        ang = radians(18 + 36 * i)
        cx = origin + Vector((cos(ang) * hole_r, 0, sin(ang) * hole_r)) + axis * face_h
        # dark hole
        disc = lathe_obj(f"{name}_RimHole_{i+1}", [(0.0005, 0.0), (0.0186, 0.0), (0.0197, 0.0014), (0.0186, 0.0026), (0.0005, 0.0026)],
                         cx, axis, material("Rubber_Matte"), coll, segments=24, smooth=True)
        objs.append(disc)
        ring = lathe_obj(f"{name}_RimHoleLip_{i+1}", [(0.0184, 0.000), (0.0228, 0.000), (0.0243, 0.0018), (0.0232, 0.0042),
                                                      (0.0192, 0.0042), (0.0184, 0.0018)],
                         cx, axis, material("Wheel_Silver"), coll, segments=24, smooth=True)
        objs.append(ring)

    # centre dome cap and its seam ring
    cap = lathe_obj(f"{name}_HubCap", [(0.0005, 0.0), (0.022, 0.0), (0.026, 0.002), (0.026, 0.005),
                                       (0.020, 0.008), (0.010, 0.010), (0.0005, 0.0105)],
                    origin + axis * 0.097, axis, material("Chrome_Dull"), coll, segments=40, smooth=True)
    objs.append(cap)
    seam = lathe_obj(f"{name}_HubSeam", [(0.042, 0.0), (0.047, 0.0), (0.0485, 0.002), (0.047, 0.0045),
                                         (0.042, 0.0045)], origin + axis * 0.095, axis, material("Wheel_Silver"), coll,
                     segments=48, smooth=True)
    objs.append(seam)

    # steel valve stem
    valve = cylinder_obj(f"{name}_ValveStem", 0.0055, 0.035, loc=(WHEEL_X + 0.176, sign * (WHEEL_Y + 0.063), WHEEL_Z + 0.018),
                         rot=(radians(90), 0, radians(-25)), mat=material("Steel_Dark"), coll=coll, vertices=12,
                         bevel=0.0015, segs=2)
    objs.append(valve)
    return objs


def build_fender(name, sign, coll):
    objs = []
    center_x, center_z = WHEEL_X, WHEEL_Z
    r_mid = 0.394
    y_abs = 0.960
    half_y = 0.037
    # rounded rectangular section in (radial, axial) coordinates
    prof = rounded_rect_contour(0.082, 0.074, 0.020, seg=4)
    thetas = [lerp(radians(0.8), radians(179.2), i / 64) for i in range(65)]
    n = len(prof)
    verts = []
    for th in thetas:
        for a, b in prof:
            rr = r_mid + a
            x = center_x + rr * cos(th)
            z = center_z + rr * sin(th)
            y = sign * (y_abs + b)
            verts.append((x, y, z))
    faces = []
    for i in range(len(thetas) - 1):
        for j in range(n):
            j1 = (j + 1) % n
            faces.append((i * n + j, i * n + j1, (i + 1) * n + j1, (i + 1) * n + j))
    faces.append(tuple(range(n)))
    faces.append(tuple(reversed([(len(thetas) - 1) * n + j for j in range(n)])))
    obj = new_mesh_obj(f"{name}_WheelArchFlare", verts, faces, coll, mat=material("Plastic_BlackTrim"), smooth=True)
    recalc_normals(obj)
    add_bevel(obj, 0.004, 2, angle_deg=55)
    add_weighted_normals(obj)
    objs.append(obj)
    # 5 black/chrome rivets around the flare
    for i, deg in enumerate((0, 45, 90, 135, 180)):
        th = radians(deg)
        rr = r_mid + 0.022
        x = center_x + rr * cos(th)
        z = center_z + rr * sin(th)
        y = sign * (y_abs + half_y + 0.002)
        objs.append(bolt(f"{name}_ArchRivet_{i+1}", (x, y, z), 0.0062, 0.006, material("Steel_Dark"), coll, axis="Y", sides=12, bevel=0.0015))
    return objs


def build_well_liner(name, sign, coll):
    """Open black half-cylinder lining the wheel cut, open toward the outside."""
    cx, cz = WHEEL_X, WHEEL_Z
    r = ARCH_CUT_R - 0.006
    y0 = sign * 0.64
    y1 = sign * 0.994
    n = 64
    verts = []
    for y in (y0, y1):
        for i in range(n):
            a = pi * i / (n - 1)
            verts.append((cx + r * cos(a), y, cz + r * sin(a)))
    faces = []
    for i in range(n - 1):
        j = i + 1
        faces.append((i, j, n + j, n + i))
    obj = new_mesh_obj(f"{name}_WheelWellLiner", verts, faces, coll, mat=material("Rubber_Matte"), smooth=True)
    return obj


def build_wheel_bay_blocker(coll):
    """Hidden dark volume between the two wheel arches: prevents seeing through the hollow body."""
    return cube_obj("Chassis_WheelBayBlocker", (0.96, 1.60, 0.50), loc=(WHEEL_X, 0, 0.555),
                    mat=material("Rubber_Matte"), coll=coll, bevel=0.0, segs=1)


def build_mudflap(name, sign, coll, mat_tex=None):
    objs = []
    yc = sign * 0.865          # moved out to the body/tire edge (same as GROSS, per customer)
    x_face = 1.005
    w, h = 0.242, 0.286
    zc = 0.190
    # rubber slab
    flap = cube_obj(f"{name}_Rubber", (0.008, w, h), loc=(x_face + 0.004, yc, zc), mat=material("Rubber_Matte"),
                    coll=coll, bevel=0.004, segs=2)
    objs.append(flap)
    # top clamp bar and two bolts
    bracket = cube_obj(f"{name}_TopClamp", (0.030, w + 0.035, 0.032), loc=(x_face + 0.008, yc, zc + h / 2 - 0.005),
                       mat=material("Plastic_Charcoal"), coll=coll, bevel=0.006, segs=2)
    objs.append(bracket)
    for i, dy in enumerate((-0.075, 0.075)):
        objs.append(bolt(f"{name}_ClampBolt_{i+1}", (x_face - 0.010, yc + dy, zc + h / 2 - 0.004),
                         0.007, 0.006, material("Chrome_Dull"), coll, axis="X", sides=12, bevel=0.0015))

    tex_mat = mat_tex or texture_material("Mudflap_PetsunTex", "mudflap_petsun.png", "#0f1011", roughness=0.74)
    # flat rear-facing print quad; from behind (-X) screen right = -Y
    xq = x_face - 0.0008
    verts = [(xq, yc + w / 2, zc - h / 2), (xq, yc - w / 2, zc - h / 2),
             (xq, yc - w / 2, zc + h / 2), (xq, yc + w / 2, zc + h / 2)]
    quad = new_mesh_obj(f"{name}_PetsunPrint", verts, [(0, 1, 2, 3)], coll, mat=tex_mat, smooth=False,
                        uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])
    objs.append(quad)
    return objs


def remap_rear_surface_objects(objs, z_remap=None):
    """Bend raw parts built around the old plane x=0 onto the new rounded rear shell.

    Each vertex keeps its local offset from the skin: x_new = x_old + rear_surface_x(y,z).
    """
    from build_body import rear_surface_x
    for o in objs:
        if o.type != "MESH":
            continue
        set_active(o)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        me = o.data
        for v in me.vertices:
            y, z = v.co.y, v.co.z
            if z_remap is not None:
                z = z_remap(z)
                v.co.z = z
            v.co.x += rear_surface_x(y, z)
        me.update()
    return objs


def build_wheels(coll_wheels, coll_trim):
    build_wheel_bay_blocker(coll_wheels)
    for sign, lab in ((-1, "R"), (1, "L")):
        build_wheel(f"Wheel_{lab}", sign, coll_wheels)
        build_fender(f"Fender_{lab}", sign, coll_wheels)
        build_well_liner(f"Fender_{lab}", sign, coll_wheels)
        build_mudflap(f"Mudflap_{lab}", sign, coll_trim)


# ---------------------------------------------------------------------------
# Chassis, axle, A-frame and coupling
# ---------------------------------------------------------------------------
def build_chassis(coll):
    objs = []
    galvan = material("Steel_Galvanized")
    galvan_dark = material("Steel_Galvanized_Dark")
    dark = material("Steel_Dark")
    black = material("Steel_Black")

    # --- under-floor ladder frame (mostly hidden, visible at low angles)
    for sign, lab in ((-1, "R"), (1, "L")):
        objs.append(cube_obj(f"Chassis_MainRail_{lab}", (2.04, 0.068, 0.078), loc=(1.80, sign * 0.46, 0.300),
                             mat=dark, coll=coll, bevel=0.008, segs=2))
    for i, x in enumerate((0.79, 1.00, 1.42, 1.86, 2.15, 2.48, 2.82)):
        objs.append(cube_obj(f"Chassis_CrossMember_{i+1}", (0.055, 0.985, 0.055), loc=(x, 0, 0.296), mat=dark,
                             coll=coll, bevel=0.006, segs=2))
    # axle tube and mounting brackets
    objs.append(cylinder_obj("Chassis_AxleTube", 0.046, 1.64, loc=(WHEEL_X, 0, WHEEL_Z - 0.004),
                             rot=(radians(90), 0, 0), mat=material("Cast_Iron"), coll=coll, vertices=40,
                             bevel=0.006, segs=2))
    for sign, lab in ((-1, "R"), (1, "L")):
        objs.append(cube_obj(f"Chassis_AxleBracket_{lab}", (0.13, 0.10, 0.105), loc=(WHEEL_X, sign * 0.665, 0.325),
                             mat=dark, coll=coll, bevel=0.012, segs=2))
        # trailing arm / swing-arm link from axle toward the hub
        objs.append(beam_between(f"Chassis_TrailingArm_{lab}", (WHEEL_X - 0.20, sign * 0.58, 0.305),
                                 (WHEEL_X, sign * 0.745, WHEEL_Z + 0.005), 0.050, 0.056, dark, coll, bevel=0.009))
        # shock absorber: dark body + silver rod, tucked inboard
        p1 = Vector((WHEEL_X - 0.20, sign * 0.595, 0.36))
        p2 = Vector((WHEEL_X - 0.05, sign * 0.615, 0.56))
        d = p2 - p1
        objs.append(rod_between(f"Chassis_ShockBody_{lab}", p1, p1 + d * 0.62, 0.024, material("Cast_Iron"), coll, vertices=20, bevel=0.004))
        objs.append(rod_between(f"Chassis_ShockRod_{lab}", p1 + d * 0.58, p2, 0.011, material("Chrome_Dull"), coll, vertices=16))

    # --- galvanised A-frame drawbar
    start_x, start_y, end_x, end_y, zbar = 2.420, 0.470, 3.800, 0.052, 0.305
    for sign, lab in ((-1, "R"), (1, "L")):
        p1 = Vector((start_x, sign * start_y, zbar))
        p2 = Vector((end_x, sign * end_y, zbar))
        objs.append(beam_between(f"Drawbar_Rail_{lab}", p1, p2, 0.086, 0.098, galvan, coll, bevel=0.012, segs=3))
        # body mounting shoe under the front of the shell
        objs.append(cube_obj(f"Drawbar_BodyMount_{lab}", (0.19, 0.125, 0.036), loc=(2.53, sign * (start_y + 0.002), zbar + 0.056),
                             mat=galvan_dark, coll=coll, bevel=0.010, segs=2))
        objs.append(cube_obj(f"Drawbar_BodyMountUnder_{lab}", (0.21, 0.14, 0.060), loc=(2.53, sign * (start_y + 0.002), zbar - 0.010),
                             mat=galvan_dark, coll=coll, bevel=0.008, segs=2))
        for bi, bx in enumerate((2.50, 2.585)):
            objs.append(bolt(f"Drawbar_BodyMountBolt_{lab}{bi+1}", (bx, sign * (start_y + 0.002), zbar + 0.078),
                             0.014, 0.012, material("Chrome_Dull"), coll, axis="Z", sides=6, bevel=0.002))
        # row of bolt heads along the top of each rail
        for bi, t in enumerate((0.10, 0.24, 0.38, 0.52, 0.66, 0.79, 0.90)):
            p = p1.lerp(p2, t)
            objs.append(bolt(f"Drawbar_RailBolt_{lab}{bi+1}", (p.x, p.y, p.z + 0.050), 0.0125, 0.010,
                             material("Chrome_Dull"), coll, axis="Z", sides=6, bevel=0.002))
        # side gusset plate near the apex
        pg = p1.lerp(p2, 0.73)
        objs.append(cube_obj(f"Drawbar_SideGusset_{lab}", (0.26, 0.016, 0.070), loc=(pg.x, pg.y + sign * 0.048, zbar + 0.010),
                             rot=(0, 0, sign * radians(-15.5)), mat=galvan_dark, coll=coll, bevel=0.006, segs=2))

    # apex cross plate and heavy reinforcement
    objs.append(cube_obj("Drawbar_ApexBlock", (0.17, 0.24, 0.112), loc=(3.79, 0, zbar), mat=galvan, coll=coll,
                         bevel=0.016, segs=3))
    hex_pts = [(3.50, -0.155), (3.50, 0.155), (3.70, 0.125), (3.83, 0.070),
               (3.83, -0.070), (3.70, -0.125)]
    objs.append(prism_xy("Drawbar_TopReinforcementPlate", hex_pts, zbar + 0.048, zbar + 0.062, galvan, coll, bevel=0.005, segs=2))
    for i, (bx, by) in enumerate(((3.57, 0.115), (3.57, -0.115), (3.76, 0.065), (3.76, -0.065))):
        objs.append(bolt(f"Drawbar_TopPlateBolt_{i+1}", (bx, by, zbar + 0.070), 0.013, 0.010, material("Chrome_Dull"), coll,
                         axis="Z", sides=6, bevel=0.002))

    # central head beam from the A apex toward the coupling
    objs.append(cube_obj("Drawbar_HeadBeam", (0.368, 0.104, 0.106), loc=(3.932, 0, zbar), mat=galvan, coll=coll,
                         bevel=0.012, segs=3))
    # clamp collar for the jockey wheel
    jx = 3.900
    objs.append(cube_obj("Jockey_ClampCollar", (0.106, 0.174, 0.080), loc=(jx, 0, zbar - 0.004), mat=galvan_dark, coll=coll,
                         bevel=0.014, segs=3))
    objs.append(rod_between("Jockey_ClampTightener", (jx + 0.025, 0.082, zbar - 0.01), (jx + 0.025, 0.150, zbar - 0.01),
                            0.012, material("Chrome_Dull"), coll, vertices=16, bevel=0.002))
    objs.append(cylinder_obj("Jockey_ClampKnob", 0.026, 0.032, loc=(jx + 0.025, 0.158, zbar - 0.01), rot=(radians(90), 0, 0),
                             mat=material("Plastic_BlackTrim"), coll=coll, vertices=24, bevel=0.008, segs=3))

    # --- cast coupling head
    objs += build_coupling(coll)
    # --- jockey wheel
    objs += build_jockey_wheel(coll, jx)
    # --- brake lever, cables, safety cable
    objs += build_levers_and_cables(coll)

    # --- rear underbody bumperettes / recovery tubes
    for sign, lab in ((-1, "R"), (1, "L")):
        objs.append(rod_between(f"RearUnderTube_{lab}", (0.88, sign * 0.145, 0.278), (0.88, sign * 0.365, 0.278),
                                0.027, galvan, coll, vertices=24, bevel=0.004))
        for k, yy in enumerate((sign * 0.138, sign * 0.372)):
            objs.append(cylinder_obj(f"RearUnderTube_Cap_{lab}{k+1}", 0.030, 0.024, loc=(0.88, yy, 0.278),
                                     rot=(radians(90), 0, 0), mat=material("Rubber_Matte"), coll=coll, vertices=28,
                                     bevel=0.008, segs=2))
        objs.append(cube_obj(f"RearUnderTube_Mount_{lab}", (0.055, 0.11, 0.075), loc=(0.905, sign * 0.25, 0.292),
                             mat=dark, coll=coll, bevel=0.008, segs=2))
    # central rear bracket with slot
    objs.append(cube_obj("RearUnderBracket", (0.055, 0.135, 0.074), loc=(0.860, 0, 0.278), mat=material("Body_PanelWhite"),
                         coll=coll, bevel=0.010, segs=2))
    objs.append(cube_obj("RearUnderBracket_Slot", (0.020, 0.070, 0.018), loc=(0.835, 0, 0.276), mat=material("Plastic_Charcoal"),
                         coll=coll, bevel=0.006, segs=2))

    # --- outriggers carrying the retractable entry step on the curved underside
    for sign, lab in ((-1, "R"), (1, "L")):
        for i, xs in enumerate((1.90, 2.30)):
            objs.append(beam_between(f"Chassis_StepOutrigger_{lab}{i+1}", (xs, sign * 0.44, 0.300),
                                     (xs, sign * 0.925, 0.312), 0.050, 0.045, dark, coll, bevel=0.007))

    return objs


def build_coupling(coll):
    objs = []
    dark = material("Steel_Dark")
    steel = material("Steel_Black")
    chrome = material("Chrome_Dull")
    # cast main body
    objs.append(cube_obj("Coupling_MainBody", (0.205, 0.136, 0.118), loc=(4.185, 0, 0.342), mat=dark, coll=coll,
                         bevel=0.032, segs=4))
    objs.append(cube_obj("Coupling_TopCover", (0.155, 0.110, 0.036), loc=(4.178, 0, 0.405), mat=steel, coll=coll,
                         bevel=0.016, segs=3))
    # rounded nose with ball socket
    objs.append(cylinder_obj("Coupling_NoseCylinder", 0.050, 0.115, loc=(4.233, 0, 0.332), rot=(0, radians(90), 0),
                             mat=dark, coll=coll, vertices=44, bevel=0.008, segs=2))
    objs.append(lathe_obj("Coupling_NoseDome", [(0.0005, 0.000), (0.030, 0.003), (0.045, 0.014), (0.050, 0.032),
                                                 (0.048, 0.050), (0.040, 0.056), (0.0005, 0.058)],
                          (4.281, 0, 0.332), (1, 0, 0), dark, coll, segments=40, smooth=True))
    # socket opening underneath (dark cup)
    objs.append(cylinder_obj("Coupling_BallCup", 0.039, 0.040, loc=(4.252, 0, 0.281), mat=steel, coll=coll,
                             vertices=36, bevel=0.010, segs=2))
    objs.append(cylinder_obj("Coupling_BallCupDark", 0.030, 0.006, loc=(4.252, 0, 0.259), mat=material("Rubber_Matte"), coll=coll,
                             vertices=32, bevel=0.002, segs=2))
    # release lever on top
    objs.append(rod_between("Coupling_LeverPivot", (4.110, -0.070, 0.423), (4.110, 0.078, 0.423), 0.013, chrome, coll, vertices=20, bevel=0.002))
    objs.append(beam_between("Coupling_ReleaseLever", (4.118, 0, 0.432), (4.248, 0, 0.448), 0.031, 0.013, material("Aluminum_Brushed"), coll, bevel=0.006))
    objs.append(cube_obj("Coupling_ReleaseGrip", (0.060, 0.040, 0.024), loc=(4.255, 0, 0.454), mat=material("Plastic_BlackTrim"),
                         coll=coll, bevel=0.010, segs=3))
    # side pivot bolts
    for sign, lab in ((-1, "R"), (1, "L")):
        objs.append(bolt(f"Coupling_BodyBolt_{lab}", (4.160, sign * 0.067, 0.338), 0.013, 0.010, chrome, coll, axis="Y", sides=6, bevel=0.002))
    # warning label / type plate on the side (small pale rectangle)
    objs.append(cube_obj("Coupling_TypePlate", (0.070, 0.004, 0.036), loc=(4.210, -0.070, 0.372), mat=material("Body_Label"),
                         coll=coll, bevel=0.002, segs=1))
    return objs


def build_jockey_wheel(coll, jx):
    objs = []
    jy = 0.0
    # outer sleeve / tube
    objs.append(cylinder_obj("Jockey_OuterTube", 0.027, 0.34, loc=(jx, jy, 0.30), mat=material("Steel_Galvanized"), coll=coll,
                             vertices=32, bevel=0.004, segs=2))
    objs.append(cylinder_obj("Jockey_InnerTube", 0.021, 0.20, loc=(jx, jy, 0.20), mat=material("Chrome_Dull"), coll=coll,
                             vertices=28, bevel=0.003, segs=2))
    objs.append(cylinder_obj("Jockey_TopCap", 0.030, 0.028, loc=(jx, jy, 0.482), mat=material("Steel_Dark"), coll=coll,
                             vertices=28, bevel=0.008, segs=2))
    # crank handle: horizontal arm + black grip
    objs.append(rod_between("Jockey_CrankArm", (jx, 0.005, 0.500), (jx, 0.130, 0.500), 0.009, material("Steel_Galvanized"), coll,
                            vertices=16, bevel=0.002))
    objs.append(cylinder_obj("Jockey_CrankKnob", 0.0135, 0.095, loc=(jx, 0.134, 0.538), mat=material("Plastic_BlackTrim"), coll=coll,
                             vertices=24, bevel=0.007, segs=3))
    # fork plates
    for i, sign in enumerate((-1, 1)):
        objs.append(cube_obj(f"Jockey_ForkPlate_{i+1}", (0.030, 0.011, 0.140), loc=(jx, sign * 0.030, 0.118),
                             mat=material("Steel_Galvanized"), coll=coll, bevel=0.005, segs=2))
    # axle
    objs.append(rod_between("Jockey_AxleBolt", (jx, -0.052, 0.075), (jx, 0.052, 0.075), 0.0115, material("Chrome_Dull"), coll,
                            vertices=20, bevel=0.002))
    objs.append(cylinder_obj("Jockey_AxleNut", 0.019, 0.016, loc=(jx, 0.058, 0.075), rot=(radians(90), 0, 0),
                             mat=material("Steel_Dark"), coll=coll, vertices=12, bevel=0.003, segs=2))
    # wheel: small rubber tyre on silver rim
    origin = Vector((jx, 0, 0.075))
    axis = (0, 1, 0)
    tyre_prof = [
        (0.040, -0.020), (0.052, -0.023), (0.064, -0.019), (0.071, -0.012), (0.073, -0.004),
        (0.073, 0.004), (0.071, 0.012), (0.064, 0.019), (0.052, 0.023), (0.040, 0.020),
        (0.040, -0.020),
    ]
    objs.append(lathe_obj("Jockey_Tyre", tyre_prof, origin, axis, material("Rubber_Tire"), coll, segments=56, smooth=True))
    rim_prof = [(0.0005, 0.024), (0.036, 0.021), (0.041, 0.020), (0.041, -0.020), (0.030, -0.023), (0.0005, -0.024)]
    objs.append(lathe_obj("Jockey_Rim", rim_prof, origin, axis, material("Wheel_Silver"), coll, segments=40, smooth=True))
    objs.append(cylinder_obj("Jockey_HubCap", 0.016, 0.012, loc=(jx, 0.024, 0.075), rot=(radians(90), 0, 0),
                             mat=material("Chrome_Dull"), coll=coll, vertices=24, bevel=0.004, segs=2))
    return objs


def build_levers_and_cables(coll):
    objs = []
    # handbrake lever mounted on the left side of the head beam
    pivot = Vector((3.955, 0.085, 0.362))
    tip = Vector((3.760, 0.230, 0.575))
    objs.append(cube_obj("Handbrake_PivotBracket", (0.075, 0.060, 0.075), loc=(pivot.x, 0.085, 0.345), mat=material("Steel_Dark"), coll=coll,
                         bevel=0.010, segs=2))
    objs.append(rod_between("Handbrake_Lever", pivot, tip, 0.011, material("Steel_Galvanized_Dark"), coll, vertices=18, bevel=0.002))
    # red/brown grip along the upper part
    g0 = pivot.lerp(tip, 0.55)
    g1 = pivot.lerp(tip, 0.98)
    objs.append(rod_between("Handbrake_Grip", g0, g1, 0.017, material("Jack_Red"), coll, vertices=24, bevel=0.006, segs=3))
    objs.append(cylinder_obj("Handbrake_GripEnd", 0.019, 0.020, loc=tip, rot=(radians(90), 0, 0), mat=material("Plastic_BlackTrim"), coll=coll,
                             vertices=24, bevel=0.004, segs=2))
    # cable housing from lever down under the drawbar
    pts = [(3.955, 0.075, 0.345), (3.94, 0.10, 0.33), (3.87, 0.16, 0.295), (3.70, 0.22, 0.275),
           (3.45, 0.33, 0.275), (3.15, 0.43, 0.285), (2.95, 0.47, 0.30)]
    objs.append(sweep_tube("Handbrake_Cable", pts, 0.0055, material("Cable_Black"), coll, sides=8, closed=False, caps=True))
    # breakaway cable loop hanging below the coupling
    pts = [(4.285, 0.035, 0.300), (4.31, 0.085, 0.255), (4.26, 0.145, 0.215), (4.14, 0.17, 0.20),
           (4.02, 0.14, 0.225), (4.03, 0.075, 0.28), (4.06, 0.06, 0.32)]
    objs.append(sweep_tube("BreakawayCable_Loop", pts, 0.0042, material("Cable_Black"), coll, sides=8, closed=False, caps=True))
    # small red breakaway clip
    objs.append(cube_obj("BreakawayCable_Clip", (0.022, 0.012, 0.050), loc=(4.03, 0.065, 0.295), mat=material("Jack_Red"), coll=coll,
                         bevel=0.004, segs=2))
    # 13-pin lighting cable running along the left rail to the coupling
    pts = [(2.55, 0.515, 0.335), (2.8, 0.46, 0.30), (3.1, 0.36, 0.285), (3.45, 0.24, 0.285),
           (3.72, 0.135, 0.295), (3.95, 0.085, 0.325), (4.085, 0.040, 0.33)]
    objs.append(sweep_tube("Wiring_Cable", pts, 0.0065, material("Cable_Black"), coll, sides=8, closed=False, caps=True))
    # coiled spare cable loops near the coupling (three black loops)
    for k in range(3):
        cx, cy, cz = 4.10 - k * 0.010, 0.055, 0.305
        t_pts = []
        for i in range(32):
            a = 2 * pi * i / 31
            t_pts.append((cx + 0.040 * cos(a), cy + (0.008 + 0.004 * k) * sin(a), cz + 0.048 * sin(a) + 0.016 * cos(a)))
        objs.append(sweep_tube(f"Wiring_Coil_{k+1}", t_pts, 0.005, material("Cable_Black"), coll, sides=8, closed=False, caps=True))
    # 13-pin plug at the end (black body with silver ring)
    objs.append(cylinder_obj("Wiring_PlugBody", 0.025, 0.050, loc=(4.085, 0.035, 0.363), rot=(0, radians(70), radians(20)),
                             mat=material("Plastic_Charcoal"), coll=coll, vertices=24, bevel=0.007, segs=2))
    # a few cable clips on the rail
    for i, t in enumerate((0.22, 0.48, 0.72)):
        px = lerp(2.50, 3.78, t)
        py = lerp(0.44, 0.075, t)
        objs.append(cube_obj(f"Wiring_Clip_{i+1}", (0.035, 0.035, 0.045), loc=(px, py, 0.339), mat=material("Plastic_Charcoal"), coll=coll,
                             bevel=0.007, segs=2))
    return objs


# ---------------------------------------------------------------------------
# Stabilisers
# ---------------------------------------------------------------------------
def build_stabilizers(coll):
    objs = []
    galv = material("Steel_Galvanized")
    chrome = material("Chrome_Dull")
    for sign, lab in ((-1, "R"), (1, "L")):
        top = Vector((2.625, sign * 0.625, 0.315))
        knee = Vector((2.590, sign * 0.710, 0.170))
        foot = Vector((2.555, sign * 0.755, 0.030))
        # pivot bracket under the chassis
        objs.append(cube_obj(f"Steady_{lab}_PivotBracket", (0.100, 0.075, 0.060), loc=(2.625, sign * 0.625, 0.320),
                             mat=material("Steel_Dark"), coll=coll, bevel=0.010, segs=2))
        objs.append(bolt(f"Steady_{lab}_PivotBolt", (2.625, sign * 0.665, 0.318), 0.017, 0.022, chrome, coll, axis="Y", sides=6, bevel=0.003))
        # two-stage telescopic leg: outer sleeve + inner leg
        objs.append(beam_between(f"Steady_{lab}_OuterLeg", top, knee, 0.044, 0.044, galv, coll, bevel=0.009, segs=3))
        objs.append(beam_between(f"Steady_{lab}_InnerLeg", knee, foot, 0.032, 0.032, galv, coll, bevel=0.007, segs=2))
        # foot plate and rubber pad
        objs.append(cube_obj(f"Steady_{lab}_FootPad", (0.096, 0.096, 0.020), loc=(foot.x, foot.y, 0.016), mat=galv, coll=coll,
                             bevel=0.007, segs=2))
        objs.append(cube_obj(f"Steady_{lab}_FootRubber", (0.090, 0.090, 0.008), loc=(foot.x, foot.y, 0.003), mat=material("Rubber_Matte"), coll=coll,
                             bevel=0.003, segs=2))
        # crank handle at the top of the leg
        objs.append(rod_between(f"Steady_{lab}_CrankArm", (2.622, sign * 0.617, 0.340), (2.622, sign * 0.790, 0.372),
                                0.008, chrome, coll, vertices=16, bevel=0.002))
        objs.append(cylinder_obj(f"Steady_{lab}_CrankGrip", 0.013, 0.075, loc=(2.622, sign * 0.798, 0.405),
                                 mat=material("Plastic_BlackTrim"), coll=coll, vertices=24, bevel=0.007, segs=3))
        # small extension-hole marks on the leg (dark dots)
        for k, t in enumerate((0.35, 0.60)):
            p = knee.lerp(foot, t)
            objs.append(bolt(f"Steady_{lab}_LegHole_{k+1}", (p.x, p.y - sign * 0.016, p.z), 0.006, 0.004,
                             material("Rubber_Matte"), coll, axis="Y", sides=12, bevel=0.001))
    return objs


# ---------------------------------------------------------------------------
# Entry step
# ---------------------------------------------------------------------------
def build_step(coll):
    objs = []
    alu = material("Aluminum_Brushed")
    alu_s = material("Aluminum_Satin")
    xc = 2.100
    # five extruded slats along X
    ys = [-1.040, -1.096, -1.152, -1.208, -1.264]
    for i, yc in enumerate(ys):
        slat = cube_obj(f"EntryStep_Slat_{i+1}", (0.440, 0.046, 0.014), loc=(xc, yc, 0.252), mat=alu, coll=coll,
                        bevel=0.007, segs=3)
        objs.append(slat)
        # dark anti-slip groove insert on top
        objs.append(cube_obj(f"EntryStep_SlatGroove_{i+1}", (0.360, 0.009, 0.003), loc=(xc, yc, 0.2605), mat=material("Plastic_Charcoal"), coll=coll,
                             bevel=0.0015, segs=1))
    # side frames and cross supports
    for i, x in enumerate((1.872, 2.328)):
        objs.append(cube_obj(f"EntryStep_SideFrame_{i+1}", (0.020, 0.300, 0.026), loc=(x, -1.155, 0.242), mat=alu_s, coll=coll,
                             bevel=0.006, segs=2))
    for i, y in enumerate((-1.035, -1.155, -1.275)):
        objs.append(cube_obj(f"EntryStep_CrossBar_{i+1}", (0.470, 0.018, 0.020), loc=(xc, y, 0.236), mat=alu_s, coll=coll,
                             bevel=0.005, segs=2))
    # folding support arms (two, angled up to the chassis)
    for i, (sx, sy) in enumerate(((1.90, -1.275), (2.30, -1.275))):
        p_foot = Vector((sx, sy, 0.232))
        p_top = Vector((sx + (0.015 if sx < 2.1 else -0.015), -0.915, 0.332))
        objs.append(rod_between(f"EntryStep_SupportArm_{i+1}", p_foot, p_top, 0.012, alu_s, coll, vertices=18, bevel=0.003))
        p_mid = p_foot.lerp(p_top, 0.55)
        objs.append(cube_obj(f"EntryStep_SupportBrace_{i+1}", (0.026, 0.018, 0.12), loc=(p_mid.x, p_mid.y, p_mid.z), mat=alu_s, coll=coll,
                             bevel=0.005, segs=2, rot=(radians(40), 0, 0)))
        objs.append(cube_obj(f"EntryStep_MountPlate_{i+1}", (0.070, 0.060, 0.055), loc=(p_top.x, -0.905, 0.312), mat=material("Steel_Dark"), coll=coll,
                             bevel=0.008, segs=2))
    # hinge blocks at the inner edge
    for i, x in enumerate((1.885, 2.315)):
        objs.append(cube_obj(f"EntryStep_Hinge_{i+1}", (0.050, 0.050, 0.060), loc=(x, -0.995, 0.245), mat=alu_s, coll=coll,
                             bevel=0.007, segs=2))
    return objs


# ---------------------------------------------------------------------------
# Rear lights, reflectors, plate mount (base) and plate (accessory)
# ---------------------------------------------------------------------------
# Rear lighting cluster and plate sit on the flat vertical part of the tail
# wall, under the panoramic window.  Height checked against the customer's new
# side profile drawing: the tail-lamp housing seen from the side spans
# z~0.86..1.06, centre z~0.958 (was 0.830).  The whole approved rear band
# (lamps, triangular reflectors, small reflector, number plate + bracket) is
# raised together by the same +0.128 m so the photo-based layout is preserved.
REAR_CLUSTER_Z = 0.958
REAR_Z_SHIFT = REAR_CLUSTER_Z - 0.830      # +0.128 m
REAR_TRIANGLE_Z = 0.862 + REAR_Z_SHIFT     # 0.990
REAR_SMALL_Z = 0.858 + REAR_Z_SHIFT        # 0.986
REAR_TRIANGLE_SCALE = 2.0                   # customer: red reflectors near the lamps 2x bigger
REAR_SMALL_Y = 0.365                        # small rectangular reflector shifted inward to clear the 2x left triangle


def build_tail_cluster(name, coll, y_center, z_center, outer_sign):
    """outer_sign=+1 => amber segment on the +Y (viewer-left) side."""
    objs = []
    # housing: world X depth from -0.070..+0.004, Y width, Z height
    housing = cube_obj(f"{name}_Housing", (0.074, 0.336, 0.192), loc=(-0.030, y_center, z_center),
                       mat=material("Plastic_Charcoal"), coll=coll, bevel=0.020, segs=4)
    objs.append(housing)
    # black inner bezel / gasket (slightly proud)
    objs.append(cube_obj(f"{name}_Bezel", (0.012, 0.314, 0.176), loc=(-0.069, y_center, z_center),
                         mat=material("Plastic_BlackTrim"), coll=coll, bevel=0.012, segs=3))
    # lens positions: amber on the outer end, red on the inner end
    red_c = y_center - outer_sign * 0.073
    amb_c = y_center + outer_sign * 0.080
    # red lens
    objs.append(cube_obj(f"{name}_RedLens", (0.014, 0.182, 0.128), loc=(-0.078, red_c, z_center),
                         mat=material("Lamp_Red"), coll=coll, bevel=0.014, segs=4))
    # amber lens
    objs.append(cube_obj(f"{name}_AmberLens", (0.014, 0.104, 0.128), loc=(-0.078, amb_c, z_center),
                         mat=material("Lamp_Amber"), coll=coll, bevel=0.014, segs=4))
    # LED dots (4 columns x 3 rows for red, 3 x 3 for amber)
    for j in range(3):
        zz = z_center + (j - 1) * 0.030
        for i in range(4):
            yy = red_c + (i - 1.5) * 0.042
            objs.append(cylinder_obj(f"{name}_RedLED_{j*4+i+1}", 0.0068, 0.006, loc=(-0.0872, yy, zz),
                                     rot=(0, radians(90), 0), mat=material("LED_Red"), coll=coll, vertices=16,
                                     bevel=0.002, segs=2))
        for i in range(3):
            yy = amb_c + (i - 1) * 0.032
            objs.append(cylinder_obj(f"{name}_AmberLED_{j*3+i+1}", 0.0068, 0.006, loc=(-0.0872, yy, zz),
                                     rot=(0, radians(90), 0), mat=material("Lamp_Amber"), coll=coll, vertices=16,
                                     bevel=0.002, segs=2))
    # two small screws at housing ends
    for k, dy in enumerate((-0.148, 0.148)):
        objs.append(bolt(f"{name}_Screw_{k+1}", (-0.069, y_center + dy, z_center + 0.060), 0.005, 0.004,
                         material("Steel_Dark"), coll, axis="X", sides=12, bevel=0.001))
    return objs


def build_triangle_reflector(name, coll, y_center, z_center, scale=1.0):
    objs = []
    h = 0.090
    w = 0.098
    # triangle pointing up; a little rounded by bevel
    tri = [(y_center, z_center + h * 0.58), (y_center + w / 2, z_center - h * 0.42),
           (y_center - w / 2, z_center - h * 0.42)]
    # dark rubber backing
    objs.append(prism_yz(f"{name}_Backing", tri, -0.006, 0.004, material("Rubber_Black"), coll, bevel=0.006, segs=3))
    # red reflector slightly smaller, in front
    cx, cz = y_center, z_center - h * 0.05
    tri2 = [(cx, cz + h * 0.50), (cx + w * 0.43, cz - h * 0.36), (cx - w * 0.43, cz - h * 0.36)]
    objs.append(prism_yz(f"{name}_Reflector", tri2, -0.019, -0.011, material("Reflector_Red"), coll, bevel=0.005, segs=3))
    # 3 small fasteners
    for i, (dy, dz) in enumerate(((0.0, h * 0.32), (-w * 0.23, -h * 0.24), (w * 0.23, -h * 0.24))):
        objs.append(cylinder_obj(f"{name}_Stud_{i+1}", 0.0055, 0.005, loc=(-0.0235, y_center + dy, z_center + dz),
                                 rot=(0, radians(90), 0), mat=material("Chrome_Dull"), coll=coll, vertices=16,
                                 bevel=0.0015, segs=2))
    # Scale the finished unit reflector in the YZ silhouette plane about its
    # pivot (paint depth X and hardware thickness stay nominal).  Scaling the
    # finished mesh -- instead of re-parametricising h/w with a fixed bevel --
    # guarantees that every outer span and rounded corner is EXACTLY x2.
    if abs(scale - 1.0) > 1e-9:
        bpy.context.view_layer.update()
        for o in objs:
            mw = o.matrix_world.copy()
            inv = mw.inverted()
            for v in o.data.vertices:
                p = mw @ v.co
                p.y = y_center + (p.y - y_center) * scale
                p.z = z_center + (p.z - z_center) * scale
                v.co = inv @ p
            o.data.update()
    return objs


def build_rear_lights(coll_trim):
    objs = []
    zc = REAR_CLUSTER_Z
    # left cluster on screen when viewed from behind (world +Y; outer end amber)
    objs += build_tail_cluster("TailLight_Left", coll_trim, 0.790, zc, +1)
    objs += build_tail_cluster("TailLight_Right", coll_trim, -0.790, zc, -1)
    # triangle reflectors
    objs += build_triangle_reflector("ReflectorTriangle_Left", coll_trim, 0.515, REAR_TRIANGLE_Z, REAR_TRIANGLE_SCALE)
    objs += build_triangle_reflector("ReflectorTriangle_Right", coll_trim, -0.515, REAR_TRIANGLE_Z, REAR_TRIANGLE_SCALE)
    # small rectangular red reflector on the left of the plate
    objs.append(cube_obj("ReflectorSmall_Backing", (0.008, 0.084, 0.082), loc=(-0.006, REAR_SMALL_Y, REAR_SMALL_Z),
                         mat=material("Rubber_Black"), coll=coll_trim, bevel=0.012, segs=3))
    objs.append(cube_obj("ReflectorSmall_Red", (0.010, 0.064, 0.062), loc=(-0.012, REAR_SMALL_Y, REAR_SMALL_Z),
                         mat=material("Reflector_Red"), coll=coll_trim, bevel=0.012, segs=3))
    # tiny fasteners on the small reflector
    for k, dz in enumerate((-0.020, 0.020)):
        objs.append(bolt(f"ReflectorSmall_Stud_{k+1}", (-0.018, REAR_SMALL_Y, REAR_SMALL_Z + dz), 0.0037, 0.003,
                         material("Steel_Dark"), coll=coll_trim, axis="X", sides=10, bevel=0.0008))
    return objs


def plate_mappers():
    from build_body import rear_mapper
    return rear_mapper(0.0, REAR_CLUSTER_Z)


def build_plate_mount(coll_trim):
    """Black rear bracket + upper retaining lugs; always present on the base trailer."""
    objs = []
    mp = plate_mappers()
    # rubber/plastic carrier pad on the rear wall
    pad = cube_obj("PlateMount_CarrierPad", (0.013, 0.560, 0.148), loc=(-0.008, 0.0, 0.834 + REAR_Z_SHIFT),
                   mat=material("Plastic_Charcoal"), coll=coll_trim, bevel=0.018, segs=4)
    objs.append(pad)
    # a shaped upper bracket with two raised ears (as in the reference photo)
    for i, y in enumerate((-0.205, 0.205)):
        objs.append(cube_obj(f"PlateMount_UpperEar_{i+1}", (0.014, 0.070, 0.040), loc=(-0.017, y, 0.908 + REAR_Z_SHIFT),
                             mat=material("Plastic_BlackTrim"), coll=coll_trim, bevel=0.010, segs=3))
    objs.append(cube_obj("PlateMount_TopBar", (0.012, 0.410, 0.026), loc=(-0.014, 0.0, 0.915 + REAR_Z_SHIFT),
                         mat=material("Plastic_BlackTrim"), coll=coll_trim, bevel=0.008, segs=3))
    # lower lip
    objs.append(cube_obj("PlateMount_LowerLip", (0.016, 0.490, 0.018), loc=(-0.018, 0.0, 0.751 + REAR_Z_SHIFT),
                         mat=material("Plastic_BlackTrim"), coll=coll_trim, bevel=0.007, segs=3))
    return objs


def build_plate_accessory(coll_plate):
    objs = []
    mp = plate_mappers()
    w, h = 0.520, 0.112
    # black plastic frame ring
    outer = rounded_rect_contour(w + 0.020, h + 0.020, 0.020, seg=10)
    inner = rounded_rect_contour(w + 0.002, h + 0.002, 0.014, seg=10)
    frame = make_ring_solid("Plate_Frame", outer, inner, mp, 0.010, 0.034, material("Plastic_BlackTrim"), coll_plate,
                            bevel=0.006, bevel_segs=2)
    objs.append(frame)
    # white plate backing with slightly rounded corners
    backing = make_surface_panel("Plate_WhiteBacking", (0, 0), w, h, 0.014, mp, d_back=0.018, d_front=0.0285,
                                 mat=material("PlatePlastic_White"), coll=coll_plate, seg=8,
                                 rings=(0.0, 0.55, 1.0))
    objs.append(backing)
    # printed face: use the generated high-res texture
    mat_plate = texture_material("LicensePlate_2027_66", "plate_2027_66.png", "#eeeeea", roughness=0.34, metallic=0.0)
    quad = textured_quad("Plate_PrintedFace", mp, -w / 2 + 0.001, w / 2 - 0.001, -h / 2 + 0.001, h / 2 - 0.001,
                         0.0324, mat_plate, coll_plate)
    objs.append(quad)
    # tiny clear gloss overlay omitted; material roughness handles it
    # black retaining tabs with little knobs at the top corners
    raw_tabs = []
    for i, y in enumerate((-0.245, 0.245)):
        # mapped local u for rear: u = -y
        raw_tabs.append(cube_obj(f"Plate_Retainer_{i+1}", (0.020, 0.040, 0.038), loc=(-0.042, y, 0.904 + REAR_Z_SHIFT),
                                 mat=material("Plastic_BlackTrim"), coll=coll_plate, bevel=0.007, segs=3))
        raw_tabs.append(cylinder_obj(f"Plate_RetainerKnob_{i+1}", 0.011, 0.026, loc=(-0.061, y, 0.904 + REAR_Z_SHIFT),
                                     rot=(0, radians(90), 0), mat=material("Plastic_BlackTrim"), coll=coll_plate,
                                     vertices=20, bevel=0.004, segs=2))
    remap_rear_surface_objects(raw_tabs)
    objs += raw_tabs
    return objs


def build_all(colls):
    build_wheels(colls["wheels"], colls["trim"])
    build_chassis(colls["chassis"])
    # Front stabiliser legs (Steady_L_* / Steady_R_*) removed per customer request.
    build_step(colls["step"])
    remap_rear_surface_objects(build_rear_lights(colls["trim"]))
    remap_rear_surface_objects(build_plate_mount(colls["trim"]))
    build_plate_accessory(colls["plate"])
