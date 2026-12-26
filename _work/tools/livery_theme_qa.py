"""Geometry QA for the turn-39 livery fixes (WOLF and GROSS).

Run on each delivered blend (never saves):
  blender -b deliverables/Shpitz_Wolf.blend -P _work/tools/livery_theme_qa.py
  blender -b deliverables/Shpitz_Gross.blend -P _work/tools/livery_theme_qa.py

Checks, in the actual applied livery state (the same state the exporter bakes):
  * exact lower-colour split on shell (rear/side/flank) and Sail entry door;
  * Dune rear dune bands sit at the SAME absolute heights as the flanks and
    the rear sun is gone; the three remaining suns (2 side + front) are solid
    (front ring subdivided, smooth, clear of the shell);
  * separators on themes 02-08 + Sail sand/horizon/sea-lap reach the real
    rear/front flank edges, while right-side lines still wrap onto the door;
  * Sail sand strip is at the same z on all four walls; the sea material and
    sea lap cover past the sand bottom (no white gap, 15 mm overlap);
  * every drawing that crosses the right-hand entry door is split into a
    frame-ring layer and a leaf layer, clipped to the rounded relief, kept
    out of the rubber gap and pressed bead, and sits 2-8 mm off those faces.
"""
from __future__ import annotations

import json
import math
import os
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(r"D:\7Art\shptz")
BLEND = Path(bpy.data.filepath).name
MODEL = "gross" if "Gross" in BLEND else "wolf"
sys.path.insert(0, str(ROOT / "_work" / ("gross_build" if MODEL == "gross" else "tools")))
import importlib

RL = importlib.import_module("gross_liveries" if MODEL == "gross" else "render_liveries")
SCHEMES = {s["key"]: s for s in RL.SCHEMES}

OUT = ROOT / "_work" / "test_shape"
OUT.mkdir(parents=True, exist_ok=True)
REPORT = OUT / f"livery_theme_report_{MODEL}.json"
passed = failed = 0
results = []


def ok(name, cond, detail=None):
    global passed, failed
    if cond:
        passed += 1
    else:
        failed += 1
    results.append({"name": name, "ok": bool(cond), "detail": detail})
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else " " + json.dumps(detail, ensure_ascii=False, default=str)[:900]))


def in_rrect(x, z, w, h, r, eps=0.0, cx=2.060, cz=1.430):
    """Point inside a rounded rectangle (centre cx,cz) with tolerance eps."""
    dx, dz = abs(x - cx), abs(z - cz)
    if dx > w / 2 + eps or dz > h / 2 + eps:
        return False
    if dx > w / 2 - r and dz > h / 2 - r:
        return (dx - (w / 2 - r)) ** 2 + (dz - (h / 2 - r)) ** 2 <= (r + eps) ** 2
    return True


def fmt(v):
    return round(float(v), 5)


