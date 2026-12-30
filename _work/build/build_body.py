"""Body shell, glazing, entry door, hatches, vents and body trim."""
from __future__ import annotations

import math
from math import cos, sin, pi, radians, sqrt
from pathlib import Path

import bpy
from mathutils import Vector

from wolf_common import (
    ARCH_CUT_R, DOOR, FONTS, FRONT_WIN, FRONT_WIN_L, H_BODY, H_MID, HATCH_L, HATCH_R, L_BODY,
    MATS, REAR_WIN, ROOT, SIDE_WIN_L, SIDE_WIN_R, W_BODY, WHEEL_X, WHEEL_Y, WHEEL_Z,
    Z_BOTTOM, Z_TOP, ZC,
    add_bevel, add_weighted_normals, clamp, cube_obj, cylinder_obj, front_normal, front_surface_x,
    get_collection, lathe_obj, lerp, link_obj, make_prism_solid, make_ring_solid, make_surface_panel,
    make_surface_ring, material, new_mesh_obj,
    rear_normal, rear_surface_x, recalc_normals, rounded_rect_contour, set_active, shade_smooth,
    smoothstep, sphere_obj, srgb, sweep_profile, sweep_tube, text_on_surface, torus_obj,
    FRONT_ROOF_Z0, front_roof_blend, x_front_prof, x_rear_prof, side_y,
)

# Turn 47: bundled font for the front WOLF/GROSS wordmarks (Manrope outlines
# convert cleanly; Bahnschrift loses parts of F and R in Blender's mesh fill).
WORDMARK_FONT = str(ROOT / "_work" / "tools" / "fonts" / "Manrope.ttf")


# ---------------------------------------------------------------------------
# Surface mappers.  All use (u, v, d): u horizontal, v vertical, d outward.
# ---------------------------------------------------------------------------
def side_mapper(sign: int, cx: float, cz: float):
    """sign: -1 = right / door side (viewed from -Y), +1 = left side."""
    def m(u, v, d):
        x = cx + u if sign < 0 else cx - u
        z = cz + v
        return (x, sign * (side_y(x, z) + d), z)
    return m


def front_mapper(cy: float, cz: float):
    def m(u, v, d):
        y = cy + u
        z = cz + v
        p = Vector((front_surface_x(y, z), y, z))
        n = front_normal(y, z)
        q = p + n * d
        return (q.x, q.y, q.z)
    return m


def rear_mapper(cy: float, cz: float):
    def m(u, v, d):
        y = cy - u
        z = cz + v
        p = Vector((rear_surface_x(y, z), y, z))
        n = rear_normal(y, z)
        q = p + n * d
        return (q.x, q.y, q.z)
    return m


# ---------------------------------------------------------------------------
# Body shell
# ---------------------------------------------------------------------------
def build_shell(coll, do_cut: bool = True):
    # Body = the user's clean side silhouette extruded across 2000 mm.
    # Vertical sides are flat planes y=+/-1000 mm; roof, floor, front and rear
    # meet the sides at crisp 90-degree edges without roundings.  Only the
    # roof/floor lines roll smoothly into the front and rear (see side profile).
    z_levels = set()
    for i in range(112):
        z_levels.add(round(lerp(Z_BOTTOM, 2.38, i / 111), 6))
    for i in range(46):
        z_levels.add(round(lerp(2.38, Z_TOP, i / 45), 6))
    for i in range(13):
        z_levels.add(round(lerp(Z_BOTTOM, 0.43, i / 12), 6))
    zs = sorted(z_levels)
    loop = []
    for z in zs:
        loop.append((x_rear_prof(z), z))
    # Turn 51: replace the z-sampled front points above the tangent join with
    # an evenly t-sampled C2 shoulder (same point count), so neither the shell
    # nor its silhouette shows the old roof/front step.
    n_hi = sum(1 for z in zs if z > FRONT_ROOF_Z0)
    front_pts = [(x_front_prof(z), z) for z in zs if z <= FRONT_ROOF_Z0]
    for k in range(1, n_hi + 1):
        front_pts.append(front_roof_blend(k / n_hi))
    xrt, xft = x_rear_prof(Z_TOP), x_front_prof(Z_TOP)
    for i in range(1, 14):
        loop.append((lerp(xrt, xft, i / 14), Z_TOP))
    for (x, z) in reversed(front_pts):
        loop.append((x, z))
    xrb, xfb = x_rear_prof(Z_BOTTOM), x_front_prof(Z_BOTTOM)
    for i in range(1, 17):
        loop.append((lerp(xfb, xrb, i / 17), Z_BOTTOM))
    n = len(loop)
    half = W_BODY / 2.0
    verts = []
    for (x, z) in loop:
        verts.append((x, -half, z))
    for (x, z) in loop:
        verts.append((x, half, z))
    faces = []
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, n + j, n + i))
    # flat side plates with their own perimeter edge flow (sharp 90-deg border)
    for side_val, flip in ((-half, False), (half, True)):
        ci = len(verts)
        verts.append((0.5 * (xrb + xfb), side_val, ZC))
        base = len(verts)
        for (x, z) in loop:
            verts.append((x, side_val, z))
        for i in range(n):
            j = (i + 1) % n
            faces.append((ci, base + j, base + i) if flip else (ci, base + i, base + j))

    obj = new_mesh_obj("Body_Shell", verts, faces, coll, mat=material("Body_Gelcoat"), smooth=False)
    recalc_normals(obj)

    # Wheel-arch cut-out (through both sides)
    if do_cut:
        temp_coll = get_collection("_TEMP")
        cutter = cylinder_obj("Body_ArchCutter", ARCH_CUT_R, 3.6, loc=(WHEEL_X, 0, WHEEL_Z),
                              rot=(radians(90), 0, 0), mat=None, coll=temp_coll, vertices=96, smooth=True)
        mod = obj.modifiers.new("WheelArchCut", "BOOLEAN")
        mod.operation = "DIFFERENCE"
        mod.solver = "EXACT"
        mod.object = cutter
        set_active(obj)
        bpy.ops.object.modifier_apply(modifier=mod.name)
        bpy.data.objects.remove(cutter, do_unlink=True)
        try:
            bpy.data.collections.remove(temp_coll)
        except Exception:
            pass
    shade_smooth(obj)
    obj.data.set_sharp_from_angle(angle=radians(28))
    obj["overall_length_mm"] = 3100
    obj["overall_width_mm"] = 2000
    obj["module_height_mm"] = 2140
    obj["ground_clearance_mm"] = 330
    obj["design"] = "Shpitz WOLF / PETSUN"
    obj["note"] = ("Body shell outer dimensions: 3100 x 2000 x 2140 mm; sides meet roof/floor/front/rear at 90 deg "
                   "without roundings; roof hatch raises overall height to 2640 mm.")
    return obj


