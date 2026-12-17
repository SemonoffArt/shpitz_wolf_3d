"""GKA L500 "Лось" rear ATV box mounted crosswise on the trailer drawbar.

Product reference: GKA L500 rear box (attached photo): 1038 x 481 x 441 mm, 200 l.
Dark grey textured tub, sculpted black lid with ribbed end blocks, 4 draw latches,
red side reflectors, GKA badge, two black grab handles.  The box sits on two
black steel cross beams + rubber pads, U-bolted to both drawbar rails and the
A-frame top reinforcement plate, ahead of the jockey wheel / handbrake.

Local coordinates: box centre X = BOX_CX (3.390 m), Y = 0; long axis (1038 mm)
across the drawbar (Y); depth (481 mm) along travel (X); Z base = 0.410 m.
All mesh names start with "GKA_Box" so the web viewer can toggle them at once.
"""
from __future__ import annotations

from math import radians

from wolf_common import (material, cube_obj, cylinder_obj, new_mesh_obj, recalc_normals,
                         add_bevel, shade_smooth, rounded_rect_contour, sweep_tube,
                         text_mesh_at_origin)

BOX_CX = 3.390
BOX_Y = 0.000
BOX_Z = 0.410            # underside of the rubber feet
BOX_W = 1.038            # Y, width of the box body
BOX_D = 0.481            # X, depth incl. latches
BOX_H = 0.441            # Z, height incl. feet and highest lid ribs

TUB_Y = 1.024
TUB_D = 0.449
LID_Y = 1.038
LID_D = 0.465            # lid shell; latches reach 0.481 overall


def wrap_contour(wy, dx, r, seg=10, cx=0.0, cy=0.0):
    """Rounded rectangle contour mapped to world (X, Y) around a local offset."""
    pts = rounded_rect_contour(wy, dx, r, seg=seg)
    return [(BOX_CX + cx + v, BOX_Y + cy + u) for u, v in pts]


def loft(name, rings, mat, coll, cx=0.0, cy=0.0, seg=10, bevel=0.003, bevel_segs=2):
    """Closed lofted solid from rounded-rectangle rings (z_loc, width_Y, depth_X, radius)."""
    verts = []
    n = None
    for zloc, wy, dx, r in rings:
        pts = wrap_contour(wy, dx, r, seg=seg, cx=cx, cy=cy)
        if n is None:
            n = len(pts)
        for x, y in pts:
            verts.append((x, y, BOX_Z + zloc))
    faces = []
    for k in range(len(rings) - 1):
        for i in range(n):
            j = (i + 1) % n
            faces.append((k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i))
    faces.append(tuple(reversed(range(n))))
    faces.append(tuple((len(rings) - 1) * n + i for i in range(n)))
    obj = new_mesh_obj(name, verts, faces, coll, mat=mat, smooth=True)
    recalc_normals(obj)
    if bevel > 0:
        add_bevel(obj, bevel, bevel_segs, angle_deg=38.0)
    return obj


def rbox(name, size, off, mat, coll, bevel=0.006, segs=3, rot=(0, 0, 0)):
    """Rounded box in box-local coordinates: off = (x, y, z_from_box_base)."""
    return cube_obj(name, size, loc=(BOX_CX + off[0], BOX_Y + off[1], BOX_Z + off[2]), rot=rot,
                    mat=mat, coll=coll, bevel=bevel, segs=segs)