# ---------------------------------------------------------------------------
# 1. Exact lower split
# ---------------------------------------------------------------------------
LOWER_EXPECT = {"03_clay": 1.38, "04_quiet": 1.24, "05_sage": 1.28, "07_slate": 1.30, "10_sail": 1.448}
for key, split in LOWER_EXPECT.items():
    s = SCHEMES[key]
    RL.apply_scheme(s)
    sh = bpy.data.objects["Body_Shell"].data
    lower = [m.name for m in sh.materials if m.name.endswith("_Lower")]
    det = {"split": split, "materials": [m.name for m in sh.materials]}
    good = len(lower) == 1 and abs(s["split"] - split) < 1e-9
    mi = next((i for i, m in enumerate(sh.materials) if m.name.endswith("_Lower")), None)
    if mi is not None:
        lowp = [p for p in sh.polygons if p.material_index == mi]
        upp = [p for p in sh.polygons if p.material_index != mi]
        def zr(ps):
            return (min(min(sh.vertices[v].co.z for v in p.vertices) for p in ps),
                    max(max(sh.vertices[v].co.z for v in p.vertices) for p in ps))
        def side_rear(ps):
            rear = [p for p in ps if p.normal.x < -0.4 and p.center.x < 0.45]
            side = [p for p in ps if abs(p.normal.y) > 0.8]
            return rear, side
        lr, ls = side_rear(lowp)
        ur, us = side_rear(upp)
        def zmax(ps):
            return max((max(sh.vertices[v].co.z for v in p.vertices) for p in ps), default=None)
        def zmin(ps):
            return min((min(sh.vertices[v].co.z for v in p.vertices) for p in ps), default=None)
        det.update({
            "lower_faces": len(lowp), "lower_z": [fmt(z) for z in zr(lowp)],
            "upper_z": [fmt(z) for z in zr(upp)],
            "lower_rear_faces": len(lr), "lower_side_faces": len(ls),
            "lower_maxz_rear": fmt(zmax(lr) if lr else -1), "lower_maxz_side": fmt(zmax(ls) if ls else -1),
            "upper_minz_rear": fmt(zmin(ur) if ur else -1), "upper_minz_side": fmt(zmin(us) if us else -1),
        })
        good = good and len(lr) > 0 and len(ls) > 0
        good = good and abs(zmax(lr) - split) < 1e-5 and abs(zmax(ls) - split) < 1e-5
        good = good and abs(zr(lowp)[1] - split) < 1e-5
        good = good and zmin(ur) >= split - 1e-5 and zmin(us) >= split - 1e-5
        # no lower-painted face may cross above the split anywhere on the body
        good = good and zr(lowp)[1] <= split + 1e-5
    else:
        good = False
    ok(f"{MODEL}_{key}_lower_split_is_exact_on_flanks_and_rear", good, det)

    if key == "10_sail":
        # Shell/door share the 1.448 sea cut; the painted lap reaches 1.451.
        dones = []
        door_det = {}
        for nm in ("EntryDoor_Leaf", "EntryDoor_OuterFrame", "EntryDoor_PressedLine"):
            me = bpy.data.objects[nm].data
            li = next((i for i, m in enumerate(me.materials) if m.name.endswith("_Lower")), None)
            info = {"object": nm, "materials": [m.name for m in me.materials]}
            if li is not None:
                lowp = [p for p in me.polygons if p.material_index == li]
                upp = [p for p in me.polygons if p.material_index != li]
                zlow = max(me.vertices[v].co.z for p in lowp for v in p.vertices) if lowp else None
                zup = min(me.vertices[v].co.z for p in upp for v in p.vertices) if upp else None
                info.update({"lower_faces": len(lowp), "upper_faces": len(upp), "lower_maxz": fmt(zlow) if zlow is not None else None, "upper_minz": fmt(zup) if zup is not None else None})
                dones.append(bool(lowp and upp and abs(zlow - split) < 1e-5 and zup >= split - 1e-5))
            else:
                dones.append(False)
            door_det[nm] = info
        ok(f"{MODEL}_sail_sea_material_reaches_same_waterline_on_door_leaf_frame_bead", len(dones) == 3 and all(dones), door_det)

# ---------------------------------------------------------------------------
# 2. Dune: flank/rear dune band thickness + conforming suns
# ---------------------------------------------------------------------------
RL.apply_scheme(SCHEMES["01_dune"])


def side_pairs(ob):
    me = ob.data
    vs = me.vertices
    pairs = []
    for i in range(0, len(vs), 2):
        zt, zb = vs[i].co.z, vs[i + 1].co.z
        pairs.append((vs[i].co.x, zt, zb))
    return pairs


def grid_pairs(ob):
    me = ob.data
    vs = me.vertices
    # surf_band/grid: (ny+1)*(nz+1) verts, grouped by equal y
    groups = []
    cur_y = None
    cur = []
    for v in vs:
        y = round(v.co.y, 7)
        if cur_y is None or abs(y - cur_y) < 1e-6:
            cur.append(v.co)
        else:
            groups.append((cur_y, cur))
            cur = [v.co]
        cur_y = y
    if cur:
        groups.append((cur_y, cur))
    out = []
    for y, vs2 in groups:
        zs = [p.z for p in vs2]
        out.append((y, max(zs), min(zs)))
    return out


def lerp_pairs(pairs, u):
    pairs = sorted(pairs, key=lambda t: t[0])
    if u <= pairs[0][0]:
        return pairs[0][1] - pairs[0][2]
    if u >= pairs[-1][0]:
        return pairs[-1][1] - pairs[-1][2]
    for a, b in zip(pairs, pairs[1:]):
        if a[0] <= u <= b[0]:
            f = (u - a[0]) / (b[0] - a[0])
            return (a[1] - a[2]) * (1 - f) + (b[1] - b[2]) * f
    return pairs[-1][1] - pairs[-1][2]