# ---------------------------------------------------------------------------
# Rubber corner trims and belt seam
# ---------------------------------------------------------------------------
def build_corner_trims(coll):
    """Black rubber seal around the full perimeter of each flat side panel.

    The seal follows the complete side silhouette: bottom edge, rounded tail,
    roof edge, swept nose and bottom edge again.  It breaks only at the wheel
    arch, where the black fender lip continues the outline around the wheel.
    """
    objs = []
    yy_off = W_BODY / 2.0 + 0.0030
    x_arch_lo = WHEEL_X - ARCH_CUT_R + 0.010
    x_arch_hi = WHEEL_X + ARCH_CUT_R - 0.010
    zt, zb = Z_TOP - 0.0005, Z_BOTTOM + 0.0005
    for sign, side in ((-1, "R"), (1, "L")):
        yy = sign * yy_off
        path = []
        # bottom, from the wheel arch rearwards to the tail corner
        for i in range(10):
            path.append((lerp(x_arch_lo, x_rear_prof(zb), i / 9), yy, Z_BOTTOM))
        # rounded tail, bottom -> roof
        for i in range(1, 121):
            z = lerp(Z_BOTTOM, Z_TOP, i / 120)
            path.append((x_rear_prof(z), yy, z))
        # flat roof edge, tail -> nose
        for i in range(1, 18):
            path.append((lerp(x_rear_prof(Z_TOP), x_front_prof(Z_TOP), i / 17), yy, Z_TOP))
        # swept nose, roof -> bottom.  Turn 51: spend 40 of the same 120 points
        # on the C2 roof shoulder (t-sampled, dense along the curve) and 80 on
        # the unchanged lower nose, so the black trim follows the blend
        # without the old coarse polyline step.
        nb, nl = 40, 80
        for k in range(nb):
            x, z = front_roof_blend(1.0 - (k + 1) / nb)
            path.append((x, yy, z))
        z_min = Z_BOTTOM + (Z_TOP - Z_BOTTOM) / 120.0
        for k in range(1, nl + 1):
            z = lerp(FRONT_ROOF_Z0, z_min, k / nl)
            path.append((x_front_prof(z), yy, z))
        # bottom, from the nose back to the wheel arch
        for i in range(1, 25):
            path.append((lerp(x_front_prof(zb), x_arch_hi, i / 24), yy, Z_BOTTOM))
        obj = sweep_tube(f"Body_PerimeterTrim_{side}", path, 0.0135, material("Plastic_BlackTrim"), coll,
                         sides=14, closed=False, caps=True)
        objs.append(obj)
    return objs


def build_beltline(coll):
    """Rear belt seam only.  The thin front-and-sides upper stripe was removed
    per the customer's turn-43 request; the rear seam at z=1.85 stays."""
    objs = []
    zr = 1.850
    pts = []
    for i in range(56):
        y = lerp(-0.80, 0.80, i / 55)
        pts.append((rear_surface_x(y, zr) - 0.0015, y, zr))
    objs.append(sweep_tube("Body_BeltSeam_Rear", pts, 0.0034, material("Body_Seam"), coll,
                           sides=8, closed=False, caps=True))
    return objs


def build_lower_rubber(coll):
    """Black rubber seal along the bottom centreline (interrupted by the wheel wells)."""
    objs = []
    # New tail profile: the rounded tail meets the wheel arch directly at the
    # floor (flat floor starts at x~0.99), so there is no rear bottom strip
    # left to seal.  Only the front flat-floor strip remains (x~1.80..2.70).
    for label, x0, x1 in (("Front", 1.800, 2.695),):
        pts = [(lerp(x0, x1, i / 37), 0.0, 0.3305) for i in range(38)]
        objs.append(sweep_tube(f"Body_BottomSeal_{label}", pts, 0.0115, material("Plastic_BlackTrim"), coll,
                               sides=10, closed=False, caps=True))
    return objs


# ---------------------------------------------------------------------------
# Roof hatch
# ---------------------------------------------------------------------------
def build_roof_hatch(coll):
    objs = []
    cx, cy = 1.52, 0.02
    base = cube_obj("RoofHatch_Base", (0.700, 0.500, 0.070), loc=(cx, cy, 2.490), mat=material("Body_PanelWhite"),
                    coll=coll, bevel=0.045, segs=5)
    base.rotation_euler = (0, 0, 0)
    objs.append(base)
    # black rubber gasket
    gasket = cube_obj("RoofHatch_Gasket", (0.640, 0.450, 0.032), loc=(cx, cy, 2.535), mat=material("Rubber_Black"),
                      coll=coll, bevel=0.030, segs=4)
    objs.append(gasket)
    # inner white frame
    frame = cube_obj("RoofHatch_InnerFrame", (0.590, 0.404, 0.030), loc=(cx, cy, 2.552), mat=material("Body_PanelWhite"),
                     coll=coll, bevel=0.026, segs=4)
    objs.append(frame)
    # smoked acrylic lid, softly domed by scaling a strongly bevelled box
    dome = cube_obj("RoofHatch_SmokedLid", (0.535, 0.352, 0.135), loc=(cx - 0.002, cy, 2.571),
                    mat=material("Glass_Roof"), coll=coll, bevel=0.062, segs=6)
    objs.append(dome)
    # hinge covers at the forward edge and a latch at the rear
    for i, dy in enumerate((-0.145, 0.145)):
        h = cube_obj(f"RoofHatch_Hinge_{i+1}", (0.055, 0.060, 0.035), loc=(cx + 0.318, cy + dy, 2.525),
                     mat=material("Plastic_Charcoal"), coll=coll, bevel=0.010, segs=2)
        objs.append(h)
    latch = cube_obj("RoofHatch_Latch", (0.060, 0.105, 0.034), loc=(cx - 0.328, cy, 2.520),
                     mat=material("Body_PanelWhite"), coll=coll, bevel=0.012, segs=2)
    objs.append(latch)
    return objs


# ---------------------------------------------------------------------------
# Window builder
# ---------------------------------------------------------------------------
def build_window(name, mapper, w, h, r, glass_mat_name, coll, fw=0.020, seg=8, extra_bead=True):
    objs = []
    # outer rubber/plastic frame
    frame = make_surface_ring(f"{name}_Frame", (0, 0), w, h, r, fw, mapper, d_back=-0.016, d_front=0.030,
                              mat=material("Plastic_BlackTrim"), coll=coll, bevel=0.006, seg=seg, bevel_segs=2)
    objs.append(frame)
    # tinted acrylic pane
    gw, gh = w - 2 * fw + 0.016, h - 2 * fw + 0.016
    gr = max(r - fw + 0.005, 0.014)
    glass = make_surface_panel(f"{name}_Glass", (0, 0), gw, gh, gr, mapper, d_back=0.006, d_front=0.022,
                               mat=material(glass_mat_name), coll=coll, seg=seg,
                               rings=(0.0, 0.35, 0.65, 0.86, 1.0))
    objs.append(glass)
    if extra_bead:
        bw = w - 2 * fw - 0.004
        bh = h - 2 * fw - 0.004
        bead = make_surface_ring(f"{name}_InnerBead", (0, 0), bw + 0.028, bh + 0.028, max(r - fw + 0.012, 0.014),
                                 0.014, mapper, d_back=-0.004, d_front=0.0355,
                                 mat=material("Plastic_BlackTrim"), coll=coll, bevel=0.0045, seg=seg, bevel_segs=2)
        objs.append(bead)
    return objs


def build_all_windows(coll):
    objs = []
    # Right (door) side, rear window
    p = SIDE_WIN_R
    objs += build_window("Window_RightRear", side_mapper(-1, p["cx"], p["cz"]), p["w"], p["h"], p["r"], "Glass_Tinted", coll)
    # Left side, rear wide window
    p = SIDE_WIN_L
    objs += build_window("Window_LeftRear", side_mapper(1, p["cx"], p["cz"]), p["w"], p["h"], p["r"], "Glass_Tinted", coll)
    # Left side, narrow front window
    p = FRONT_WIN_L
    objs += build_window("Window_LeftFrontNarrow", side_mapper(1, p["cx"], p["cz"]), p["w"], p["h"], p["r"], "Glass_Tinted", coll)
    # Front face window
    p = FRONT_WIN
    objs += build_window("Window_Front", front_mapper(p["cy"], p["cz"]), p["w"], p["h"], p["r"], "Glass_Tinted", coll)
    # Rear panoramic window
    p = REAR_WIN
    objs += build_window("Window_RearPanorama", rear_mapper(p["cy"], p["cz"]), p["w"], p["h"], p["r"],
                         "Glass_RearPanorama", coll)
    return objs


