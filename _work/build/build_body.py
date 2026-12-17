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
    x_front_prof, x_rear_prof, side_y,
)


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
    xrt, xft = x_rear_prof(Z_TOP), x_front_prof(Z_TOP)
    for i in range(1, 14):
        loop.append((lerp(xrt, xft, i / 14), Z_TOP))
    for z in reversed(zs):
        loop.append((x_front_prof(z), z))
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
        # swept nose, roof -> bottom
        for i in range(1, 121):
            z = lerp(Z_TOP, Z_BOTTOM, i / 120)
            path.append((x_front_prof(z), yy, z))
        # bottom, from the nose back to the wheel arch
        for i in range(1, 25):
            path.append((lerp(x_front_prof(zb), x_arch_hi, i / 24), yy, Z_BOTTOM))
        obj = sweep_tube(f"Body_PerimeterTrim_{side}", path, 0.0135, material("Plastic_BlackTrim"), coll,
                         sides=14, closed=False, caps=True)
        objs.append(obj)
    return objs


def build_beltline(coll):
    objs = []
    # High shell joint on the flat sides and across the nose (sharp-cornered box
    # plan); the rear face is joined lower, just above the panoramic window.
    z = 2.140
    xr = x_rear_prof(z)
    xf = x_front_prof(z)
    e = 0.0013
    pts = []
    for i in range(60):
        x = lerp(xr + 0.060, xf, i / 59)
        pts.append((x, -(1.0 + e), z))
    for i in range(1, 41):
        y = lerp(-(1.0 + e), 1.0 + e, i / 40)
        pts.append((xf + e, y, z))
    for i in range(1, 60):
        x = lerp(xf, xr + 0.060, i / 59)
        pts.append((x, 1.0 + e, z))
    objs.append(sweep_tube("Body_BeltSeam_FrontAndSides", pts, 0.0034, material("Body_Seam"), coll,
                           sides=8, closed=False, caps=True))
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

    # pale aluminium/plastic outer door frame with rounded corners
    frame = make_surface_ring("EntryDoor_OuterFrame", (0, 0), outer_w, outer_h, outer_r, fw, mp,
                              d_back=-0.020, d_front=0.031, mat=material("Body_PanelWhite"), coll=coll,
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
                         mat=material("Body_PanelWhite"), coll=coll, bevel=0.010, segs=3)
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

    # silver horizontal pull lower on the leaf
    lx, lz = cx + leaf_w / 2 - 0.085, 1.050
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
def build_hatch(name, coll, sign, p, lock_at="rear", louver=True, latch=True, hinges=True, thick=0.042):
    objs = []
    cx, cz, w, h, r = p["cx"], p["cz"], p["w"], p["h"], p["r"]
    mp = side_mapper(sign, cx, cz)
    # robust thick rubber gasket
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

    # louvre vent at lower-rear area
    if louver:
        u_v = (-1 if sign < 0 else 1) * (w / 2 - thick - 0.085)
        v_v = -h / 2 + thick + 0.085
        vx = cx + (u_v if sign < 0 else -u_v)
        vz = cz + v_v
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


def build_small_service_hatch(coll):
    objs = []
    sign = -1
    cx, cz, w, h, r = 0.92, 0.92, 0.220, 0.168, 0.020
    mp = side_mapper(sign, cx, cz)
    # thin outline/gasket
    outer = rounded_rect_contour(w + 0.012, h + 0.012, r + 0.006, seg=8)
    inner = rounded_rect_contour(w - 0.006, h - 0.006, r - 0.003, seg=8)
    objs.append(make_ring_solid("ServiceHatch_Gasket", outer, inner, mp, -0.004, 0.009,
                                material("Body_Seam"), coll, bevel=0.002, bevel_segs=2))
    leaf = make_surface_panel("ServiceHatch_Leaf", (0, 0), w, h, r, mp, d_back=-0.002, d_front=0.014,
                              mat=material("Body_DoorWhite"), coll=coll, seg=8,
                              rings=(0.0, 0.5, 0.85, 1.0), bevel=0.004, bevel_segs=2)
    objs.append(leaf)
    # key lock near centre-right
    lx, lz = cx - 0.012, cz + 0.012
    ys = side_y(lx, lz)
    objs.append(lathe_obj("ServiceHatch_KeyCylinder", [(0.0005, 0.0), (0.0095, 0.0), (0.011, 0.002), (0.010, 0.006), (0.004, 0.007), (0.0005, 0.007)],
                          (lx, -(ys + 0.013), lz), (0, -1, 0), material("Chrome_Dull"), coll, segments=24, smooth=True))
    objs.append(cube_obj("ServiceHatch_KeySlot", (0.003, 0.002, 0.010), loc=(lx, -(ys + 0.0215), lz),
                         mat=material("Steel_Black"), coll=coll, bevel=0.0008, segs=1))
    # two tiny white hinge lugs on the rear edge
    for i, dz in enumerate((-0.045, 0.045)):
        objs.append(cube_obj(f"ServiceHatch_Hinge_{i+1}", (0.018, 0.016, 0.030), loc=(cx - w / 2 + 0.005, -(side_y(cx - w / 2, cz + dz) + 0.018), cz + dz),
                             mat=material("Body_PanelWhite"), coll=coll, bevel=0.004, segs=2))
    return objs