x0, x1 = 0.130, 1.700
ry0, ry1 = RL.FY
# subtract a constant from side z so u corresponds to the same wave phase as rear:
# side spans 0..1 already inside band_range; its vertex x is in metres.
dune_bands = {}
for nm in ("Sand", "Taupe", "Peach"):
    so = bpy.data.objects[f"Livery_Dune_{nm}_R"]
    ro = bpy.data.objects[f"Livery_Dune_{nm}_Rear"]
    sp = [(max(0.0, min(1.0, (x - x0) / (x1 - x0))), zt, zb) for x, zt, zb in side_pairs(so)]
    rp = [(max(0.0, min(1.0, (y - ry0) / (ry1 - ry0))), zt, zb) for y, zt, zb in grid_pairs(ro)]
    errs = [abs(lerp_pairs(sp, u) - (zt - zb)) for u, zt, zb in rp]
    dune_bands[nm] = {
        "side_thickness_min_max": [fmt(min(a - b for _, a, b in sp)), fmt(max(a - b for _, a, b in sp))],
        "rear_thickness_min_max": [fmt(min(a - b for _, a, b in rp)), fmt(max(a - b for _, a, b in rp))],
        "max_thickness_error_mm": fmt(1000 * max(errs)),
        "side_bottom": fmt(min(b for _, a, b in sp)), "rear_bottom": fmt(min(b for _, a, b in rp)),
        "side_top": [fmt(min(a for _, a, b in sp)), fmt(max(a for _, a, b in sp))],
        "rear_top": [fmt(min(a for _, a, b in rp)), fmt(max(a for _, a, b in rp))],
    }
ok(f"{MODEL}_dune_rear_dune_stripes_match_flank_vertical_thickness",
   all(d["max_thickness_error_mm"] < 0.35 and abs(d["side_thickness_min_max"][0] - d["rear_thickness_min_max"][0]) < 0.0004
       and abs(d["side_thickness_min_max"][1] - d["rear_thickness_min_max"][1]) < 0.0004 for d in dune_bands.values()),
   dune_bands)
ok(f"{MODEL}_dune_three_layered_dune_stripes_start_at_flank_bottom_0p800",
    abs(dune_bands["Sand"]["rear_bottom"] - 0.800) < 1e-4
    and abs(dune_bands["Sand"]["rear_bottom"] - dune_bands["Sand"]["side_bottom"]) < 1e-4,
   {k: {"rear_bottom": v["rear_bottom"], "rear_top": v["rear_top"]} for k, v in dune_bands.items()})
same_level = {}
for nm, d in dune_bands.items():
    same_level[nm] = {
        "side_bottom": d["side_bottom"], "rear_bottom": d["rear_bottom"],
        "side_top": d["side_top"], "rear_top": d["rear_top"],
        "bottom_diff_mm": fmt(1000 * abs(d["side_bottom"] - d["rear_bottom"])),
        "top_range_diff_mm": fmt(1000 * max(abs(d["side_top"][0] - d["rear_top"][0]), abs(d["side_top"][1] - d["rear_top"][1]))),
    }
ok(f"{MODEL}_dune_rear_stripes_sit_at_same_absolute_heights_as_flank_stripes",
   all(x["bottom_diff_mm"] < 0.1 and x["top_range_diff_mm"] < 0.1 for x in same_level.values()), same_level)

# Sun clearance against Body_Shell
she = bpy.data.objects["Body_Shell"]
dg = bpy.context.evaluated_depsgraph_get()
dune_sun_names = sorted(o.name for o in RL.overlay_objs if "Dune_Sun" in o.name)
ok(f"{MODEL}_dune_rear_sun_removed_three_suns_remain_side_two_and_front",
   dune_sun_names == ["Livery_Dune_Sun_Front", "Livery_Dune_Sun_L", "Livery_Dune_Sun_R"]
   and not any("Sun_Rear" in o.name for o in RL.overlay_objs), {"suns": dune_sun_names})