# ---------------------------------------------------------------------------
# Round vent / small helpers
# ---------------------------------------------------------------------------
def round_vent(name, coll, sign, x, z, radius=0.040, slats=5, chrome=True, depth=0.018, base_mat=None):
    """Small round louvred vent mounted on a side."""
    y_s = side_y(x, z)
    cy = sign * (y_s - 0.002)
    axis = (0, sign, 0)
    origin = (x, cy, z)
    ring_out = radius
    ring_in = radius * 0.76
    # outer flange (closed loop polygon in radial-axial plane)
    profile = [
        (ring_in, 0.000), (ring_out * 0.94, 0.000), (ring_out, 0.005), (ring_out * 0.96, 0.013),
        (ring_out * 0.84, depth), (ring_in * 0.96, depth), (ring_in, depth * 0.62),
    ]
    ring_profile = profile + [(ring_in, 0.000)]
    ringmat = material("Chrome_Dull" if chrome else "Body_PanelWhite")
    obj = lathe_obj(f"{name}_Bezel", ring_profile, origin, axis, ringmat, coll, segments=40, smooth=True)
    # dark recessed backing disc
    back = lathe_obj(f"{name}_Backing", [(0.001, 0.001), (ring_in * 1.02, 0.001), (ring_in * 1.02, 0.004), (0.001, 0.004)],
                     origin, axis, material("Plastic_Charcoal"), coll, segments=32, smooth=True)
    objs = [obj, back]
    # horizontal slats
    slat_w = ring_in * 1.55
    slat_h = radius * 0.12
    for i in range(slats):
        t = (i + 0.5) / slats
        zz = z + lerp(-ring_in * 0.64, ring_in * 0.64, t)
        # chord length at that height
        dz = zz - z
        if abs(dz) < ring_in:
            ww = 2 * sqrt(max(ring_in * ring_in - dz * dz, 0.0)) * 0.94
        else:
            ww = slat_w * 0.3
        yy = sign * (y_s + depth * 0.72)
        s = cube_obj(f"{name}_Slat_{i+1}", (ww, 0.010, slat_h), loc=(x, yy, zz),
                     mat=material("Aluminum_Satin" if chrome else "Body_PanelWhite"), coll=coll, bevel=0.003, segs=2)
        objs.append(s)
    return objs


def side_flat_panel(name, coll, sign, x, z, w, h, r=0.012, d_front=0.007, d_back=0.0, mat_name="Body_PanelWhite",
                    bevel=0.002, seg=8):
    mapper = side_mapper(sign, x, z)
    return make_surface_panel(name, (0, 0), w, h, r, mapper, d_back=d_back, d_front=d_front,
                              mat=material(mat_name), coll=coll, seg=seg, rings=(0.0, 0.5, 1.0), bevel=bevel, bevel_segs=2)


def side_round_fitting(name, coll, sign, x, z, radius=0.032, mat_name="Chrome_Dull"):
    """Flush round service cap / water outlet."""
    y_s = side_y(x, z)
    origin = (x, sign * (y_s - 0.002), z)
    axis = (0, sign, 0)
    prof = [(0.0005, 0.000), (radius * 0.82, 0.000), (radius, 0.004), (radius * 0.95, 0.013),
            (radius * 0.72, 0.016), (radius * 0.62, 0.008), (radius * 0.25, 0.008), (0.0005, 0.010)]
    prof.append(prof[0])
    return lathe_obj(name, prof, origin, axis, material(mat_name), coll, segments=40, smooth=True)


# ---------------------------------------------------------------------------
# Entry door (right side)
# ---------------------------------------------------------------------------
def build_door(coll):
    objs = []
    p = DOOR
    cx, cz, w, h, r = p["cx"], p["cz"], p["w"], p["h"], p["r"]
    mp = side_mapper(-1, cx, cz)
    outer_w, outer_h, outer_r = w, h, r
    fw = 0.034
    inner_w, inner_h, inner_r = outer_w - 2 * fw, outer_h - 2 * fw, outer_r - fw

    # fixed white outer door frame with rounded corners (never themed)
    frame = make_surface_ring("EntryDoor_OuterFrame", (0, 0), outer_w, outer_h, outer_r, fw, mp,
                              d_back=-0.020, d_front=0.031, mat=material("EntryDoorFrame_White"), coll=coll,
                              bevel=0.009, seg=12, bevel_segs=3)
    objs.append(frame)
    # thin shadow gap
    outer_gap = rounded_rect_contour(inner_w + 0.008, inner_h + 0.008, inner_r + 0.006, seg=12)
    inner_gap = rounded_rect_contour(inner_w - 0.008, inner_h - 0.008, inner_r - 0.004, seg=12)
    gap = make_ring_solid("EntryDoor_ShadowGap", outer_gap, inner_gap, mp, -0.006, 0.023,
                          material("Rubber_Black"), coll)
    objs.append(gap)
    # door leaf
    leaf_w, leaf_h, leaf_r = inner_w - 0.016, inner_h - 0.016, inner_r - 0.008
    leaf = make_surface_panel("EntryDoor_Leaf", (0, 0), leaf_w, leaf_h, leaf_r, mp, d_back=-0.008, d_front=0.023,
                              mat=material("Body_DoorWhite"), coll=coll, seg=12,
                              rings=(0.0, 0.28, 0.54, 0.78, 0.93, 1.0), bevel=0.009, bevel_segs=3)
    objs.append(leaf)

    # subtle pressed inner panel line (a thin raised rounded-rectangle bead on the leaf)
    rw, rh, rr = leaf_w - 0.10, leaf_h - 0.14, leaf_r - 0.015
    outer_line = rounded_rect_contour(rw, rh, rr, seg=10)
    inner_line = rounded_rect_contour(rw - 0.010, rh - 0.010, max(rr - 0.004, 0.006), seg=10)
    line = make_ring_solid("EntryDoor_PressedLine", outer_line, inner_line, mp, 0.020, 0.0255,
                           material("Body_DoorWhite"), coll)
    objs.append(line)

    # 4 hinges at the forward edge
    g = 0.020
    y_edge = -side_y(cx + outer_w / 2 - 0.016, cz)
    for i, hz in enumerate((0.760, 1.180, 1.690, 2.130)):
        z = hz
        xh = cx + outer_w / 2 - 0.018
        ys = side_y(xh, z)
        hinge = cube_obj(f"EntryDoor_Hinge_{i+1}", (0.030, 0.034, 0.096), loc=(xh, -(ys + 0.016), z),
                         mat=material("EntryDoorFrame_White"), coll=coll, bevel=0.010, segs=3)
        objs.append(hinge)
        # hinge pin
        pin = cylinder_obj(f"EntryDoor_HingePin_{i+1}", 0.0065, 0.085, loc=(xh + 0.017, -(ys + 0.032), z),
                           mat=material("Aluminum_Satin"), coll=coll, vertices=16, bevel=0.0015, segs=2)
        objs.append(pin)
        # small end caps along z (implied by the bevel)

    # Black D-handle at the rear edge, mid height
    hx, hz = cx - leaf_w / 2 + 0.028, 1.495
    ys = side_y(hx, hz)
    base = cube_obj("EntryDoor_HandleBase", (0.050, 0.026, 0.118), loc=(hx, -(ys + 0.018), hz),
                    mat=material("Plastic_BlackTrim"), coll=coll, bevel=0.014, segs=3)
    objs.append(base)
    grip = cube_obj("EntryDoor_HandleGrip", (0.026, 0.050, 0.098), loc=(hx - 0.002, -(ys + 0.050), hz),
                    mat=material("Leather_Black"), coll=coll, bevel=0.012, segs=3)
    objs.append(grip)
    for dz in (-0.034, 0.034):
        lug = cube_obj(f"EntryDoor_HandleLug_{'lo' if dz < 0 else 'hi'}", (0.022, 0.030, 0.020),
                       loc=(hx - 0.001, -(ys + 0.034), hz + dz),
                       mat=material("Plastic_BlackTrim"), coll=coll, bevel=0.006, segs=2)
        objs.append(lug)
    # key cylinder on the handle base
    key_y = -(ys + 0.032)
    key = lathe_obj("EntryDoor_KeyCylinder", [(0.0005, 0.0), (0.0095, 0.0), (0.011, 0.002), (0.010, 0.006), (0.004, 0.007), (0.0005, 0.007)],
                    (hx + 0.002, key_y, hz + 0.042), (0, -1, 0), material("Chrome_Dull"), coll, segments=24, smooth=True)
    objs.append(key)
    keyslot = cube_obj("EntryDoor_KeySlot", (0.003, 0.002, 0.010), loc=(hx + 0.002, key_y - 0.008, hz + 0.042),
                       mat=material("Steel_Black"), coll=coll, bevel=0.0008, segs=1)
    objs.append(keyslot)

    # silver horizontal pull on the leaf; turn 45 raised it to z=1.185:
    # 50 mm above the right hatch top and 109 mm behind the hinge line x=2.342,
    # mirroring the hatch bar 109 mm ahead of that same line.
    lx, lz = cx + leaf_w / 2 - 0.085, 1.185
    ys = side_y(lx, lz)
    pull = cube_obj("EntryDoor_SilverPull", (0.082, 0.014, 0.014), loc=(lx, -(ys + 0.032), lz),
                    mat=material("Aluminum_Brushed"), coll=coll, bevel=0.006, segs=3)
    objs.append(pull)
    for dx in (-0.030, 0.030):
        st = cylinder_obj(f"EntryDoor_PullStandoff_{'L' if dx < 0 else 'R'}", 0.006, 0.022, loc=(lx + dx, -(ys + 0.022), lz),
                          rot=(radians(90), 0, 0), mat=material("Aluminum_Brushed"), coll=coll, vertices=16, bevel=0.002, segs=2)
        objs.append(st)
    return objs