def build_small_louver(coll):
    """Small flush white louver below the service hatch on the right side."""
    objs = []
    cx, cz = 1.075, 0.705
    sign = -1
    ys = side_y(cx, cz)
    # thin surround
    objs.append(cube_obj("SideLouver_Frame", (0.080, 0.014, 0.070), loc=(cx, -(side_y(cx, cz) + 0.006), cz),
                         mat=material("Body_PanelWhite"), coll=coll, bevel=0.010, segs=3))
    for i in range(5):
        zz = cz + (i - 2) * 0.010
        objs.append(cube_obj(f"SideLouver_Slot_{i+1}", (0.052, 0.006, 0.0042), loc=(cx, -(side_y(cx, zz) + 0.015), zz),
                             mat=material("Plastic_Charcoal"), coll=coll, bevel=0.0018, segs=2))
    return objs


# ---------------------------------------------------------------------------
# Small body hardware, vents, reflectors and WOLF embossing
# ---------------------------------------------------------------------------
def build_small_details(coll):
    objs = []
    # WOLF embossed logotype on the front face
    shadow = text_on_surface("Body_WolfEmboss_Shadow", "WOLF", "bahnschrift.ttf", 0.168, front_mapper(0.0, 0.0),
                             center_u=0.313, center_v=1.866, depth=0.0006, mat=material("Body_EmbossShadow"), coll=coll,
                             extrude=0.0012, bevel=0.0002, spacing=1.34)
    objs.append(shadow)
    wolf = text_on_surface("Body_WolfEmboss", "WOLF", "bahnschrift.ttf", 0.168, front_mapper(0.0, 0.0),
                           center_u=0.307, center_v=1.874, depth=0.0008, mat=material("Body_WolfEmboss"), coll=coll,
                           extrude=0.0058, bevel=0.0012, spacing=1.34)
    objs.append(wolf)
    # 4 round vents
    objs += round_vent("Vent_RightFront", coll, -1, 2.565, 1.665, radius=0.043, slats=5, chrome=True, depth=0.017)
    objs += round_vent("Vent_LeftHigh", coll, 1, 1.430, 2.360, radius=0.045, slats=5, chrome=True, depth=0.016)
    # round chrome water outlet at right rear lower
    objs.append(side_round_fitting("WaterOutlet_RightRear", coll, -1, 0.365, 0.985, radius=0.033))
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
    # just below the awning cassette, as in the customer's photo.
    px, pz = 1.60, 2.265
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
        for i, (mx, mz) in enumerate(((0.625, 0.600), (2.720, 0.520))):
            objs.append(side_flat_panel(f"SideMarker_Amber_{lab}{i+1}", coll, sign, mx, mz, 0.085, 0.040, r=0.012,
                                        d_front=0.008, d_back=-0.002, mat_name="Warning_Orange", bevel=0.003))
            # thin dark gasket border behind
            objs.append(side_flat_panel(f"SideMarker_Gasket_{lab}{i+1}", coll, sign, mx, mz, 0.093, 0.048, r=0.014,
                                        d_front=0.004, d_back=-0.003, mat_name="Rubber_Black", bevel=0.001))
        # small white compliance sticker at the rear lower area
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
    build_hatch("Hatch_RightUtility", colls["entry"], -1, HATCH_R, latch=True, louver=True, hinges=True, thick=0.044)
    build_hatch("Hatch_LeftUtility", colls["entry"], 1, HATCH_L, latch=True, louver=True, hinges=True, thick=0.040)
    build_small_service_hatch(colls["entry"])
    build_small_louver(colls["entry"])
    build_small_details(colls["trim"])