for nm, outward in (("Livery_Dune_Sun_Front", +1),):
    ob = bpy.data.objects[nm]
    me = ob.data
    min_clear = 1e9
    max_clear = -1e9
    n_samp = 0
    for p in me.polygons:
        vi = list(p.vertices)
        for t in range(1, len(vi) - 1):
            tri = [me.vertices[vi[0]].co.copy(), me.vertices[vi[t]].co.copy(), me.vertices[vi[t + 1]].co.copy()]
            for w in ((1 / 3, 1 / 3, 1 / 3), (.5, .5, 0), (.5, 0, .5), (0, .5, .5),
                      (.5, .25, .25), (.25, .5, .25), (.25, .25, .5)):
                q = tri[0] * w[0] + tri[1] * w[1] + tri[2] * w[2]
                if outward < 0:
                    res = she.ray_cast(Vector((q.x + 0.5, q.y, q.z)), Vector((-1, 0, 0)))
                    hit, loc = res[0], res[1]
                    if not hit:
                        continue
                    clear = loc.x - q.x
                else:
                    res = she.ray_cast(Vector((q.x - 0.5, q.y, q.z)), Vector((1, 0, 0)))
                    hit, loc = res[0], res[1]
                    if not hit:
                        continue
                    clear = q.x - loc.x
                min_clear = min(min_clear, clear)
                max_clear = max(max_clear, clear)
                n_samp += 1
    sm = all(p.use_smooth for p in me.polygons)
    ok(f"{MODEL}_{nm}_is_ring_subdivided_smooth_and_never_pokes_through_shell",
       len(me.vertices) >= 500 and len(me.polygons) >= 500 and sm and min_clear > 0.0020 and max_clear < 0.012,
       {"verts": len(me.vertices), "polys": len(me.polygons), "smooth": sm, "samples": n_samp,
        "min_clearance_mm": fmt(1000 * min_clear), "max_clearance_mm": fmt(1000 * max_clear)})

# ---------------------------------------------------------------------------
# 3. Sail: sand level on all walls, sea lap covers the sand bottom
# ---------------------------------------------------------------------------
RL.apply_scheme(SCHEMES["10_sail"])
sand_names = ["Sail_Sand_R_R", "Sail_Sand_L_L", "Sail_SandFront", "Sail_SandRear"]
sand_z = {nm: [fmt(min(v.co.z for v in bpy.data.objects[nm].data.vertices)), fmt(max(v.co.z for v in bpy.data.objects[nm].data.vertices))] for nm in sand_names}
ok(f"{MODEL}_sail_sand_stripe_sits_at_identical_height_on_both_flanks_front_and_rear",
   all(abs(z[0] - 1.436) < 1e-4 and abs(z[1] - 1.486) < 1e-4 for z in sand_z.values()), sand_z)

lap_names = ["Sail_SeaWrap_R_R", "Sail_SeaWrap_L_L", "Sail_SeaWrapFront", "Sail_SeaWrapRear",
             "Sail_SeaWrap_R_Rdoor_frame", "Sail_SeaWrap_R_Rdoor_leaf"]
lap_z = {nm: [fmt(min(v.co.z for v in bpy.data.objects[nm].data.vertices)), fmt(max(v.co.z for v in bpy.data.objects[nm].data.vertices))] for nm in lap_names}
lap_top = max(z[1] for z in lap_z.values())
sand_bottom = min(z[0] for z in sand_z.values())
ok(f"{MODEL}_sail_sea_lap_reaches_same_waterline_everywhere_and_overlaps_sand_without_gap",
   all(abs(z[0] - 1.40) < 1e-4 and abs(z[1] - 1.451) < 2e-4 for z in lap_z.values()) and lap_top > sand_bottom + 0.010,
   {"lap": lap_z, "sand_bottom": sand_bottom, "lap_top": lap_top, "overlap_mm": fmt(1000 * (lap_top - sand_bottom)), "white_gap_mm": fmt(1000 * max(0.0, sand_bottom - lap_top))})

# paint order: the lap sits in front of the sand strip on each wall / door layer
def avg_coord(nm, axis):
    vs = bpy.data.objects[nm].data.vertices
    return sum((v.co[axis] for v in vs), 0.0) / len(vs)
order = {
    "right_body_lap_y": [fmt(avg_coord("Sail_SeaWrap_R_R", 1)), fmt(avg_coord("Sail_Sand_R_R", 1))],
    "left_body_lap_y": [fmt(avg_coord("Sail_SeaWrap_L_L", 1)), fmt(avg_coord("Sail_Sand_L_L", 1))],
    "front_lap_x": [fmt(avg_coord("Sail_SeaWrapFront", 0)), fmt(avg_coord("Sail_SandFront", 0))],
    "rear_lap_x": [fmt(avg_coord("Sail_SeaWrapRear", 0)), fmt(avg_coord("Sail_SandRear", 0))],
    "door_frame_lap_y": [fmt(avg_coord("Sail_SeaWrap_R_Rdoor_frame", 1)), fmt(avg_coord("Sail_Sand_R_Rdoor_frame", 1))],
    "door_leaf_lap_y": [fmt(avg_coord("Sail_SeaWrap_R_Rdoor_leaf", 1)), fmt(avg_coord("Sail_Sand_R_Rdoor_leaf", 1))],
}
order_ok = (order["right_body_lap_y"][0] < order["right_body_lap_y"][1]
            and order["left_body_lap_y"][0] > order["left_body_lap_y"][1]
            and order["front_lap_x"][0] > order["front_lap_x"][1]
            and order["rear_lap_x"][0] < order["rear_lap_x"][1]
            and order["door_frame_lap_y"][0] < order["door_frame_lap_y"][1]
            and order["door_leaf_lap_y"][0] < order["door_leaf_lap_y"][1])