# ---------------------------------------------------------------------------
# Hatches
# ---------------------------------------------------------------------------
def build_hatch(name, coll, sign, p, lock_at="rear", louver=True, latch=True, hinges=True, thick=0.042,
                louver_center=False, latch_at=None, heater_louver=False):
    objs = []
    cx, cz, w, h, r = p["cx"], p["cz"], p["w"], p["h"], p["r"]
    mp = side_mapper(sign, cx, cz)
    # rubber gasket around the hatch; `thick` is its radial width, while the
    # outer footprint (w, h, r) stays fixed.  Turn 46 reduced `thick` by 30%.
    gasket = make_surface_ring(f"{name}_Gasket", (0, 0), w, h, r, thick, mp, d_back=-0.018, d_front=0.040,
                               mat=material("Plastic_BlackTrim"), coll=coll, bevel=0.010, seg=10, bevel_segs=3)
    objs.append(gasket)
    # thin step/lip around the gasket
    lip = make_surface_ring(f"{name}_OuterLip", (0, 0), w + 0.014, h + 0.014, r + 0.007, 0.009, mp,
                            d_back=-0.014, d_front=0.020, mat=material("Rubber_Black"), coll=coll,
                            bevel=0.005, seg=10, bevel_segs=2)
    objs.append(lip)
    iw, ih, ir = w - 2 * thick - 0.008, h - 2 * thick - 0.008, max(r - thick, 0.03)
    gap = make_surface_ring(f"{name}_ShadowGap", (0, 0), iw + 0.010, ih + 0.010, ir + 0.004, 0.010, mp,
                            d_back=-0.006, d_front=0.028, mat=material("Rubber_Black"), coll=coll)
    objs.append(gap)
    leaf = make_surface_panel(f"{name}_Leaf", (0, 0), iw - 0.010, ih - 0.010, max(ir - 0.002, 0.02), mp,
                              d_back=-0.008, d_front=0.028, mat=material("Body_DoorWhite"), coll=coll,
                              seg=10, rings=(0.0, 0.34, 0.64, 0.86, 1.0), bevel=0.007, bevel_segs=3)
    objs.append(leaf)

    # lock on the rear side of the leaf
    lu = (-1 if sign < 0 else 1) * (w / 2 - thick - 0.060)
    lv = 0.018
    wx = cx + (lu if sign < 0 else -lu)
    wz = cz + lv
    ys = side_y(wx, wz)
    lockmat = material("Plastic_BlackTrim")
    objs.append(lathe_obj(f"{name}_Lock_Ring", [(0.0005, 0.000), (0.024, 0.000), (0.027, 0.003), (0.026, 0.010),
                                               (0.018, 0.014), (0.012, 0.012), (0.0005, 0.012)],
                          (wx, -side_y(wx, wz) - 0.030 if sign < 0 else side_y(wx, wz) + 0.030, wz),
                          (0, sign, 0), lockmat, coll, segments=28, smooth=True))
    cap_y = sign * (ys + 0.045)
    # key cylinder
    objs.append(lathe_obj(f"{name}_Lock_KeyCylinder", [(0.0005, 0.000), (0.010, 0.000), (0.011, 0.002), (0.010, 0.006), (0.004, 0.007), (0.0005, 0.007)],
                          (wx, sign * (ys + 0.040), wz), (0, sign, 0), material("Chrome_Dull"), coll, segments=24, smooth=True))
    objs.append(cube_obj(f"{name}_Lock_KeySlot", (0.003, 0.002, 0.010), loc=(wx, sign * (ys + 0.049), wz),
                         mat=material("Steel_Black"), coll=coll, bevel=0.0008, segs=1))

    # louvre vent at lower-rear area (turn 45: optionally centred in the leaf)
    if louver:
        u_v = 0.0 if louver_center else (-1 if sign < 0 else 1) * (w / 2 - thick - 0.085)
        v_v = -h / 2 + thick + 0.085
        vx = cx + (u_v if sign < 0 else -u_v)
        vz = cz + v_v
        if heater_louver:
            # Turn 46: the right WOLF hatch reuses the heater-intake grille
            # under the folding table, mounted 28 mm proud on the hatch leaf.
            objs += build_heater_grille(f"{name}_Vent", coll, sign, vx, vz, base_d=0.028)
        else:
            ys_v = side_y(vx, vz)
            # white surround
            objs.append(cube_obj(f"{name}_Louver_Frame", (0.078, 0.010, 0.070), loc=(vx, sign * (ys_v + 0.028), vz),
                                 mat=material("Body_DoorWhite"), coll=coll, bevel=0.008, segs=3))
            for i in range(5):
                zz = vz + (i - 2) * 0.010
                objs.append(cube_obj(f"{name}_Louver_Slot_{i+1}", (0.052, 0.004, 0.0042),
                                     loc=(vx, sign * (ys_v + 0.034), zz),
                                     mat=material("Plastic_Charcoal"), coll=coll, bevel=0.0018, segs=2))
    if latch:
        if latch_at is not None:
            # Turn 45: the right silver bar is mounted on the side wall above
            # the hatch, symmetric to the entry-door pull about the hinge line.
            lx, lz = latch_at
        else:
            u_l = (1 if sign < 0 else -1) * 0.030
            v_l = -h / 2 + thick + 0.082
            lx = cx + (u_l if sign < 0 else -u_l)
            lz = cz + v_l
        ys_l = side_y(lx, lz)
        objs.append(cube_obj(f"{name}_Latch", (0.075, 0.016, 0.014), loc=(lx, sign * (ys_l + 0.032), lz),
                             mat=material("Aluminum_Brushed"), coll=coll, bevel=0.006, segs=3))
        for dx in (-0.026, 0.026):
            objs.append(cylinder_obj(f"{name}_LatchStandoff_{'L' if dx < 0 else 'R'}", 0.005, 0.022,
                                     loc=(lx + dx, sign * (ys_l + 0.025), lz), rot=(radians(90), 0, 0),
                                     mat=material("Aluminum_Brushed"), coll=coll, vertices=14, bevel=0.0015, segs=2))
    if hinges:
        # two dark hinge blocks on the forward gasket edge
        for i, dv in enumerate((-h * 0.24, h * 0.24)):
            hx = cx + w / 2 - 0.020
            hz = cz + dv
            ys_h = side_y(hx, hz)
            objs.append(cube_obj(f"{name}_Hinge_{i+1}", (0.018, 0.030, 0.060), loc=(hx, sign * (ys_h + 0.028), hz),
                                 mat=material("Plastic_Charcoal"), coll=coll, bevel=0.006, segs=2))
    return objs