def build_box(coll):
    objs = []
    tub = material("Box_TubGrey")
    lid = material("Box_LidBlack")
    dark = material("Box_PlasticDark")
    trim = material("Plastic_BlackTrim")
    mount = material("Box_MountBlack")
    rubber = material("Rubber_Matte")
    red = material("Reflector_Red")
    chrome = material("Chrome_Dull")
    galvan = material("Steel_Galvanized_Dark")
    gold = material("Box_BadgeGold")
    badge_dark = material("Box_BadgeDark")

    # ---------------- tub with rounded lofted sides and moulded feet ----------------
    tub_rings = [
        (0.012, 0.940, 0.408, 0.062),
        (0.020, 0.966, 0.422, 0.065),
        (0.042, 0.994, 0.438, 0.066),
        (0.078, 1.010, 0.445, 0.067),
        (0.130, 1.020, 0.448, 0.067),
        (0.185, 1.024, 0.449, 0.067),
        (0.225, 1.024, 0.449, 0.067),
        (0.252, 1.022, 0.448, 0.067),
        (0.274, 1.016, 0.444, 0.067),
    ]
    objs.append(loft("GKA_Box_Tub", tub_rings, tub, coll, bevel=0.004, bevel_segs=2))

    # four moulded feet (rest on the mounting pads/beams)
    for xi, xo in enumerate((-0.145, 0.165)):
        for yi, yo in enumerate((-0.430, 0.430)):
            objs.append(rbox(f"GKA_Box_Foot_{xi+1}{yi+1}", (0.090, 0.105, 0.018),
                             (xo, yo, 0.008), rubber, coll, bevel=0.008, segs=3))

    # ---------------- seal gasket around the lid/tub joint ----------------
    seal_pts = wrap_contour(1.026, 0.453, 0.071, seg=8)
    seal_path = [(x, y, BOX_Z + 0.257) for x, y in seal_pts]
    objs.append(sweep_tube("GKA_Box_SealGasket", seal_path, 0.0063, rubber, coll, sides=8,
                           closed=True, caps=False, smooth=True))

    # ---------------- sculpted lid shell ----------------
    lid_rings = [
        (0.258, 1.038, 0.465, 0.070),
        (0.272, 1.038, 0.465, 0.070),
        (0.290, 1.036, 0.463, 0.071),
        (0.315, 1.032, 0.461, 0.072),
        (0.338, 1.024, 0.455, 0.074),
        (0.356, 1.012, 0.449, 0.075),
        (0.370, 0.996, 0.440, 0.074),
        (0.380, 0.976, 0.428, 0.072),
    ]
    objs.append(loft("GKA_Box_LidShell", lid_rings, lid, coll, bevel=0.0035, bevel_segs=2))

    # raised central field of the lid
    field_rings = [
        (0.372, 0.692, 0.352, 0.042),
        (0.380, 0.698, 0.358, 0.044),
        (0.391, 0.692, 0.352, 0.046),
        (0.398, 0.670, 0.330, 0.050),
        (0.400, 0.636, 0.296, 0.054),
    ]
    objs.append(loft("GKA_Box_LidField", field_rings, lid, coll, cy=-0.035, bevel=0.004, bevel_segs=2))

    # left (near) raised wedge plateau with longitudinal ribs
    plateau_rings = [
        (0.376, 0.340, 0.225, 0.020),
        (0.384, 0.348, 0.233, 0.024),
        (0.406, 0.348, 0.233, 0.026),
        (0.416, 0.336, 0.221, 0.028),
    ]
    objs.append(loft("GKA_Box_LidPlateau", plateau_rings, lid, coll, cx=-0.0925, cy=-0.290,
                     seg=8, bevel=0.006, bevel_segs=2))

    # sloped wedge tongue stepping down from the plateau into the central field
    zw = 0.378
    plan = [(-0.145, -0.210), (-0.145, 0.025), (-0.025, -0.060), (-0.025, -0.185)]
    zt = [0.416, 0.416, 0.400, 0.400]
    verts = [(BOX_CX + x, BOX_Y + y, BOX_Z + zw) for y, x in plan] + \
            [(BOX_CX + x, BOX_Y + y, BOX_Z + z) for (y, x), z in zip(plan, zt)]
    faces = [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
    wedge = new_mesh_obj("GKA_Box_LidWedge", verts, faces, coll, mat=lid, smooth=True)
    recalc_normals(wedge)
    add_bevel(wedge, 0.004, 2, angle_deg=35.0)
    objs.append(wedge)

    # four longitudinal ribs on the left plateau
    for i, xo in enumerate((-0.193, -0.151, -0.109, -0.067)):
        objs.append(rbox(f"GKA_Box_LidRib_L{i+1}", (0.027, 0.300, 0.014),
                         (xo, -0.292, 0.421), lid, coll, bevel=0.007, segs=3))

    # right (far) raised ribbed end block: four transverse ribs
    block_rings = [
        (0.378, 0.172, 0.368, 0.024),
        (0.392, 0.180, 0.376, 0.028),
        (0.418, 0.180, 0.376, 0.030),
        (0.427, 0.168, 0.364, 0.032),
    ]
    objs.append(loft("GKA_Box_LidEndBlock", block_rings, lid, coll, cx=-0.005, cy=0.388,
                     seg=8, bevel=0.006, bevel_segs=2))
    for i, yo in enumerate((0.324, 0.366, 0.408, 0.450)):
        objs.append(rbox(f"GKA_Box_LidRib_R{i+1}", (0.320, 0.022, 0.014),
                         (-0.005, yo, 0.434), lid, coll, bevel=0.006, segs=3))

    # ---------------- rear/front grab handles on the lid shoulder ----------------
    for hi, yc in enumerate((-0.448, 0.448)):
        lab = "L" if hi == 0 else "R"
        objs.append(rbox(f"GKA_Box_Handle_{lab}_Base", (0.044, 0.084, 0.014),
                         (0.199, yc, 0.386), dark, coll, bevel=0.006, segs=3))
        arch = [
            (BOX_CX + 0.199, BOX_Y + yc - 0.036, BOX_Z + 0.390),
            (BOX_CX + 0.199, BOX_Y + yc - 0.031, BOX_Z + 0.410),
            (BOX_CX + 0.199, BOX_Y + yc - 0.019, BOX_Z + 0.425),
            (BOX_CX + 0.199, BOX_Y + yc, BOX_Z + 0.430),
            (BOX_CX + 0.199, BOX_Y + yc + 0.019, BOX_Z + 0.425),
            (BOX_CX + 0.199, BOX_Y + yc + 0.031, BOX_Z + 0.410),
            (BOX_CX + 0.199, BOX_Y + yc + 0.036, BOX_Z + 0.390),
        ]
        objs.append(sweep_tube(f"GKA_Box_Handle_{lab}_Grip", arch, 0.0105, dark, coll, sides=12,
                               closed=False, caps=True, smooth=True))

    # ---------------- four over-centre draw latches (two per long side) ----------------
    for si, side in enumerate((-1, 1)):
        slab = "R" if side < 0 else "L"
        for li, yl in enumerate((-0.285, 0.300)):
            lab = f"{slab}{li+1}"
            # mounting plate on the tub just below the seam
            objs.append(rbox(f"GKA_Box_Latch_{lab}_BasePlate", (0.008, 0.064, 0.098),
                             (side * 0.2275, yl, 0.236), trim, coll, bevel=0.004, segs=2))
            # lower hook / loop
            objs.append(rbox(f"GKA_Box_Latch_{lab}_LowerHook", (0.016, 0.050, 0.022),
                             (side * 0.2305, yl, 0.208), dark, coll, bevel=0.006, segs=3))
            # main lever arm (thick rounded bar)
            objs.append(rbox(f"GKA_Box_Latch_{lab}_Lever", (0.018, 0.046, 0.102),
                             (side * 0.2305, yl, 0.256), trim, coll, bevel=0.009, segs=3))
            # upper catch on the lid skirt
            objs.append(rbox(f"GKA_Box_Latch_{lab}_Keeper", (0.010, 0.044, 0.040),
                             (side * 0.2305, yl, 0.303), mount, coll, bevel=0.005, segs=2))
            objs.append(rbox(f"GKA_Box_Latch_{lab}_TopHook", (0.016, 0.042, 0.016),
                             (side * 0.2320, yl, 0.310), dark, coll, bevel=0.006, segs=3))
            # chrome pivot pin (outer face flush with max depth 481 mm)
            objs.append(cylinder_obj(f"GKA_Box_Latch_{lab}_PivotPin", 0.0068, 0.011,
                                     loc=(BOX_CX + side * 0.2350, BOX_Y + yl, BOX_Z + 0.291),
                                     rot=(0, radians(90), 0), mat=chrome, coll=coll,
                                     vertices=24, bevel=0.002, segs=2))
            # small lower tension pin
            objs.append(cylinder_obj(f"GKA_Box_Latch_{lab}_LowerPin", 0.0048, 0.010,
                                     loc=(BOX_CX + side * 0.2355, BOX_Y + yl, BOX_Z + 0.226),
                                     rot=(0, radians(90), 0), mat=chrome, coll=coll,
                                     vertices=20, bevel=0.0015, segs=2))

    # ---------------- elongated red side reflectors below the seam ----------------
    for si, side in enumerate((-1, 1)):
        slab = "R" if side < 0 else "L"
        objs.append(rbox(f"GKA_Box_Reflector_{slab}_Housing", (0.009, 0.076, 0.030),
                         (side * 0.2280, 0.085, 0.232), dark, coll, bevel=0.006, segs=3))
        objs.append(rbox(f"GKA_Box_Reflector_{slab}_Lens", (0.007, 0.062, 0.019),
                         (side * 0.2335, 0.085, 0.232), red, coll, bevel=0.005, segs=3))
        # slim bright bezel line around the lens (four thin strips)
        for k, (dy, dz, sy, sz) in enumerate(((0.066, 0.0, 0.004, 0.024), (0.0, 0.0125, 0.078, 0.004), (0.0, -0.0125, 0.078, 0.004))):
            objs.append(rbox(f"GKA_Box_Reflector_{slab}_Rim{k+1}", (0.005, sy, sz),
                             (side * 0.2305, 0.085 + dy, 0.232 + dz), material("Chrome_Dull"), coll,
                             bevel=0.002, segs=2))

    # ---------------- GKA badge on the lid field ----------------
    bx, by = -0.085, 0.125
    rim_rings = [(0.397, 0.080, 0.032, 0.008), (0.403, 0.080, 0.032, 0.008), (0.405, 0.076, 0.028, 0.008)]
    objs.append(loft("GKA_Box_Badge_Rim", rim_rings, gold, coll, cx=bx, cy=by, seg=6, bevel=0.0015, bevel_segs=2))
    inner_rings = [(0.403, 0.068, 0.021, 0.006), (0.406, 0.068, 0.021, 0.006), (0.407, 0.064, 0.017, 0.006)]
    objs.append(loft("GKA_Box_Badge_Field", inner_rings, badge_dark, coll, cx=bx, cy=by, seg=6, bevel=0.0012, bevel_segs=2))
    try:
        txt = text_mesh_at_origin("GKA_Box_Badge_Text", "GKA", "bahnschrift.ttf", 0.024,
                                  extrude=0.0012, bevel=0.0003, spacing=1.04)
        for c in list(txt.users_collection):
            c.objects.unlink(txt)
        coll.objects.link(txt)
        txt.data.materials.clear()
        txt.data.materials.append(gold)
        txt.rotation_euler = (0, 0, radians(90))
        txt.location = (BOX_CX + bx, BOX_Y + by, BOX_Z + 0.4072)
        objs.append(txt)
    except Exception as exc:  # keep the model buildable even if the font is unavailable
        print("BOX_BADGE_TEXT_SKIPPED", exc)

    # ---------------- black cross beams, rubber pads and U-bolts on the drawbar ----------------
    zbar = 0.305
    rail_y_at = lambda x: 0.470 + (x - 2.420) / (3.800 - 2.420) * (0.052 - 0.470)
    beams_x = (BOX_CX - 0.145, BOX_CX + 0.165)
    for bi, xb in enumerate(beams_x):
        lab = str(bi + 1)
        # 62 x 1060 x 52 mm powder-coated steel cross beam, resting on the rails at z=0.354
        objs.append(cube_obj(f"GKA_BoxMount_Beam_{lab}", (0.062, 1.060, 0.052),
                             loc=(xb, 0.0, 0.380), mat=mount, coll=coll, bevel=0.009, segs=3))
        # anti-slip rubber strip under the feet
        objs.append(cube_obj(f"GKA_BoxMount_RubberPad_{lab}", (0.078, 0.980, 0.006),
                             loc=(xb, 0.0, 0.407), mat=rubber, coll=coll, bevel=0.002, segs=2))
        ry = rail_y_at(xb)
        for si, sy in enumerate((-1, 1)):
            rail_y = sy * ry
            y0, y1 = rail_y - 0.058, rail_y + 0.058
            pts = [
                (xb, y0, 0.404), (xb, y0, 0.310), (xb, y0, 0.278),
                (xb, y0 + 0.010, 0.258), (xb, y0 + 0.030, 0.247),
                (xb, rail_y, 0.242),
                (xb, y1 - 0.030, 0.247), (xb, y1 - 0.010, 0.258),
                (xb, y1, 0.278), (xb, y1, 0.310), (xb, y1, 0.404),
            ]
            ulab = f"{lab}{'R' if sy < 0 else 'L'}"
            objs.append(sweep_tube(f"GKA_BoxMount_UBolt_{ulab}", pts, 0.0062, galvan, coll, sides=10,
                                   closed=False, caps=True, smooth=True))
            for ni, yn in enumerate((y0, y1)):
                objs.append(cylinder_obj(f"GKA_BoxMount_UBoltNut_{ulab}{ni+1}", 0.0105, 0.010,
                                         loc=(xb, yn, 0.405), mat=galvan, coll=coll,
                                         vertices=6, bevel=0.0018, segs=2, smooth=False))
    return objs


def build_all(colls):
    return build_box(colls["box"])