ok(f"{MODEL}_sail_sea_lap_is_painted_in_front_of_sand_on_all_walls_and_door_relief", order_ok, order)

# ---------------------------------------------------------------------------
# 4. Narrow side separators run to the real rear/front edges of the flanks
# ---------------------------------------------------------------------------
EDGE_LINES = {
    "02_ochre": ["Livery_Ochre_Band", "Livery_Ochre_Pin"],
    "03_clay": ["Livery_Clay_Pin", "Livery_Clay_Hair"],
    "04_quiet": ["Livery_Quiet_Pin", "Livery_Quiet_Hair"],
    "05_sage": ["Livery_Sage_Band", "Livery_Sage_Hair"],
    "06_terracotta": ["Livery_Terracotta_Band", "Livery_Terracotta_Hair"],
    "07_slate": ["Livery_Slate_Band", "Livery_Slate_Hair"],
    "08_bordeaux": ["Livery_Bordeaux_Band", "Livery_Bordeaux_Hair"],
    "10_sail": ["Sail_Sand_R", "Sail_Sand_L", "Sail_Horizon_R", "Sail_Horizon_L", "Sail_SeaWrap_R", "Sail_SeaWrap_L"],
}
edge_report = {}
edges_ok = True
door_layers_ok = True
for key, prefixes in EDGE_LINES.items():
    RL.apply_scheme(SCHEMES[key])
    for pref in prefixes:
        sail = pref.startswith("Sail_")
        sides = [(pref[-1], pref + "_" + pref[-1])] if sail else [("R", pref + "_R"), ("L", pref + "_L")]
        doorbase = pref if sail else pref + "_R"
        for tag, body in sides:
            ob = bpy.data.objects.get(body)
            if ob is None or not ob.data.vertices:
                edge_report[body] = {"missing": True}
                edges_ok = False
                continue
            vs = [v.co.copy() for v in ob.data.vertices]
            zb = min(v.z for v in vs)
            zt = max(v.z for v in vs)
            corners = [(RL.x_rear_prof(zb), zb), (RL.x_front_prof(zb), zb),
                       (RL.x_rear_prof(zt), zt), (RL.x_front_prof(zt), zt)]
            errs = [min(((v.x - cx) ** 2 + (v.z - cz) ** 2) ** 0.5 for v in vs) for cx, cz in corners]
            ysign_ok = all((v.y < -1.0) if tag == "R" else (v.y > 1.0) for v in vs)
            # the visible span must cover the full real flank at both z rows
            span_ok = (abs(min(v.x for v in vs) - min(RL.x_rear_prof(zb), RL.x_rear_prof(zt))) < 1e-5
                       and abs(max(v.x for v in vs) - max(RL.x_front_prof(zb), RL.x_front_prof(zt))) < 1e-5)
            okline = max(errs) < 1e-5 and span_ok and ysign_ok
            edges_ok = edges_ok and okline
            edge_report[body] = {
                "z": [fmt(zb), fmt(zt)], "x": [fmt(min(v.x for v in vs)), fmt(max(v.x for v in vs))],
                "rear_edge": [fmt(RL.x_rear_prof(zb)), fmt(RL.x_rear_prof(zt))],
                "front_edge": [fmt(RL.x_front_prof(zb)), fmt(RL.x_front_prof(zt))],
                "corner_err_mm": fmt(1000 * max(errs)), "ok": okline,
            }
        if tag == "R":
            fr = bpy.data.objects.get(doorbase + "_Rdoor_frame")
            lf = bpy.data.objects.get(doorbase + "_Rdoor_leaf")
            has = bool(fr and lf and fr.data.vertices and lf.data.vertices)
            edge_report[doorbase + "_door"] = has
            door_layers_ok = door_layers_ok and has