def build_shower_hatch(coll):
    """Outdoor-shower hatch on the right flank (customer photo item 3).

    Larger light-grey leaf in a thin rounded white frame, chrome key lock at
    the top centre and two small pale hinges on the bottom edge.  Located
    just left of the wheel arch, above the arch crown; sizes follow the photo
    scale anchored on the 0.667 m tyre (outer 264 x 182 mm).
    """
    objs = []
    sign = -1
    cx, cz, w, h, r = 1.185, 0.858, 0.264, 0.182, 0.030
    mp = side_mapper(sign, cx, cz)
    # thin soft reveal around the moulded frame
    outer = rounded_rect_contour(w + 0.008, h + 0.008, r + 0.004, seg=10)
    inner = rounded_rect_contour(w - 0.005, h - 0.005, max(r - 0.002, 0.006), seg=10)
    objs.append(make_ring_solid("ShowerHatch_Reveal", outer, inner, mp, -0.003, 0.015,
                                material("RightTrim_Seam"), coll, bevel=0.002, bevel_segs=2))
    # rounded outer frame (thin white lip)
    objs.append(make_surface_ring("ShowerHatch_Frame", (0, 0), w, h, r, 0.011, mp,
                                  d_back=-0.006, d_front=0.024, mat=material("RightTrim_White"),
                                  coll=coll, bevel=0.006, seg=12, bevel_segs=3))
    # recessed light-grey leaf
    lw, lh, lr = w - 0.026, h - 0.026, max(r - 0.013, 0.012)
    objs.append(make_surface_panel("ShowerHatch_Leaf", (0, 0), lw, lh, lr, mp,
                                   d_back=0.004, d_front=0.017, mat=material("RightTrim_Leaf"),
                                   coll=coll, seg=12, rings=(0.0, 0.34, 0.64, 0.86, 1.0),
                                   bevel=0.004, bevel_segs=2))
    # pressed inner border of the leaf (the fine outline seen in the photo)
    objs.append(make_surface_ring("ShowerHatch_InnerLip", (0, 0), lw - 0.024, lh - 0.022,
                                  max(lr - 0.006, 0.008), 0.0035, mp, 0.0160, 0.0188,
                                  material("RightTrim_White"), coll, seg=10))
    # key lock, slightly above centre, as on the photo
    lx, lz = cx + 0.004, cz + 0.010
    # seat the lock on the leaf face (leaf front is 17 mm proud of the shell)
    lock_origin = (lx, -(side_y(lx, lz) + 0.017), lz)
    objs.append(lathe_obj("ShowerHatch_LockRing",
                          [(0.0100, 0.000), (0.0165, 0.000), (0.0175, 0.0020), (0.0160, 0.0065),
                           (0.0135, 0.0085), (0.0105, 0.0085), (0.0100, 0.0070)],
                          lock_origin, (0, -1, 0), material("Chrome_Dull"), coll, segments=32, smooth=True))
    objs.append(lathe_obj("ShowerHatch_LockCylinder",
                          [(0.0005, 0.000), (0.0088, 0.000), (0.0100, 0.0020), (0.0100, 0.0050),
                           (0.0075, 0.0070), (0.0005, 0.0075)],
                          (lx, lock_origin[1] + 0.0030, lz), (0, -1, 0), material("Steel_Dark"),
                          coll, segments=28, smooth=True))
    objs.append(cube_obj("ShowerHatch_KeySlot", (0.0026, 0.0020, 0.0085),
                         loc=(lx, lock_origin[1] - 0.0086, lz),
                         mat=material("Rubber_Black"), coll=coll, bevel=0.0008, segs=2))
    # two pale hinge lugs on the bottom edge
    for i, dx in enumerate((-0.078, 0.078)):
        objs.append(cube_obj(f"ShowerHatch_Hinge_{i+1}", (0.034, 0.010, 0.014),
                             loc=(cx + dx, -(side_y(cx + dx, cz - h / 2 + 0.010) + 0.019), cz - h / 2 + 0.010),
                             mat=material("RightTrim_White"), coll=coll, bevel=0.004, segs=2))
        objs.append(cube_obj(f"ShowerHatch_HingePin_{i+1}", (0.020, 0.004, 0.003),
                             loc=(cx + dx, -(side_y(cx + dx, cz - h / 2 + 0.010) + 0.0245), cz - h / 2 + 0.010),
                             mat=material("RightTrim_Seam"), coll=coll, bevel=0.001, segs=1))
    return objs


def build_folding_table(coll):
    """Fold-down exterior table on the right flank, closed (photo item 1).

    A large white moulded frame (820 x 440 mm) with a recessed light-grey
    leaf, dark shadow reveal, recessed grey paddle latch at the top, three
    hinges along the bottom and two chrome frame screws.  Centre x=0.625 m,
    z=1.085 m; the photo's scale/anchors put it 0.76 m behind the axle centre,
    just left of the wheel arch and below the side window.
    """
    objs = []
    sign = -1
    cx, cz, w, h, r = 0.625, 1.085, 0.820, 0.440, 0.060
    mp = side_mapper(sign, cx, cz)
    # soft grey gasket halo behind the white frame
    objs.append(make_surface_ring("FoldingTable_RearGasket", (0, 0), w + 0.014, h + 0.014, r + 0.007, 0.007,
                                  mp, d_back=-0.006, d_front=0.010, mat=material("RightTrim_Seam"),
                                  coll=coll, bevel=0.003, seg=12, bevel_segs=2))
    # thick rounded white frame
    fw = 0.040
    objs.append(make_surface_ring("FoldingTable_Frame", (0, 0), w, h, r, fw, mp,
                                  d_back=-0.008, d_front=0.028, mat=material("RightTrim_White"),
                                  coll=coll, bevel=0.009, seg=14, bevel_segs=3))
    iw, ih, ir = w - 2 * fw, h - 2 * fw, r - fw
    # recessed dark shadow gap between frame and leaf
    objs.append(make_surface_ring("FoldingTable_ShadowReveal", (0, 0), iw + 0.010, ih + 0.010,
                                  max(ir + 0.004, 0.010), 0.010, mp, d_back=0.005, d_front=0.020,
                                  mat=material("Plastic_Charcoal"), coll=coll, seg=12))
    # large recessed leaf
    objs.append(make_surface_panel("FoldingTable_Leaf", (0, 0), iw - 0.006, ih - 0.006,
                                   max(ir - 0.004, 0.012), mp, d_back=0.004, d_front=0.019,
                                   mat=material("TableLid_Theme"), coll=coll, seg=12,
                                   rings=(0.0, 0.32, 0.62, 0.86, 1.0), bevel=0.004, bevel_segs=2))
    # three metal hinges along the bottom inside edge
    zhinge = cz - h / 2 + fw
    for i, hx in enumerate((cx - 0.270, cx, cx + 0.270)):
        objs.append(cube_obj(f"FoldingTable_HingePlate_{i+1}", (0.080, 0.010, 0.028),
                             loc=(hx, -(1.0 + 0.0200), zhinge),
                             mat=material("Aluminum_Satin"), coll=coll, bevel=0.004, segs=2))
        objs.append(cylinder_obj(f"FoldingTable_HingeBarrel_{i+1}", 0.0095, 0.072,
                                 loc=(hx, -(1.0 + 0.0255), zhinge + 0.002),
                                 rot=(0, radians(90), 0), mat=material("Chrome_Dull"), coll=coll,
                                 vertices=20, bevel=0.0015, segs=2))
    # two chrome screws on the top frame
    for i, sx in enumerate((cx - 0.260, cx + 0.260)):
        sz = cz + h / 2 - 0.020
        objs.append(cylinder_obj(f"FoldingTable_Screw_{i+1}", 0.0085, 0.006,
                                 loc=(sx, -(1.0 + 0.0285), sz), rot=(radians(90), 0, 0),
                                 mat=material("Chrome_Dull"), coll=coll, vertices=20, bevel=0.002, segs=2))
        objs.append(cylinder_obj(f"FoldingTable_ScrewSlot_{i+1}", 0.0032, 0.002,
                                 loc=(sx, -(1.0 + 0.0326), sz), rot=(radians(90), 0, 0),
                                 mat=material("Steel_Dark"), coll=coll, vertices=12, bevel=0.0005, segs=1))
    # top-centre recessed paddle latch (as in the photo)
    lcx, lcz = cx + 0.026, cz + 0.116
    lm = side_mapper(sign, lcx, lcz)
    objs.append(make_surface_ring("FoldingTable_LatchBezel", (0, 0), 0.178, 0.034, 0.009, 0.005, lm,
                                  d_back=0.014, d_front=0.0228, mat=material("RightTrim_Seam"),
                                  coll=coll, bevel=0.003, seg=6, bevel_segs=2))
    objs.append(make_surface_panel("FoldingTable_LatchPocket", (0, 0), 0.160, 0.021, 0.005, lm,
                                   d_back=0.015, d_front=0.0216, mat=material("Plastic_Charcoal"),
                                   coll=coll, seg=6, rings=(0.0, 0.6, 1.0)))
    objs.append(make_surface_panel("FoldingTable_LatchPaddle", (0, 0), 0.140, 0.0135, 0.004, lm,
                                   d_back=0.0205, d_front=0.0238, mat=material("Aluminum_Satin"),
                                   coll=coll, seg=6, rings=(0.0, 0.6, 1.0), bevel=0.0014, bevel_segs=1))
    objs.append(cylinder_obj("FoldingTable_LatchFingerNotch", 0.0062, 0.0030,
                             loc=(lcx - 0.061, -(1.0 + 0.0238), lcz), rot=(radians(90), 0, 0),
                             mat=material("Rubber_Black"), coll=coll, vertices=16, bevel=0.0008, segs=1))
    return objs


def build_water_fill_neck(coll):
    """Round chrome fresh-water fill neck on the right rear flank (photo item 2).

    Outer bezel Ø114 mm (photo-measured 0.114 m) with three screw heads,
    satin-grey inner cap with six radial grip slots and a small chrome hub;
    centred x=0.155 m, z=0.865 m, immediately left of the folding table.
    """
    objs = []
    sign = -1
    cx, cz = 0.155, 0.865
    ys = side_y(cx, cz)
    origin = (cx, -(ys - 0.002), cz)       # outside face sits ~2 mm proud of shell
    axis = (0, -1, 0)
    # bright chrome outer mounting ring, Ø114 mm
    objs.append(lathe_obj("WaterFill_Bezel",
                          [(0.0450, 0.000), (0.0545, 0.000), (0.0570, 0.0030), (0.0560, 0.0120),
                           (0.0535, 0.0180), (0.0495, 0.0200), (0.0455, 0.0180), (0.0455, 0.0060)],
                          origin, axis, material("Chrome_Dull"), coll, segments=48, smooth=True))
    # satin-grey screw cap, slightly domed inside the bezel
    objs.append(lathe_obj("WaterFill_Cap",
                          [(0.0005, 0.0030), (0.0435, 0.0030), (0.0450, 0.0080), (0.0445, 0.0130),
                           (0.0420, 0.0162), (0.0380, 0.0175), (0.0335, 0.0160), (0.0220, 0.0155),
                           (0.0120, 0.0160), (0.0005, 0.0170)],
                          origin, axis, material("Aluminum_Satin"), coll, segments=48, smooth=True))
    # six radial grip grooves around the cap
    for k in range(6):
        ang = radians(15 + 60 * k)
        rr = 0.0255
        objs.append(cube_obj(f"WaterFill_Grip_{k+1}", (0.024, 0.0030, 0.0058),
                             loc=(cx + rr * cos(ang), -(1.0 + 0.0178), cz + rr * sin(ang)),
                             rot=(0, ang, 0), mat=material("Plastic_Charcoal"), coll=coll,
                             bevel=0.0012, segs=2))
    # central chrome hub with a dark lock slot
    objs.append(lathe_obj("WaterFill_Hub",
                          [(0.0005, 0.0000), (0.0090, 0.0000), (0.0108, 0.0020), (0.0108, 0.0050),
                           (0.0075, 0.0070), (0.0005, 0.0070)],
                          (cx, -(1.0 + 0.0178), cz), axis, material("Chrome_Dull"),
                          coll, segments=28, smooth=True))
    objs.append(cube_obj("WaterFill_HubSlot", (0.0105, 0.0025, 0.0030),
                         loc=(cx, -(1.0 + 0.0255), cz), mat=material("Rubber_Black"),
                         coll=coll, bevel=0.0008, segs=2))
    # three dark screw heads on the chrome ring (top, lower-left, lower-right)
    for k, deg in enumerate((90, 210, 330)):
        a = radians(deg)
        objs.append(cylinder_obj(f"WaterFill_Screw_{k+1}", 0.0042, 0.0040,
                                 loc=(cx + 0.0512 * cos(a), -(1.0 + 0.0188), cz + 0.0512 * sin(a)),
                                 rot=(radians(90), 0, 0), mat=material("Steel_Dark"), coll=coll,
                                 vertices=16, bevel=0.0010, segs=2))
        objs.append(cylinder_obj(f"WaterFill_ScrewSlot_{k+1}", 0.0017, 0.0020,
                                 loc=(cx + 0.0512 * cos(a), -(1.0 + 0.0214), cz + 0.0512 * sin(a)),
                                 rot=(radians(90), 0, 0), mat=material("Rubber_Black"), coll=coll,
                                 vertices=10, bevel=0.0004, segs=1))
    return objs