ok(f"{MODEL}_side_separator_lines_themes02to08_and_sail_reach_real_front_and_rear_edges",
   edges_ok and len(edge_report) >= 30, edge_report)
ok(f"{MODEL}_right_side_edge_lines_still_wrap_onto_door_frame_and_leaf_relief", door_layers_ok,
   {k: v for k, v in edge_report.items() if k.endswith("_door")})

# ---------------------------------------------------------------------------
# 5. Door-relief artwork for every theme
# ---------------------------------------------------------------------------
EXPECT_DOOR = {"02_ochre", "03_clay", "04_quiet", "05_sage", "06_terracotta", "07_slate", "08_bordeaux",
               "09_sunset", "10_sail", "11_fuji", "12_peaks"}
theme_report = {}
all_ok = True
for key, s in SCHEMES.items():
    RL.apply_scheme(s)
    frames = [o for o in RL.overlay_objs if o.name.endswith("_Rdoor_frame")]
    leafs = [o for o in RL.overlay_objs if o.name.endswith("_Rdoor_leaf")]
    expect = key in EXPECT_DOOR
    info = {"expected": expect, "frame_meshes": len(frames), "leaf_meshes": len(leafs)}
    good = (len(frames) > 0 and len(leafs) > 0) if expect else (len(frames) == 0 and len(leafs) == 0)
    if frames:
        ys = [v.co.y for o in frames for v in o.data.vertices]
        inside_outer = all(in_rrect(v.co.x, v.co.z, 0.594, 1.764, 0.080, eps=2e-5) for o in frames for v in o.data.vertices)
        inside_hole = any(in_rrect(v.co.x, v.co.z, 0.540, 1.710, 0.052, eps=-0.0008) for o in frames for v in o.data.vertices)
        info["frame_y"] = [fmt(min(ys)), fmt(max(ys))]
        info["frame_inside_real_frame"] = inside_outer
        info["frame_avoids_gap_hole"] = not inside_hole
        good = good and inside_outer and not inside_hole and min(ys) >= -1.041 and max(ys) <= -1.0335
    if leafs:
        ys = [v.co.y for o in leafs for v in o.data.vertices]
        inside_outer = all(in_rrect(v.co.x, v.co.z, 0.508, 1.678, 0.036, eps=2e-5) for o in leafs for v in o.data.vertices)
        in_bead = any(in_rrect(v.co.x, v.co.z, 0.416, 1.546, 0.033, eps=-0.0003)
                      and not in_rrect(v.co.x, v.co.z, 0.406, 1.536, 0.029, eps=0.0003)
                      for o in leafs for v in o.data.vertices)
        in_gap = any(in_rrect(v.co.x, v.co.z, 0.540, 1.710, 0.052, eps=5e-5)
                     and not in_rrect(v.co.x, v.co.z, 0.508, 1.678, 0.036, eps=0.0006)
                     for o in leafs for v in o.data.vertices)
        info["leaf_y"] = [fmt(min(ys)), fmt(max(ys))]
        info["leaf_inside_real_leaf"] = inside_outer
        info["leaf_leaves_pressed_bead_relief"] = not in_bead
        info["leaf_never_in_black_gap"] = not in_gap
        good = good and inside_outer and not in_bead and not in_gap and min(ys) >= -1.031 and max(ys) <= -1.0249
    info["ok"] = good
    theme_report[key] = info
    all_ok = all_ok and good
ok(f"{MODEL}_all_drawings_touching_entry_door_wrap_onto_real_frame_and_leaf_relief",
   all_ok, theme_report)

# reset must restore the delivered meshes exactly
RL.reset()
restored = (len(RL.overlay_objs) == 0 and bpy.data.objects["Body_Shell"].data == RL.ORIG_SHELL_MESH
            and all(bpy.data.objects[nm].data == me for nm, me in RL.ORIG_DOOR_MESHES.items()))
ok(f"{MODEL}_reset_restores_original_shell_and_door_meshes", restored,
   {"overlays": len(RL.overlay_objs), "work_meshes_left": len(RL._work_meshes)})

report = {"model": MODEL, "blend": BLEND, "passed": passed, "failed": failed, "total": passed + failed, "results": results}
REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"LIVERY_THEME_QA {MODEL} {passed}/{passed + failed} passed; errors={failed}; report={REPORT.name}")