def build_heater_grille(prefix, coll, sign, cx, cz, base_d=0.0):
    """White 90 x 84 mm louvered heater grille: rounded white frame, charcoal
    recess, four tilted white slats and four dark corner screws.

    `prefix_*` names the parts.  `base_d` mounts the same grille on a surface
    proud of the side wall: 0 under the folding table, 0.028 on the right
    WOLF hatch leaf (turn 46).  The heater intake and the hatch grille share
    this exact geometry and materials.
    """
    objs = []
    w, h, r = 0.090, 0.084, 0.020
    mp = side_mapper(sign, cx, cz)

    def gm(u, v, d):
        return mp(u, v, base_d + d)

    outer = rounded_rect_contour(w + 0.008, h + 0.008, r + 0.004, seg=10)
    inner = rounded_rect_contour(w - 0.006, h - 0.006, max(r - 0.003, 0.006), seg=10)
    objs.append(make_ring_solid(f"{prefix}_Reveal", outer, inner, gm, -0.003, 0.014,
                                material("RightTrim_Seam"), coll, bevel=0.002, bevel_segs=2))
    objs.append(make_surface_ring(f"{prefix}_Frame", (0, 0), w, h, r, 0.013, gm,
                                  d_back=-0.004, d_front=0.022, mat=material("RightTrim_White"),
                                  coll=coll, bevel=0.007, seg=10, bevel_segs=3))
    iw, ih, ir = w - 0.026, h - 0.026, max(r - 0.013, 0.006)
    # charcoal interior seen between the white slats
    objs.append(make_surface_panel(f"{prefix}_Backing", (0, 0), iw + 0.004, ih + 0.004,
                                   ir + 0.002, gm, d_back=0.000, d_front=0.0090,
                                   mat=material("Plastic_Charcoal"), coll=coll, seg=8,
                                   rings=(0.0, 0.6, 1.0)))
    # four tilted white horizontal slats
    for i in range(4):
        zz = cz + (i - 1.5) * 0.0138
        objs.append(cube_obj(f"{prefix}_Slat_{i+1}", (0.060, 0.010, 0.0070),
                             loc=gm(0.0, zz - cz, 0.0158), rot=(radians(-22), 0, 0),
                             mat=material("RightTrim_White"), coll=coll, bevel=0.0022, segs=2))
    # four tiny dark corner screws of the frame
    for k, (dx, dz) in enumerate(((-0.031, 0.030), (0.031, 0.030), (-0.031, -0.030), (0.031, -0.030))):
        objs.append(cylinder_obj(f"{prefix}_Screw_{k+1}", 0.0033, 0.0025,
                                 loc=gm(dx, dz, 0.0226), rot=(radians(90), 0, 0),
                                 mat=material("Steel_Dark"), coll=coll, vertices=14, bevel=0.0007, segs=1))
    return objs


def build_heater_intake(coll):
    """Small white louvered heater air intake below the table (photo item 4):
    the shared 90 x 84 mm grille centred at x=0.910, z=0.798 on the side wall.
    """
    return build_heater_grille("HeaterIntake", coll, -1, 0.910, 0.798, base_d=0.0)


# Backwards-compatible names used by older tooling.
def build_small_service_hatch(coll):
    return build_shower_hatch(coll)


def build_small_louver(coll):
    return build_heater_intake(coll)


# ---------------------------------------------------------------------------
# Front white clearance lights and white reflex reflectors (turn 43; fixed
# neutral parts, never tinted or covered by a livery theme).
# ---------------------------------------------------------------------------
FRONT_MARKER_Y = 0.860
FRONT_MARKER_Z = 1.200
FRONT_REFLECTOR_Y = 0.840
FRONT_REFLECTOR_Z = 0.580


def _ellipse_uv(w, h, n=36):
    return [(0.5 * w * cos(2 * pi * i / n), 0.5 * h * sin(2 * pi * i / n)) for i in range(n)]


def build_front_marker_reflectors(coll):
    """Two oval clear-plastic clearance lamps (chrome bezel) and two clear
    reflex reflectors on the front wall, symmetric about y=0.

    Lamp centres: y=+-0.860, z=1.200; outer gasket 136 x 80 mm, bezel 126 x
    72 mm, transparent lens 104 x 56 mm.  Reflector centres: y=+-0.840,
    z=0.580; seam-coloured gasket 122 x 70 mm, opaque reflective backing
    114 x 62 mm, transparent lens 114 x 62 mm, raised transparent prism
    84 x 38 mm.  All are mapped onto the front profile, so they follow the
    swept WOLF nose and sit flush on the vertical GROSS wall.  The reflective
    backing lies behind the clear lens/prism, so the artwork never shows
    through the reflector.
    """
    objs = []
    for sign, lab in ((-1, "R"), (1, "L")):
        mp = front_mapper(sign * FRONT_MARKER_Y, FRONT_MARKER_Z)
        objs.append(make_prism_solid(f"FrontMarker_{lab}_Gasket", _ellipse_uv(0.136, 0.080), mp,
                                     -0.002, 0.010, material("Plastic_Charcoal"), coll,
                                     rings=(0.0, 0.5, 0.82, 1.0), bevel=0.002, bevel_segs=2, center_uv=(0.0, 0.0)))
        objs.append(make_prism_solid(f"FrontMarker_{lab}_Bezel", _ellipse_uv(0.126, 0.072), mp,
                                     0.009, 0.018, material("Chrome_Dull"), coll,
                                     rings=(0.0, 0.5, 0.82, 1.0), bevel=0.003, bevel_segs=2, center_uv=(0.0, 0.0)))
        objs.append(make_prism_solid(f"FrontMarker_{lab}_Lens", _ellipse_uv(0.104, 0.056), mp,
                                     0.017, 0.025, material("Lamp_ClearPlastic"), coll,
                                     rings=(0.0, 0.4, 0.74, 0.92, 1.0), bevel=0.004, bevel_segs=3, center_uv=(0.0, 0.0)))

        rp = front_mapper(sign * FRONT_REFLECTOR_Y, FRONT_REFLECTOR_Z)
        objs.append(make_surface_panel(f"FrontReflector_{lab}_Gasket", (0, 0), 0.122, 0.070, 0.009, rp,
                                       -0.001, 0.003, material("RightTrim_Seam"), coll, seg=8,
                                       rings=(0.0, 0.5, 1.0), bevel=0.0015, bevel_segs=2))
        objs.append(make_surface_panel(f"FrontReflector_{lab}_Backing", (0, 0), 0.114, 0.062, 0.007, rp,
                                       0.0028, 0.0040, material("Reflector_Backing"), coll, seg=10,
                                       rings=(0.0, 0.35, 0.7, 0.92, 1.0), bevel=0.0012, bevel_segs=2))
        objs.append(make_surface_panel(f"FrontReflector_{lab}_Lens", (0, 0), 0.114, 0.062, 0.007, rp,
                                       0.002, 0.008, material("Reflector_ClearPlastic"), coll, seg=10,
                                       rings=(0.0, 0.35, 0.7, 0.92, 1.0), bevel=0.0025, bevel_segs=2))
        objs.append(make_surface_panel(f"FrontReflector_{lab}_Prism", (0, 0), 0.084, 0.038, 0.005, rp,
                                       0.007, 0.0105, material("Reflector_ClearPlastic"), coll, seg=8,
                                       rings=(0.0, 0.5, 1.0), bevel=0.0015, bevel_segs=2))
    return objs


# ---------------------------------------------------------------------------
# Small body hardware, vents, reflectors and WOLF embossing
# ---------------------------------------------------------------------------
def build_small_details(coll):
    objs = []
    # WOLF embossed logotype on the front face
    # Turn 47: Bahnschrift loses parts of its F and R glyphs when converted to a
    # mesh (overlapping contours in Blender's fill).  Manrope renders all letters
    # cleanly; size and centres below keep the old 0.40274 m word width and the
    # old left edge / vertical centre.
    shadow = text_on_surface("Body_WolfEmboss_Shadow", "WOLF", WORDMARK_FONT, 0.163414, front_mapper(0.0, 0.0),
                             center_u=0.31243, center_v=1.876475, depth=0.0006, mat=material("Body_EmbossShadow"), coll=coll,
                             extrude=0.0012, bevel=0.0002, spacing=1.34)
    objs.append(shadow)
    wolf = text_on_surface("Body_WolfEmboss", "WOLF", WORDMARK_FONT, 0.163414, front_mapper(0.0, 0.0),
                           center_u=0.30643, center_v=1.884475, depth=0.0008, mat=material("Body_WolfEmboss"), coll=coll,
                           extrude=0.0058, bevel=0.0012, spacing=1.34)
    objs.append(wolf)
    # 4 round vents
    # Turn 45: right round vent raised to the middle of the side window (z=1.740).
    objs += round_vent("Vent_RightFront", coll, -1, 2.565, 1.740, radius=0.043, slats=5, chrome=True, depth=0.017)
    objs += round_vent("Vent_LeftHigh", coll, 1, 1.430, 2.360, radius=0.045, slats=5, chrome=True, depth=0.016)
    # right-rear water fill neck is built in build_water_fill_neck() (larger 2027 photo layout)
    # small rectangular white vent near the top front of the left side
    mapper = side_mapper(1, 2.26, 2.355)
    vent = make_surface_panel("VentRect_LeftTop", (0, 0), 0.115, 0.060, 0.012, mapper, d_back=-0.001, d_front=0.007,
                              mat=material("Body_PanelWhite"), coll=coll, seg=4, rings=(0.0, 0.6, 1.0), bevel=0.003, bevel_segs=2)
    objs.append(vent)
    for i in range(4):
        p = side_mapper(1, 2.26, 2.355 + (i - 1.5) * 0.010)(0, 0, 0.008)
        objs.append(cube_obj(f"VentRect_LeftTop_Slot_{i+1}", (0.080, 0.003, 0.003), loc=p,
                             mat=material("Body_Seam"), coll=coll, bevel=0.001, segs=1))
    # Porch light: above the door, slightly to its left (towards the rear),
    # just below the awning cassette, as in the customer's photo.  Turn 45:
    # lowered 50 mm and shifted 50 mm left (towards the rear).
    px, pz = 1.55, 2.215
    ys = side_y(px, pz)
    housing = cube_obj("PorchLight_Housing", (0.235, 0.028, 0.050), loc=(px, -(ys + 0.013), pz),
                       mat=material("Body_PanelWhite"), coll=coll, bevel=0.018, segs=4)
    objs.append(housing)
    for i in range(5):
        lx = px + (i - 2) * 0.036
        objs.append(cylinder_obj(f"PorchLight_LED_{i+1}", 0.0075, 0.010, loc=(lx, -(ys + 0.029), pz),
                                 rot=(radians(90), 0, 0), mat=material("LED_Warm"), coll=coll,
                                 vertices=16, bevel=0.002, segs=2))

    # Amber marker lights, both sides, near the front and rear lower corners
    for sign, lab in ((-1, "R"), (1, "L")):
        for i, (mx, mz) in enumerate(((0.625, 0.520), (2.720, 0.520))):
            # Turns 46/48/49: both front amber markers sit at x=2.675 (right one
            # under the hatch centre, left one mirrored across the body); the rear
            # pair stays at x=0.625.  Turn 49 lowered the rear pair to z=0.520,
            # the same level as the front pair.
            if i == 1:
                mx = 2.675
            objs.append(side_flat_panel(f"SideMarker_Amber_{lab}{i+1}", coll, sign, mx, mz, 0.085, 0.040, r=0.012,
                                        d_front=0.008, d_back=-0.002, mat_name="Warning_Orange", bevel=0.003))
            # thin dark gasket border behind
            objs.append(side_flat_panel(f"SideMarker_Gasket_{lab}{i+1}", coll, sign, mx, mz, 0.093, 0.048, r=0.014,
                                        d_front=0.004, d_back=-0.003, mat_name="Rubber_Black", bevel=0.001))
        # Small white compliance sticker: left side only.  On the right this
        # area is occupied by the photo-specified water fill neck / table and
        # must stay clean (the old right sticker showed as a ghost rectangle).
        if sign > 0:
            objs.append(side_flat_panel(f"Side_ComplianceLabel_{lab}", coll, sign, 0.315, 0.820, 0.105, 0.115, r=0.008,
                                        d_front=0.0025, d_back=-0.001, mat_name="Body_Label", bevel=0.001))

    # Round white/grey vents on the roof sides? keep it for awning brackets instead.
    return objs


def build_all(colls):
    build_shell(colls["body"])
    build_corner_trims(colls["body"])
    build_beltline(colls["body"])
    build_lower_rubber(colls["body"])
    # Roof hatch removed per customer request (the roof is clean; the highest
    # point of the Camp model is now the side-mounted awning roll).
    build_all_windows(colls["glazing"])
    build_door(colls["entry"])
    # Turn 45: hatch 50 mm wider towards the nose, louver centred in its leaf,
    # latch bar moved to the wall at z=1.185 (symmetry about hinge line x=2.342).
    # Turn 46: gasket radial widths are 30% thinner (0.0308 vs 0.044 right;
    # 0.028 vs 0.040 left); outer hatch footprints (HATCH_R/HATCH_L) are
    # unchanged.  The right WOLF hatch gets the heater-intake style grille.
    build_hatch("Hatch_RightUtility", colls["entry"], -1, HATCH_R, latch=True, louver=True, hinges=True, thick=0.0308,
                louver_center=True, latch_at=(2.451, 1.185), heater_louver=True)
    # Turn 47: left hatch now matches the right one in size (HATCH_L 530 x 550)
    # and is centred under the left side window (x=0.760).  Its silver latch bar
    # + standoffs and the 5-slot louver were removed per the marked photo.
    build_hatch("Hatch_LeftUtility", colls["entry"], 1, HATCH_L, latch=False, louver=False, hinges=True, thick=0.028)
    build_folding_table(colls["entry"])
    build_shower_hatch(colls["entry"])
    build_water_fill_neck(colls["entry"])
    build_heater_intake(colls["entry"])
    build_small_details(colls["trim"])
    build_front_marker_reflectors(colls["trim"])
